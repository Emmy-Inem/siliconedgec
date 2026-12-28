import { useEffect, useMemo, useRef, useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Award, CreditCard, Hammer, MessageCircle, Quote, Users } from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { SEO } from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { siteUrl } from "@/lib/site-url";
import { normalizeTestimonials } from "@/lib/testimonials";
import { useCareerRoadmaps } from "@/hooks/useCareerRoadmaps";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { useLocalizedPrice } from "@/hooks/useLocalizedPrice";
import { buildWhatsAppDirectUrl } from "@/lib/whatsapp";
import {
  HeroRoadmapIllustration,
  PROGRAM_ICON,
  PaymentPlansSection,
  ProgramCards,
  RoadmapTimeline,
} from "@/components/career-roadmap/RoadmapSections";
import { RoadmapLeadForm } from "@/components/career-roadmap/RoadmapLeadForm";
import { RoadmapInstructors } from "@/components/career-roadmap/RoadmapInstructors";
import {
  GENERAL_HEADLINE,
  HERO_SUPPORTING_TEXT,
  PROGRAM_ORDER,
  PROGRAMS,
  getCardInstallmentEligibility,
  isProgramKey,
  type ProgramKey,
} from "@/lib/career-roadmap";
import {
  trackEnrolNowClicked,
  trackLandingPageView,
  trackPaymentPlanSelected,
  trackProgrammeSelected,
  trackRoadmapViewed,
} from "@/lib/conversion-tracking";
import { gaEvent, googleAdsCourseRegisterClick } from "@/lib/analytics";
import type { CheckoutPlanId } from "../../supabase/functions/_shared/guest-checkout-core";

const HERO_BENEFITS = [
  { Icon: Users, label: "Live Instructor-Led Classes" },
  { Icon: Hammer, label: "Hands-On Practical Projects" },
  { Icon: CreditCard, label: "Flexible Payment Plans" },
  { Icon: Award, label: "Certificate of Completion" },
];

