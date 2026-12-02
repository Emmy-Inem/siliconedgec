import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PROGRAM_ORDER, PROGRAMS, type ProgramKey, type RoadmapCourse, type RoadmapModule } from "@/lib/career-roadmap";

function toModule(m: any): RoadmapModule {
  const month = Number(m?.month);
  return {
    title: String(m?.title ?? ""),
    order_index: Number(m?.order_index ?? 0),
    month: month >= 1 && month <= 3 ? month : null,
    lessons: Array.isArray(m?.lessons) ? m.lessons.filter((l: unknown) => typeof l === "string" && l.trim()) : [],
  };
}

function toCourse(c: any): RoadmapCourse {
  const num = (v: unknown) => (v == null || v === "" ? null : Number(v));
  return {
    id: String(c.id),
    slug: String(c.slug),
    title: String(c.title ?? ""),
    description: c.description ?? null,
    category: c.category ?? null,
    price: num(c.price),
    discount_price: num(c.discount_price),
    duration_weeks: num(c.duration_weeks),
    duration_hours: num(c.duration_hours),
    thumbnail_url: c.thumbnail_url ?? null,
    start_date: c.start_date ?? null,
    modules: (Array.isArray(c.modules) ? c.modules : []).map(toModule),
  };
}

/** All funnel programmes in one side-effect-free read, keyed by programme. */
export function useCareerRoadmaps() {
  return useQuery({
    queryKey: ["career-roadmaps"],
    queryFn: async (): Promise<Partial<Record<ProgramKey, RoadmapCourse>>> => {
      const slugs = PROGRAM_ORDER.map((k) => PROGRAMS[k].slug);
      // Course details and images come from the public catalogue; the roadmap query only adds
      // month-structured modules, so the page keeps real course content if that query is unavailable.
      const [catalogue, roadmap] = await Promise.all([
        supabase
          .from("courses")
          .select("id, slug, title, description, category, price, discount_price, duration_weeks, duration_hours, thumbnail_url, start_date")
          .eq("is_published", true)
          .in("slug", slugs),
        supabase.rpc("get_career_roadmaps", { p_slugs: slugs }),
      ]);
      if (catalogue.error) throw catalogue.error;
      const withModules = roadmap.error ? [] : (Array.isArray(roadmap.data) ? roadmap.data : []).map(toCourse);
      const out: Partial<Record<ProgramKey, RoadmapCourse>> = {};
      PROGRAM_ORDER.forEach((k) => {
        const row = (catalogue.data ?? []).find((r) => r.slug === PROGRAMS[k].slug);
        if (!row) return;
        const modules = withModules.find((r) => r.slug === row.slug)?.modules ?? [];
        out[k] = toCourse({ ...row, modules });
      });
      return out;
    },
    staleTime: 10 * 60 * 1000,
  });
}
