import { useState } from "react";
import { ArrowDown, Route, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dismissRoadmapWelcome, journeyTitle, programForSlug, shouldShowRoadmapWelcome } from "@/lib/career-roadmap";

/** Shown only to visitors who arrived from the Career Roadmap funnel for this course in this tab. */
export function RoadmapWelcomeBanner({ slug, targetId, onShowRoadmap }: {
  slug: string | null | undefined;
  targetId: string;
  onShowRoadmap?: () => void;
}) {
  const [visible, setVisible] = useState(() => shouldShowRoadmapWelcome(slug));
  if (!visible || !slug) return null;
  const program = programForSlug(slug);
  const subject = program?.subject;
  const journey = program?.journey ?? "90-day";

  const scrollToCurriculum = () => {
    onShowRoadmap?.();
    // Let the curriculum tab render before measuring its position.
    requestAnimationFrame(() => {
      const el = document.getElementById(targetId);
      if (!el) return;
      const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      el.focus({ preventScroll: true });
    });
  };

  return (
    <div className="container mx-auto px-4 pt-4">
      <div role="status" className="flex flex-col gap-3 rounded-2xl border border-primary/25 bg-gradient-to-r from-primary/10 via-primary/5 to-gold/10 p-4 sm:flex-row sm:items-center sm:gap-4">
        <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary sm:flex" aria-hidden="true">
          <Route className="h-5 w-5" />
        </span>
        <p className="flex-1 text-sm font-medium text-foreground">
          Welcome! Your {journey} {subject ? `${subject} ` : ""}learning roadmap is ready to explore.
        </p>
        <div className="flex items-center gap-2">
          <Button size="sm" onClick={scrollToCurriculum} className="gap-1.5">
            View My {journeyTitle(journey)} Roadmap <ArrowDown className="h-4 w-4" />
          </Button>
          <Button size="icon" variant="ghost" className="h-8 w-8" aria-label="Dismiss welcome message"
            onClick={() => { dismissRoadmapWelcome(); setVisible(false); }}>
            <X className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
