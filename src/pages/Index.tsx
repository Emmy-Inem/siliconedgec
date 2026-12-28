import { useState, useEffect, useMemo, useRef } from "react";
import { motion, useScroll, useTransform, useInView, useMotionValue, useSpring, useReducedMotion, AnimatePresence } from "framer-motion";
import { ArrowRight, BookOpen, BadgeCheck, BriefcaseBusiness, ChevronRight, ChevronLeft, Star, ShieldCheck, GraduationCap, CheckCircle2, Zap, Clock4, Rocket, Trophy, Lock, PlayCircle, Play, ArrowUpRight, Users, Globe2, MessagesSquare, Quote, Target, Handshake, PartyPopper } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { CourseCard } from "@/components/CourseCard";
import { WhatsAppFAB } from "@/components/WhatsAppFAB";
import { useCourses } from "@/hooks/useCourses";
import { useHomeContent } from "@/hooks/useHomeContent";
import { useAuth } from "@/contexts/AuthContext";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { getWhatsAppCommunityUrl } from "@/lib/whatsapp";
import { AUTHORITATIVE_STUDENT_TESTIMONIALS, normalizeTestimonials, syncAuthoritativeTestimonials } from "@/lib/testimonials";
import { resolveMediaUrl } from "@/lib/media-url";
import instructor1 from "@/assets/stock/instructor-1.jpg";
import instructor2 from "@/assets/stock/instructor-2.jpg";
import instructor3 from "@/assets/stock/instructor-3.jpg";
import instructor4 from "@/assets/stock/instructor-4.jpg";
import mentorStock from "@/assets/stock/mentor.jpg";
import testimonial1 from "@/assets/stock/testimonial-1.jpg";
import testimonial2 from "@/assets/stock/testimonial-2.jpg";
import testimonial3 from "@/assets/stock/testimonial-3.jpg";
import testimonial4 from "@/assets/stock/testimonial-4.jpg";
import testimonial5 from "@/assets/stock/testimonial-5.jpg";
import testimonial6 from "@/assets/stock/testimonial-6.jpg";
import { useTypewriter, CountUp, MagneticButton, staggerContainer, staggerItem, sectionReveal } from "@/components/home/HomeMotionHelpers";
import { FloatingTechLogos } from "@/components/home/FloatingTechLogos";
import { HomeTestimonialsSection } from "@/components/home/HomeTestimonialsSection";
import { AlumniMarquee } from "@/components/home/AlumniMarquee";
import { TiltCollage } from "@/components/home/TiltCollage";
import { CareerPathDiagnostic } from "@/components/home/CareerPathDiagnostic";
import { GraduateOutcomes } from "@/components/home/GraduateOutcomes";
import { SEO } from "@/components/SEO";

/* ----------------------------- bento tiles ----------------------------- */

