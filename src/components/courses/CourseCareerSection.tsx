import { ArrowUpRight, BriefcaseBusiness, MapPin } from "lucide-react";
import { careerGuideForCourse } from "@/data/course-careers";

interface CourseCareerSectionProps {
  course: { slug?: string | null; category?: string | null };
}

export function CourseCareerSection({ course }: CourseCareerSectionProps) {
  const guide = careerGuideForCourse(course);

  return (
    <section aria-labelledby="career-opportunities" className="overflow-hidden rounded-xl border border-border bg-card">
      <div className="border-b border-border p-5 md:p-7">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Beyond the classroom</p>
        <h2 id="career-opportunities" className="font-heading text-2xl font-bold text-foreground md:text-3xl">Career opportunities</h2>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-muted-foreground md:text-base">{guide.introduction}</p>
      </div>

      <div className="grid md:grid-cols-2">
        {guide.benchmarks.map((benchmark) => (
          <article key={benchmark.region} className="border-b border-border p-5 last:border-b-0 md:border-b-0 md:border-r md:last:border-r-0 md:p-7">
            <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <MapPin className="h-4 w-4" aria-hidden="true" />
              {benchmark.region}
            </div>
            <h3 className="mt-4 font-heading text-lg font-semibold leading-snug text-foreground">{benchmark.role}</h3>
            <p className="mt-2 font-heading text-xl font-bold text-foreground">{benchmark.salary}</p>
            <a
              href={benchmark.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              {benchmark.sourceLabel}
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="sr-only"> salary source for {benchmark.region}</span>
            </a>
          </article>
        ))}
      </div>

      <div className="grid border-t border-border lg:grid-cols-[1.05fr_0.95fr]">
        <div className="p-5 md:p-7">
          <h3 className="font-heading text-xl font-bold text-foreground">Career pathways</h3>
          <ol className="mt-5 grid gap-x-5 gap-y-4 sm:grid-cols-2">
            {guide.pathways.map((pathway, index) => (
              <li key={pathway} className="flex items-start gap-3 text-sm text-foreground">
                <span className="font-heading text-xs font-bold text-muted-foreground">{String(index + 1).padStart(2, "0")}</span>
                <span className="font-medium">{pathway}</span>
              </li>
            ))}
          </ol>
        </div>
        <div className="border-t border-border bg-muted/30 p-5 md:p-7 lg:border-l lg:border-t-0">
          <div className="flex items-center gap-2">
            <BriefcaseBusiness className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
            <h3 className="font-heading text-lg font-semibold text-foreground">Portfolio evidence</h3>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{guide.portfolioProof}</p>
        </div>
      </div>

      <div className="border-t border-border p-5 md:p-7">
        <h3 className="font-heading text-lg font-semibold text-foreground">Salary and demand snapshot</h3>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{guide.outlook}</p>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          Salary figures are external occupational benchmarks, not earnings promises or Silicon Edge placement data. Pay and entry requirements vary by employer, location, experience and role.
        </p>
        {guide.note && <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{guide.note}</p>}
      </div>
    </section>
  );
}
