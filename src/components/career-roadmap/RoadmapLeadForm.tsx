import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Loader2, Lock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { COUNTRIES, fullPhone } from "@/components/course-enquiry/CourseEnquiryDialog";
import { newSubmissionKey, submitEnquiry, trackLeadOnce } from "@/lib/enquiry";
import {
  markRoadmapArrival, prefillCourseRegistration, roadmapEventOnce, trackRoadmapLeadSubmitted,
  type ProgramConfig, type RoadmapCourse,
} from "@/lib/career-roadmap";

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PHONE_RE = /^\+[1-9][0-9 ()-]{6,19}$/;

type Fields = { name: string; email: string; country: string; phone: string; emailConsent: boolean; whatsappConsent: boolean; website: string };
type Errors = Partial<Record<"name" | "email" | "phone", string>>;

export function validateRoadmapLead(f: Pick<Fields, "name" | "email" | "country" | "phone">): Errors {
  const e: Errors = {};
  const name = f.name.trim();
  if (!name) e.name = "Please enter your full name.";
  else if (name.length > 120) e.name = "Please keep your name under 120 characters.";
  const email = f.email.trim();
  if (!EMAIL_RE.test(email) || email.length > 255) e.email = "Please enter a valid email address.";
  if (f.phone.trim()) {
    if (!f.country && !f.phone.trim().startsWith("+")) e.phone = "Please choose your country code.";
    else if (!PHONE_RE.test(fullPhone(f.country, f.phone))) e.phone = "Please enter a valid WhatsApp number, e.g. 7700 900123.";
  }
  return e;
}

interface Props {
  program: ProgramConfig;
  course: RoadmapCourse | undefined;
  courseUnavailable: boolean;
  submitLabel?: string;
  redirectOnSuccess?: boolean;
}

