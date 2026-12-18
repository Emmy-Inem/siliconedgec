import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, BrainCircuit, Check, Clock, Cloud, Flag, ShieldCheck, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocalizedPrice } from "@/hooks/useLocalizedPrice";
import { getCompareAtPrice } from "@/lib/course-pricing";
import {
  PROGRAM_ORDER, PROGRAMS, formatProgrammeLength, groupRoadmapByMonth, roadmapMonthCount,
  type ProgramKey, type RoadmapCourse,
} from "@/lib/career-roadmap";

export const PROGRAM_ICON: Record<ProgramKey, LucideIcon> = { ai: BrainCircuit, cloud: Cloud, cybersecurity: ShieldCheck };

const monthLabels = (count: number) => (count === 2 ? ["Foundations", "Apply"] : ["Foundations", "Build", "Apply"]);

/* ───────────────────────── hero illustration ───────────────────────── */

export function HeroRoadmapIllustration({ program }: { program: ProgramKey | null }) {
  const reduce = useReducedMotion();
  const Icon = program ? PROGRAM_ICON[program] : Flag;
  const monthCount = program ? PROGRAMS[program].monthTitles.length : 3;
  return (
    <div aria-hidden="true" className="relative mx-auto w-full max-w-md select-none">
      <div className="absolute -inset-6 rounded-[2rem] bg-[radial-gradient(ellipse_at_center,hsl(var(--primary)/0.14),transparent_70%)]" />
      <div className="relative rounded-3xl border border-border/70 bg-card/90 p-6 shadow-xl backdrop-blur-sm sm:p-8">
        <div className="mb-6 flex items-center gap-3">
          <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" /></span>
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">90-day roadmap</p>
            <p className="font-heading text-lg font-bold text-foreground">{program ? PROGRAMS[program].label : "Your next career move"}</p>
          </div>
        </div>
        <ol className="relative space-y-5 pl-8">
          <span className="absolute left-[11px] top-2 bottom-2 w-px bg-gradient-to-b from-primary via-primary/50 to-gold" />
          {monthLabels(monthCount).map((label, i) => { const m = i + 1; return (
            <motion.li key={m} className="relative"
              initial={reduce ? false : { opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }}
              transition={{ delay: reduce ? 0 : 0.15 + i * 0.12, duration: 0.35 }}>
              <span className={cn(
                "absolute -left-8 top-0.5 flex h-6 w-6 items-center justify-center rounded-full border-2 bg-card text-[10px] font-bold",
                m === monthCount ? "border-gold text-foreground" : "border-primary text-primary",
              )}>{m}</span>
              <p className="text-sm font-semibold text-foreground">Month {m}</p>
              <p className="text-xs text-muted-foreground">{label}</p>
            </motion.li>
          ); })}
        </ol>
      </div>
    </div>
  );
}

/* ───────────────────────── programme cards ───────────────────────── */

function CourseFacts({ course, compact }: { course?: RoadmapCourse; compact?: boolean }) {
  const { format } = useLocalizedPrice();
  if (!course) return null;
  const length = formatProgrammeLength(course.duration_weeks);
  const compareAt = getCompareAtPrice(course);
  return (
    <dl className={cn("flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm", compact && "text-xs")}>
      {length && (
        <div className="flex items-center gap-1.5 text-muted-foreground">
          <dt className="sr-only">Programme length</dt>
          <Clock className="h-3.5 w-3.5" aria-hidden="true" /><dd>{length}</dd>
        </div>
      )}
      {course.price != null && course.price > 0 && (
        <div className="flex items-baseline gap-1.5">
          <dt className="sr-only">Course fee</dt>
          <dd className="font-semibold text-foreground">{format(course.price)}</dd>
          {compareAt && <dd className="text-xs text-muted-foreground line-through">{format(compareAt)}</dd>}
        </div>
      )}
    </dl>
  );
}

