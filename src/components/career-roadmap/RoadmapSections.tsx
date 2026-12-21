import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  BrainCircuit,
  Calendar,
  Check,
  Clock,
  Cloud,
  CreditCard,
  Flag,
  Map,
  ShieldCheck,
  User,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useLocalizedPrice } from "@/hooks/useLocalizedPrice";
import { getCompareAtPrice } from "@/lib/course-pricing";
import {
  PROGRAM_ORDER,
  PROGRAMS,
  formatCohortStartDate,
  formatProgrammeLength,
  getCardInstallmentEligibility,
  groupRoadmapByMonth,
  roadmapMonthCount,
  type ProgramKey,
  type RoadmapCourse,
} from "@/lib/career-roadmap";
import type { CheckoutPlanId } from "../../../supabase/functions/_shared/guest-checkout-core";

export const PROGRAM_ICON: Record<ProgramKey, LucideIcon> = {
  ai: BrainCircuit,
  cloud: Cloud,
  cybersecurity: ShieldCheck,
};

const monthLabels = (count: number) =>
  count === 2 ? ["Foundations & Practical AI", "Workflows & Capstone"] : ["Foundations & Labs", "Core Systems & Projects", "Applied Capstone"];

/* ───────────────────────── hero illustration ───────────────────────── */

