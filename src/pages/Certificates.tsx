import { useRef, useCallback, useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { GraduationCap, Shield, Download, ExternalLink, Award, CheckCircle2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { useAuth } from "@/contexts/AuthContext";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { SecCertificate, CERTIFICATE_WIDTH, CERTIFICATE_HEIGHT, type SecCertificateData } from "@/components/certificates/SecCertificate";
import {
  certificateNumber, certificateProgramme, durationLabel, issuedLabel, levelLabel, trainingPeriod,
  CLOUD_BOOTCAMP_COURSE_ID,
} from "@/lib/certificate-template";
import certificateCelebration from "@/assets/stock/certificate-holder.jpg";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import { SEO } from "@/components/SEO";
import { siteUrl } from "@/lib/site-url";
import { tikTokEvent, metaCustomEvent } from "@/lib/analytics";
import { usePageImage } from "@/hooks/usePageImage";
import { toast } from "@/hooks/use-toast";

const sampleProgramme = certificateProgramme({ id: CLOUD_BOOTCAMP_COURSE_ID });
const SAMPLE_CERTIFICATE: SecCertificateData = {
  studentName: "Student Full Name",
  programmeTitle: sampleProgramme.title,
  badgeLabel: sampleProgramme.badgeLabel,
  focus: sampleProgramme.focus,
  icon: sampleProgramme.icon,
  trainingPeriod: "July – December 2026",
  duration: "12 weeks",
  level: "Beginner",
  issued: "December 2026",
  certificateNumber: "SEC-CE-2026-SAMPLE",
};

const fadeUp = {
  initial: { opacity: 0, y: 24 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true },
  transition: { duration: 0.5 },
};

export default function Certificates() {
  const { user } = useAuth();
  const heroPhoto = usePageImage("page_image_certificate_hero", certificateCelebration);
  const [searchParams, setSearchParams] = useSearchParams();
  const autoDownloadFlag = searchParams.get("download");

  // Real DB-backed certificates (auto-issued via trigger when course completed)
  const { data: certificates = [], isLoading } = useQuery({
    queryKey: ["my-certificates", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data: certs } = await supabase
        .from("certificates")
        .select("id, user_id, course_id, verification_code, issued_at, metadata")
        .eq("user_id", user!.id)
        .order("issued_at", { ascending: false })
        .limit(50);
      if (!certs?.length) return [];
      const courseIds = certs.map((c) => c.course_id);
      const [{ data: courses }, { data: enrollments }] = await Promise.all([
        supabase
          .from("courses")
          .select("id, title, category, difficulty, duration_weeks")
          .in("id", courseIds),
        supabase
          .from("enrollments")
          .select("course_id, created_at")
          .eq("user_id", user!.id)
          .in("course_id", courseIds),
      ]);
      return certs.map((c) => ({
        ...c,
        course: courses?.find((co) => co.id === c.course_id),
        startedAt: enrollments?.find((e) => e.course_id === c.course_id)?.created_at ?? null,
      }));
    },
  });

  const { data: profile } = useQuery({
    queryKey: ["profile", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("user_id", user!.id)
        .maybeSingle();
      return data;
    },
  });

  const userName = profile?.full_name || user?.user_metadata?.full_name || "Your Name";

  return (
    <div className="min-h-screen bg-background">
      <SEO
        title="Verifiable Certificates - Silicon Edge"
        description="Earn verifiable, QR-coded course completion certificates. Each certificate has a unique ID employers can validate online."
      />
      <Header />

      <section className="relative overflow-hidden bg-white pt-28 pb-20 border-b border-border/40">
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,hsl(var(--primary)/0.08),transparent_55%)]" />
        <div
          className="absolute inset-0 opacity-[0.2]"
          style={{
            backgroundImage: "radial-gradient(hsl(var(--primary) / 0.16) 1px, transparent 1px)",
            backgroundSize: "22px 22px",
            maskImage: "radial-gradient(ellipse at center, black 50%, transparent 85%)",
            WebkitMaskImage: "radial-gradient(ellipse at center, black 50%, transparent 85%)",
          }}
        />
        <div className="absolute -top-40 -right-40 w-[28rem] h-[28rem] rounded-full opacity-20 blur-3xl" style={{ background: "hsl(var(--primary))" }} />
        <div className="absolute -bottom-32 -left-32 w-96 h-96 rounded-full opacity-10 blur-3xl" style={{ background: "hsl(var(--gold))" }} />
        <div className="container mx-auto px-4 relative">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}>
              <div className="mb-5">
                <span className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Verifiable · QR-coded · LinkedIn-ready</span>
              </div>
              <h1 className="font-heading text-3xl sm:text-4xl md:text-5xl lg:text-6xl font-bold text-foreground mb-4 leading-[1.05]">
                Certificates that <span className="text-gradient">open doors</span><span className="text-gold">.</span>
              </h1>
              <p className="text-muted-foreground text-sm sm:text-base md:text-lg max-w-xl leading-relaxed">
                Earn industry-recognized completion certificates with a unique verification ID employers can validate online, instantly downloadable as PDF.
              </p>
              <div className="flex flex-wrap gap-3 mt-7">
                <Button size="lg" asChild className="hover-scale">
                  <Link to="/courses">Start a Course</Link>
                </Button>
                <Button size="lg" variant="outline" asChild>
                  <a href="#sample">See a Sample</a>
                </Button>
              </div>
            </motion.div>
            <motion.div
              initial={{ opacity: 0, scale: 0.92, rotate: -2 }}
              animate={{ opacity: 1, scale: 1, rotate: -3 }}
              transition={{ duration: 0.7, delay: 0.2, type: "spring" }}
              className="hidden lg:block relative"
            >
              <div className="absolute -inset-6 bg-gradient-to-br from-primary/20 via-transparent to-gold/20 rounded-3xl blur-2xl" />
              <img
                src={heroPhoto}
                alt="Student celebrating certificate"
                className="relative rounded-2xl border border-primary/20 shadow-2xl shadow-primary/20 w-full max-w-md ml-auto"
              />
            </motion.div>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="py-16">
        <div className="container mx-auto px-4">
          {/* Premium stats strip */}
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5 }}
            className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-5 max-w-5xl mx-auto mb-16"
          >
            {[
              { v: "100%", l: "Verifiable" },
              { v: "QR", l: "Coded ID" },
              { v: "PDF", l: "Instant download" },
              { v: "1-click", l: "LinkedIn share" },
            ].map((s) => (
              <div key={s.l} className="rounded-2xl border border-border/60 bg-card/60 backdrop-blur-sm p-4 text-center">
                <div className="font-heading text-2xl font-bold text-gradient">{s.v}</div>
                <div className="text-[11px] uppercase tracking-widest text-muted-foreground mt-1">{s.l}</div>
              </div>
            ))}
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16">
            {[
              { icon: GraduationCap, title: "Complete a Course", desc: "Finish all modules and pass the final assessment to earn your certificate." },
              { icon: Shield, title: "Digitally Verified", desc: "Each certificate includes a unique verification ID that employers can validate." },
              { icon: ExternalLink, title: "Share Everywhere", desc: "Add to LinkedIn, share on social media, or embed on your portfolio site." },
            ].map((item, i) => (
              <motion.div
                key={item.title}
                initial={{ opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: i * 0.1 }}
                viewport={{ once: true }}
                className="relative bg-card rounded-2xl border border-border p-8 text-center hover:border-primary/30 hover:shadow-xl hover:shadow-primary/5 transition-all group overflow-hidden"
              >
                <item.icon className="h-8 w-8 text-foreground mx-auto mb-4" />
                <h3 className="font-heading font-semibold text-lg mb-2">{item.title}</h3>
                <p className="text-muted-foreground text-sm leading-relaxed">{item.desc}</p>
              </motion.div>
            ))}
          </div>

          {/* User's Earned Certificates */}
          {user && certificates && certificates.length > 0 && (
            <motion.div {...fadeUp} className="mb-16">
              <h2 className="font-heading text-xl sm:text-2xl font-bold mb-6 text-center">Your Certificates</h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
                {certificates.map((cert) => {
                  const certDate = new Date(cert.issued_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
                  const programme = certificateProgramme(cert.course ?? { id: cert.course_id });
                  const isLatest = certificates[0]?.id === cert.id;
                  const shouldAutoDownload = autoDownloadFlag === "latest" && isLatest;
                  const data: SecCertificateData = {
                    studentName: userName,
                    programmeTitle: programme.title,
                    badgeLabel: programme.badgeLabel,
                    focus: programme.focus,
                    icon: programme.icon,
                    trainingPeriod: trainingPeriod(cert.startedAt, cert.issued_at),
                    duration: durationLabel(cert.course?.duration_weeks),
                    level: levelLabel(cert.course?.difficulty),
                    issued: issuedLabel(cert.issued_at),
                    certificateNumber: certificateNumber(programme, cert.issued_at, cert.verification_code),
                    verifyUrl: siteUrl(`/verify/${cert.verification_code}`),
                  };
                  return (
                    <CertificateCardWithDownload
                      key={cert.id}
                      date={certDate}
                      certId={cert.verification_code}
                      data={data}
                      autoDownload={shouldAutoDownload}
                      onAutoDownloaded={() => {
                        const next = new URLSearchParams(searchParams);
                        next.delete("download");
                        setSearchParams(next, { replace: true });
                      }}
                    />
                  );
                })}
              </div>
            </motion.div>
          )}

          {user && !isLoading && certificates.length === 0 && (
            <motion.div {...fadeUp} className="max-w-2xl mx-auto mb-16 text-center bg-card rounded-2xl border border-border p-10">
              <Award className="h-12 w-12 text-muted-foreground/30 mx-auto mb-3" />
              <p className="text-muted-foreground">You haven't earned any certificates yet. Complete a course to receive one automatically.</p>
            </motion.div>
          )}

          {/* Sample Certificate Preview (preview-only, no download until a course is completed) */}
          <motion.div {...fadeUp} id="sample" className="max-w-3xl mx-auto scroll-mt-24">
            <h2 className="font-heading text-xl sm:text-2xl font-bold mb-6 text-center">
              {user && certificates && certificates.length > 0 ? "Certificate Preview" : "Sample Certificate"}
            </h2>
            <p className="text-muted-foreground text-xs sm:text-sm text-center mb-6 sm:mb-8 max-w-xl mx-auto px-2">
              Below is what your certificate will look like, fully branded with a unique ID and verification link.
              {(!user || certificates.length === 0) && (
                <span className="block mt-2 text-xs">Complete a course to unlock download &amp; sharing.</span>
              )}
            </p>
            {/* Scaled to fit the viewport width on every device - the PDF
                download still renders at full A4 resolution. */}
            <div className="max-w-3xl mx-auto rounded-xl overflow-hidden shadow-xl border border-border/60">
              <ScaledCertificate>
                <SecCertificate {...SAMPLE_CERTIFICATE} studentName={user ? userName : SAMPLE_CERTIFICATE.studentName} />
              </ScaledCertificate>
            </div>
          </motion.div>

          <motion.div {...fadeUp} className="mt-20 max-w-3xl mx-auto text-center bg-gradient-to-br from-primary/5 to-accent/5 rounded-3xl border border-primary/15 p-10">
            <Award className="h-10 w-10 text-foreground mx-auto mb-4" />
            <h3 className="font-heading text-2xl font-bold mb-2">Ready to earn yours?</h3>
            <p className="text-muted-foreground mb-6 max-w-md mx-auto">Browse our catalog of cloud, AI, and DevOps courses. Each one ends with a verifiable certificate.</p>
            <Button size="lg" asChild className="hover-scale">
              <Link to="/courses">Browse Courses</Link>
            </Button>
          </motion.div>
        </div>
      </section>

      <Footer />
    </div>
  );
}