export function ProgramCards({ courses, selected, loading, onSelect }: {
  courses: Partial<Record<ProgramKey, RoadmapCourse>>;
  selected: ProgramKey | null;
  loading: boolean;
  onSelect: (k: ProgramKey, opts?: { scroll?: boolean }) => void;
}) {
  const move = (from: ProgramKey, dir: 1 | -1) => {
    const i = PROGRAM_ORDER.indexOf(from);
    const next = PROGRAM_ORDER[(i + dir + PROGRAM_ORDER.length) % PROGRAM_ORDER.length];
    // Arrow keys move the choice without pulling keyboard users away from the cards.
    onSelect(next, { scroll: false });
    document.getElementById(`program-${next}`)?.focus();
  };
  return (
    <div role="radiogroup" aria-label="Choose a programme" className="grid gap-4 md:grid-cols-3">
      {PROGRAM_ORDER.map((k) => {
        const p = PROGRAMS[k];
        const c = courses[k];
        const Icon = PROGRAM_ICON[k];
        const active = selected === k;
        return (
          <button key={k} id={`program-${k}`} type="button" role="radio" aria-checked={active}
            tabIndex={active || (!selected && k === PROGRAM_ORDER[0]) ? 0 : -1}
            onClick={() => onSelect(k)}
            onKeyDown={(e) => {
              if (e.key === "ArrowRight" || e.key === "ArrowDown") { e.preventDefault(); move(k, 1); }
              if (e.key === "ArrowLeft" || e.key === "ArrowUp") { e.preventDefault(); move(k, -1); }
            }}
            className={cn(
              "group relative flex h-full flex-col overflow-hidden rounded-2xl border bg-card text-left transition-all duration-200",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
              active ? "border-primary shadow-lg ring-2 ring-primary/25" : "border-border hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md",
            )}>
            <div className="relative aspect-[16/9] w-full overflow-hidden bg-gradient-to-br from-primary/15 via-accent/10 to-gold/10">
              {c?.thumbnail_url ? (
                <img src={c.thumbnail_url} alt="" loading="lazy" decoding="async"
                  className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]" />
              ) : (
                <div className="flex h-full items-center justify-center"><Icon className="h-10 w-10 text-primary/60" /></div>
              )}
              {/* Selection status, not a decorative icon tile: grid centring keeps the global icon-tile reset off it. */}
              <span aria-hidden="true" className={cn(
                "absolute right-3 top-3 grid h-7 w-7 place-content-center rounded-full border-2 transition-colors",
                active ? "border-primary bg-primary text-primary-foreground" : "border-white/80 bg-black/20",
              )}>{active && <Check className="h-4 w-4" />}</span>
            </div>
            <div className="flex flex-1 flex-col gap-3 p-5">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-primary">
                <Icon className="h-4 w-4" />{p.label}
              </p>
              <h3 className="font-heading text-lg font-bold leading-snug text-foreground">
                {c?.title ?? (loading ? <span className="inline-block h-5 w-3/4 animate-pulse rounded bg-muted" /> : p.fallbackTitle)}
              </h3>
              <p className="line-clamp-3 text-sm leading-relaxed text-muted-foreground">{c?.description || p.fallbackDescription}</p>
              <div className="mt-auto pt-1"><CourseFacts course={c} compact /></div>
              <span className={cn(
                "mt-2 flex min-h-11 items-center justify-between gap-3 rounded-lg border px-4 py-2 text-sm font-semibold transition-colors",
                active ? "border-primary bg-primary text-primary-foreground" : "border-primary/30 text-primary group-hover:bg-primary group-hover:text-primary-foreground group-focus-visible:bg-primary group-focus-visible:text-primary-foreground",
              )}>
                {active ? "View selected roadmap" : "Explore this roadmap"}
                <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0 transition-transform motion-safe:group-hover:translate-x-1 motion-safe:group-focus-visible:translate-x-1" />
              </span>
            </div>
          </button>
        );
      })}
    </div>
  );
}

/* ───────────────────────── roadmap timeline ───────────────────────── */

export function RoadmapTimeline({ program, course, loading }: { program: ProgramKey; course?: RoadmapCourse; loading: boolean }) {
  const reduce = useReducedMotion();
  const monthCount = course?.duration_weeks ? roadmapMonthCount(course.duration_weeks) : PROGRAMS[program].monthTitles.length;
  const months = groupRoadmapByMonth(course?.modules ?? [], PROGRAMS[program].monthTitles, 3, monthCount);
  return (
    <div>
      <ol className={cn("relative grid gap-5", monthCount === 2 ? "lg:grid-cols-2" : "lg:grid-cols-3")}>
        <span aria-hidden="true" className="absolute left-5 top-6 bottom-6 w-px bg-gradient-to-b from-primary via-primary/40 to-gold lg:left-6 lg:right-6 lg:top-5 lg:bottom-auto lg:h-px lg:w-auto lg:bg-gradient-to-r" />
        {months.map((m, i) => (
          <motion.li key={`${program}-${m.month}`}
            initial={reduce ? false : { opacity: 0, y: 12 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true, margin: "-40px" }}
            transition={{ delay: reduce ? 0 : i * 0.08, duration: 0.35 }}
            className="relative pl-14 lg:pl-0 lg:pt-14">
            <span aria-hidden="true" className={cn(
              "absolute left-0 top-0 flex h-10 w-10 items-center justify-center rounded-full border-2 bg-background font-heading text-sm font-bold lg:left-1",
              m.month === 3 ? "border-gold text-foreground" : "border-primary text-primary",
            )}>{m.month}</span>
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
                          <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" /><span>{l}</span>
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
      <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-dashed border-primary/30 bg-primary/[0.04] p-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="max-w-2xl text-sm leading-relaxed text-foreground">
          Discover the complete {course?.duration_weeks ? `${course.duration_weeks}-week` : "programme"} learning journey, including the skills you'll develop, practical projects and professional training opportunities.
        </p>
        <CourseFacts course={course} />
      </div>
    </div>
  );
}
