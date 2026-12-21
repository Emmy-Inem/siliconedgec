import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  Mail,
  MessageCircle,
  RefreshCw,
  XCircle,
} from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { SEO } from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { buildWhatsAppDirectUrl } from "@/lib/whatsapp";
import { formatCohortStartDate } from "@/lib/career-roadmap";
import { verifyGuestCheckout, type GuestCheckoutVerifyResponse } from "@/lib/guest-checkout-client";
import { trackPaymentFailed, trackVerifiedPurchaseOnce } from "@/lib/conversion-tracking";
import { formatMinorCurrency } from "../../supabase/functions/_shared/guest-checkout-core";

export default function GuestCheckoutSuccess() {
  const [searchParams] = useSearchParams();
  const { data: settings } = useSiteSettings();
  const reference = searchParams.get("reference") || searchParams.get("trxref") || "";
  const token = searchParams.get("token") || "";
  const sessionId = searchParams.get("session_id") || "";

  const [loading, setLoading] = useState(true);
  const [result, setResult] = useState<GuestCheckoutVerifyResponse | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!reference) {
      setLoading(false);
      setError("Missing transaction reference.");
      return;
    }
    let active = true;
    setLoading(true);
    setError("");
    verifyGuestCheckout({ reference, receiptToken: token, sessionId: sessionId || null })
      .then((res) => {
        if (!active) return;
        setResult(res);
        if (res.verified && res.reference && res.courseId && res.courseTitle && res.currency && res.amountPaidMinor) {
          const factor = ["BIF", "CLP", "DJF", "GNF", "JPY", "KMF", "KRW", "MGA", "PYG", "RWF", "VND", "VUV", "XAF", "XOF", "XPF"].includes(res.currency.toUpperCase()) ? 1 : 100;
          void trackVerifiedPurchaseOnce({
            reference: res.reference,
            courseId: res.courseId,
            courseTitle: res.courseTitle,
            plan: res.plan || "full",
            value: res.amountPaidMinor / factor,
            currency: res.currency,
            sandbox: res.sandbox,
          });
        } else if (res.failed) {
          trackPaymentFailed({
            reference,
            courseId: res.courseId,
            reason: res.message || "payment_failed",
            sandbox: res.sandbox,
          });
        }
      })
      .catch((err) => {
        if (!active) return;
        const msg = err instanceof Error ? err.message : "Unable to verify payment right now.";
        setError(msg);
        trackPaymentFailed({ reference, reason: msg });
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [reference, token, sessionId, attempt]);

  const supportEmail = settings?.contact_email || "info@siliconedgec.com";
  const supportWhatsapp = buildWhatsAppDirectUrl(
    settings?.whatsapp_number || "447741247592",
    `Hello Silicon Edge Support, I need assistance with payment reference ${reference}.`,
  );

  return (
    <div className="min-h-screen overflow-x-hidden bg-background pb-24 sm:pb-12">
      <SEO
        title="Payment Confirmation | Silicon Edge Consulting"
        description="Verified enrolment confirmation for Silicon Edge Consulting."
      />
      <Header />

      <main className="container mx-auto max-w-3xl px-4 pt-28 pb-16">
        {loading ? (
          <div className="rounded-2xl border border-border bg-card p-10 text-center shadow-sm">
            <Loader2 className="mx-auto h-10 w-10 animate-spin text-primary" />
            <h1 className="mt-4 font-heading text-2xl font-bold text-foreground">
              Verifying your payment...
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Please keep this page open while we confirm your transaction with our payment provider.
            </p>
          </div>
        ) : error || result?.failed ? (
          <div className="rounded-2xl border border-destructive/30 bg-card p-8 text-center shadow-sm">
            <XCircle className="mx-auto h-12 w-12 text-destructive" aria-hidden="true" />
            <h1 className="mt-4 font-heading text-2xl font-bold text-foreground">
              Payment Not Completed
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {error || result?.message || "Your payment could not be verified. No course access was activated."}
            </p>
            {reference && (
              <p className="mt-3 font-mono text-xs text-muted-foreground">Reference: {reference}</p>
            )}
            <div className="mt-6 flex flex-col justify-center gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link to={result?.courseSlug ? `/checkout?course=${encodeURIComponent(result.courseSlug)}` : "/checkout"}>
                  Return to Checkout
                </Link>
              </Button>
              <Button asChild variant="outline" size="lg">
                <Link to="/career-roadmap">View Programmes</Link>
              </Button>
            </div>
          </div>
        ) : result?.pending ? (
          <div className="rounded-2xl border border-amber-500/40 bg-card p-8 text-center shadow-sm">
            <AlertCircle className="mx-auto h-12 w-12 text-amber-500" aria-hidden="true" />
            <h1 className="mt-4 font-heading text-2xl font-bold text-foreground">
              Payment Processing
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              {result.message || "Your payment is still being confirmed. Your enrolment activates automatically once confirmed."}
            </p>
            <Button
              type="button"
              size="lg"
              variant="outline"
              className="mt-6 gap-2"
              onClick={() => setAttempt((n) => n + 1)}
            >
              <RefreshCw className="h-4 w-4" /> Check payment status
            </Button>
          </div>
        ) : result?.verified ? (
          <div className="space-y-6">
            <div className="rounded-2xl border border-primary/30 bg-card p-6 shadow-md sm:p-8">
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                <span className="grid h-12 w-12 shrink-0 place-content-center rounded-full bg-primary/10 text-primary">
                  <CheckCircle2 className="h-7 w-7" aria-hidden="true" />
                </span>
                <div>
                  {result.sandbox && (
                    <span className="mb-1 inline-block rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300">
                      Local Sandbox Verified Transaction
                    </span>
                  )}
                  <h1 className="font-heading text-2xl font-bold text-foreground sm:text-3xl">
                    Payment Successful. Welcome to Silicon Edge Consulting!
                  </h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Your payment has been verified on our server and your confirmation email has been queued for{" "}
                    <strong className="text-foreground">{result.customerEmailMasked}</strong>.
                  </p>
                </div>
              </div>

              {/* Verified transaction details */}
              <dl className="mt-6 grid gap-4 rounded-xl border border-border/70 bg-muted/30 p-5 text-sm sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Enrolled programme</dt>
                  <dd className="mt-1 font-heading text-lg font-bold text-foreground">{result.courseTitle}</dd>
                </div>
                <div>
                  <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Amount paid</dt>
                  <dd className="mt-1 font-heading text-base font-bold text-primary">
                    {result.currency && result.amountPaidMinor != null
                      ? formatMinorCurrency(result.amountPaidMinor, result.currency)
                      : "-"}
                  </dd>
                </div>
                {result.remainingMinor != null && result.remainingMinor > 0 && result.currency && (
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Remaining balance</dt>
                    <dd className="mt-1 font-heading text-base font-bold text-foreground">
                      {formatMinorCurrency(result.remainingMinor, result.currency)}
                    </dd>
                  </div>
                )}
                {result.nextDueAt && (
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Next payment deadline</dt>
                    <dd className="mt-1 flex items-center gap-1.5 font-semibold text-foreground">
                      <Clock className="h-4 w-4 text-primary" aria-hidden="true" />
                      {formatCohortStartDate(result.nextDueAt)}
                    </dd>
                  </div>
                )}
                {result.startDate && (
                  <div>
                    <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Cohort start date</dt>
                    <dd className="mt-1 flex items-center gap-1.5 font-semibold text-foreground">
                      <Calendar className="h-4 w-4 text-primary" aria-hidden="true" />
                      {formatCohortStartDate(result.startDate)}
                    </dd>
                  </div>
                )}
                <div className="sm:col-span-2">
                  <dt className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Transaction reference</dt>
                  <dd className="mt-1 break-all font-mono text-xs font-medium text-foreground">{result.reference}</dd>
                </div>
              </dl>

              {/* Remaining schedule if instalment */}
              {result.schedule && result.schedule.length > 1 && result.currency && (
                <div className="mt-5 rounded-xl border border-border/70 p-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-foreground">
                    Payment schedule
                  </p>
                  <ol className="mt-3 space-y-2 text-xs">
                    {result.schedule.map((item) => (
                      <li key={item.number} className="flex items-center justify-between gap-2">
                        <span className="text-muted-foreground">
                          Instalment {item.number} ({formatCohortStartDate(item.due_at)})
                        </span>
                        <span className="flex items-center gap-2 font-semibold text-foreground">
                          {formatMinorCurrency(item.amount_minor, result.currency!)}
                          <span
                            className={
                              item.status === "paid"
                                ? "rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-700 dark:text-emerald-300"
                                : "rounded-full bg-muted px-2 py-0.5 text-[10px] font-medium text-muted-foreground"
                            }
                          >
                            {item.status === "paid" ? "Paid" : "Upcoming"}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ol>
                  {result.finalDeadline && (
                    <p className="mt-3 border-t border-border/50 pt-2 text-[11px] text-muted-foreground">
                      Final balance deadline: <strong className="text-foreground">{formatCohortStartDate(result.finalDeadline)}</strong>. Manage future payments anytime in{" "}
                      <Link to="/flexible-payments" className="font-medium text-primary underline">My Flexible Payments</Link>.
                    </p>
                  )}
                </div>
              )}

              {/* Account activation instructions */}
              <div className="mt-6 rounded-xl border border-primary/20 bg-primary/[0.04] p-5">
                <h2 className="font-heading text-base font-bold text-foreground">
                  Next step: Access your student account
                </h2>
                {result.activationState === "new_account_invited" ? (
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    We have created your Silicon Edge student profile and sent a secure account activation link to{" "}
                    <strong className="text-foreground">{result.customerEmailMasked}</strong>. Open the email to set your password and sign in to your dashboard for onboarding instructions and live class access.
                  </p>
                ) : result.activationState === "existing_account_linked" ? (
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    This enrolment has been linked to your existing Silicon Edge Consulting account (
                    <strong className="text-foreground">{result.customerEmailMasked}</strong>). Sign in with your existing password to access your dashboard. If you need a new password, use{" "}
                    <Link to="/forgot-password" className="font-medium text-primary underline">Forgot password</Link>.
                  </p>
                ) : (
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
                    Your enrolment is active on your account. Head to your student dashboard to view your onboarding guide and upcoming live sessions.
                  </p>
                )}

                <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                  {result.activationState === "authenticated_user" ? (
                    <Button asChild size="lg" className="gap-2">
                      <Link to="/dashboard">
                        Go to Student Dashboard <ArrowRight className="h-4 w-4" />
                      </Link>
                    </Button>
                  ) : (
                    <Button asChild size="lg" className="gap-2">
                      <Link to="/sign-in?redirect=%2Fdashboard">
                        Sign In to Your Account <ArrowRight className="h-4 w-4" />
                      </Link>
                    </Button>
                  )}
                  {result.remainingMinor != null && result.remainingMinor > 0 && (
                    <Button asChild variant="outline" size="lg">
                      <Link to="/flexible-payments">View Payment Plan</Link>
                    </Button>
                  )}
                </div>
              </div>

              {/* Support contact */}
              <div className="mt-6 flex flex-col gap-3 border-t border-border/60 pt-5 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-2">
                  <Mail className="h-4 w-4 text-primary" aria-hidden="true" />
                  <span>
                    Need help? Email{" "}
                    <a href={`mailto:${supportEmail}`} className="font-medium text-foreground underline">
                      {supportEmail}
                    </a>
                  </span>
                </div>
                {supportWhatsapp && (
                  <a
                    href={supportWhatsapp}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    WhatsApp Support
                  </a>
                )}
              </div>
            </div>

            {/* Dev-only sandbox confirmation email & attribution preview */}
            {result.sandbox && result.sandboxEmailPreview && (
              <details className="rounded-2xl border border-amber-500/40 bg-card p-5 text-sm">
                <summary className="cursor-pointer font-semibold text-foreground">
                  Local Sandbox Verification Details (Confirmation Email &amp; Attribution Preview)
                </summary>
                <div className="mt-4 space-y-3 text-xs text-muted-foreground">
                  <p>
                    <strong className="text-foreground">Activation mode:</strong> {result.activationState}
                    {" · "}
                    <strong className="text-foreground">Affiliate tracked:</strong>{" "}
                    {result.affiliateTracked ? `Yes (${result.affiliateCode})` : "No referral code present"}
                  </p>
                  <div className="rounded-lg border border-border bg-muted/40 p-3">
                    <p><strong className="text-foreground">To:</strong> {result.sandboxEmailPreview.to}</p>
                    <p className="mt-1"><strong className="text-foreground">Subject:</strong> {result.sandboxEmailPreview.subject}</p>
                    <pre className="mt-2 whitespace-pre-wrap font-sans text-xs leading-relaxed text-foreground">
                      {result.sandboxEmailPreview.body}
                    </pre>
                  </div>
                </div>
              </details>
            )}
          </div>
        ) : null}
      </main>

      <Footer />
    </div>
  );
}