/**
 * Fits the fixed A4 certificate surface into any container width by measuring
 * the wrapper and applying a uniform CSS scale; the inner canvas stays full size.
 */
function ScaledCertificate({ children }: { children: React.ReactNode }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(0);

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const update = () => setScale(Math.min(1, el.clientWidth / CERTIFICATE_WIDTH));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  return (
    <div
      ref={wrapRef}
      className="w-full overflow-hidden"
      style={{ height: scale > 0 ? Math.round(CERTIFICATE_HEIGHT * scale) : 200, visibility: scale > 0 ? "visible" : "hidden" }}
    >
      <div style={{ width: CERTIFICATE_WIDTH, height: CERTIFICATE_HEIGHT, transform: `scale(${scale})`, transformOrigin: "top left" }}>
        {children}
      </div>
    </div>
  );
}

const PDF_SCALE = 2;

/*
 * html2canvas finds each font's baseline with a 1×1 GIF probe image. Tailwind's
 * preflight makes every img display:block, which breaks that probe and drops all
 * text about half a line in the PDF. This rule restores only the probe.
 */
const BASELINE_PROBE_FIX =
  'img[src^="data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP"]{display:inline !important;vertical-align:baseline !important}';

async function captureCertificate(surface: HTMLElement) {
  const style = document.createElement("style");
  style.textContent = BASELINE_PROBE_FIX;
  document.head.appendChild(style);
  try {
    return await html2canvas(surface, {
      scale: PDF_SCALE,
      useCORS: true,
      backgroundColor: "#ffffff",
      width: CERTIFICATE_WIDTH,
      height: CERTIFICATE_HEIGHT,
      logging: false,
    });
  } finally {
    style.remove();
  }
}

