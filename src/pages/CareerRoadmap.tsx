import { useEffect, useMemo, useRef, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Award, Hammer, ListChecks, Quote, Users } from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { SEO } from "@/components/SEO";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { siteUrl } from "@/lib/site-url";
import { normalizeTestimonials } from "@/lib/testimonials";
import { useCareerRoadmaps } from "@/hooks/useCareerRoadmaps";
import { HeroRoadmapIllustration, PROGRAM_ICON, ProgramCards, RoadmapTimeline } from "@/components/career-roadmap/RoadmapSections";
import { RoadmapLeadForm } from "@/components/career-roadmap/RoadmapLeadForm";
import { RoadmapInstructors } from "@/components/career-roadmap/RoadmapInstructors";
import { GENERAL_HEADLINE, PROGRAMS, isProgramKey, journeyTitle, roadmapEventOnce, type ProgramKey } from "@/lib/career-roadmap";

// Drawn from how every programme already runs (see course FAQs); no invented statistics.
const TRUST = [
  { Icon: Users, label: "Live, instructor-led training" },
  { Icon: Hammer, label: "Hands-on practical projects" },
  { Icon: ListChecks, label: "Structured month-by-month learning" },
  { Icon: Award, label: "Certificate on completion" },
];

export default function CareerRoadmap() {
  const { program: param } = useParams<{ program?: string }>();
  const routeProgram = isProgramKey(param) ? param : null;
  const [selected, setSelected] = useState<ProgramKey | null>(routeProgram);
  const reduce = useReducedMotion();
  const { data: courses = {}, isLoading, isError } = useCareerRoadmaps();
  const roadmapRef = useRef<HTMLElement>(null);
  const scrollAfterSelect = useRef(false);

  // A clicked card reveals its roadmap; scroll once the section has rendered for that programme.
  useEffect(() => {
    if (!scrollAfterSelect.current || !selected) return;
    scrollAfterSelect.current = false;
    roadmapRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }, [selected, reduce]);

  // A different course-specific URL (e.g. a new ad link in the same tab) re-selects its programme.
  useEffect(() => { if (routeProgram) setSelected(routeProgram); }, [routeProgram]);

  useEffect(() => {
    roadmapEventOnce(`view:${param ?? "general"}`, "career_roadmap_view", { program: routeProgram ?? "general" });
  }, [param, routeProgram]);

  // Same query and cache as the homepage: only genuine testimonials from the database are shown.
  const { data: dbTestimonials } = useQuery({
    queryKey: ["home-testimonials"],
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

  const program = selected ? PROGRAMS[selected] : null;
  const course = selected ? courses[selected] : undefined;
  const headline = routeProgram && program ? program.headline : GENERAL_HEADLINE;
  const courseUnavailable = !!selected && !isLoading && !course;

  const choose = (k: ProgramKey, { scroll = true } = {}) => {
    if (k !== selected) roadmapEventOnce(`select:${k}`, "course_selected", { program: k, course_id: courses[k]?.id });
    if (k === selected) {
      if (scroll) roadmapRef.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      return;
    }
    scrollAfterSelect.current = scroll;
    setSelected(k);
  };

  const discover = () => {
    const target = selected ? roadmapRef.current : document.getElementById("choose-programme");
    target?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };

  const seoTitle = program && routeProgram
    ? `${program.label} ${journeyTitle(program.journey)} Career Roadmap | Silicon Edge Consulting`
    : "90-Day Career Roadmaps | Silicon Edge Consulting";

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title={seoTitle}
        description="Preview the skills, practical projects and learning milestones in our instructor-led AI, Cloud Engineering and Cybersecurity programmes."
        canonical={siteUrl(routeProgram ? `/career-roadmap/${routeProgram}` : "/career-roadmap")}
      />
      <Header />

      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border/40 pt-28 pb-16 md:pt-36 md:pb-24">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,hsl(var(--primary)/0.07),transparent_60%)]" />
        <div className="container relative mx-auto grid items-center gap-12 px-4 lg:grid-cols-12">
          <motion.div className="lg:col-span-7"
            initial={reduce ? false : { opacity: 0, y: 18 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.45 }}>
            <p className="mb-5 text-xs font-semibold uppercase tracking-[0.18em] text-primary">{routeProgram && program ? (program.journey === "8-week" ? "8-week professional programme" : "12-week professional programme") : "Professional training programmes"}</p>
            <h1 className="font-heading text-4xl font-bold leading-[1.08] tracking-tight text-foreground sm:text-5xl lg:text-[3.6rem]">
              {headline}
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-muted-foreground md:text-lg">
              Discover the skills, practical projects and learning milestones that could shape your next career move. Explore our structured {routeProgram && program ? (program.journey === "8-week" ? "8-week " : "12-week ") : ""}technology training programmes and find the right path for your ambitions.
            </p>
            <Button size="lg" onClick={discover} className="mt-8 h-14 gap-2 px-7 text-base font-semibold shadow-lg">
              Discover My {journeyTitle(routeProgram && program ? program.journey : undefined)} Roadmap <ArrowRight className="h-5 w-5" />
            </Button>
            <ul className="mt-9 grid max-w-xl grid-cols-1 gap-3 border-t border-border/50 pt-7 sm:grid-cols-2">
              {TRUST.map(({ Icon, label }) => (
                <li key={label} className="flex items-center gap-2.5 text-sm text-foreground">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary"><Icon className="h-4 w-4" /></span>
                  {label}
                </li>
              ))}
            </ul>
          </motion.div>
          <div className="lg:col-span-5"><HeroRoadmapIllustration program={selected} /></div>
        </div>
      </section>

      {/* Programme selection */}
      <section id="choose-programme" className="scroll-mt-24 py-14 md:py-20">
        <div className="container mx-auto px-4">
          <div className="mb-8 max-w-2xl">
            <h2 className="font-heading text-2xl font-bold text-foreground md:text-3xl">Choose your programme</h2>
            <p className="mt-2 text-muted-foreground">Click or tap a course below to reveal your learning roadmap. You can switch at any time.</p>
            <div className="mt-4 flex items-start gap-3 rounded-xl border border-border bg-muted/40 p-4">
              <ArrowRight aria-hidden="true" className="mt-0.5 h-5 w-5 shrink-0 rotate-90 text-foreground" />
              <p className="text-sm text-foreground" role="status" aria-live="polite">
                {selected
                  ? `${PROGRAMS[selected].label} selected. Explore another course below or click your selected card to return to its roadmap.`
                  : "Start here: choose a course and select Explore this roadmap to see what you will learn."}
              </p>
            </div>
          </div>
          <ProgramCards courses={courses} selected={selected} loading={isLoading} onSelect={choose} />
          {isError && (
            <p role="alert" className="mt-4 text-sm text-destructive">We couldn't load the latest programme details. Please refresh the page.</p>
          )}
        </div>
      </section>

      {program && selected && (
        <>
          {/* Roadmap preview */}
          <section ref={roadmapRef} id="roadmap" aria-labelledby="roadmap-heading" className="scroll-mt-24 border-y border-border/40 bg-muted/30 py-14 md:py-20">
            <div className="container mx-auto px-4">
              <div className="mb-10 flex items-center gap-3">
                {(() => { const Icon = PROGRAM_ICON[selected]; return <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10 text-primary"><Icon className="h-5 w-5" /></span>; })()}
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Roadmap preview</p>
                  <h2 id="roadmap-heading" className="font-heading text-2xl font-bold text-foreground md:text-3xl">
                    {course?.title ?? program.fallbackTitle}
                  </h2>
                </div>
              </div>
              <RoadmapTimeline program={selected} course={course} loading={isLoading} />
              <div className="mt-10 rounded-2xl border border-border bg-card p-5 sm:p-7" aria-labelledby="next-steps-heading">
                <h3 id="next-steps-heading" className="font-heading text-xl font-bold text-foreground">Your next steps</h3>
                <p className="mt-2 text-sm text-muted-foreground">You chose {program.label}. Here is how to move forward.</p>
                <ol className="mt-6 grid gap-5 md:grid-cols-3">
                  {[
                    { title: "Explore the course", detail: "Review the full curriculum, instructor and available payment options." },
                    { title: "Register your interest", detail: "Share your details below so our team can help you decide. No payment is taken." },
                    { title: "Enrol when you are ready", detail: "Continue to checkout from the course page. Course access is separate from registering your interest." },
                  ].map((step, index) => (
                    <li key={step.title} className="flex items-start gap-3">
                      <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-border bg-muted text-sm font-semibold text-foreground">{index + 1}</span>
                      <div>
                        <p className="font-semibold text-foreground">{step.title}</p>
                        <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.detail}</p>
                      </div>
                    </li>
                  ))}
                </ol>
                <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                  <Button onClick={() => {
                    document.getElementById("roadmap-form")?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
                    document.getElementById("rm-name")?.focus({ preventScroll: true });
                  }} className="min-h-12 gap-2">
                    Register interest in {program.label} <ArrowRight aria-hidden="true" className="h-4 w-4 shrink-0" />
                  </Button>
                  {course && (
                    <Button asChild variant="outline" className="min-h-12">
                      <Link to={`/courses/${course.slug}`}>Explore {program.label} course</Link>
                    </Button>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* Lead capture */}
          <section id="roadmap-form" className="scroll-mt-24 py-14 md:py-20">
            <div className="container mx-auto grid gap-10 px-4 lg:grid-cols-12 lg:gap-14">
              <div className="lg:col-span-5">
                <h2 className="font-heading text-3xl font-bold leading-tight text-foreground md:text-4xl">
                  Register your interest in {program.label}
                </h2>
                <p className="mt-4 text-base leading-relaxed text-muted-foreground">
                  Share your details so our team can help with your course choice. After submitting, you will continue to the course page to explore the full curriculum and payment options. This does not enrol you or unlock course content.
                </p>
                <div className="mt-6 rounded-2xl border border-border bg-card p-4">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">Selected programme</p>
                  <p className="mt-1 font-heading font-bold text-foreground">{course?.title ?? program.fallbackTitle}</p>
                  <a href="#choose-programme" className="mt-1 inline-block text-sm font-medium text-primary hover:underline">Change programme</a>
                </div>
              </div>
              <div className="lg:col-span-7">
                <div className="rounded-3xl border border-border bg-card p-6 shadow-xl sm:p-8">
                  <RoadmapLeadForm program={program} course={course} courseUnavailable={courseUnavailable} />
                </div>
              </div>
            </div>
          </section>
        </>
      )}

      <RoadmapInstructors />

      {testimonials.length > 0 && (
        <section className="border-t border-border/40 py-14 md:py-20">
          <div className="container mx-auto px-4">
            <h2 className="mb-8 font-heading text-2xl font-bold text-foreground md:text-3xl">What our students say</h2>
            <div className="grid gap-5 md:grid-cols-3">
              {testimonials.map((t) => (
                <figure key={t.id} className="flex h-full flex-col rounded-2xl border border-border bg-card p-6">
                  <Quote className="h-6 w-6 text-primary/50" aria-hidden="true" />
                  <blockquote className="mt-3 line-clamp-6 flex-1 text-sm leading-relaxed text-foreground">{t.quote}</blockquote>
                  <figcaption className="mt-5 flex items-center gap-3">
                    {t.avatar_url && <img src={t.avatar_url} alt="" loading="lazy" className="h-10 w-10 rounded-full object-cover" />}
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

      <Footer />
    </div>
  );
}