export function RoadmapLeadForm({
  program,
  course,
  courseUnavailable,
  submitLabel,
  redirectOnSuccess = true,
}: Props) {
  const navigate = useNavigate();
  const [f, setF] = useState<Fields>({ name: "", email: "", country: "", phone: "", emailConsent: false, whatsappConsent: false, website: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [serverError, setServerError] = useState("");
  const [sending, setSending] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const sendingRef = useRef(false);
  const keyRef = useRef(newSubmissionKey());

  // Rotate submission key and clear previous confirmation if the visitor switches programme.
  useEffect(() => {
    setSubmitted(false);
    setServerError("");
    keyRef.current = newSubmissionKey();
  }, [program.key, course?.id]);

  const set = <K extends keyof Fields>(k: K, v: Fields[K]) => setF((p) => ({ ...p, [k]: v }));
  const hasPhone = !!f.phone.trim();

  const submit = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (sendingRef.current) return;
    setServerError("");
    if (f.website) return; // spam trap: bots never reach the database
    const errs = validateRoadmapLead(f);
    setErrors(errs);
    if (Object.keys(errs).length) {
      document.getElementById(`rm-${Object.keys(errs)[0]}`)?.focus();
      return;
    }
    if (!course) {
      setServerError("Programme details are still loading. Please try again in a moment.");
      return;
    }
    sendingRef.current = true;
    setSending(true);
    const phone = hasPhone ? fullPhone(f.country, f.phone) : "";
    try {
      const res = await submitEnquiry("roadmap", {
        contact_name: f.name.trim(),
        email: f.email.trim(),
        phone: phone || null,
        country: f.country || null,
        course_id: course.id,
        training_needs: `Career roadmap: ${course.title}`,
        email_consent: f.emailConsent,
        whatsapp_consent: hasPhone && f.whatsappConsent,
      }, keyRef.current);
      // Conversions only after the database confirms a new, genuine lead.
      trackLeadOnce(res, "career_roadmap");
      trackRoadmapLeadSubmitted(res, { program: program.key, course_id: course.id });
      prefillCourseRegistration({
        name: f.name.trim(),
        email: f.email.trim(),
        ...(hasPhone && f.country ? { country: f.country, phone: f.phone.trim() } : {}),
      });
      markRoadmapArrival(course.slug);
      if (redirectOnSuccess) {
        roadmapEventOnce(`redirect:${res.id}`, "course_page_redirect", { program: program.key, course_id: course.id });
        // Client-side navigation keeps the tag queue alive, so no artificial wait is needed.
        navigate(`/courses/${course.slug}`);
      } else {
        setSubmitted(true);
        keyRef.current = newSubmissionKey();
        sendingRef.current = false;
        setSending(false);
      }
    } catch (err) {
      setServerError(err instanceof Error ? err.message : "Something went wrong. Please try again.");
      sendingRef.current = false;
      setSending(false);
    }
  };

  const fieldErr = (k: keyof Errors) => errors[k]
    ? <p id={`rm-${k}-err`} role="alert" className="mt-1.5 text-xs text-destructive">{errors[k]}</p>
    : null;
  const aria = (k: keyof Errors) => ({ "aria-invalid": !!errors[k], "aria-describedby": errors[k] ? `rm-${k}-err` : undefined });
  const dial = COUNTRIES.find(([n]) => n === f.country)?.[1];

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-busy={sending}
      onFocus={() => roadmapEventOnce("lead_form_started", "lead_form_started", { program: program.key, course_id: course?.id })}
      className="space-y-5"
    >
      <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true"
        className="absolute -left-[9999px] h-0 w-0 opacity-0" value={f.website} onChange={(e) => set("website", e.target.value)} />

      <div>
        <Label htmlFor="rm-name">Full name</Label>
        <Input id="rm-name" className="mt-1.5 h-12 text-base" autoComplete="name" maxLength={120} required
          value={f.name} onChange={(e) => set("name", e.target.value)} disabled={sending} {...aria("name")} />
        {fieldErr("name")}
      </div>

      <div>
        <Label htmlFor="rm-email">Email address</Label>
        <Input id="rm-email" type="email" inputMode="email" className="mt-1.5 h-12 text-base" autoComplete="email" maxLength={255} required
          value={f.email} onChange={(e) => set("email", e.target.value)} disabled={sending} {...aria("email")} />
        {fieldErr("email")}
      </div>

      <div>
        <div className="flex items-baseline justify-between gap-2">
          <Label htmlFor="rm-phone">WhatsApp number</Label>
          <span className="text-xs text-muted-foreground">Optional</span>
        </div>
        <div className="mt-1.5 flex gap-2">
          <label htmlFor="rm-country" className="sr-only">Country code</label>
          <select id="rm-country" autoComplete="country-name" disabled={sending}
            className="h-12 w-[7.5rem] shrink-0 rounded-md border border-input bg-background px-2 text-base sm:text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            value={f.country} onChange={(e) => set("country", e.target.value)}>
            <option value="">Code</option>
            {COUNTRIES.map(([n, d]) => <option key={n} value={n}>{d} {n}</option>)}
          </select>
          <Input id="rm-phone" type="tel" inputMode="tel" autoComplete="tel-national" placeholder={dial ? "7700 900123" : "Choose a code first"}
            className="h-12 min-w-0 flex-1 text-base" maxLength={24} value={f.phone} onChange={(e) => set("phone", e.target.value)} disabled={sending} {...aria("phone")} />
        </div>
        {fieldErr("phone")}
      </div>

      <fieldset className="space-y-3 rounded-xl border border-border/70 bg-muted/30 p-4">
        <legend className="sr-only">Course updates</legend>
        <div className="flex items-start gap-3">
          <Checkbox id="rm-email-consent" checked={f.emailConsent} disabled={sending}
            onCheckedChange={(v) => set("emailConsent", v === true)} className="mt-0.5" />
          <Label htmlFor="rm-email-consent" className="text-sm font-normal leading-snug text-muted-foreground">
            Email me relevant course updates from Silicon Edge Consulting.
          </Label>
        </div>
        <div className="flex items-start gap-3">
          <Checkbox id="rm-wa-consent" checked={hasPhone && f.whatsappConsent} disabled={sending || !hasPhone}
            onCheckedChange={(v) => set("whatsappConsent", v === true)} className="mt-0.5" />
          <Label htmlFor="rm-wa-consent" className={`text-sm font-normal leading-snug ${hasPhone ? "text-muted-foreground" : "text-muted-foreground/60"}`}>
            Send me relevant course updates on WhatsApp.{!hasPhone && " (Add a WhatsApp number to choose this.)"}
          </Label>
        </div>
        <p className="text-xs text-muted-foreground">
          Both are optional and you can opt out at any time. Read our{" "}
          <Link to="/privacy" className="font-medium text-primary underline-offset-2 hover:underline">privacy policy</Link>.
        </p>
      </fieldset>

      {serverError && <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">{serverError}</p>}
      {courseUnavailable && !serverError && (
        <p role="alert" className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive">
          We couldn't load this programme right now. Please refresh the page or choose another programme.
        </p>
      )}

      {submitted && (
        <div role="status" className="rounded-xl border border-primary/30 bg-primary/5 p-4 text-sm text-foreground">
          <p className="font-semibold">Thank you. Our admissions team has received your enquiry.</p>
          <p className="mt-1 text-muted-foreground">
            We will follow up about {course?.title ?? program.fallbackTitle}. Whenever you are ready, you can also enrol directly above.
          </p>
        </div>
      )}

      <Button type="submit" size="lg" className="h-auto min-h-14 w-full whitespace-normal px-3 py-3 text-base font-semibold shadow-lg" disabled={sending || courseUnavailable}>
        {sending ? (
          <span className="flex items-center gap-2" role="status">
            <Loader2 className="h-5 w-5 animate-spin" />
            {redirectOnSuccess
              ? `Preparing your ${program.journey} career roadmap...`
              : "Sending your admissions enquiry..."}
          </span>
        ) : (
          <span className="flex items-center gap-2">{submitLabel ?? "Reveal My Roadmap & Continue"} <ArrowRight className="h-5 w-5" /></span>
        )}
      </Button>
      <p className="flex items-center justify-center gap-1.5 text-center text-xs text-muted-foreground">
        <Lock className="h-3.5 w-3.5 shrink-0" />
        {redirectOnSuccess
          ? "Explore your roadmap without payment. Professional training programmes are paid."
          : "Optional admissions enquiry. You can also enrol directly in any programme above."}
      </p>
    </form>
  );
}