function CertificateCardWithDownload({
  date, certId, data, autoDownload, onAutoDownloaded,
}: {
  date: string; certId: string; data: SecCertificateData;
  autoDownload?: boolean; onAutoDownloaded?: () => void;
}) {
  const certRef = useRef<HTMLDivElement>(null);
  const [downloading, setDownloading] = useState(false);
  const [showCert, setShowCert] = useState(false);

  const handleDownload = useCallback(async () => {
    setShowCert(true);
    setDownloading(true);
    try {
      await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
      try { await document.fonts?.ready; } catch { /* older browsers */ }
      const surface = certRef.current;
      if (!surface) throw new Error("Certificate surface is unavailable");
      await Promise.all(Array.from(surface.querySelectorAll("img")).map(async (image) => {
        if (image.complete && image.naturalWidth > 0) return;
        try { await image.decode(); } catch { /* html2canvas will report an asset error */ }
      }));
      const canvas = await captureCertificate(surface);
      // A4 landscape, matching the approved certificate template.
      const pdf = new jsPDF({ orientation: "landscape", unit: "mm", format: "a4" });
      pdf.addImage(canvas.toDataURL("image/png"), "PNG", 0, 0, 297, 210);
      pdf.save(`${data.certificateNumber}.pdf`);
      tikTokEvent("Download", {
        content_id: certId,
        content_name: data.programmeTitle,
        content_type: "certificate",
      });
      // Meta has no canonical "Download" event - use a custom event so
      // it shows up under Events Manager → Custom Conversions.
      metaCustomEvent("DownloadCertificate", {
        content_ids: [certId],
        content_name: data.programmeTitle,
        content_type: "certificate",
      });
    } catch (e) {
      console.error("PDF generation failed", e);
      toast({ title: "Certificate download failed", description: "Please try again.", variant: "destructive" });
    } finally {
      setDownloading(false);
      setShowCert(false);
    }
  }, [certId, data]);

  // Auto-trigger PDF generation once when the user lands here from the
  // "Course completed!" notification.
  useEffect(() => {
    if (!autoDownload) return;
    const t = setTimeout(() => {
      handleDownload();
      onAutoDownloaded?.();
    }, 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoDownload]);

  return (
    <>
      <motion.div
        whileHover={{ y: -4 }}
        transition={{ type: "spring", stiffness: 300 }}
        className="bg-card border border-border rounded-xl p-4 sm:p-6 flex flex-col sm:flex-row items-start gap-3 sm:gap-4 hover:border-primary/30 hover:shadow-lg transition-all"
      >
        <div className="flex items-start gap-3 sm:gap-4 w-full sm:w-auto sm:flex-1 min-w-0">
          <Award className="h-8 w-8 text-foreground shrink-0 mt-0.5" />
          <div className="flex-1 min-w-0">
            <h3 className="font-heading font-semibold text-sm leading-snug break-words">{data.programmeTitle}</h3>
            <p className="text-muted-foreground text-xs mt-1">Issued {date}</p>
            <p className="text-muted-foreground text-xs font-mono truncate">{data.certificateNumber}</p>
            <Link to={`/verify/${certId}`} className="text-xs text-primary hover:underline inline-flex items-center gap-1 mt-1">
              <Shield className="h-3 w-3 text-muted-foreground" /> Verify
            </Link>
          </div>
        </div>
        <div className="flex flex-row sm:flex-col items-center sm:items-end justify-between gap-2 shrink-0 w-full sm:w-auto pt-2 sm:pt-0 border-t sm:border-t-0 border-border/40">
          <div className="flex items-center gap-1 text-xs text-emerald-600 font-medium">
            <CheckCircle2 className="h-4 w-4" />
            Verified
          </div>
          <Button
            size="sm"
            variant="outline"
            className="text-xs h-8 px-3"
            onClick={handleDownload}
            disabled={downloading}
          >
            {downloading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Download className="h-3 w-3 mr-1" />}
            Download PDF
          </Button>
        </div>
      </motion.div>
      {showCert && (
        <div className="fixed -left-[9999px] top-0">
          <div ref={certRef}>
            <SecCertificate {...data} />
          </div>
        </div>
      )}
    </>
  );
}
