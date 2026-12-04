import { Award, BrainCircuit, Cloud, Database, ShieldCheck } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import logo from "@/assets/certificate/logo.png";
import signature from "@/assets/certificate/signature.png";
import type { CertificateIcon } from "@/lib/certificate-template";

/** A4 landscape at 96 dpi; the PDF is exported at exactly this ratio. */
export const CERTIFICATE_WIDTH = 1123;
export const CERTIFICATE_HEIGHT = 794;

export interface SecCertificateData {
  studentName: string;
  programmeTitle: string;
  badgeLabel: string;
  focus: string[];
  icon: CertificateIcon;
  trainingPeriod: string;
  duration: string;
  level: string;
  issued: string;
  certificateNumber: string;
  verifyUrl?: string;
}

const PURPLE = "#4a2470";
const PURPLE_DARK = "#3a1a5e";
const MUTED = "#6b6480";
const INK = "#1f1b2d";
const GENERIC_FOCUS = ["Instructor-led learning", "Practical labs", "Assessed capstone project"];

const ICONS = { cloud: Cloud, shield: ShieldCheck, database: Database, ai: BrainCircuit, award: Award } as const;

/*
 * Layout uses absolute positions and inline styles only: html2canvas reproduces
 * fixed geometry exactly, whereas flex baselines and utility classes drift in the PDF.
 */
const abs = (top: number, extra: React.CSSProperties = {}): React.CSSProperties => ({
  position: "absolute", top, left: 0, right: 0, textAlign: "center", ...extra,
});

function Badge({ icon, label, level }: { icon: CertificateIcon; label: string; level: string }) {
  const Icon = ICONS[icon] ?? Award;
  return (
    <div style={{ position: "relative", width: 136, height: 150 }}>
      <svg viewBox="0 0 136 150" style={{ position: "absolute", inset: 0, width: 136, height: 150 }} fill="none">
        <polygon points="68,3 132,39 132,111 68,147 4,111 4,39" fill="#ffffff" stroke={PURPLE} strokeWidth="2.5" />
        <polygon points="68,11 125,43 125,107 68,139 11,107 11,43" fill="none" stroke={PURPLE} strokeOpacity="0.25" strokeWidth="1" />
      </svg>
      <div style={abs(30, { fontSize: 8, fontWeight: 700, letterSpacing: "0.12em", color: PURPLE_DARK, lineHeight: "10px" })}>
        SILICON EDGE
      </div>
      <div style={abs(40, { fontSize: 6, letterSpacing: "0.2em", color: MUTED, lineHeight: "8px" })}>CONSULTING</div>
      <div style={{ position: "absolute", top: 52, left: 52, width: 32, height: 32 }}>
        <Icon style={{ width: 32, height: 32, color: PURPLE, display: "block" }} strokeWidth={1.6} />
      </div>
      <div
        style={abs(88, {
          left: 18, right: 18, fontSize: 8, fontWeight: 700, letterSpacing: "0.06em", color: PURPLE_DARK,
          lineHeight: "10px", textTransform: "uppercase",
        })}
      >
        {label}
      </div>
      <div
        style={abs(112, {
          left: 24, right: 24, height: 13, lineHeight: "13px", background: PURPLE, color: "#ffffff",
          fontSize: 6.5, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase",
        })}
      >
        {level} level
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string }) {
  return (
    <div style={{ flex: 1, textAlign: "center" }}>
      <div style={{ fontSize: 10, letterSpacing: "0.14em", color: MUTED, textTransform: "uppercase", lineHeight: "14px" }}>
        {label}
      </div>
      <div style={{ fontSize: 16, color: INK, lineHeight: "24px", marginTop: 4, whiteSpace: "nowrap" }}>{value}</div>
    </div>
  );
}

