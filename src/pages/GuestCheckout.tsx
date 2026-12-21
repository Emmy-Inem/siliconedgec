import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowLeft,
  Calendar,
  Check,
  Clock,
  CreditCard,
  Loader2,
  Lock,
  RefreshCw,
} from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { SEO } from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { PAYMENT_TERMS_VERSION } from "@/components/CheckoutTerms";
import { useAuth } from "@/contexts/AuthContext";
import { useCareerRoadmaps } from "@/hooks/useCareerRoadmaps";
import { useLocalizedPrice } from "@/hooks/useLocalizedPrice";
import { getStoredUtmParams } from "@/hooks/useUtmTracking";
import { getStoredAffiliateCode } from "@/components/AffiliateTracker";
import { COUNTRIES, fullPhone } from "@/components/course-enquiry/CourseEnquiryDialog";
import { COUNTRY_TO_CURRENCY, detectVisitorCountry } from "@/lib/currency";
import {
  PROGRAM_ORDER,
  PROGRAMS,
  formatCohortStartDate,
  formatProgrammeLength,
  programForSlug,
} from "@/lib/career-roadmap";
import {
  fetchGuestCheckoutQuote,
  initializeGuestCheckout,
  isLocalSandboxRuntime,
  type CheckoutPlanId,
  type CourseCheckoutQuote,
} from "@/lib/guest-checkout-client";
import {
  trackCheckoutStarted,
  trackPaymentAttempted,
  trackPaymentPlanSelected,
} from "@/lib/conversion-tracking";
import {
  formatMinorCurrency,
  isValidCheckoutPlanId,
  validateGuestCustomer,
  type GuestCustomerValidationErrors,
} from "../../supabase/functions/_shared/guest-checkout-core";
import { cn } from "@/lib/utils";

const ISO_TO_COUNTRY_NAME: Record<string, string> = {
  NG: "Nigeria",
  GB: "United Kingdom",
  US: "United States",
  CA: "Canada",
  GH: "Ghana",
  KE: "Kenya",
  ZA: "South Africa",
  IE: "Ireland",
  DE: "Germany",
  FR: "France",
  NL: "Netherlands",
  ES: "Spain",
  IT: "Italy",
  PL: "Poland",
  SE: "Sweden",
  NO: "Norway",
  BE: "Belgium",
  CH: "Switzerland",
  AE: "United Arab Emirates",
  SA: "Saudi Arabia",
  QA: "Qatar",
  EG: "Egypt",
  CM: "Cameroon",
  RW: "Rwanda",
  UG: "Uganda",
  TZ: "Tanzania",
  ZM: "Zambia",
  ZW: "Zimbabwe",
  ET: "Ethiopia",
  IN: "India",
  PK: "Pakistan",
  PH: "Philippines",
  AU: "Australia",
  NZ: "New Zealand",
  BR: "Brazil",
};

const COUNTRY_NAME_TO_ISO: Record<string, string> = Object.fromEntries(
  Object.entries(ISO_TO_COUNTRY_NAME).map(([iso, name]) => [name, iso]),
);

const PHONE_PREFERRED_CURRENCIES = new Set(["NGN", "GHS", "KES", "ZAR", "XOF", "EGP"]);

