import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export interface Job {
  id: string;
  title: string;
  company: string;
  location: string | null;
  job_type: string;
  salary_min: number | null;
  salary_max: number | null;
  currency: string | null;
  description: string;
  requirements: string | null;
  benefits: string | null;
  application_url: string | null;
  contact_email: string | null;
  is_remote: boolean;
  is_published: boolean;
  expires_at: string | null;
  applications_count: number;
  views_count: number;
  created_at: string;
}

const JOB_COLUMNS =
  "id, title, company, location, job_type, salary_min, salary_max, currency, description, requirements, benefits, application_url, contact_email, is_remote, is_published, expires_at, applications_count, views_count, created_at";

export function useJobs(filters?: { type?: string; remote?: boolean; search?: string }) {
  return useQuery({
    queryKey: ["jobs", filters],
    staleTime: 15 * 60 * 1000,
    queryFn: async () => {
      let q = supabase
        .from("jobs")
        .select(JOB_COLUMNS)
        .eq("is_published", true)
        .order("created_at", { ascending: false })
        .limit(100);
      if (filters?.type && filters.type !== "all") q = q.eq("job_type", filters.type);
      if (filters?.remote) q = q.eq("is_remote", true);
      const { data, error } = await q;
      if (error) throw error;
      let list = (data || []) as Job[];
      if (filters?.search) {
        const s = filters.search.toLowerCase();
        list = list.filter(j => j.title.toLowerCase().includes(s) || j.company.toLowerCase().includes(s) || (j.location || "").toLowerCase().includes(s));
      }
      return list;
    },
  });
}

export function useJob(id?: string) {
  return useQuery({
    queryKey: ["job", id],
    staleTime: 15 * 60 * 1000,
    queryFn: async () => {
      if (!id) return null;
      const { data, error } = await supabase.from("jobs").select(JOB_COLUMNS).eq("id", id).maybeSingle();
      if (error) throw error;
      return data as Job | null;
    },
    enabled: !!id,
  });
}