export function HeroRoadmapIllustration({
  program,
  course,
}: {
  program: ProgramKey | null;
  course?: RoadmapCourse;
}) {
  const reduce = useReducedMotion();
  const { format } = useLocalizedPrice();
  const Icon = program ? PROGRAM_ICON[program] : Flag;
  const monthCount = course?.duration_weeks
    ? roadmapMonthCount(course.duration_weeks)
    : program
      ? PROGRAMS[program].monthTitles.length
      : 3;
  const elig = getCardInstallmentEligibility(course);
  const startDateLabel = formatCohortStartDate(course?.start_date);

  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-md select-none">
      <div className="absolute -inset-6 rounded-[2rem] bg-[radial-gradient(ellipse_at_center,hsl(var(--primary)/0.14),transparent_70%)]" />
      <div className="relative rounded-3xl border border-border/70 bg-card/95 p-6 shadow-xl backdrop-blur-sm sm:p-8">
        <div className="mb-5 flex items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Icon className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">
              Live instructor-led cohort
            </p>
            <p className="truncate font-heading text-lg font-bold text-foreground">
              {course?.title ?? (program ? PROGRAMS[program].fallbackTitle : "Structured Practical Training")}
            </p>
          </div>
        </div>

        <ol className="relative space-y-4 pl-8">
          <span className="absolute left-[11px] top-2 bottom-2 w-px bg-gradient-to-b from-primary via-primary/50 to-gold" />
          {monthLabels(monthCount).map((label, i) => {
            const m = i + 1;
            return (
              <motion.li
                key={m}
                className="relative"
                initial={reduce ? false : { opacity: 0, x: -8 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: reduce ? 0 : 0.12 + i * 0.1, duration: 0.35 }}
              >
                <span
                  className={cn(
                    "absolute -left-8 top-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 bg-card text-[10px] font-bold",
                    m === monthCount ? "border-gold text-foreground" : "border-primary text-primary",
                  )}
                >
                  {m}
                </span>
                <p className="text-sm font-semibold text-foreground">Month {m}</p>
                <p className="text-xs text-muted-foreground">{label}</p>
              </motion.li>
            );
          })}
        </ol>

        <div className="mt-6 rounded-2xl border border-border/70 bg-muted/40 p-4">
          <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
            <span>Next cohort</span>
            <span className="font-semibold text-foreground">{startDateLabel ?? "Enrolling now"}</span>
          </div>
          {course?.price != null && course.price > 0 && (
            <div className="mt-2 flex items-baseline justify-between gap-2 border-t border-border/50 pt-2">
              <span className="text-xs text-muted-foreground">
                {elig.hasInstallments ? "Start from" : "Programme fee"}
              </span>
              <span className="font-heading text-base font-bold text-foreground">
                {elig.startingInstallmentNgn ? `Approx. ${format(elig.startingInstallmentNgn)}` : format(course.price)}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ───────────────────────── programme cards ───────────────────────── */

export function ProgramCards({
  courses,
  selected,
  loading,
  onSelectRoadmap,
  onEnrolNow,
  onRegisterInterest,
}: {
  courses: Partial<Record<ProgramKey, RoadmapCourse>>;
  selected: ProgramKey | null;
  loading: boolean;
  onSelectRoadmap: (k: ProgramKey, opts?: { scroll?: boolean }) => void;
  onEnrolNow: (k: ProgramKey, plan: CheckoutPlanId) => void;
  onRegisterInterest: (k: ProgramKey) => void;
}) {
  const { format } = useLocalizedPrice();

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-2 lg:grid-cols-3">
      {PROGRAM_ORDER.map((k) => {
        const p = PROGRAMS[k];
        const c = courses[k];
        const Icon = PROGRAM_ICON[k];
        const active = selected === k;
        const durationLabel = formatProgrammeLength(c?.duration_weeks) ?? (p.journey === "8-week" ? "8 weeks" : "12 weeks");
        const weeksCount = c?.duration_weeks ?? (p.journey === "8-week" ? 8 : 12);
        const startDateLabel = formatCohortStartDate(c?.start_date);
        const elig = getCardInstallmentEligibility(c);
        const compareAt = c ? getCompareAtPrice(c) : null;
        const highlights = [`${weeksCount}-week live programme`, ...p.highlights];

        return (
          <article
            key={k}
            id={`program-${k}`}
            data-testid={`program-card-${k}`}
            className={cn(
              "group relative flex min-w-0 h-full flex-col overflow-hidden rounded-2xl border bg-card text-left transition-all duration-200",
              active
                ? "border-primary shadow-xl ring-2 ring-primary/20"
                : "border-border hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-lg",
            )}
          >
            {/* Thumbnail */}
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-primary/15 via-accent/10 to-gold/10">
              {c?.thumbnail_url ? (
                <img
                  src={c.thumbnail_url}
                  alt={c.title}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
                />
              ) : (
                <div className="flex h-full items-center justify-center">
                  <Icon className="h-10 w-10 text-primary/60" />
                </div>
              )}
              <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                <span className="inline-flex items-center gap-1 rounded-full bg-navy/85 px-2.5 py-1 text-[11px] font-medium text-white backdrop-blur-sm">
                  <Clock className="h-3 w-3" aria-hidden="true" />
                  {durationLabel}
                </span>
                {startDateLabel && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-background/90 px-2.5 py-1 text-[11px] font-medium text-foreground backdrop-blur-sm">
                    <Calendar className="h-3 w-3 text-primary" aria-hidden="true" />
                    Starts {startDateLabel}
                  </span>
                )}
              </div>
            </div>

            {/* Body */}
            <div className="flex flex-1 flex-col gap-4 p-5 sm:p-6">
              <div>
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  {p.label}
                </p>
                <h3 className="mt-1.5 font-heading text-xl font-bold leading-snug text-foreground">
                  {c?.title ??
                    (loading ? (
                      <span className="inline-block h-6 w-3/4 animate-pulse rounded bg-muted" />
                    ) : (
                      p.fallbackTitle
                    ))}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{p.outcomeSummary}</p>
              </div>

              {/* Instructor (sourced strictly from saved course assignments) */}
              {c?.instructor && (
                <div className="flex items-center gap-3 rounded-xl border border-border/60 bg-muted/30 px-3 py-2.5">
                  {c.instructor.avatar_url ? (
                    <img
                      src={c.instructor.avatar_url}
                      alt={c.instructor.name}
                      loading="lazy"
                      className="h-10 w-10 shrink-0 rounded-full object-cover ring-1 ring-border"
                    />
                  ) : (
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <User className="h-4 w-4" aria-hidden="true" />
                    </span>
                  )}
                  <div className="min-w-0">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                      Lead Instructor
                    </p>
                    <p className="truncate text-sm font-semibold text-foreground">{c.instructor.name}</p>
                  </div>
                </div>
              )}

              {/* Key learning benefits */}
              <ul className="space-y-2 text-sm text-foreground/90">
                {highlights.map((item) => (
                  <li key={item} className="flex items-start gap-2">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>

              {/* Pricing & instalment affordability */}
              <div className="mt-auto rounded-xl border border-primary/20 bg-primary/[0.04] p-4">
                {loading && !c ? (
                  <div className="space-y-2">
                    <div className="h-6 w-2/3 animate-pulse rounded bg-muted" />
                    <div className="h-4 w-1/2 animate-pulse rounded bg-muted" />
                  </div>
                ) : c?.price != null && c.price > 0 ? (
                  elig.hasInstallments && elig.startingInstallmentNgn != null ? (
                    <div className="space-y-1">
                      <p className="font-heading text-lg font-bold text-foreground">
                        Start with approximately {format(elig.startingInstallmentNgn)}
                      </p>
                      <p className="text-sm font-medium text-foreground/85">
                        {format(c.price)} total programme fee
                        {compareAt && (
                          <span className="ml-2 text-xs text-muted-foreground line-through">
                            {format(compareAt)}
                          </span>
                        )}
                      </p>
                      <p className="flex items-center gap-1.5 text-xs font-medium text-primary">
                        <CreditCard className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        Flexible instalment plans available
                      </p>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      <p className="font-heading text-xl font-bold text-foreground">{format(c.price)}</p>
                      <p className="text-xs text-muted-foreground">Total programme fee</p>
                    </div>
                  )
                ) : (
                  <p className="text-sm text-muted-foreground">Pricing loading...</p>
                )}
              </div>

              {/* Primary and secondary CTAs */}
              <div className="space-y-2.5 pt-1">
                <div className="grid grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)] gap-2">
                  <Button
                    type="button"
                    size="lg"
                    className="h-12 w-full gap-1.5 px-3 text-sm font-semibold shadow-sm sm:text-base"
                    disabled={!c}
                    onClick={() => onEnrolNow(k, elig.recommendedPlan)}
                  >
                    Enrol Now <ArrowRight className="h-4 w-4 shrink-0" aria-hidden="true" />
                  </Button>
                  <Button
                    type="button"
                    size="lg"
                    variant="secondary"
                    aria-label={`Register interest for ${c?.title ?? p.fallbackTitle}`}
                    className="h-12 w-full px-3 text-sm font-semibold"
                    onClick={() => onRegisterInterest(k)}
                  >
                    Register
                  </Button>
                </div>
                <Button
                  type="button"
                  size="default"
                  variant={active ? "secondary" : "outline"}
                  className="h-11 w-full gap-2 text-sm font-semibold"
                  onClick={() => onSelectRoadmap(k, { scroll: true })}
                >
                  <Map className="h-4 w-4" aria-hidden="true" />
                  {active ? "Viewing Full Roadmap" : "View Full Roadmap"}
                </Button>
              </div>
            </div>
          </article>
        );
      })}
    </div>
  );
}

/* ───────────────────────── payment plans comparison ───────────────────────── */

export function PaymentPlansSection({
  courses,
  activeProgram,
  onSelectProgram,
  onSelectPlanAndEnrol,
}: {
  courses: Partial<Record<ProgramKey, RoadmapCourse>>;
  activeProgram: ProgramKey;
  onSelectProgram: (k: ProgramKey) => void;
  onSelectPlanAndEnrol: (k: ProgramKey, plan: CheckoutPlanId) => void;
}) {
  const { format } = useLocalizedPrice();
  const course = courses[activeProgram];
  const elig = getCardInstallmentEligibility(course);
  const priceNgn = course?.price ?? 0;
  const deadlineLabel = formatCohortStartDate(elig.finalDeadlineIso);

  const options: Array<{
    id: CheckoutPlanId;
    badge: string;
    title: string;
    primaryLine: string;
    detail: string;
    cta: string;
    highlighted?: boolean;
  }> = [];

  if (elig.eligible4 && elig.fourInstallmentNgn != null) {
    options.push({
      id: "installment_4",
      badge: "Option A",
      title: "Pay in 4 instalments",
      primaryLine: `Approximately ${format(elig.fourInstallmentNgn)} per payment`,
      detail: `${format(priceNgn)} total programme fee. Remaining balance payable across 3 scheduled weekly payments with no automatic charges.`,
      cta: "Choose 4 Instalments",
      highlighted: true,
    });
  }

  if (elig.eligible2 && elig.twoInstallmentNgn != null) {
    options.push({
      id: "installment_2",
      badge: "Option B",
      title: "Pay in 2 instalments",
      primaryLine: `Approximately ${format(elig.twoInstallmentNgn)} per payment`,
      detail: `${format(priceNgn)} total programme fee. Split into two equal payments with no automatic recurring billing.`,
      cta: "Choose 2 Instalments",
    });
  }

  if (priceNgn > 0) {
    options.push({
      id: "full",
      badge: elig.hasInstallments ? "Option C" : "Full Payment",
      title: "Pay in full",
      primaryLine: format(priceNgn),
      detail: "One-time payment covering the full live programme, practical labs, project feedback and certificate upon completion.",
      cta: "Pay in Full & Enrol",
      highlighted: !elig.hasInstallments,
    });
  }

  return (
    <section id="payment-plans" className="scroll-mt-24 border-y border-border/40 bg-muted/25 py-14 md:py-20">
      <div className="container mx-auto px-4">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Transparent Tuition</p>
            <h2 className="mt-2 font-heading text-2xl font-bold text-foreground md:text-3xl">
              Flexible payment options designed for working professionals
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Choose the plan that suits your budget. Exact schedules and currency totals are confirmed on the server before payment. No automatic recurring charges.
            </p>
          </div>

          {/* Programme switcher so visitors can inspect plans for any of the 3 courses */}
          <div className="flex min-w-0 flex-wrap gap-2" role="tablist" aria-label="Select programme to view payment plans">
            {PROGRAM_ORDER.map((k) => {
              const c = courses[k];
              const isSelected = activeProgram === k;
              return (
                <button
                  key={k}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => onSelectProgram(k)}
                  className={cn(
                    "max-w-full whitespace-normal break-words rounded-full border px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm",
                    isSelected
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-foreground hover:border-primary/40",
                  )}
                >
                  {c?.title ?? PROGRAMS[k].fallbackTitle}
                </button>
              );
            })}
          </div>
        </div>

        <div className={cn("mt-8 grid grid-cols-[minmax(0,1fr)] gap-5", options.length === 3 ? "md:grid-cols-3" : options.length === 2 ? "md:grid-cols-2" : "max-w-md")}>
          {options.map((opt) => (
            <div
              key={opt.id}
              className={cn(
                "flex h-full flex-col rounded-2xl border bg-card p-6 shadow-sm transition-shadow hover:shadow-md",
                opt.highlighted ? "border-primary ring-2 ring-primary/15" : "border-border",
              )}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-[0.14em] text-primary">{opt.badge}</span>
                {opt.highlighted && (
                  <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary">
                    Lowest upfront
                  </span>
                )}
              </div>
              <h3 className="mt-2 font-heading text-xl font-bold text-foreground">{opt.title}</h3>
              <p className="mt-3 font-heading text-2xl font-bold text-foreground">{opt.primaryLine}</p>
              <p className="mt-3 flex-1 text-sm leading-relaxed text-muted-foreground">{opt.detail}</p>
              <Button
                type="button"
                size="lg"
                variant={opt.highlighted ? "default" : "outline"}
                className="mt-6 h-auto min-h-12 w-full whitespace-normal gap-2 px-3 py-3 font-semibold"
                disabled={!course}
                onClick={() => onSelectPlanAndEnrol(activeProgram, opt.id)}
              >
                {opt.cta} <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            </div>
          ))}
        </div>

        {elig.hasInstallments && (
          <p className="mt-6 text-xs leading-relaxed text-muted-foreground">
            Instalment plans follow a weekly schedule finishing before the final week of the programme
            {deadlineLabel ? ` (final balance due by ${deadlineLabel})` : ""}. You make each payment manually from your account with no automatic deductions. Certificates are issued once full tuition is settled and course assessments are completed.
          </p>
        )}
      </div>
    </section>
  );
}

/* ───────────────────────── roadmap timeline ───────────────────────── */

export function RoadmapTimeline({
  program,
  course,
  loading,
  onEnrolClick,
  onSpeakToAdmissions,
}: {
  program: ProgramKey;
  course?: RoadmapCourse;
  loading: boolean;
  onEnrolClick?: () => void;
  onSpeakToAdmissions?: () => void;
}) {
  const reduce = useReducedMotion();
  const { format } = useLocalizedPrice();
  const monthCount = course?.duration_weeks ? roadmapMonthCount(course.duration_weeks) : PROGRAMS[program].monthTitles.length;
  const months = groupRoadmapByMonth(course?.modules ?? [], PROGRAMS[program].monthTitles, 3, monthCount);
  const elig = getCardInstallmentEligibility(course);

  return (
    <div>
      <ol className={cn("relative grid gap-5", monthCount === 2 ? "lg:grid-cols-2" : "lg:grid-cols-3")}>
        <span
          aria-hidden="true"
          className="absolute left-5 top-6 bottom-6 w-px bg-gradient-to-b from-primary via-primary/40 to-gold lg:left-6 lg:right-6 lg:top-5 lg:bottom-auto lg:h-px lg:w-auto lg:bg-gradient-to-r"
        />
        {months.map((m, i) => (
          <motion.li
            key={`${program}-${m.month}`}
            initial={reduce ? false : { opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ delay: reduce ? 0 : i * 0.08, duration: 0.35 }}
            className="relative pl-14 lg:pl-0 lg:pt-14"
          >
            <span
              aria-hidden="true"
              className={cn(
                "absolute left-0 top-0 flex h-10 w-10 items-center justify-center rounded-full border-2 bg-background font-heading text-sm font-bold lg:left-1",
                m.month === monthCount ? "border-gold text-foreground" : "border-primary text-primary",
              )}
            >
              {m.month}
            </span>
            <div className="h-full rounded-2xl border border-border/80 bg-card p-5 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Month {m.month}</p>
              {loading ? (
                <div className="mt-3 h-5 w-4/5 animate-pulse rounded bg-muted" />
              ) : m.title ? (
                <>
                  <h4 className="mt-2 font-heading text-lg font-bold leading-snug text-foreground">{m.title}</h4>
                  {m.milestones.length > 0 && (
                    <ul className="mt-3 space-y-2">
                      {m.milestones.map((l) => (
                        <li key={l} className="flex gap-2 text-sm text-muted-foreground">
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
                          <span>{l}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </>
              ) : (
                <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                  Month {m.month} learning objectives are being finalised. The full curriculum is on the course page.
                </p>
              )}
            </div>
          </motion.li>
        ))}
      </ol>

      {/* Decision-support CTAs directly after roadmap */}
      <div className="mt-8 rounded-2xl border border-primary/25 bg-card p-6 shadow-sm">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-xl">
            <h3 className="font-heading text-lg font-bold text-foreground sm:text-xl">
              Ready to join {course?.title ?? PROGRAMS[program].fallbackTitle}?
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">
              {course?.price != null && course.price > 0
                ? elig.startingInstallmentNgn
                  ? `Start today with approximately ${format(elig.startingInstallmentNgn)} (${format(course.price)} total fee), or speak to our admissions team if you have questions before enrolling.`
                  : `Total programme fee: ${format(course.price)}. Enrol directly or speak to our admissions team with any questions.`
                : "Enrol directly without creating an account first, or speak to our admissions team."}
            </p>
          </div>
          <div className="flex min-w-0 flex-col gap-3 xl:flex-row">
            {onEnrolClick && (
              <Button type="button" size="lg" className="h-auto min-h-12 whitespace-normal gap-2 px-4 py-3 font-semibold" disabled={!course} onClick={onEnrolClick}>
                Enrol in This Programme <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Button>
            )}
            {onSpeakToAdmissions && (
              <Button type="button" size="lg" variant="outline" className="h-auto min-h-12 whitespace-normal px-4 py-3 font-semibold" onClick={onSpeakToAdmissions}>
                Speak to Our Admissions Team
              </Button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