export default function CareerRoadmap() {
  const { program: param } = useParams<{ program?: string }>();
  const navigate = useNavigate();
  const routeProgram = isProgramKey(param) ? param : null;
  const [activeKey, setActiveKey] = useState<ProgramKey>(routeProgram ?? "cloud");
  const [roadmapOpen, setRoadmapOpen] = useState<boolean>(Boolean(routeProgram));
  const reduce = useReducedMotion();
  const { data: courses = {}, isLoading, isError } = useCareerRoadmaps();
  const { data: settings } = useSiteSettings();
  const { currency, convert } = useLocalizedPrice();
  const roadmapRef = useRef<HTMLElement>(null);
  const admissionsRef = useRef<HTMLElement>(null);
  const scrollAfterSelect = useRef(false);
  const viewedKeyRef = useRef<string | null>(null);

  useEffect(() => {
    if (!scrollAfterSelect.current || !roadmapOpen) return;
    scrollAfterSelect.current = false;
    roadmapRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, [activeKey, roadmapOpen, reduce]);

  useEffect(() => {
    if (routeProgram) {
      setActiveKey(routeProgram);
      setRoadmapOpen(true);
    }
  }, [routeProgram]);

  useEffect(() => {
    const viewKey = param ?? "general";
    if (viewedKeyRef.current === viewKey) return;
    viewedKeyRef.current = viewKey;
    trackLandingPageView(routeProgram ?? "general");
  }, [param, routeProgram]);

  // Same query and cache as the homepage: only genuine testimonials from the database are shown.
  const { data: dbTestimonials } = useQuery({
    queryKey: ["home-testimonials"],
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    queryFn: async () => {
      const { data } = await supabase
        .from("testimonials")
        .select("id, name, role, quote, avatar_url, rating, order_index")
        .order("order_index", { ascending: true })
        .limit(20);
      return data ?? [];
    },
  });
  const testimonials = useMemo(() => normalizeTestimonials(dbTestimonials, false).slice(0, 3), [dbTestimonials]);

  if (param && !routeProgram) return <Navigate to="/career-roadmap" replace />;

  const activeProgram = PROGRAMS[activeKey];
  const activeCourse = courses[activeKey];
  const selected: ProgramKey | null = roadmapOpen ? activeKey : null;
  const roadmapProgram = roadmapOpen ? activeProgram : null;
  const roadmapCourse = roadmapOpen ? activeCourse : undefined;
  const courseUnavailable = !isLoading && !activeCourse;

  const scrollToId = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };

  const handleSelectProgram = (k: ProgramKey) => {
    setActiveKey(k);
    trackProgrammeSelected({ program: k, courseId: courses[k]?.id, courseTitle: courses[k]?.title });
  };

  const handleSelectRoadmap = (k: ProgramKey, { scroll = true } = {}) => {
    const c = courses[k];
    trackProgrammeSelected({ program: k, courseId: c?.id, courseTitle: c?.title });
    trackRoadmapViewed({ program: k, courseId: c?.id, courseTitle: c?.title });
    if (roadmapOpen && k === activeKey) {
      if (scroll) roadmapRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      return;
    }
    scrollAfterSelect.current = scroll;
    setActiveKey(k);
    setRoadmapOpen(true);
  };

  const handleEnrolNow = (k: ProgramKey, plan: CheckoutPlanId, fromPaymentPlans = false) => {
    const c = courses[k];
    if (!c) return;
    const elig = getCardInstallmentEligibility(c);
    const chosenPlan: CheckoutPlanId =
      plan === "installment_4" && !elig.eligible4
        ? elig.recommendedPlan
        : plan === "installment_2" && !elig.eligible2
          ? elig.recommendedPlan
          : plan;

    const amountNgn =
      chosenPlan === "installment_4"
        ? (elig.fourInstallmentNgn ?? c.price ?? 0)
        : chosenPlan === "installment_2"
          ? (elig.twoInstallmentNgn ?? c.price ?? 0)
          : (c.price ?? 0);
    const localAmount = Math.round(convert(amountNgn) * 100) / 100;

    if (fromPaymentPlans) {
      trackPaymentPlanSelected({ courseId: c.id, plan: chosenPlan, payableToday: localAmount, currency });
    }
    trackEnrolNowClicked({
      program: k,
      courseId: c.id,
      courseTitle: c.title,
      plan: chosenPlan,
      value: localAmount,
      currency,
    });

    const params = new URLSearchParams({
      course: c.slug,
      plan: chosenPlan,
    });
    if (c.start_date) params.set("cohort", c.start_date);
    navigate(`/checkout?${params.toString()}`);
  };

  const speakToAdmissions = () => {
    admissionsRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };

  const handleRegisterInterest = (k: ProgramKey) => {
    const c = courses[k];
    setActiveKey(k);
    trackProgrammeSelected({ program: k, courseId: c?.id, courseTitle: c?.title });
    if (c?.id) {
      gaEvent("course_register_click", { course_id: c.id });
      try {
        googleAdsCourseRegisterClick(c.id);
      } catch {
        /* Tracking must never block registration. */
      }
    }
    admissionsRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };

  const whatsappAdmissionsUrl = buildWhatsAppDirectUrl(
    settings?.whatsapp_number || "447741247592",
    `Hello Silicon Edge Admissions Team, I have a question about ${activeCourse?.title ?? activeProgram.fallbackTitle}.`,
  );

  const seoTitle = roadmapProgram && routeProgram
    ? `${roadmapCourse?.title ?? roadmapProgram.fallbackTitle} | Silicon Edge Consulting`
    : "Live Instructor-Led Tech Training Programmes | Silicon Edge Consulting";

  return (
    <div className="min-h-screen overflow-x-hidden bg-background pb-20 sm:pb-0">
      <SEO
        title={seoTitle}
        description={HERO_SUPPORTING_TEXT}
        canonical={siteUrl(routeProgram ? `/career-roadmap/${routeProgram}` : "/career-roadmap")}
      />
      <Header />

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border/40 pt-28 pb-14 md:pt-36 md:pb-20">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,hsl(var(--primary)/0.08),transparent_60%)]" />
        <div className="container relative mx-auto grid grid-cols-[minmax(0,1fr)] items-center gap-10 px-4 lg:grid-cols-12 lg:gap-12">
          <motion.div
            className="min-w-0 lg:col-span-7"
            initial={reduce ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            <p className="mb-4 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              Paid, live, instructor-led professional training
            </p>
            <h1 className="font-heading text-3xl font-bold leading-[1.1] tracking-tight text-foreground sm:text-5xl lg:text-[3.35rem]">
              {GENERAL_HEADLINE}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground md:text-lg">
              {HERO_SUPPORTING_TEXT}
            </p>

            <div className="mt-8 flex min-w-0 flex-col gap-3 md:flex-row md:flex-wrap md:items-center">
              <Button
                type="button"
                size="lg"
                onClick={() => scrollToId("choose-programme")}
                className="h-auto min-h-12 whitespace-normal gap-2 px-4 py-3 text-base font-semibold shadow-lg sm:min-h-14 sm:px-7"
              >
                Choose Your Programme <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </Button>
              <Button
                type="button"
                size="lg"
                variant="outline"
                onClick={() => scrollToId("payment-plans")}
                className="h-auto min-h-12 whitespace-normal px-4 py-3 text-base font-semibold sm:min-h-14 sm:px-7"
              >
                Explore Payment Plans
              </Button>
            </div>

            <ul className="mt-9 grid max-w-xl grid-cols-1 gap-3 border-t border-border/50 pt-7 sm:grid-cols-2">
              {HERO_BENEFITS.map(({ Icon, label }) => (
                <li key={label} className="flex items-center gap-2.5 text-sm font-medium text-foreground">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  {label}
                </li>
              ))}
            </ul>
          </motion.div>

          <div className="min-w-0 lg:col-span-5">
            <HeroRoadmapIllustration program={activeKey} course={activeCourse} />
          </div>
        </div>
      </section>

      {/* Programme selection */}
      <section id="choose-programme" className="scroll-mt-24 py-14 md:py-20">
        <div className="container mx-auto px-4">
          <div className="mb-8 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Our Programmes</p>
            <h2 className="mt-2 font-heading text-2xl font-bold text-foreground md:text-3xl">
              Choose your programme
            </h2>
            <p className="mt-2 text-muted-foreground">
              Every cohort is taught live by industry practitioners. Enrol directly with flexible instalments or inspect the full learning roadmap first.
            </p>
          </div>
          <ProgramCards
            courses={courses}
            selected={selected}
            loading={isLoading}
            onSelectRoadmap={handleSelectRoadmap}
            onEnrolNow={(k, plan) => handleEnrolNow(k, plan, false)}
            onRegisterInterest={handleRegisterInterest}
          />
          {isError && (
            <p role="alert" className="mt-4 text-sm text-destructive">
              We could not load the latest programme details. Please refresh the page.
            </p>
          )}
        </div>
      </section>

      {/* Payment affordability comparison */}
      <PaymentPlansSection
        courses={courses}
        activeProgram={activeKey}
        onSelectProgram={handleSelectProgram}
        onSelectPlanAndEnrol={(k, plan) => handleEnrolNow(k, plan, true)}
      />

      {/* Interactive Roadmap Preview (decision-support tool, unlocked without lead form) */}
      {roadmapProgram && selected && (
        <section
          ref={roadmapRef}
          id="roadmap"
          aria-labelledby="roadmap-heading"
          className="scroll-mt-24 border-b border-border/40 bg-background py-14 md:py-20"
        >
          <div className="container mx-auto px-4">
            <div className="mb-10 flex items-center gap-3">
              {(() => {
                const Icon = PROGRAM_ICON[selected];
                return (
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                );
              })()}
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
                  Interactive Learning Roadmap
                </p>
                <h2 id="roadmap-heading" className="font-heading text-2xl font-bold text-foreground md:text-3xl">
                  {roadmapCourse?.title ?? roadmapProgram.fallbackTitle}
                </h2>
              </div>
            </div>
            <RoadmapTimeline
              program={selected}
              course={roadmapCourse}
              loading={isLoading}
              onEnrolClick={() => {
                const elig = getCardInstallmentEligibility(roadmapCourse);
                handleEnrolNow(selected, elig.recommendedPlan, false);
              }}
              onSpeakToAdmissions={speakToAdmissions}
            />
          </div>
        </section>
      )}

      {/* Instructors */}
      <RoadmapInstructors />

      {/* Testimonials */}
      {testimonials.length > 0 && (
        <section className="border-b border-border/40 py-14 md:py-20">
          <div className="container mx-auto px-4">
            <h2 className="mb-8 font-heading text-2xl font-bold text-foreground md:text-3xl">
              What our students say
            </h2>
            <div className="grid gap-5 md:grid-cols-3">
              {testimonials.map((t) => (
                <figure key={t.id} className="flex h-full flex-col rounded-2xl border border-border bg-card p-6">
                  <Quote className="h-6 w-6 text-primary/50" aria-hidden="true" />
                  <blockquote className="mt-3 line-clamp-6 flex-1 text-sm leading-relaxed text-foreground">
                    {t.quote}
                  </blockquote>
                  <figcaption className="mt-5 flex items-center gap-3">
                    {t.avatar_url && (
                      <img src={t.avatar_url} alt="" loading="lazy" className="h-10 w-10 rounded-full object-cover" />
                    )}
                    <div>
                      <p className="text-sm font-semibold text-foreground">{t.name}</p>
                      {t.role && <p className="text-xs text-muted-foreground">{t.role}</p>}
                    </div>
                  </figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* Optional Admissions Enquiry / Registration of Interest */}
      <section ref={admissionsRef} id="admissions-enquiry" className="scroll-mt-24 py-14 pb-28 md:py-20 md:pb-28">
        <div className="container mx-auto grid grid-cols-[minmax(0,1fr)] max-w-5xl gap-10 px-4 lg:grid-cols-12 lg:gap-12">
          <div className="min-w-0 lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Optional Admissions Support</p>
            <h2 className="mt-2 font-heading text-3xl font-bold leading-tight text-foreground md:text-4xl">
              Not ready to enrol today? Speak to our admissions team.
            </h2>
            <p className="mt-4 text-base leading-relaxed text-muted-foreground">
              Have questions about class timings, prerequisites or instalment schedules for{" "}
              <span className="font-semibold text-foreground">{activeCourse?.title ?? activeProgram.fallbackTitle}</span>?
              Leave your details and an advisor will reply, or start enrolment directly at any time.
            </p>
            <div className="mt-6 space-y-4">
              {whatsappAdmissionsUrl && (
                <Button asChild variant="outline" size="lg" className="h-auto min-h-12 w-full whitespace-normal gap-2 px-4 py-3 sm:w-auto">
                  <a href={whatsappAdmissionsUrl} target="_blank" rel="noopener noreferrer">
                    <MessageCircle className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                    Chat with Admissions on WhatsApp
                  </a>
                </Button>
              )}
              <div className="rounded-2xl border border-border bg-card p-4">
                <label
                  htmlFor="admissions-programme-select"
                  className="block text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground"
                >
                  Selected programme
                </label>
                <select
                  id="admissions-programme-select"
                  value={activeKey}
                  onChange={(e) => {
                    const next = e.target.value;
                    if (isProgramKey(next)) handleSelectProgram(next);
                  }}
                  className="mt-2 flex h-11 min-w-0 w-full max-w-full rounded-lg border border-input bg-background px-3 text-base sm:text-sm font-semibold text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  {PROGRAM_ORDER.map((k) => (
                    <option key={k} value={k}>
                      {courses[k]?.title ?? PROGRAMS[k].fallbackTitle}
                    </option>
                  ))}
                </select>
                <p className="mt-2 text-xs text-muted-foreground">
                  Switch programmes anytime above, or{" "}
                  <a href="#choose-programme" className="font-medium text-primary hover:underline">
                    compare all programmes
                  </a>
                  .
                </p>
              </div>
            </div>
          </div>

          <div className="min-w-0 lg:col-span-7">
            <div className="rounded-3xl border border-border bg-card p-4 shadow-lg sm:p-8">
              <RoadmapLeadForm
                program={activeProgram}
                course={activeCourse}
                courseUnavailable={courseUnavailable}
                submitLabel="Request Admissions Callback"
                redirectOnSuccess={false}
              />
            </div>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