export function SecCertificate(props: SecCertificateData) {
  const focus = props.focus.length ? props.focus : GENERIC_FOCUS;
  const nameSize = props.studentName.length > 30 ? 34 : 42;
  return (
    <div
      data-certificate-surface
      style={{
        position: "relative", width: CERTIFICATE_WIDTH, height: CERTIFICATE_HEIGHT, background: "#ffffff",
        overflow: "hidden", fontFamily: "Arial, Helvetica, sans-serif", color: INK,
      }}
    >
      {/* Frame and accent bar */}
      <div style={{ position: "absolute", inset: 28, border: `1px solid ${PURPLE}` }} />
      <div style={{ position: "absolute", top: 28, left: 28, width: 7, height: 130, background: PURPLE_DARK }} />

      {/* Header */}
      <img src={logo} alt="Silicon Edge Consulting" style={{ position: "absolute", top: 58, left: 70, height: 50 }} />
      <div
        style={{
          position: "absolute", top: 66, right: 70, textAlign: "right", fontSize: 11, lineHeight: "15px",
          letterSpacing: "0.04em", color: MUTED,
        }}
      >
        PRACTICAL LEARNING
        <br />
        PROFESSIONAL DEVELOPMENT
      </div>

      {/* Title block */}
      <div style={abs(118, { fontSize: 50, lineHeight: "58px", fontWeight: 700, color: PURPLE, letterSpacing: "0.02em" })}>
        CERTIFICATE
      </div>
      <div style={abs(176, { fontSize: 13, lineHeight: "18px", letterSpacing: "0.3em", color: MUTED })}>OF COMPLETION</div>
      <div style={{ position: "absolute", top: 204, left: (CERTIFICATE_WIDTH - 70) / 2, width: 70, height: 2, background: PURPLE }} />

      <div style={abs(222, { fontSize: 14, lineHeight: "20px", color: MUTED })}>This is to certify that</div>
      <div
        style={abs(248, {
          fontFamily: "'Noto Serif', Georgia, 'Times New Roman', serif", fontSize: nameSize, lineHeight: "56px",
          color: INK, whiteSpace: "nowrap",
        })}
      >
        {props.studentName}
      </div>
      <div style={{ position: "absolute", top: 308, left: (CERTIFICATE_WIDTH - 600) / 2, width: 600, height: 1, background: "#d9d3e3" }} />

      <div style={abs(320, { fontSize: 14, lineHeight: "20px", color: MUTED })}>has successfully completed the</div>
      <div style={abs(346, { fontSize: 27, lineHeight: "36px", fontWeight: 700, color: PURPLE })}>{props.programmeTitle}</div>

      <div style={abs(392, { left: 220, right: 220, fontSize: 14, lineHeight: "21px", color: "#374151" })}>
        This certificate recognises completion of the programme&rsquo;s instructor-led learning and practical
        activities, delivered by Silicon Edge Consulting.
      </div>

      {/* Programme focus band */}
      <div style={{ position: "absolute", top: 446, left: 120, right: 120, height: 56, background: "#f3eff8" }}>
        <div style={abs(10, { fontSize: 9.5, fontWeight: 700, letterSpacing: "0.14em", color: MUTED, lineHeight: "14px" })}>
          PROGRAMME FOCUS
        </div>
        <div style={abs(28, { fontSize: 14, lineHeight: "20px", color: PURPLE, whiteSpace: "nowrap" })}>
          {focus.join("  •  ")}
        </div>
      </div>

      {/* Details */}
      <div style={{ position: "absolute", top: 520, left: 90, right: 90, display: "flex" }}>
        <Detail label="Training period" value={props.trainingPeriod} />
        <Detail label="Duration" value={props.duration} />
        <Detail label="SEC course level" value={props.level} />
        <Detail label="Issued" value={props.issued} />
      </div>

      {/* Signature */}
      <img src={signature} alt="Signature of Tayo Ayodele" style={{ position: "absolute", top: 596, left: 84, height: 58 }} />
      <div style={{ position: "absolute", top: 660, left: 70, width: 260, height: 1, background: "#cfc8da" }} />
      <div style={{ position: "absolute", top: 668, left: 70, fontSize: 15, fontWeight: 700, lineHeight: "20px", color: INK }}>
        Tayo Ayodele
      </div>
      <div style={{ position: "absolute", top: 690, left: 70, fontSize: 11.5, lineHeight: "16px", color: MUTED }}>
        MD/CEO&nbsp;&nbsp;|&nbsp;&nbsp;Silicon Edge Consulting
      </div>

      {/* Badge */}
      <div style={{ position: "absolute", top: 570, left: (CERTIFICATE_WIDTH - 136) / 2 }}>
        <Badge icon={props.icon} label={props.badgeLabel} level={props.level} />
      </div>

      {/* Verification */}
      {props.verifyUrl && (
        <>
          <div
            style={{
              position: "absolute", top: 622, right: 186, textAlign: "right", fontSize: 11, lineHeight: "18px", color: MUTED,
            }}
          >
            <div style={{ letterSpacing: "0.08em", color: PURPLE }}>CERTIFICATE VERIFICATION</div>
            <div style={{ color: INK }}>Scan to verify this certificate</div>
            <div>siliconedgec.com/verify</div>
          </div>
          <div style={{ position: "absolute", top: 604, right: 76, width: 96, height: 96, background: "#ffffff" }}>
            <QRCodeSVG value={props.verifyUrl} size={96} level="M" fgColor={INK} />
          </div>
        </>
      )}

      {/* Footer */}
      <div style={{ position: "absolute", top: 726, left: 56, right: 56, height: 1, background: "#e5e0ec" }} />
      <div style={{ position: "absolute", top: 734, left: 70, fontSize: 10.5, lineHeight: "16px", color: MUTED }}>
        Certificate No.&nbsp; {props.certificateNumber}
      </div>
      <div style={{ position: "absolute", top: 734, right: 70, fontSize: 10.5, lineHeight: "16px", color: MUTED }}>
        siliconedgec.com
      </div>
    </div>
  );
}
