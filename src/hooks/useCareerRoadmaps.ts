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
      // One request normally: the roadmap query returns course details, images and modules together.
      const roadmap = await supabase.rpc("get_career_roadmaps", { p_slugs: slugs });
      let rows: any[];
      if (!roadmap.error) {
        rows = Array.isArray(roadmap.data) ? roadmap.data : [];
      } else {
        // Fallback keeps real course details and images if the roadmap query is unavailable.
        const catalogue = await supabase
          .from("courses")
          .select("id, slug, title, description, category, price, discount_price, duration_weeks, duration_hours, thumbnail_url, start_date")
          .eq("is_published", true)
          .in("slug", slugs);
        if (catalogue.error) throw catalogue.error;
        rows = catalogue.data ?? [];
      }
      const out: Partial<Record<ProgramKey, RoadmapCourse>> = {};
      PROGRAM_ORDER.forEach((k) => {
        const row = rows.find((r) => r.slug === PROGRAMS[k].slug);
        if (row) out[k] = toCourse(row);
      });
      return out;
    },
    staleTime: 10 * 60 * 1000,
  });
}