function ChatBubbleTile() {
  const messages = [
    { text: "Today: deploy a fault-tolerant VPC across 3 AZs on AWS.", side: "left" as const },
    { text: "Should the NAT gateway be per-AZ or shared?", side: "right" as const },
    { text: "Per-AZ. Shared NAT adds a single point of failure and cross-AZ data costs.", side: "left" as const },
    { text: "Got it. Pushing my Terraform module now.", side: "right" as const },
    { text: "Nice. I’ll review the IAM least-privilege policies live in five minutes.", side: "left" as const },
  ];
  const [i, setI] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setI((v) => (v + 1) % messages.length), 3200);
    return () => clearInterval(t);
  }, []);

  const active = messages[i];

  return (
    <div className="mt-5 min-h-[180px] rounded-[1.75rem] border border-border/50 bg-background/80 p-4 sm:p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="relative flex h-2.5 w-2.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-gold/60 opacity-80" />
            <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-gold" />
          </span>
          <span className="text-[11px] font-medium uppercase tracking-[0.24em] text-muted-foreground">Live mentor feedback</span>
        </div>
        <div className="flex gap-1.5">
          {messages.map((_, idx) => (
            <span
              key={idx}
              className={`h-1.5 rounded-full transition-all duration-500 ${idx === i ? "w-6 bg-primary" : "w-1.5 bg-border"}`}
            />
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={`${active.text}-${i}`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.35, ease: "easeOut" }}
          className={`max-w-[88%] px-4 py-3 text-sm leading-relaxed shadow-sm ${
            active.side === "left"
              ? "rounded-3xl rounded-bl-md bg-muted text-foreground"
              : "ml-auto rounded-3xl rounded-br-md bg-primary text-primary-foreground"
          }`}
        >
          {active.text}
        </motion.div>
      </AnimatePresence>

      <div className="mt-4 grid grid-cols-2 gap-2 text-[11px] text-muted-foreground sm:max-w-[18rem]">
        <div className="rounded-2xl border border-border/50 bg-card px-3 py-2">Terraform review</div>
        <div className="rounded-2xl border border-border/50 bg-card px-3 py-2">Career feedback</div>
      </div>
    </div>
  );
}

function RadialProgressTile({ value = 92 }: { value?: number }) {
  const ref = useRef<SVGSVGElement>(null);
  const inView = useInView(ref, { once: true });
  const [v, setV] = useState(0);
  useEffect(() => { if (inView) setV(value); }, [inView, value]);
  const C = 2 * Math.PI * 42;
  return (
    <div className="relative mt-4 flex items-center justify-center">
      <svg ref={ref} viewBox="0 0 100 100" className="w-32 h-32 -rotate-90">
        <circle cx="50" cy="50" r="42" stroke="hsl(var(--muted))" strokeWidth="8" fill="none" />
        <motion.circle
          cx="50" cy="50" r="42" stroke="hsl(var(--primary))" strokeWidth="8" fill="none"
          strokeLinecap="round" strokeDasharray={C}
          initial={{ strokeDashoffset: C }}
          animate={{ strokeDashoffset: C - (C * v) / 100 }}
          transition={{ duration: 1.6, ease: "easeOut" }}
        />
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="font-heading text-2xl font-bold text-gradient"><CountUp target={v} duration={1.6} suffix="%" /></span>
      </div>
    </div>
  );
}

function SkillChipsTile() {
  const skills = ["AWS", "Python", "Kubernetes", "React", "TensorFlow", "Docker", "Terraform", "TypeScript"];
  return (
    <div className="flex flex-wrap gap-1.5 mt-4">
      {skills.map((s, i) => (
        <motion.span
          key={s}
          initial={{ opacity: 0, scale: 0.8 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true }}
          transition={{ delay: i * 0.05, type: "spring" }}
          className="text-[11px] font-medium px-2.5 py-1 rounded-full bg-muted text-muted-foreground border border-border"
        >
          {s}
        </motion.span>
      ))}
    </div>
  );
}

function AvatarStackTile({ avatars }: { avatars: string[] }) {
  return (
    <div className="flex items-center mt-5">
      {avatars.slice(0, 5).map((a, i) => (
        <motion.img
          key={i}
          src={resolveMediaUrl(a) ?? a}
          alt="Student avatar"
          loading="lazy"
          decoding="async"
          initial={{ x: -10, opacity: 0 }}
          whileInView={{ x: 0, opacity: 1 }}
          viewport={{ once: true }}
          transition={{ delay: i * 0.08 }}
          className="w-9 h-9 rounded-full ring-2 ring-card object-cover"
          style={{ marginLeft: i === 0 ? 0 : -10 }}
        />
      ))}
    </div>
  );
}

/* ----------------------------- defaults ----------------------------- */

const fallbackInstructorImages = [instructor1, instructor2, instructor3, instructor4];



type FallbackTestimonial = { id: string; name: string; role: string; quote: string; avatar_url: string | null; rating: number };
/* No invented testimonials - only real entries from the database are shown. */
const fallbackTestimonials: FallbackTestimonial[] = AUTHORITATIVE_STUDENT_TESTIMONIALS;

/* ----------------------------- main ----------------------------- */

export default function Index() {
  const { data: home } = useHomeContent();
  const { user, isAdmin } = useAuth();
  const reduce = useReducedMotion();
  const { data: settings } = useSiteSettings();
  const communityUrl = getWhatsAppCommunityUrl(settings);

  const { data: dbInstructors } = useQuery({
    queryKey: ["home-instructors"],
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    queryFn: async () => {
      const { data } = await supabase
        .from("instructors")
        .select("id, name, role, avatar_url, rating, students_count, courses_count")
        .order("created_at", { ascending: true })
        .limit(8);
      return data ?? [];
    },
  });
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
  const { data: stats } = useQuery({
    queryKey: ["home-stats"],
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    queryFn: async () => {
      const [students, courses, instructors] = await Promise.all([
        supabase.rpc("get_profiles_count"),
        supabase.from("courses").select("id", { count: "exact", head: true }),
        supabase.from("instructors").select("id", { count: "exact", head: true }),
      ]);
      return {
        students: (students.data as number | null) ?? 0,
        courses: courses.count ?? 0,
        instructors: instructors.count ?? 0,
        countries: 0,
      };
    },
  });

  /* admin overrides take precedence; otherwise live counts */
  const parseOverride = (v?: string) => {
    if (!v) return null;
    const n = parseInt(v.replace(/[^0-9]/g, ""), 10);
    return Number.isFinite(n) && n > 0 ? n : null;
  };
  const displayStats = {
    students: parseOverride(home?.stat_students) ?? stats?.students ?? 0,
    courses: parseOverride(home?.stat_courses) ?? stats?.courses ?? 0,
    instructors: parseOverride(home?.stat_instructors) ?? stats?.instructors ?? 0,
    countries: parseOverride(home?.stat_countries) ?? stats?.countries ?? 0,
  };

  /* Only real instructors from the database - no invented profiles or ratings. */
  const baseInstructors = (dbInstructors ?? []).map((i, idx) => ({
    id: i.id,
    name: i.name,
    role: i.role ?? "Instructor",
    rating: i.rating != null ? Number(i.rating) : null,
    students: i.students_count ?? 0,
    courses: i.courses_count ?? 0,
    image: resolveMediaUrl(i.avatar_url) || fallbackInstructorImages[idx % fallbackInstructorImages.length],
  }));


  /* admin can override the 4 hero collage images by URL */
  const heroOverrides = [home?.hero_image_1, home?.hero_image_2, home?.hero_image_3, home?.hero_image_4];
  const instructors = baseInstructors.map((inst, idx) => {
    const override = resolveMediaUrl(heroOverrides[idx]);
    return override ? { ...inst, image: override } : inst;
  });

  const stockAvatars = [testimonial1, testimonial2, testimonial3, testimonial4, testimonial5, testimonial6];
  useEffect(() => { if (isAdmin) void syncAuthoritativeTestimonials(); }, [isAdmin]); const normalizedDbTestimonials = normalizeTestimonials(dbTestimonials, true); const testimonials = (normalizedDbTestimonials && normalizedDbTestimonials.length > 0)
    ? normalizedDbTestimonials.map((t, i) => ({
        id: t.id,
        name: t.name,
        role: t.role ?? "Student",
        quote: t.quote,
        // Always have a display picture - fall back to a stock headshot if none set.
        avatar_url: t.avatar_url && t.avatar_url.trim().length > 0
          ? t.avatar_url
          : (stockAvatars[i % stockAvatars.length] as string),
        rating: t.rating ?? 5,
      }))
    : fallbackTestimonials;

  const typewriterWords = home?.typewriter_words ?? [
    "Cloud Engineering", "Generative AI & LLM", "Cybersecurity",
    "Data Engineering", "Software Engineering",
  ];
  const typedText = useTypewriter(typewriterWords);

  const [activeCategory, setActiveCategory] = useState("All Categories");
  const scrollRef = useRef<HTMLDivElement>(null);
  const heroRef = useRef<HTMLDivElement>(null);
  const { data: courses = [], isLoading: coursesLoading, isError: coursesError } = useCourses();

  /* page scroll progress */
  const { scrollYProgress: pageProgress } = useScroll();
  const progressX = useTransform(pageProgress, [0, 1], ["0%", "100%"]);

  /* hero parallax - subtle enough to avoid jitter */
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ["start start", "end start"] });
  const heroY = useTransform(scrollYProgress, [0, 1], [0, 22]);
  const heroOpacity = useTransform(scrollYProgress, [0, 0.8], [1, 0.92]);

  /* timeline scroll */
  const timelineRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress: timelineProgress } = useScroll({ target: timelineRef, offset: ["start 80%", "end 20%"] });
  const lineScale = useSpring(timelineProgress, { stiffness: 80, damping: 20 });

  const categories = useMemo(() => {
    const unique = Array.from(new Set(courses.map((c) => c.category))).sort();
    return ["All Categories", ...unique];
  }, [courses]);
  const filteredCourses = activeCategory === "All Categories" ? courses : courses.filter((c) => c.category === activeCategory);

  const scrollCourses = (dir: "left" | "right") => {
    if (scrollRef.current) {
      const amount = 340;
      scrollRef.current.scrollBy({ left: dir === "left" ? -amount : amount, behavior: "smooth" });
    }
  };

  /* Always start a freshly filtered rail from its first card */
  useEffect(() => {
    scrollRef.current?.scrollTo({ left: 0, behavior: "auto" });
  }, [activeCategory]);

  const heroAvatars = (instructors.length > 0 ? instructors.map((i) => i.image) : fallbackInstructorImages).slice(0, 5);

  return (
    <div className="min-h-screen">
      <SEO
        title="Job-Ready AI, Cloud & DevOps Training | Silicon Edge Consulting"
        description="Instructor-led live training and hands-on projects in Cloud, DevOps, AI, and Cybersecurity. Built for tech career transitions."
        canonical="https://siliconedgec.com/"
      />
      <Header />

      {/* page scroll progress bar */}
      <motion.div
        className="fixed top-0 left-0 right-0 h-[2px] origin-left z-[60] bg-primary"
        style={{ scaleX: pageProgress }}
      />

      {/* ───────────────── HERO (light, premium) ───────────────── */}
      <section ref={heroRef} className="relative overflow-hidden bg-background">
        {/* soft purple hue background - top-only, very subtle */}
        <div className="absolute inset-0 bg-background" />
        {/* faint dot grid */}
        <div
          className="absolute inset-0 opacity-[0.25]"
          style={{
            backgroundImage: "radial-gradient(hsl(var(--muted-foreground) / 0.14) 1px, transparent 1px)",
            backgroundSize: "22px 22px",
            maskImage: "radial-gradient(ellipse at center, black 50%, transparent 85%)",
            WebkitMaskImage: "radial-gradient(ellipse at center, black 50%, transparent 85%)",
          }}
        />

        {/* floating tech logos behind the headline */}
        <FloatingTechLogos />

        <motion.div
          style={{ y: heroY, opacity: heroOpacity }}
          className="container mx-auto px-5 sm:px-6 pt-28 pb-16 sm:pt-32 sm:pb-20 md:pt-40 md:pb-32 relative"
        >
          <div className="max-w-3xl mx-auto text-center relative z-10">
            {/* eyebrow pill */}
            <motion.p
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 }}
              className="text-xs font-semibold uppercase tracking-[0.18em] text-primary mb-6"
            >
              {home?.hero_eyebrow ?? "Live, instructor-led tech training"}
            </motion.p>


            {/* center brand mark - favicon */}
            <motion.div
              initial={{ opacity: 0, scale: 0.7 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: 0.2, type: "spring", stiffness: 90, damping: 14 }}
              className="mx-auto mb-6 w-14 h-14 rounded-2xl bg-card border border-border shadow-sm flex items-center justify-center"
            >
              <img src="/favicon.png" alt="Silicon Edge Consulting" className="w-9 h-9 object-contain" />
            </motion.div>

            <h1
              className="font-heading font-bold text-foreground leading-[1.04] tracking-tight mb-5 text-balance"
              style={{ fontSize: "clamp(2rem, 7vw, 4.75rem)" }}
            >
              <motion.span
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 60, damping: 18 }}
                className="block"
              >
                {home?.hero_title_pre ?? "Start Learning"}
              </motion.span>
              <motion.span
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 60, damping: 18, delay: 0.1 }}
                className="block text-gradient"
              >
                {typedText}
                <span className="inline-block w-[6px] h-[0.85em] bg-primary ml-2 align-middle animate-[typewriter-blink_1s_step-end_infinite]" />
              </motion.span>
              <motion.span
                initial={{ opacity: 0, y: 24 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ type: "spring", stiffness: 60, damping: 18, delay: 0.2 }}
                className="block"
              >
                {home?.hero_title_post ?? "Unlock your tech career"}<span className="text-gold">.</span>
              </motion.span>
            </h1>

            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.35 }}
              className="text-muted-foreground text-base md:text-lg max-w-xl mx-auto leading-relaxed mb-7"
            >
              {home?.hero_subtitle ?? "Live online courses. Hands-on projects. Verified certificates. Built by engineers who hire engineers."}
            </motion.p>

            {/* honest social proof pill */}
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.45 }}
              className="inline-flex items-center gap-2 sm:gap-3 px-3 py-1.5 sm:px-4 sm:py-2 rounded-full bg-card border border-border mb-8"
            >
              <div className="flex -space-x-1.5 sm:-space-x-2">
                {heroAvatars.slice(0, 4).map((a, i) => (
                  <img
                    key={i}
                    src={a || fallbackInstructorImages[i % fallbackInstructorImages.length]}
                    alt="Instructor avatar"
                    width={28}
                    height={28}
                    loading="lazy"
                    decoding="async"
                    onError={(e) => {
                      const img = e.currentTarget as HTMLImageElement;
                      const fb = fallbackInstructorImages[i % fallbackInstructorImages.length];
                      if (img.src !== fb) img.src = fb;
                    }}
                    className="w-6 h-6 sm:w-7 sm:h-7 rounded-full ring-2 ring-white object-cover bg-muted"
                  />
                ))}
              </div>
              <span className="text-[11px] sm:text-sm font-medium text-foreground whitespace-nowrap">
                {displayStats.students > 0
                  ? <>Join <span className="text-primary font-bold">{displayStats.students.toLocaleString()}+</span> learners building today</>
                  : <>Join our growing community of learners building today</>}
              </span>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.55, type: "spring" }}
              className="flex flex-wrap gap-3 justify-center"
            >
              <MagneticButton size="lg" asChild className="shimmer-btn text-primary-foreground relative overflow-hidden">
                <Link to="/courses">{home?.hero_cta_primary ?? "Explore Courses"} <ArrowRight className="ml-2 h-4 w-4" /></Link>
              </MagneticButton>
              {!user && (
                <MagneticButton size="lg" variant="outline" asChild className="border-primary/30 text-foreground hover:bg-primary/5 hover:text-primary">
                  <Link to="/sign-up">{home?.hero_cta_secondary ?? "Sign up free"}</Link>
                </MagneticButton>
              )}
            </motion.div>

          </div>

        </motion.div>
      </section>

      {/* ───────────────── ALUMNI MARQUEE ───────────────── */}
      <section className="border-y border-border/40 bg-card/40 backdrop-blur-sm py-7 relative">
        <div className="container mx-auto px-5 sm:px-6">
          <p className="text-center text-[11px] uppercase tracking-[0.25em] text-muted-foreground mb-5">
            {home?.alumni_label ?? "Our alumni now work at"}
          </p>
          <AlumniMarquee />
        </div>
      </section>

      {/* ───────────────── STATS BAND ───────────────── */}
      <section className="py-12 md:py-16 relative">
        <div className="container mx-auto px-5 sm:px-6">
          <motion.div
            variants={staggerContainer}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-60px" }}
            className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-5"
          >
            {[
              { icon: Users, label: "Students worldwide", target: displayStats.students, suffix: "+" },
              { icon: BookOpen, label: "Live courses", target: displayStats.courses, suffix: "" },
              { icon: GraduationCap, label: "Industry mentors", target: displayStats.instructors, suffix: "+" },
              { icon: Globe2, label: "Countries reached", target: displayStats.countries, suffix: "" },
            ].filter((s) => s.target > 0).map((s) => (
              <motion.div
                key={s.label}
                variants={staggerItem}
                whileHover={{ y: -4 }}
                className="glass-card rounded-2xl border border-border/60 p-5 md:p-6 hover:border-primary/30 transition-colors"
              >
                <div className="flex items-center gap-3 mb-2">
                  <div className="w-10 h-10 rounded-2xl bg-muted ring-1 ring-border/60 flex items-center justify-center">
                    <s.icon className="h-4.5 w-4.5 text-foreground" />
                  </div>
                  <span className="text-xs text-muted-foreground">{s.label}</span>
                </div>
                <div className="font-heading text-3xl md:text-4xl font-bold">
                  <CountUp target={s.target} suffix={s.suffix} />
                </div>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>

      {/* ───────────────── BENTO - WHY ───────────────── */}
      <section className="py-20 md:py-24 relative">
        <div className="container mx-auto px-5 sm:px-6">
          <motion.div {...sectionReveal} className="text-center mb-14 max-w-2xl mx-auto">
            <p className="text-primary font-medium text-sm tracking-widest uppercase mb-3">{home?.why_eyebrow ?? "Why Silicon Edge"}</p>
            <h2 className="font-heading text-3xl md:text-5xl font-bold text-balance">
              {home?.why_title ? (
                <span className="text-gradient">{home.why_title}</span>
              ) : (
                <>Built for the way <span className="text-gradient">ambitious people</span> learn<span className="text-gold">.</span></>
              )}
            </h2>
            {home?.why_description && (
              <p className="text-muted-foreground mt-4 text-base leading-relaxed">{home.why_description}</p>
            )}
          </motion.div>

          <motion.div
            variants={staggerContainer}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true, margin: "-60px" }}
            className="grid grid-cols-1 md:grid-cols-6 lg:grid-cols-6 gap-4 md:gap-5 auto-rows-[minmax(180px,auto)]"
          >
            {/* Large - live chat */}
            <motion.div variants={staggerItem} whileHover={{ y: -2, transition: { duration: 0.22, ease: "easeOut" } }} className="md:col-span-4 row-span-2">
              <Link
                to="/cohorts"
                aria-label="Open cohort space"
                className="group block h-full glass-card rounded-3xl border border-border/60 p-7 relative overflow-hidden hover:border-primary/30 transition-all"
              >
                <div className="absolute -top-20 -right-16 w-64 h-64 rounded-full bg-gold/10 blur-3xl" />
                <div className="flex items-center gap-2 mb-3">
                  <div className="w-11 h-11 rounded-2xl bg-muted ring-1 ring-border/60 flex items-center justify-center"><MessagesSquare className="h-5 w-5 text-foreground" /></div>
                  <span className="text-xs uppercase tracking-widest text-muted-foreground">Cohort space</span>
                </div>
                <h3 className="font-heading text-xl md:text-2xl font-semibold mb-1">Live, instructor-led classes, not a pre-recorded slog.</h3>
                <p className="text-sm text-muted-foreground">Ask, build, and ship in real time with mentors who reply in minutes.</p>
                <ChatBubbleTile />
              </Link>
            </motion.div>

            {/* Medium - completion */}
            <motion.div variants={staggerItem} whileHover={{ y: -2, transition: { duration: 0.22, ease: "easeOut" } }} className="md:col-span-2 glass-card rounded-3xl border border-border/60 p-6 relative overflow-hidden hover:border-primary/30 transition-all">
                <div className="flex items-center gap-2 mb-1">
                  <BadgeCheck className="h-4.5 w-4.5 text-foreground" />
                <span className="text-xs uppercase tracking-widest text-muted-foreground">Completion</span>
              </div>
              <h3 className="font-heading font-semibold">Built for completion</h3>
              <RadialProgressTile value={92} />
              <p className="text-xs text-muted-foreground text-center mt-1">of cohort students finish their track</p>
            </motion.div>

            {/* Medium - skills */}
            <motion.div variants={staggerItem} whileHover={{ y: -2, transition: { duration: 0.22, ease: "easeOut" } }} className="md:col-span-2 glass-card rounded-3xl border border-border/60 p-6 hover:border-primary/30 transition-all">
                <div className="flex items-center gap-2 mb-1">
                  <Target className="h-4.5 w-4.5 text-foreground" />
                <span className="text-xs uppercase tracking-widest text-muted-foreground">Hireable</span>
              </div>
              <h3 className="font-heading font-semibold">Skills that get you hired</h3>
              <SkillChipsTile />
            </motion.div>

            {/* Medium - community */}
            <motion.div variants={staggerItem} whileHover={{ y: -2, transition: { duration: 0.22, ease: "easeOut" } }} className="md:col-span-2 glass-card rounded-3xl border border-border/60 p-6 hover:border-primary/30 transition-all">
                <div className="flex items-center gap-2 mb-1">
                  <Handshake className="h-4.5 w-4.5 text-foreground" />
                <span className="text-xs uppercase tracking-widest text-muted-foreground">Community</span>
              </div>
              <h3 className="font-heading font-semibold">Cohort energy, lifelong network</h3>
              <AvatarStackTile avatars={heroAvatars} />
            </motion.div>

            {/* Small - lifetime */}
            <motion.div variants={staggerItem} whileHover={{ y: -2, transition: { duration: 0.22, ease: "easeOut" } }} className="md:col-span-2">
              <Link
                to={user ? "/dashboard" : "/courses"}
                className="group block h-full glass-card rounded-3xl border border-border/60 p-6 hover:border-primary/30 transition-all"
              >
                <div className="flex items-center gap-2 mb-1">
                  <PlayCircle className="h-4 w-4 text-foreground" />
                  <span className="text-xs uppercase tracking-widest text-muted-foreground">Lifetime</span>
                </div>
                <h3 className="font-heading font-semibold group-hover:text-primary transition-colors">Lifetime access to recordings</h3>
                <p className="text-sm text-muted-foreground mt-2">Replay any class, anytime. Learn the second time even faster.</p>
                <span className="mt-4 inline-flex items-center gap-2 text-xs text-primary font-medium">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-gold opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-gold" />
                  </span>
                  {user ? "Open my recordings" : "Browse courses"}
                  <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-1" />
                </span>
              </Link>
            </motion.div>
          </motion.div>
        </div>
      </section>

      {/* ───────────────── COURSES ───────────────── */}
      <section className="py-20 bg-muted/30">
        <div className="container mx-auto px-5 sm:px-6">
          <motion.div {...sectionReveal}>
            <p className="text-primary font-medium text-sm tracking-widest uppercase mb-3">{home?.categories_eyebrow ?? "Browse Categories"}</p>
            <div className="flex flex-col md:flex-row md:items-end justify-between mb-8 gap-4">
              <div>
                <h2 className="font-heading text-3xl md:text-4xl font-bold mb-2">{home?.categories_title ?? "Courses worth your time"}</h2>
                <p className="text-muted-foreground">{home?.categories_description ?? "New tracks added every month, taught by people who ship."}</p>
              </div>
              <Link to="/courses" className="text-primary font-medium text-sm flex items-center hover:underline hover-scale">View All <ChevronRight className="h-4 w-4 ml-1" /></Link>
            </div>
          </motion.div>

          <div
            className="flex gap-1 overflow-x-auto pb-1 mb-5 scrollbar-hide"
            style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
            role="group"
            aria-label="Filter courses by category"
          >
            {categories.map((cat) => {
              const isActive = activeCategory === cat;
              return (
                <Button
                  key={cat}
                  variant="ghost"
                  aria-pressed={isActive}
                  aria-controls="home-course-results"
                  onClick={() => setActiveCategory(cat)}
                  className={`relative h-auto min-h-10 shrink-0 gap-2 rounded-none bg-transparent px-2 pb-2 pt-2 text-sm font-semibold whitespace-nowrap text-left hover:bg-transparent ${isActive ? "text-primary hover:text-primary" : "text-muted-foreground hover:text-foreground"}`}
                >
                  {isActive && (
                    <motion.span layoutId="cat-underline" className="absolute left-0 right-0 bottom-0 h-[2px] bg-primary" transition={{ duration: reduce ? 0 : 0.22, ease: "easeOut" }} />
                  )}
                  <span>{cat}</span>
                </Button>
              );
            })}
          </div>

          <p role="status" className="mb-4 text-sm text-muted-foreground">
            {coursesLoading ? "Loading courses…" : coursesError ? "Courses could not be loaded." : `${filteredCourses.length} ${filteredCourses.length === 1 ? "course" : "courses"}${activeCategory === "All Categories" ? "" : ` in ${activeCategory}`}`}
          </p>
          <div className="relative group/rail" id="home-course-results" aria-busy={coursesLoading}>
            {filteredCourses.length > 1 && <>
            <Button variant="outline" size="icon" aria-label="Previous courses" title="Previous courses" onClick={() => scrollCourses("left")} className="absolute left-0 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-card shadow-md hover:bg-primary hover:text-primary-foreground transition-all -ml-3 md:opacity-0 md:group-hover/rail:opacity-100 focus-visible:opacity-100">
              <ChevronLeft className="h-5 w-5" />
            </Button>
            <Button variant="outline" size="icon" aria-label="Next courses" title="Next courses" onClick={() => scrollCourses("right")} className="absolute right-0 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-card shadow-md hover:bg-primary hover:text-primary-foreground transition-all -mr-3 md:opacity-0 md:group-hover/rail:opacity-100 focus-visible:opacity-100">
              <ChevronRight className="h-5 w-5" />
            </Button>
            </>}

            <div ref={scrollRef} className="flex gap-6 overflow-x-auto scrollbar-hide pb-4 snap-x snap-mandatory mask-fade-x" style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}>
              <motion.div key={activeCategory} initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.2 }} className="flex w-full gap-6">
              {filteredCourses.map((course, i) => (
                <div key={course.id} className="w-[300px] max-w-full snap-start flex-shrink-0 sm:w-[320px]">
                  <CourseCard course={course} index={i} />
                </div>
              ))}
              {!coursesLoading && !coursesError && filteredCourses.length === 0 && (
                <div className="w-full py-12 text-center text-muted-foreground">
                  <BookOpen className="mx-auto mb-3 h-8 w-8" aria-hidden="true" />
                  <p>No courses available in this category yet.</p>
                  {activeCategory !== "All Categories" && <Button variant="link" onClick={() => setActiveCategory("All Categories")}>All Categories</Button>}
                </div>
              )}
              </motion.div>
            </div>
          </div>
        </div>
      </section>

      {/* ───────────────── HOW IT WORKS - scroll timeline ───────────────── */}
      <section ref={timelineRef} className="py-20 md:py-28 relative overflow-hidden">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,hsl(var(--primary)/0.05),transparent_70%)]" />
        <div className="container mx-auto px-5 sm:px-6 relative">
          <motion.div {...sectionReveal} className="text-center mb-16 max-w-2xl mx-auto">
            <p className="text-primary font-medium text-sm tracking-widest uppercase mb-3">{home?.how_eyebrow ?? "How it works"}</p>
            <h2 className="font-heading text-3xl md:text-5xl font-bold text-balance">
              {home?.how_title ? (
                <span className="text-gradient">{home.how_title}</span>
              ) : (
                <>From <span className="text-gradient">curious</span> to <span className="text-gradient">hired</span><span className="text-gold">.</span></>
              )}
            </h2>
          </motion.div>

          <div className="relative max-w-3xl mx-auto">
            {/* base line */}
            <div className="absolute left-6 md:left-1/2 top-0 bottom-0 w-px bg-border md:-translate-x-1/2" />
            {/* progress line */}
            <motion.div
              style={{ scaleY: lineScale, transformOrigin: "top" }}
              className="absolute left-6 md:left-1/2 top-0 bottom-0 w-px bg-border md:-translate-x-1/2"
            />

            {[
              { n: "01", icon: Star, title: home?.how_step1_title ?? "Apply & enroll",        desc: home?.how_step1_desc ?? "Pick your track. Pay flexibly. Get instant access to your cohort." },
              { n: "02", icon: Clock4,   title: home?.how_step2_title ?? "Learn live, weekly",    desc: home?.how_step2_desc ?? "Real instructor-led classes with Q&A. Recordings keep you on track." },
              { n: "03", icon: Rocket,   title: home?.how_step3_title ?? "Build real projects",   desc: home?.how_step3_desc ?? "Ship portfolio-grade work, reviewed by mentors actively working in tech." },
              { n: "04", icon: Trophy,   title: home?.how_step4_title ?? "Get job-ready",         desc: home?.how_step4_desc ?? "CV reviews, mock interviews, and intros to our hiring partner network." },
            ].map((step, i) => {
              const left = i % 2 === 0;
              return (
                <motion.div
                  key={step.n}
                  initial={{ opacity: 0, x: left ? -40 : 40 }}
                  whileInView={{ opacity: 1, x: 0 }}
                  viewport={{ once: true, margin: "-100px" }}
                  transition={{ duration: 0.42, ease: "easeOut" }}
                  className={`relative grid md:grid-cols-2 gap-6 mb-12 md:mb-16 ${left ? "" : "md:[&>*:first-child]:order-2"}`}
                >
                  {/* node */}
                  <div className="absolute left-6 md:left-1/2 top-6 -translate-x-1/2 w-4 h-4 rounded-full bg-gold ring-4 ring-background z-10" />

                  <div className={`pl-16 md:pl-0 ${left ? "md:text-right md:pr-12" : "md:pl-12"}`}>
                    <span className="font-heading text-5xl md:text-6xl font-bold text-gradient leading-none">{step.n}</span>
                  </div>
                  <div className={`pl-16 md:pl-0 ${left ? "md:pl-12" : "md:text-right md:pr-12"}`}>
                    <div className="mb-3">
                      <span className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Step {step.n}</span>
                    </div>
                    <h3 className="font-heading text-xl md:text-2xl font-semibold mb-2">{step.title}</h3>
                    <p className="text-sm text-muted-foreground leading-relaxed">{step.desc}</p>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </div>
      </section>

      {/* ───────────────── CAREER PATH DIAGNOSTIC ───────────────── */}
      <section className="py-16 md:py-24 bg-muted/15 relative">
        <div className="container mx-auto px-5 sm:px-6">
          <motion.div {...sectionReveal} className="text-center mb-10 max-w-2xl mx-auto">
            <p className="text-primary font-medium text-sm tracking-widest uppercase mb-2">Find Your Direction</p>
            <h2 className="font-heading text-3xl md:text-4xl font-bold text-foreground">
              Not Sure Where to Begin?
            </h2>
            <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
              Take our 30-second skills diagnostic to discover the exact cloud or DevOps roadmap matching your background.
            </p>
          </motion.div>
          <motion.div {...sectionReveal}>
            <CareerPathDiagnostic />
          </motion.div>
        </div>
      </section>

      {/* ───────────────── GRADUATE OUTCOMES & COMPETENCIES ───────────────── */}
      <GraduateOutcomes />

      {/* ───────────────── INSTRUCTORS RAIL ───────────────── */}
      {instructors.length > 0 && (
      <section className="py-20">
        <div className="container mx-auto px-5 sm:px-6">
          <motion.div {...sectionReveal} className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <p className="text-foreground font-semibold text-sm tracking-widest uppercase mb-3">{home?.instructors_eyebrow ?? "Our instructors"}</p>
              <h2 className="font-heading text-3xl md:text-5xl font-bold text-balance max-w-2xl">
                {home?.instructors_title ? (
                  <span className="text-gradient">{home.instructors_title}</span>
                ) : (
                  <>Taught by people <span className="text-gradient">actively working</span> in tech<span className="text-gold">.</span></>
                )}
              </h2>
            </div>
            <Link to="/instructors" className="text-primary font-medium text-sm flex items-center hover:underline">View all instructors <ChevronRight className="h-4 w-4 ml-1" /></Link>
          </motion.div>

          <motion.div
            variants={staggerContainer}
            initial="hidden"
            whileInView="show"
            viewport={{ once: true }}
            className="flex gap-6 overflow-x-auto scrollbar-hide pb-4 snap-x"
            style={{ scrollbarWidth: "none" }}
          >
            {instructors.map((inst) => (
              <motion.div
                key={inst.id}
                variants={staggerItem}
                whileHover={{ y: -8, transition: { duration: 0.3, ease: "easeOut" } }}
                className="group min-w-[260px] max-w-[280px] snap-start flex-shrink-0 rounded-2xl overflow-hidden border border-border/60 bg-card relative shadow-sm hover:shadow-xl transition-shadow duration-300"
              >
                <Link to={`/instructors/${inst.id}`} className="block" aria-label={`View ${inst.name}'s profile`}>
                  <div className="aspect-[4/5] overflow-hidden">
                    <img
                      src={inst.image}
                      alt={inst.name}
                      loading="lazy"
                      className="w-full h-full object-cover grayscale transition-all duration-500 group-hover:grayscale-0 group-hover:scale-105"
                    />
                  </div>
                  <div className="absolute inset-x-0 bottom-0 p-5 bg-gradient-to-t from-black/90 via-black/50 to-transparent">
                    <h3 className="font-heading font-semibold text-white text-lg leading-tight">{inst.name}</h3>
                    <p className="text-white/75 text-sm mt-0.5">{inst.role}</p>
                    {inst.rating != null && (
                      <div className="flex items-center gap-1 mt-2">
                        <Star className="h-4 w-4 fill-gold text-gold" />
                        <span className="text-xs text-white/90 font-medium">{inst.rating}</span>
                      </div>
                    )}
                  </div>
                </Link>
              </motion.div>
            ))}
          </motion.div>
        </div>
      </section>
      )}


      {/* ───────────────── MENTORS BLOCK ───────────────── */}
      <section className="py-20 bg-hero relative overflow-hidden">
        <div className="absolute inset-0 gradient-mesh opacity-30" />
        <div className="noise-overlay" />
        <div className="container mx-auto px-5 sm:px-6 relative">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <motion.div {...sectionReveal}>
              <p className="text-primary font-medium text-sm tracking-widest uppercase mb-3">{home?.mentors_eyebrow ?? "Meet your mentors"}</p>
              <h2 className="font-heading text-3xl md:text-4xl font-bold text-hero mb-6 text-balance">
                {home?.mentors_title ?? "Guidance from people who've already done it."}
              </h2>
              <p className="text-hero-muted leading-relaxed mb-8 max-w-lg">
                {home?.mentors_description ?? "Our mentors are senior engineers and managers from the companies you want to work at. They review your code, your CV, and your interview answers, and they tell you the truth."}
              </p>
              <div className="space-y-5">
                {[
                  { icon: ShieldCheck, title: "Industry veterans", desc: "Seasoned professionals sharing current insights and best practices." },
                  { icon: Handshake, title: "Dedicated support", desc: "Personalized guidance, fast answers, and constructive feedback." },
                  { icon: CheckCircle2, title: "Practical-first", desc: "Hands-on projects and real-world scenarios with no theory dumps." },
                ].map((item, i) => (
                  <motion.div
                    key={item.title}
                    initial={{ opacity: 0, x: -30 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    transition={{ duration: 0.35, ease: "easeOut", delay: i * 0.08 }}
                    viewport={{ once: true }}
                    whileHover={{ x: 3 }}
                    className="flex gap-4"
                  >
                     <div className="w-10 h-10 rounded-lg bg-white/10 flex items-center justify-center flex-shrink-0">
                      <item.icon className="h-5 w-5 text-hero-muted" />
                    </div>
                    <div>
                      <h4 className="font-heading font-semibold text-hero text-sm">{item.title}</h4>
                      <p className="text-hero-muted text-sm mt-0.5">{item.desc}</p>
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.div>

            {/* layered mentor visual */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, ease: "easeOut" }}
              className="relative aspect-[4/5] max-w-md mx-auto w-full"
            >
              <div className="absolute inset-0 rounded-3xl overflow-hidden glow-purple">
                <img
                  src={resolveMediaUrl(home?.mentor_image) || (instructors[0]?.image ?? instructor1)}
                  alt="Silicon Edge Consulting instructor mentoring a live cloud engineering cohort"
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
              </div>
              {/* floating cards */}
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.3 }}
                animate={reduce ? {} : { y: [0, -8, 0] }}
                className="absolute -top-3 -right-3 bg-card border border-border rounded-2xl p-3 shadow-2xl flex items-center gap-2.5 max-w-[180px]"
              >
                <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center">
                  <Trophy className="h-4 w-4 text-foreground" />
                </div>
                <div>
                  <p className="text-[10px] text-muted-foreground">Project graded</p>
                  <p className="text-xs font-semibold">A+ · Cloud Lab 04</p>
                </div>
              </motion.div>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.45 }}
                animate={reduce ? {} : { y: [0, 6, 0] }}
                className="absolute bottom-6 -left-4 bg-card border border-border rounded-2xl p-3 shadow-2xl flex items-center gap-2.5 max-w-[200px]"
              >
                <BriefcaseBusiness className="h-6 w-6 text-foreground shrink-0" />
                <div>
                  <p className="text-[10px] text-muted-foreground">Just now</p>
                  <p className="text-xs font-semibold flex items-center gap-1">
                    Job offer received <PartyPopper className="h-3.5 w-3.5 text-muted-foreground" />
                  </p>
                </div>
              </motion.div>
              <motion.div
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ delay: 0.6 }}
                className="absolute -bottom-2 right-4 bg-card border border-border rounded-full px-3 py-1.5 shadow-2xl flex items-center gap-2"
              >
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-gold opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-gold" />
                </span>
                <span className="text-[11px] font-medium">Live · 24 online</span>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </section>

      {/* ───────────────── TRUST + TESTIMONIALS (masonry) ───────────────── */}
      <HomeTestimonialsSection
        testimonials={testimonials}
        homeContent={home}
      />

      {/* ───────────────── FINAL CTA ───────────────── */}
      <section className="bg-hero py-24 md:py-32 relative overflow-hidden">
        <div className="absolute inset-0 gradient-mesh opacity-50" />
        <div className="absolute inset-x-0 bottom-0 h-[55%] overflow-hidden">
          <div className="perspective-grid absolute inset-0" />
          <div className="absolute inset-0 bg-gradient-to-t from-hero via-hero/80 to-transparent" />
        </div>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[40rem] h-[40rem] rounded-full bg-gold/10 blur-3xl" />
        <div className="container mx-auto px-5 sm:px-6 text-center relative">
          <motion.div {...sectionReveal} className="max-w-2xl mx-auto">
            <p className="text-primary font-medium text-sm tracking-widest uppercase mb-4">{home?.cta_eyebrow ?? "Enrolment is open"}</p>
            <h2 className="font-heading text-4xl md:text-6xl font-bold text-hero mb-5 text-balance leading-[1.05]">
              {home?.cta_title ? (
                <span className="text-gradient">{home.cta_title}</span>
              ) : (
              <>Start your <span className="text-gradient">next career move</span><span className="text-gold">.</span></>
              )}
            </h2>

            <p className="text-hero-muted max-w-lg mx-auto mb-8 text-base md:text-lg">
              {home?.cta_subtitle ?? "Join the next cohort and graduate with a portfolio, a network, and the confidence to compete anywhere."}
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <MagneticButton size="lg" asChild className="shimmer-btn text-primary-foreground relative overflow-hidden">
                <Link to="/courses">{home?.cta_primary ?? "Browse courses"} <ArrowRight className="ml-2 h-4 w-4" /></Link>
              </MagneticButton>
              <MagneticButton size="lg" variant="outline" asChild className="border-hero-muted/30 text-hero-muted hover:bg-navy-light hover:text-hero">
                <Link to="/for-businesses">{home?.cta_secondary ?? "Talk to admissions"}</Link>
              </MagneticButton>
            </div>
          </motion.div>
        </div>
      </section>

      <Footer />
      <WhatsAppFAB />
    </div>
  );
}
