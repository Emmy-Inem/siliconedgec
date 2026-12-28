import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Wrench } from "lucide-react";

export function MaintenanceBanner() {
  const { data } = useQuery<{ enabled: boolean; message: string } | null>({
    queryKey: ["maintenance-mode"],
    staleTime: 15 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    refetchOnWindowFocus: false,
    queryFn: async () => {
      const { data: row } = await supabase
        .from("site_content")
        .select("value")
        .eq("key", "maintenance_mode")
        .maybeSingle();
      if (!row?.value) return null;
      try {
        return JSON.parse(row.value as string) as { enabled: boolean; message: string };
      } catch {
        return null;
      }
    },
  });

  if (!data?.enabled) return null;

  return (
    <div className="bg-amber-500/10 border-b border-amber-500/30 text-amber-200 text-sm py-2 px-4 text-center flex items-center justify-center gap-2">
      <Wrench className="h-4 w-4" />
      <span>{data.message}</span>
    </div>
  );
}