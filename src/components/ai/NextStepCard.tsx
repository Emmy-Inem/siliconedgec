import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Star, ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";

interface Rec { headline: string; message: string; cta_label: string; cta_href: string; kind: string }

export function NextStepCard({ userId }: { userId: string }) {
  const [rec, setRec] = useState<Rec | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // AI calls are billed per request: reuse this learner's recommendation for a day instead of every dashboard visit.
    const key = `sec_next_step_${userId}`;
    try {
      const cached = JSON.parse(localStorage.getItem(key) || "null") as { rec: Rec; exp: number } | null;
      if (cached?.rec && cached.exp > Date.now()) { setRec(cached.rec); setLoading(false); return; }
    } catch { /* storage blocked: fetch below */ }
    let active = true;
    (async () => {
      setLoading(true);
      const { data, error } = await supabase.functions.invoke("ai-recommend", { body: {} });
      if (!active) return;
      if (!error && data) {
        setRec(data as Rec);
        try { localStorage.setItem(key, JSON.stringify({ rec: data, exp: Date.now() + 24 * 60 * 60 * 1000 })); } catch { /* ignore */ }
      }
      setLoading(false);
    })();
    return () => { active = false; };
  }, [userId]);

  return (
    <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}
      className="relative overflow-hidden rounded-2xl border border-border/60 bg-gradient-to-br from-muted via-background to-transparent p-5 md:p-6">
      <div className="flex items-start gap-4 relative">
        <Star className="h-5 w-5 shrink-0 text-foreground" />
        <div className="flex-1 min-w-0">
          <p className="text-[11px] uppercase tracking-[0.18em] text-primary mb-1 font-semibold">AI Coach · Your next step</p>
          {loading ? (
            <div className="flex items-center gap-2 text-muted-foreground text-sm py-2"><Loader2 className="h-4 w-4 animate-spin" />Personalising your next step…</div>
          ) : rec ? (
            <>
              <h3 className="font-heading text-lg md:text-xl font-bold mb-1">{rec.headline}</h3>
              <p className="text-sm text-muted-foreground mb-3">{rec.message}</p>
              <Button asChild size="sm">
                <Link to={rec.cta_href}>{rec.cta_label}<ArrowRight className="h-4 w-4 ml-1" /></Link>
              </Button>
            </>
          ) : (
            <p className="text-sm text-muted-foreground">Browse the catalog to start a new track.</p>
          )}
        </div>
      </div>
    </motion.div>
  );
}