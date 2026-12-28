import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { shouldShowStagedFeature } from "@/lib/localhost-preview";
import { 
  ArrowRight, 
  CheckCircle2, 
  Calendar, 
  Clock, 
  ShieldCheck, 
  Layers,
  GraduationCap
} from "lucide-react";
import { useLocalizedPrice } from "@/hooks/useLocalizedPrice";
import { Button } from "@/components/ui/button";
import { resolveMediaUrl } from "@/lib/media-url";

const BOOTCAMP_4_WEEKS_ID = "1c6b8aa4-a2b0-4990-8241-1f317217ea1f";

interface PromotedCourse {
  id: string;
  title: string;
  slug: string | null;
  description: string | null;
  category: string | null;
  difficulty: string | null;
  price: number | null;
  discount_price: number | null;
  thumbnail_url: string | null;
  duration_hours: number | null;
}

export function CoursesHeroBanner() {
  const { format: formatPrice } = useLocalizedPrice();
  // Fetch active promoted config from site_content
  const { data: config } = useQuery({
    queryKey: ["promoted-courses-banner-config"],
    queryFn: async () => {
      const { data } = await supabase
        .from("site_content")
        .select("value")
        .eq("key", "promoted_courses_banner")
        .maybeSingle();

      if (data?.value) {
        try {
          return typeof data.value === "string" ? JSON.parse(data.value) : data.value;
        } catch {}
      }
      return null;
    },
    staleTime: 30 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
  });

  // Localhost gating check (evaluated before querying courses)
  const isVisible = shouldShowStagedFeature(config?.showOnLocalhostOnly ?? true);

  const targetCourseId = (config?.courseIds && config.courseIds.length > 0)
    ? config.courseIds[0]
    : BOOTCAMP_4_WEEKS_ID;

  // Fetch course details only when banner is visible
  const { data: course } = useQuery<PromotedCourse | null>({
    queryKey: ["course-hero-banner-item", targetCourseId],
    enabled: isVisible && Boolean(targetCourseId),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("courses")
        .select("id, title, slug, description, category, difficulty, price, discount_price, thumbnail_url, duration_hours")
        .eq("id", targetCourseId)
        .maybeSingle();

      if (error || !data) return null;
      return {
        ...(data as PromotedCourse),
        thumbnail_url: resolveMediaUrl((data as PromotedCourse).thumbnail_url),
      };
    },
    staleTime: 15 * 60 * 1000,
  });

  if (!isVisible) return null;
  if (!course) return null;

  const courseUrl = course.slug ? `/courses/${course.slug}` : `/courses/${course.id}`;
  const effectivePrice = course.price ?? 500000;
  const badgeLabel = config?.badgeText || "12-Week Intensive Bootcamp";

  return (
    <div className="mb-10 rounded-3xl border border-border bg-card p-6 sm:p-8 md:p-10 shadow-sm relative overflow-hidden">
      {/* Soft background accents */}
      <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-transparent pointer-events-none" />
      <div className="absolute -bottom-20 -left-20 w-72 h-72 rounded-full bg-transparent pointer-events-none" />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center relative z-10">
        {/* Left Info Column */}
        <div className="lg:col-span-7 space-y-4 text-left">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center px-2.5 py-1 rounded text-xs font-semibold uppercase tracking-wider bg-muted text-foreground border border-border">
              <span>{badgeLabel}</span>
            </span>
            <span className="text-xs font-semibold text-primary uppercase tracking-wider">
              Enrolling Now • Limited Cohort Seats
            </span>
          </div>

          <h2 className="font-heading text-2xl sm:text-3xl md:text-4xl font-bold text-foreground leading-tight tracking-tight">
            {course.title}
          </h2>

          <p className="text-sm md:text-base text-muted-foreground leading-relaxed max-w-xl">
            {course.description || "Master enterprise Microsoft Azure architecture, compute, networking, security, automation, and CI/CD pipelines in an accelerated hands-on cohort."}
          </p>

          {/* Highlights */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 pt-1">
            <div className="flex items-center gap-2 text-xs font-medium text-foreground">
              <CheckCircle2 className="h-4 w-4 text-muted-foreground shrink-0" />
              <span>Live Cloud Consoles</span>
            </div>
            <div className="flex items-center gap-2 text-xs font-medium text-foreground">
              <Calendar className="h-4 w-4 text-muted-foreground shrink-0" />
              <span>12-Week Live Cohort</span>
            </div>
            <div className="flex items-center gap-2 text-xs font-medium text-foreground">
              <ShieldCheck className="h-4 w-4 text-muted-foreground shrink-0" />
              <span>Verified Certificate</span>
            </div>
          </div>

          {/* Pricing & CTA */}
          <div className="flex flex-wrap items-center gap-4 pt-3">
            <Button size="lg" asChild className="gap-2 font-semibold hover-scale">
              <Link to={courseUrl}>
                <span>Enroll in 12-Week Bootcamp</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>

            <div className="flex items-baseline gap-2">
              <span className="text-xl md:text-2xl font-bold text-foreground font-heading">
                {formatPrice(Number(effectivePrice))}
              </span>
              {course.discount_price && course.discount_price > effectivePrice && (
                <span className="text-xs text-muted-foreground line-through">
                  {formatPrice(Number(course.discount_price))}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Right Thumbnail & Highlights Card */}
        <div className="lg:col-span-5 relative">
          <div className="rounded-2xl border border-border/80 bg-background/80 p-3 shadow-lg overflow-hidden group">
            <div className="relative rounded-xl overflow-hidden aspect-video bg-muted">
              {course.thumbnail_url ? (
                <img 
                  src={course.thumbnail_url} 
                  alt={course.title} 
                  loading="lazy"
                  decoding="async"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-muted text-muted-foreground">
                  <GraduationCap className="h-12 w-12" />
                </div>
              )}
              <div className="absolute top-3 left-3 bg-navy/85 backdrop-blur-md text-hero text-[11px] font-semibold px-2.5 py-1 rounded-md border border-hero-foreground/20">
                Live Cloud Labs
              </div>
            </div>

            <div className="p-3 pt-4 flex items-center justify-between text-xs text-muted-foreground border-t border-border/40 mt-2">
              <span className="flex items-center gap-1.5 font-medium text-foreground">
                <Clock className="h-3.5 w-3.5 text-muted-foreground" />
                <span>12-Week Intensive Track</span>
              </span>
              <span className="flex items-center gap-1.5">
                <Layers className="h-3.5 w-3.5 text-muted-foreground" />
                <span>Beginner to Pro</span>
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
