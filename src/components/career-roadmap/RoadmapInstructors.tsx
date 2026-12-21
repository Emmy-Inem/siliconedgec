import { useRef } from "react";
import { Link } from "react-router-dom";
import { useReducedMotion } from "framer-motion";
import { ArrowLeft, ArrowRight, ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePublicInstructors } from "@/hooks/usePublicInstructors";

export function RoadmapInstructors() {
  const { data: instructors = [], isLoading, isError, refetch } = usePublicInstructors();
  const row = useRef<HTMLDivElement>(null);
  const reduce = useReducedMotion();
  const scroll = (direction: number) => {
    const element = row.current;
    if (element) element.scrollBy({ left: direction * Math.min(element.clientWidth, 344), behavior: reduce ? "instant" : "smooth" });
  };

  return (
    <section aria-labelledby="roadmap-instructors-heading" className="border-t border-border/40 bg-muted/30 py-14 md:py-20">
      <div className="container mx-auto px-4">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-5">
          <div className="max-w-2xl">
            <h2 id="roadmap-instructors-heading" className="font-heading text-2xl font-bold text-foreground md:text-3xl">Meet your instructors</h2>
            <p className="mt-2 text-muted-foreground">Explore our teaching team, their expertise and the programmes they teach.</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon" aria-label="Scroll instructors left" aria-controls="roadmap-instructors-row" onClick={() => scroll(-1)} disabled={isLoading || isError || instructors.length === 0}><ArrowLeft className="h-4 w-4" /></Button>
            <Button variant="outline" size="icon" aria-label="Scroll instructors right" aria-controls="roadmap-instructors-row" onClick={() => scroll(1)} disabled={isLoading || isError || instructors.length === 0}><ArrowRight className="h-4 w-4" /></Button>
          </div>
        </div>
        {isLoading ? (
          <p role="status" className="py-8 text-muted-foreground">Loading instructors...</p>
        ) : isError ? (
          <div role="alert"><p className="mb-4 text-muted-foreground">We couldn’t load the teaching team.</p><Button variant="outline" onClick={() => refetch()}>Try again</Button></div>
        ) : instructors.length === 0 ? (
          <p className="text-muted-foreground">Instructor profiles will appear here when available.</p>
        ) : (
          <div id="roadmap-instructors-row" ref={row} role="region" aria-label="Instructor profiles" tabIndex={0} className="flex gap-6 overflow-x-auto overscroll-x-contain snap-x snap-mandatory pb-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            {instructors.map(instructor => (
              <article key={instructor.id} className="flex w-[min(300px,85vw)] shrink-0 snap-start flex-col overflow-hidden rounded-2xl border border-border bg-card sm:w-80">
                <Link to={`/instructors/${instructor.id}`} aria-label={`View ${instructor.name}'s profile`} className="block aspect-[4/3] bg-muted">
                  {instructor.avatar_url ? <img src={instructor.avatar_url} alt={instructor.name} loading="lazy" className="h-full w-full object-cover object-top" /> : <div className="flex h-full items-center justify-center font-heading text-4xl text-foreground">{instructor.name.charAt(0)}</div>}
                </Link>
                <div className="flex flex-1 flex-col p-5">
                  <h3 className="font-heading text-xl font-semibold text-foreground">{instructor.name}</h3>
                  {instructor.role && <p className="mt-1 text-sm font-medium text-foreground">{instructor.role}</p>}
                  {instructor.bio && <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{instructor.bio.split("\n")[0].trim().match(/^.*?[.!?](?=\s|$)/)?.[0] ?? instructor.bio.split("\n")[0].trim()}</p>}
                  {instructor.courses.length > 0 && <div className="mt-4 border-t border-border pt-4"><p className="text-xs font-semibold text-muted-foreground">Teaching</p><p className="mt-1 text-sm text-foreground">{instructor.courses.map(course => course.title).join(" · ")}</p></div>}
                  <Link to={`/instructors/${instructor.id}`} className="mt-auto flex items-center gap-1 pt-5 text-sm font-medium text-primary hover:underline">Meet {instructor.name.split(" ")[0]} <ArrowUpRight className="h-4 w-4" /></Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}