export default function GuestCheckout() {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: roadmapCourses = {}, isLoading: coursesLoading } = useCareerRoadmaps();
  const { currency: detectedCurrency, ready: priceReady } = useLocalizedPrice();

  const initialCourseParam = searchParams.get("course") || PROGRAMS.cloud.slug;
  const initialPlanParam = searchParams.get("plan");
  const cancelled = searchParams.get("cancelled") === "1";

  const [courseKey, setCourseKey] = useState<string>(initialCourseParam);
  const [selectedPlan, setSelectedPlan] = useState<CheckoutPlanId>(
    isValidCheckoutPlanId(initialPlanParam) ? initialPlanParam : "installment_4",
  );
  const [country, setCountry] = useState<string>(() => {
    const iso = detectVisitorCountry();
    return ISO_TO_COUNTRY_NAME[iso] || "Other (International)";
  });
  const [currencyOverride, setCurrencyOverride] = useState<string | null>(null);
  const [quoteRetryTick, setQuoteRetryTick] = useState(0);
  const [fullName, setFullName] = useState<string>("");
  const [email, setEmail] = useState<string>("");
  const [phone, setPhone] = useState<string>("");
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [installmentTermsAccepted, setInstallmentTermsAccepted] = useState(false);

  const [quote, setQuote] = useState<(CourseCheckoutQuote & { sandbox?: boolean }) | null>(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<GuestCustomerValidationErrors>({});
  const [submitError, setSubmitError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const checkoutTrackedRef = useRef<string | null>(null);

  // Pre-fill signed-in user's name and email if available (never blocks guests).
  useEffect(() => {
    if (user?.email && !email) setEmail(user.email);
    const metaName = (user?.user_metadata as any)?.full_name;
    if (metaName && !fullName) setFullName(String(metaName));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Sync URL query params if browser history changes course or plan.
  useEffect(() => {
    const paramCourse = searchParams.get("course");
    if (paramCourse && paramCourse !== courseKey) setCourseKey(paramCourse);
    const paramPlan = searchParams.get("plan");
    if (isValidCheckoutPlanId(paramPlan) && paramPlan !== selectedPlan) setSelectedPlan(paramPlan);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Reset submitting flag if the visitor navigates back via browser bfcache.
  useEffect(() => {
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) {
        submittingRef.current = false;
        setSubmitting(false);
      }
    };
    window.addEventListener("pageshow", onPageShow);
    return () => window.removeEventListener("pageshow", onPageShow);
  }, []);

  // Sync detected visitor country once geo resolves (if user has not changed it).
  const countryTouchedRef = useRef(false);
  useEffect(() => {
    if (!priceReady || countryTouchedRef.current) return;
    const iso = detectVisitorCountry();
    setCountry(ISO_TO_COUNTRY_NAME[iso] || "Other (International)");
  }, [priceReady]);

  const activeCurrency = useMemo(() => {
    if (currencyOverride) return currencyOverride;
    const iso = COUNTRY_NAME_TO_ISO[country];
    if (iso && COUNTRY_TO_CURRENCY[iso]) return COUNTRY_TO_CURRENCY[iso];
    return detectedCurrency || "NGN";
  }, [country, currencyOverride, detectedCurrency]);

  // Fetch server-confirmed quote whenever course or currency changes.
  useEffect(() => {
    if (!courseKey || !priceReady) return;
    let active = true;
    setQuoteLoading(true);
    setQuoteError("");
    fetchGuestCheckoutQuote({ courseIdOrSlug: courseKey, currency: activeCurrency })
      .then((q) => {
        if (!active) return;
        setQuote(q);
        // Ensure selectedPlan is eligible for this course; otherwise pick first eligible plan.
        const currentMatch = q.plans.find((p) => p.id === selectedPlan && p.eligible);
        if (!currentMatch) {
          const fallbackPlan = q.plans.find((p) => p.eligible)?.id ?? "full";
          setSelectedPlan(fallbackPlan);
        }
      })
      .catch((err) => {
        if (!active) return;
        setQuote(null);
        setQuoteError(err instanceof Error ? err.message : "Unable to load programme pricing right now.");
      })
      .finally(() => {
        if (active) setQuoteLoading(false);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [courseKey, activeCurrency, priceReady, quoteRetryTick]);

  // Reset acceptance checkboxes when total, currency, plan, or course changes.
  useEffect(() => {
    setTermsAccepted(false);
    setInstallmentTermsAccepted(false);
    setSubmitError("");
  }, [courseKey, selectedPlan, activeCurrency]);

  const activePlanQuote = useMemo(() => {
    if (!quote) return null;
    return quote.plans.find((p) => p.id === selectedPlan && p.eligible) ?? quote.plans.find((p) => p.eligible) ?? null;
  }, [quote, selectedPlan]);

  // Record checkout_started once per loaded course+plan quote.
  useEffect(() => {
    if (!quote || !activePlanQuote) return;
    const key = `${quote.course_id}:${activePlanQuote.id}:${quote.currency}`;
    if (checkoutTrackedRef.current === key) return;
    checkoutTrackedRef.current = key;
    trackCheckoutStarted({
      courseId: quote.course_id,
      courseTitle: quote.course_title,
      plan: activePlanQuote.id,
      value: activePlanQuote.payable_today_minor / quote.factor,
      currency: quote.currency,
      sandbox: quote.sandbox,
    });
  }, [quote, activePlanQuote]);

  const matchedProgram = programForSlug(quote?.course_slug ?? courseKey);
  const matchedCourseMeta = matchedProgram ? roadmapCourses[matchedProgram.key] : undefined;
  const startDateLabel = formatCohortStartDate(quote?.start_date ?? matchedCourseMeta?.start_date);
  const durationLabel = formatProgrammeLength(quote?.duration_weeks ?? matchedCourseMeta?.duration_weeks);
  const isInstallment = activePlanQuote ? activePlanQuote.id !== "full" : false;
  const phoneRecommended = PHONE_PREFERRED_CURRENCIES.has(activeCurrency);
  const affiliateCode = getStoredAffiliateCode();
  const sandboxMode = isLocalSandboxRuntime();

  const handleSelectCourse = (slug: string) => {
    setCourseKey(slug);
    const next = new URLSearchParams(searchParams);
    next.set("course", slug);
    next.delete("cancelled");
    setSearchParams(next, { replace: true });
  };

  const handleSelectPlan = (planId: CheckoutPlanId) => {
    setSelectedPlan(planId);
    const next = new URLSearchParams(searchParams);
    next.set("plan", planId);
    setSearchParams(next, { replace: true });
    if (quote) {
      const planObj = quote.plans.find((p) => p.id === planId);
      if (planObj) {
        trackPaymentPlanSelected({
          courseId: quote.course_id,
          plan: planId,
          payableToday: planObj.payable_today_minor / quote.factor,
          currency: quote.currency,
        });
      }
    }
  };

  const handleCountryChange = (nextCountry: string) => {
    countryTouchedRef.current = true;
    setCountry(nextCountry);
    if (nextCountry === "Other (International)") {
      setCurrencyOverride(detectedCurrency && detectedCurrency !== "NGN" ? detectedCurrency : "USD");
      return;
    }
    const iso = COUNTRY_NAME_TO_ISO[nextCountry];
    setCurrencyOverride(iso && COUNTRY_TO_CURRENCY[iso] ? COUNTRY_TO_CURRENCY[iso] : "USD");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || !quote || !activePlanQuote) return;
    setSubmitError("");

    const normalizedPhone = phone.trim() ? fullPhone(country, phone) : "";
    const errs = validateGuestCustomer(
      { full_name: fullName, email, country, phone: normalizedPhone },
      { phoneRequired: false },
    );
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) {
      const firstField = Object.keys(errs)[0];
      document.getElementById(`gc-${firstField}`)?.focus();
      return;
    }

    if (!termsAccepted) {
      setSubmitError("Please read and accept the Terms and Conditions, Privacy Policy, and Refund Policy to continue.");
      return;
    }
    if (isInstallment && !installmentTermsAccepted) {
      setSubmitError("Please confirm that you understand the instalment schedule and final balance deadline.");
      return;
    }

    submittingRef.current = true;
    setSubmitting(true);

    try {
      const utm = getStoredUtmParams();
      const initRes = await initializeGuestCheckout({
        courseId: quote.course_id,
        plan: activePlanQuote.id,
        currency: quote.currency,
        customer: {
          full_name: fullName.trim(),
          email: email.trim(),
          country,
          phone: normalizedPhone || null,
        },
        termsAccepted,
        termsVersion: PAYMENT_TERMS_VERSION,
        installmentTermsAccepted: isInstallment ? installmentTermsAccepted : true,
        approvedQuote: {
          plan: activePlanQuote.id,
          currency: activePlanQuote.currency,
          total_minor: activePlanQuote.total_minor,
          payable_today_minor: activePlanQuote.payable_today_minor,
          deadline: activePlanQuote.deadline,
        },
        affiliateCode,
        utm: { ...utm } as Record<string, string>,
        authenticatedUserId: user?.id ?? null,
      });

      trackPaymentAttempted({
        courseId: quote.course_id,
        courseTitle: quote.course_title,
        plan: activePlanQuote.id,
        value: initRes.payable_today_minor / quote.factor,
        currency: initRes.currency,
        gateway: initRes.gateway,
        sandbox: initRes.sandbox,
      });

      if (initRes.sandbox && initRes.authorization_url.startsWith(window.location.origin)) {
        const target = new URL(initRes.authorization_url);
        navigate(`${target.pathname}${target.search}`);
        return;
      }

      window.location.assign(initRes.authorization_url);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : "Unable to start payment. Please try again.");
      submittingRef.current = false;
      setSubmitting(false);
    }
  };

  const payableTodayLabel = activePlanQuote
    ? formatMinorCurrency(activePlanQuote.payable_today_minor, activePlanQuote.currency)
    : "";
  const totalFeeLabel = activePlanQuote
    ? formatMinorCurrency(activePlanQuote.total_minor, activePlanQuote.currency)
    : "";
  const remainingLabel = activePlanQuote
    ? formatMinorCurrency(activePlanQuote.remaining_minor, activePlanQuote.currency)
    : "";

  const dialCode = COUNTRIES.find(([n]) => n === country)?.[1] ?? "+";
  const selectCls =
    "flex h-11 w-full rounded-md border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <div className="min-h-screen overflow-x-hidden bg-background pb-24 sm:pb-12">
      <SEO
        title="Programme Enrolment Checkout | Silicon Edge Consulting"
        description="Complete your enrolment in a live instructor-led Silicon Edge Consulting programme with full or flexible instalment payment options."
      />
      <Header />

      <main className="container mx-auto max-w-6xl px-4 pt-28 pb-36">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/career-roadmap"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to programmes
          </Link>
          {sandboxMode && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/10 px-3 py-1 text-xs font-semibold text-amber-700 dark:text-amber-300">
              Local Sandbox Preview (No live charges)
            </span>
          )}
        </div>

        <div className="mb-8">
          <h1 className="font-heading text-2xl font-bold text-foreground sm:text-4xl">
            Enrol in Your Programme
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-muted-foreground sm:text-base">
            No account required before payment. After your payment is verified, we will send your confirmation and secure account activation link by email.
          </p>
        </div>

        {cancelled && (
          <div role="status" className="mb-6 flex items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-sm text-foreground">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
            <p>Your previous payment was cancelled before completion. No charge was made and you can resume below whenever ready.</p>
          </div>
        )}

        <div className="grid gap-8 lg:grid-cols-12 lg:items-start">
          {/* Left column: Programme, payment plan, customer details */}
          <form onSubmit={handleSubmit} noValidate aria-busy={submitting} className="space-y-6 lg:col-span-7">
            {/* Step 1: Programme */}
            <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading text-lg font-bold text-foreground">1. Selected programme</h2>
                <span className="text-xs font-medium text-muted-foreground">Live cohort</span>
              </div>
              <div className="mt-4 grid gap-2.5 sm:grid-cols-3">
                {PROGRAM_ORDER.map((k) => {
                  const p = PROGRAMS[k];
                  const c = roadmapCourses[k];
                  const slug = c?.slug ?? p.slug;
                  const active = (quote?.course_slug ?? courseKey) === slug || (quote?.course_id ?? courseKey) === c?.id;
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => handleSelectCourse(slug)}
                      disabled={submitting}
                      className={cn(
                        "flex flex-col rounded-xl border p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                        active
                          ? "border-primary bg-primary/[0.06] ring-1 ring-primary/20"
                          : "border-border bg-background hover:border-primary/40",
                      )}
                    >
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-primary">{p.label}</span>
                      <span className="mt-1 text-sm font-semibold leading-snug text-foreground">
                        {c?.title ?? p.fallbackTitle}
                      </span>
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Step 2: Payment Plan */}
            <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-heading text-lg font-bold text-foreground">2. Choose your payment plan</h2>
                {quote && (
                  <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-foreground">
                    {quote.currency}
                  </span>
                )}
              </div>

              {!priceReady || quoteLoading || coursesLoading ? (
                <div className="mt-4 flex items-center gap-2 py-6 text-sm text-muted-foreground">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  Confirming live pricing and instalment schedule...
                </div>
              ) : quoteError ? (
                <div role="alert" className="mt-4 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-destructive">
                  <p>{quoteError}</p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    className="mt-3 gap-1.5"
                    onClick={() => setQuoteRetryTick((n) => n + 1)}
                  >
                    <RefreshCw className="h-3.5 w-3.5" /> Retry
                  </Button>
                </div>
              ) : quote ? (
                <div role="radiogroup" aria-label="Payment plan options" className="mt-4 space-y-3">
                  {quote.plans
                    .filter((plan) => plan.eligible)
                    .map((plan) => {
                      const active = activePlanQuote?.id === plan.id;
                      const badge =
                        plan.id === "installment_4"
                          ? "Option A"
                          : plan.id === "installment_2"
                            ? "Option B"
                            : "Option C";
                      return (
                        <button
                          key={plan.id}
                          type="button"
                          role="radio"
                          aria-checked={active}
                          disabled={submitting}
                          onClick={() => handleSelectPlan(plan.id)}
                          className={cn(
                            "flex w-full items-start justify-between gap-4 rounded-xl border p-4 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                            active
                              ? "border-primary bg-primary/[0.06] ring-2 ring-primary/20"
                              : "border-border bg-background hover:border-primary/40",
                          )}
                        >
                          <div className="flex items-start gap-3">
                            <span
                              aria-hidden="true"
                              className={cn(
                                "mt-0.5 grid h-5 w-5 shrink-0 place-content-center rounded-full border-2",
                                active ? "border-primary bg-primary text-primary-foreground" : "border-muted-foreground/40",
                              )}
                            >
                              {active && <Check className="h-3 w-3" />}
                            </span>
                            <div>
                              <p className="text-xs font-semibold uppercase tracking-wider text-primary">{badge}</p>
                              <p className="font-heading text-base font-bold text-foreground">{plan.label}</p>
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {plan.id === "full"
                                  ? "Single payment covering the complete programme"
                                  : `${formatMinorCurrency(plan.payable_today_minor, plan.currency)} today, then ${plan.count - 1} scheduled weekly payment${plan.count - 1 > 1 ? "s" : ""}. No automatic charges.`}
                              </p>
                            </div>
                          </div>
                          <div className="shrink-0 text-right">
                            <p className="font-heading text-base font-bold text-foreground">
                              {formatMinorCurrency(plan.payable_today_minor, plan.currency)}
                            </p>
                            <p className="text-[11px] text-muted-foreground">
                              {plan.id === "full" ? "Total fee" : "Due today"}
                            </p>
                          </div>
                        </button>
                      );
                    })}
                </div>
              ) : null}
            </section>

            {/* Step 3: Essential Customer Details */}
            <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6">
              <h2 className="font-heading text-lg font-bold text-foreground">3. Your details</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                We use these details to issue your enrolment confirmation and send your account activation link.
              </p>

              <div className="mt-5 grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <Label htmlFor="gc-full_name">Full name *</Label>
                  <Input
                    id="gc-full_name"
                    autoComplete="name"
                    maxLength={120}
                    required
                    disabled={submitting}
                    className="mt-1.5 h-11"
                    placeholder="e.g. Chidinma Okafor"
                    value={fullName}
                    onChange={(e) => {
                      setFullName(e.target.value);
                      if (fieldErrors.full_name) setFieldErrors((prev) => ({ ...prev, full_name: undefined }));
                    }}
                    aria-invalid={!!fieldErrors.full_name}
                    aria-describedby={fieldErrors.full_name ? "gc-full_name-err" : undefined}
                  />
                  {fieldErrors.full_name && (
                    <p id="gc-full_name-err" role="alert" className="mt-1 text-xs text-destructive">
                      {fieldErrors.full_name}
                    </p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <Label htmlFor="gc-email">Email address *</Label>
                  <Input
                    id="gc-email"
                    type="email"
                    inputMode="email"
                    autoComplete="email"
                    maxLength={255}
                    required
                    disabled={submitting}
                    className="mt-1.5 h-11"
                    placeholder="you@example.com"
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      if (fieldErrors.email) setFieldErrors((prev) => ({ ...prev, email: undefined }));
                    }}
                    aria-invalid={!!fieldErrors.email}
                    aria-describedby={fieldErrors.email ? "gc-email-err" : undefined}
                  />
                  {fieldErrors.email && (
                    <p id="gc-email-err" role="alert" className="mt-1 text-xs text-destructive">
                      {fieldErrors.email}
                    </p>
                  )}
                </div>

                <div>
                  <Label htmlFor="gc-country">Country *</Label>
                  <select
                    id="gc-country"
                    autoComplete="country-name"
                    disabled={submitting}
                    className={cn(selectCls, "mt-1.5")}
                    value={country}
                    onChange={(e) => handleCountryChange(e.target.value)}
                    aria-invalid={!!fieldErrors.country}
                  >
                    {COUNTRIES.map(([name, dial]) => (
                      <option key={name} value={name}>
                        {name} ({dial})
                      </option>
                    ))}
                    <option value="Other (International)">Other (International)</option>
                  </select>
                  {fieldErrors.country && (
                    <p role="alert" className="mt-1 text-xs text-destructive">
                      {fieldErrors.country}
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-baseline justify-between gap-2">
                    <Label htmlFor="gc-phone">Phone number</Label>
                    <span className="text-[11px] text-muted-foreground">
                      {phoneRecommended ? "Optional (for payment receipt)" : "Optional"}
                    </span>
                  </div>
                  <div className="mt-1.5 flex">
                    <span
                      aria-hidden="true"
                      className="inline-flex h-11 items-center rounded-l-md border border-r-0 border-input bg-muted px-2.5 text-sm text-muted-foreground"
                    >
                      {dialCode}
                    </span>
                    <Input
                      id="gc-phone"
                      type="tel"
                      inputMode="tel"
                      autoComplete="tel-national"
                      maxLength={24}
                      disabled={submitting}
                      className="h-11 rounded-l-none"
                      placeholder="803 123 4567"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value);
                        if (fieldErrors.phone) setFieldErrors((prev) => ({ ...prev, phone: undefined }));
                      }}
                      aria-invalid={!!fieldErrors.phone}
                      aria-describedby={fieldErrors.phone ? "gc-phone-err" : undefined}
                    />
                  </div>
                  {fieldErrors.phone && (
                    <p id="gc-phone-err" role="alert" className="mt-1 text-xs text-destructive">
                      {fieldErrors.phone}
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* Step 4: Terms & Submit */}
            <section className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6 space-y-4">
              <h2 className="font-heading text-lg font-bold text-foreground">4. Review and complete payment</h2>

              <label className="flex items-start gap-3 text-sm leading-relaxed text-foreground">
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 accent-primary"
                  checked={termsAccepted}
                  disabled={submitting}
                  onChange={(e) => setTermsAccepted(e.target.checked)}
                />
                <span>
                  I have read and agree to the{" "}
                  <Link to="/terms" target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline">
                    Terms and Conditions
                  </Link>
                  ,{" "}
                  <Link to="/privacy" target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline">
                    Privacy Policy
                  </Link>{" "}
                  and{" "}
                  <Link to="/refund-policy" target="_blank" rel="noopener noreferrer" className="font-medium text-primary underline">
                    Refund Policy
                  </Link>
                  . I have reviewed the amount and currency shown before paying.
                </span>
              </label>

              {isInstallment && activePlanQuote?.deadline && (
                <label className="flex items-start gap-3 text-sm leading-relaxed text-foreground">
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4 accent-primary"
                    checked={installmentTermsAccepted}
                    disabled={submitting}
                    onChange={(e) => setInstallmentTermsAccepted(e.target.checked)}
                  />
                  <span>
                    I understand the remaining balance of <strong>{remainingLabel}</strong> is due before the final week (
                    <strong>{formatCohortStartDate(activePlanQuote.deadline)}</strong>) with no automatic charges, and certificates require full payment and course completion.
                  </span>
                </label>
              )}

              {submitError && (
                <p role="alert" className="rounded-xl border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
                  {submitError}
                </p>
              )}

              <Button
                type="submit"
                size="lg"
                className="h-14 w-full gap-2 text-base font-semibold shadow-lg"
                disabled={submitting || quoteLoading || !activePlanQuote || !termsAccepted || (isInstallment && !installmentTermsAccepted)}
              >
                {submitting ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Preparing secure payment...
                  </>
                ) : (
                  <>
                    <CreditCard className="h-5 w-5" aria-hidden="true" />
                    {payableTodayLabel ? `Pay ${payableTodayLabel} and Enrol` : "Pay and Enrol"}
                  </>
                )}
              </Button>

              <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
                <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {sandboxMode
                  ? "Local sandbox environment: no real payment or live charge will occur."
                  : "Payments are processed securely via our verified payment gateway and confirmed server-side."}
              </p>
            </section>
          </form>

          {/* Right column: Order summary */}
          <aside className="rounded-2xl border border-border bg-card p-5 shadow-sm sm:p-6 lg:sticky lg:top-24 lg:col-span-5">
            <h2 className="font-heading text-lg font-bold text-foreground">Order summary</h2>

            {quote && activePlanQuote ? (
              <div className="mt-4 space-y-5">
                <div className="border-b border-border/60 pb-4">
                  <p className="font-heading text-base font-bold text-foreground">{quote.course_title}</p>
                  <dl className="mt-2.5 space-y-1.5 text-xs text-muted-foreground">
                    {startDateLabel && (
                      <div className="flex items-center gap-2">
                        <Calendar className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        <dt className="sr-only">Cohort start date</dt>
                        <dd>Cohort starts: <strong className="text-foreground">{startDateLabel}</strong></dd>
                      </div>
                    )}
                    {durationLabel && (
                      <div className="flex items-center gap-2">
                        <Clock className="h-3.5 w-3.5 text-primary" aria-hidden="true" />
                        <dt className="sr-only">Programme duration</dt>
                        <dd>Duration: <strong className="text-foreground">{durationLabel}</strong> (live classes + weekly guided practice)</dd>
                      </div>
                    )}
                  </dl>
                </div>

                <dl className="space-y-2.5 text-sm">
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Full programme fee</dt>
                    <dd className="font-semibold text-foreground">{totalFeeLabel}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Payment plan</dt>
                    <dd className="font-medium text-foreground">{activePlanQuote.label}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-muted-foreground">Processing fee</dt>
                    <dd className="text-foreground">Included (no extra charge)</dd>
                  </div>
                  <div className="flex justify-between gap-3 border-t border-border/60 pt-3 text-base">
                    <dt className="font-heading font-bold text-foreground">Amount payable today</dt>
                    <dd className="font-heading text-lg font-bold text-primary">{payableTodayLabel}</dd>
                  </div>
                  {activePlanQuote.remaining_minor > 0 && (
                    <div className="flex justify-between gap-3 text-sm">
                      <dt className="text-muted-foreground">Remaining balance</dt>
                      <dd className="font-semibold text-foreground">{remainingLabel}</dd>
                    </div>
                  )}
                </dl>

                {isInstallment && activePlanQuote.schedule.length > 1 && (
                  <div className="rounded-xl border border-border/70 bg-muted/35 p-4">
                    <p className="text-xs font-semibold uppercase tracking-wider text-foreground">
                      Confirmed payment schedule
                    </p>
                    <ol className="mt-3 space-y-2 text-xs">
                      {activePlanQuote.schedule.map((item) => (
                        <li key={item.number} className="flex items-center justify-between gap-2">
                          <span className="text-muted-foreground">
                            {item.number === 1
                              ? "Payment 1 (Today)"
                              : `Payment ${item.number} (${formatCohortStartDate(item.due_at)})`}
                          </span>
                          <span className="font-semibold text-foreground">
                            {formatMinorCurrency(item.amount_minor, activePlanQuote.currency)}
                          </span>
                        </li>
                      ))}
                    </ol>
                    {activePlanQuote.deadline && (
                      <p className="mt-3 border-t border-border/50 pt-2.5 text-[11px] leading-relaxed text-muted-foreground">
                        Final balance deadline: <strong className="text-foreground">{formatCohortStartDate(activePlanQuote.deadline)}</strong>. No automatic charges.
                      </p>
                    )}
                  </div>
                )}

                {affiliateCode && (
                  <p className="text-[11px] text-muted-foreground">
                    Referral partner attribution preserved (<span className="font-mono">{affiliateCode}</span>).
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">Select a programme to review your order summary.</p>
            )}
          </aside>
        </div>
      </main>

      <Footer />
    </div>
  );
}
