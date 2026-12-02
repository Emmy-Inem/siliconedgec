import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { PROGRAM_ORDER, PROGRAMS, type ProgramKey, type RoadmapCourse, type RoadmapModule } from "@/lib/career-roadmap";

function toModule(m: any): RoadmapModule {
  const month = Number(m?.month ?? String(m?.title ?? "").match(/^Month ([1-3])\b/)?.[1]);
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
      // One request: course details, images and month-tagged modules for every programme.
      const roadmap = await supabase.rpc("get_career_roadmaps", { p_slugs: slugs });
      let rows: any[];
      if (!roadmap.error && Array.isArray(roadmap.data)) {
        rows = roadmap.data;
      } else {
        // Fallback only if the roadmap query is unavailable: catalogue plus each public curriculum.
        const catalogue = await supabase
          .from("courses")
          .select("id, slug, title, description, category, price, discount_price, duration_weeks, duration_hours, thumbnail_url, start_date")
          .eq("is_published", true)
          .in("slug", slugs);
        if (catalogue.error) throw catalogue.error;
        rows = await Promise.all((catalogue.data ?? []).map(async (course) => {
          const curriculum = await supabase.rpc("get_course_curriculum", { p_course_id: course.id });
          if (curriculum.error) throw curriculum.error;
          const modules = new Map<string, { title: string; order_index: number; lessons: string[] }>();
          for (const lesson of curriculum.data ?? []) {
            const module = modules.get(lesson.module_id) ?? {
              title: lesson.module_title,
              order_index: lesson.module_order_index,
              lessons: [],
            };
            if (lesson.lesson_title) module.lessons.push(lesson.lesson_title);
            modules.set(lesson.module_id, module);
          }
          return { ...course, modules: [...modules.values()] };
        }));
      }
      const out: Partial<Record<ProgramKey, RoadmapCourse>> = {};
      PROGRAM_ORDER.forEach((k) => {
        const row = rows.find((r) => r.slug === PROGRAMS[k].slug);
        if (row) out[k] = toCourse(row);
      });
      return out;
    },
    staleTime: 30 * 60 * 1000,
  });
}
