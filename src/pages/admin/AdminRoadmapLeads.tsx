import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Download, Loader2, Mail, MessageCircle, Route, Search, StickyNote } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { adminReportRefresh } from "@/lib/admin-report-refresh";
import { isPaidEnrollment } from "@/lib/analytics-helpers";
import { classifyChannel, CHANNEL_BADGE, type Channel } from "@/lib/channel-attribution";
import { CustomDateRange, inCustomRange, useUserEmails } from "@/components/admin/CustomDateRange";
import { PROGRAM_ORDER, PROGRAMS, programForSlug } from "@/lib/career-roadmap";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "@/hooks/use-toast";

export const ROADMAP_STATUSES = [
  { id: "new", label: "New" },
  { id: "contacted", label: "Contacted" },
  { id: "interested", label: "Interested" },
  { id: "enrolled", label: "Enrolled" },
  { id: "not_interested", label: "Not Interested" },
] as const;

type Lead = {
  id: string; contact_name: string; email: string; phone: string | null; course_id: string | null;
  created_at: string; status: string; internal_notes: string | null; is_test: boolean;
  email_consent: boolean; whatsapp_consent: boolean; attribution: Record<string, string> | null; country: string | null;
};

export function leadChannel(a: Record<string, string> | null | undefined): Channel {
  const at = a ?? {};
  if (at.gclid || at.gbraid || at.wbraid) return classifyChannel({ utm_source: at.utm_source || "google", utm_medium: at.utm_medium || "cpc" });
  return classifyChannel({ utm_source: at.utm_source, utm_medium: at.utm_medium, referrer: at.referrer });
}

/** Quote every cell and neutralise spreadsheet formulas from visitor-supplied text. */
export function csvCell(v: unknown): string {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return `"${s.replace(/"/g, '""')}"`;
}

const statusLabel = (id: string) => ROADMAP_STATUSES.find((s) => s.id === id)?.label ?? id;

export default function AdminRoadmapLeads() {
  const qc = useQueryClient();
  const [search, setSearch] = useState("");
  const [program, setProgram] = useState("all");
  const [channel, setChannel] = useState("all");
  const [range, setRange] = useState("all");
  const [cFrom, setCFrom] = useState("");
  const [cTo, setCTo] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const emails = useUserEmails();

  // Filtered in the database so the tab never downloads unrelated leads or enrolments.
  const { data: leads = [], isLoading } = useQuery({
    queryKey: ["admin-roadmap-leads"],
    queryFn: async () => {
      const out: Lead[] = [];
      for (let from = 0; out.length < 10000; from += 1000) {
        const { data, error } = await supabase.from("business_leads").select("*")
          .eq("lead_type", "roadmap").eq("is_test", false)
          .order("created_at", { ascending: false }).range(from, from + 999);
        if (error) throw error;
        out.push(...((data ?? []) as unknown as Lead[]));
        if (!data || data.length < 1000) break;
      }
      return out;
    },
    ...adminReportRefresh,
  });

  const funnelSlugs = PROGRAM_ORDER.flatMap((k) => [PROGRAMS[k].slug, ...(PROGRAMS[k].legacySlugs ?? [])]);
  const { data: courses = [] } = useQuery({
    queryKey: ["admin-roadmap-courses"],
    queryFn: async () => (await supabase.from("courses").select("id, title, slug").in("slug", funnelSlugs)).data ?? [],
    ...adminReportRefresh,
  });

  const courseIds = useMemo(() => (courses as any[]).map((c) => c.id), [courses]);
  const { data: enrollments = [] } = useQuery({
    queryKey: ["admin-roadmap-enrollments", courseIds],
    enabled: courseIds.length > 0,
    queryFn: async () => (await supabase.from("enrollments").select("user_id, course_id, payment_status")
      .in("course_id", courseIds).in("payment_status", ["paid", "confirmed"])).data ?? [],
    ...adminReportRefresh,
  });

  const courseById = useMemo(() => new Map((courses as any[]).map((c) => [c.id, c])), [courses]);
  const programOf = (courseId: string | null) => programForSlug(courseById.get(courseId ?? "")?.slug)?.key ?? null;

  // A lead is a confirmed paid student when an account with the same email holds a paid enrolment for that course.
  const paidKeys = useMemo(() => {
    const s = new Set<string>();
    (enrollments as any[]).filter(isPaidEnrollment).forEach((e) => {
      const em = (emails.get(e.user_id) || "").trim().toLowerCase();
      if (em) s.add(`${em}|${e.course_id}`);
    });
    return s;
  }, [enrollments, emails]);
  const isPaid = (l: Lead) => paidKeys.has(`${l.email.trim().toLowerCase()}|${l.course_id}`);

  const filtered = useMemo(() => {
    const now = Date.now();
    const days: Record<string, number> = { "7d": 7, "30d": 30, "90d": 90 };
    const q = search.trim().toLowerCase();
    return (leads as Lead[]).filter((l) => {
      if (program !== "all" && programOf(l.course_id) !== program) return false;
      if (channel !== "all" && leadChannel(l.attribution) !== channel) return false;
      if (range === "custom" ? !inCustomRange(l.created_at, cFrom, cTo) : range !== "all" && now - +new Date(l.created_at) > days[range] * 86400000) return false;
      if (q) {
        const a = l.attribution ?? {};
        return [l.contact_name, l.email, l.phone, a.utm_campaign, a.utm_source].some((v) => (v ?? "").toLowerCase().includes(q));
      }
      return true;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leads, program, channel, range, cFrom, cTo, search, courseById]);

  const stats = useMemo(() => {
    const all = leads as Lead[];
    const byProgram = PROGRAM_ORDER.map((k) => ({ key: k, count: all.filter((l) => programOf(l.course_id) === k).length }));
    const byChannel = new Map<Channel, number>();
    all.forEach((l) => { const c = leadChannel(l.attribution); byChannel.set(c, (byChannel.get(c) ?? 0) + 1); });
    const paid = all.filter(isPaid).length;
    return {
      total: all.length, paid, byProgram,
      byChannel: [...byChannel.entries()].sort((a, b) => b[1] - a[1]),
      emailConsent: all.filter((l) => l.email_consent).length,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [leads, paidKeys, courseById]);

  const updateLead = useMutation({
    mutationFn: async (patch: { id: string; status?: string; internal_notes?: string }) => {
      const { id, ...fields } = patch;
      const { error } = await supabase.from("business_leads").update(fields).eq("id", id);
      if (error) throw error;
    },
    onSuccess: (_d, v) => {
      qc.invalidateQueries({ queryKey: ["admin-roadmap-leads"] });
      qc.invalidateQueries({ queryKey: ["hub-business-leads"] });
      toast({ title: v.internal_notes !== undefined ? "Notes saved" : "Status updated" });
    },
    onError: (e: any) => toast({ title: "Could not update lead", description: e.message, variant: "destructive" }),
  });

  const selected = (leads as Lead[]).find((l) => l.id === selectedId) ?? null;

  const exportCsv = () => {
    const header = ["Name", "Email", "WhatsApp", "Programme", "Course", "Captured at", "Source", "UTM source", "UTM medium", "UTM campaign", "UTM content", "UTM term", "Google click", "Referrer", "Email consent", "WhatsApp consent", "Status", "Paid enrolment", "Notes"];
    const rows = filtered.map((l) => {
      const a = l.attribution ?? {};
      const p = programOf(l.course_id);
      return [
        l.contact_name, l.email, l.phone ?? "", p ? PROGRAMS[p].label : "", courseById.get(l.course_id ?? "")?.title ?? "",
        new Date(l.created_at).toISOString(), leadChannel(a), a.utm_source, a.utm_medium, a.utm_campaign, a.utm_content, a.utm_term,
        a.gclid ? "yes" : "", a.referrer, l.email_consent ? "yes" : "no", l.whatsapp_consent ? "yes" : "no",
        statusLabel(l.status), isPaid(l) ? "yes" : "no", l.internal_notes ?? "",
      ].map(csvCell).join(",");
    });
    const blob = new Blob([[header.map(csvCell).join(","), ...rows].join("\n")], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `career-roadmap-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-primary to-accent">
            <Route className="h-5 w-5 text-primary-foreground" />
          </div>
          <div>
            <h1 className="font-heading text-2xl font-bold">Cohort Leads</h1>
            <p className="text-sm text-muted-foreground">Leads captured on /career-roadmap. Test entries are excluded.</p>
          </div>
        </div>
        <Button variant="outline" onClick={exportCsv} disabled={!filtered.length}><Download className="mr-2 h-4 w-4" />Export CSV</Button>
      </div>

      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          { label: "Captured leads", value: stats.total },
          { label: "Confirmed paid students", value: stats.paid, hint: "Same email, paid enrolment on the chosen course" },
          { label: "Lead to paid", value: stats.total ? `${Math.round((stats.paid / stats.total) * 100)}%` : "-" },
          { label: "Email updates consent", value: stats.emailConsent },
        ].map((c) => (
          <div key={c.label} className="rounded-xl border border-border bg-card p-4" title={c.hint}>
            <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{c.label}</p>
            <p className="mt-1 font-heading text-2xl font-bold">{c.value}</p>
          </div>
        ))}
      </div>
      <p className="-mt-3 text-xs text-muted-foreground">
        Website visitors and enrolment attempts are reported in Google Analytics (career_roadmap_view, enrollment_started); purchases count only confirmed payments.
      </p>

      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Leads by programme</p>
          <div className="space-y-2">
            {stats.byProgram.map(({ key, count }) => (
              <button key={key} onClick={() => setProgram(program === key ? "all" : key)}
                className={`flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left text-sm transition ${program === key ? "bg-primary/10" : "hover:bg-muted"}`}>
                <span className="w-40 shrink-0">{PROGRAMS[key].label}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                  <span className="block h-full rounded-full bg-primary" style={{ width: `${stats.total ? (count / stats.total) * 100 : 0}%` }} />
                </span>
                <span className="w-8 text-right font-semibold tabular-nums">{count}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-widest text-muted-foreground">Leads by advertising source</p>
          <div className="flex flex-wrap gap-2">
            {stats.byChannel.length === 0 && <p className="text-sm text-muted-foreground">No leads yet.</p>}
            {stats.byChannel.map(([ch, n]) => (
              <button key={ch} onClick={() => setChannel(channel === ch ? "all" : ch)}
                className={`rounded-full border px-3 py-1.5 text-xs transition ${CHANNEL_BADGE[ch]} ${channel === ch ? "ring-2 ring-primary/40" : ""}`}>
                {ch} · {n}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="grid gap-3 md:grid-cols-[1fr_180px_180px_160px]">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input className="pl-9" placeholder="Search name, email, phone or campaign..." value={search} onChange={(e) => setSearch(e.target.value)} />
        </div>
        <Select value={program} onValueChange={setProgram}>
          <SelectTrigger aria-label="Filter by programme"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All programmes</SelectItem>
            {PROGRAM_ORDER.map((k) => <SelectItem key={k} value={k}>{PROGRAMS[k].label}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={channel} onValueChange={setChannel}>
          <SelectTrigger aria-label="Filter by source"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All sources</SelectItem>
            {stats.byChannel.map(([ch]) => <SelectItem key={ch} value={ch}>{ch}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={range} onValueChange={setRange}>
          <SelectTrigger aria-label="Filter by date"><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All time</SelectItem>
            <SelectItem value="7d">Last 7 days</SelectItem>
            <SelectItem value="30d">Last 30 days</SelectItem>
            <SelectItem value="90d">Last 90 days</SelectItem>
            <SelectItem value="custom">Custom range</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {range === "custom" && <CustomDateRange from={cFrom} to={cTo} onChange={(f, t) => { setCFrom(f); setCTo(t); }} />}

      <div className="overflow-hidden rounded-2xl border border-border bg-card">
        {isLoading ? (
          <div className="p-12 text-center"><Loader2 className="mx-auto h-6 w-6 animate-spin text-primary" /></div>
        ) : filtered.length === 0 ? (
          <p className="p-12 text-center text-muted-foreground">No roadmap leads match your filters.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted/40 text-left text-xs uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-semibold">Lead</th>
                  <th className="px-4 py-3 font-semibold">Programme</th>
                  <th className="px-4 py-3 font-semibold">Source / campaign</th>
                  <th className="px-4 py-3 font-semibold">Consent</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Captured</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filtered.map((l) => {
                  const a = l.attribution ?? {};
                  const p = programOf(l.course_id);
                  const ch = leadChannel(a);
                  return (
                    <tr key={l.id} className="cursor-pointer hover:bg-muted/30" onClick={() => { setSelectedId(l.id); setNotes(l.internal_notes ?? ""); }}>
                      <td className="px-4 py-3">
                        <p className="font-medium">{l.contact_name}</p>
                        <p className="text-xs text-muted-foreground">{l.email}{l.phone ? ` · ${l.phone}` : ""}</p>
                      </td>
                      <td className="px-4 py-3">{p ? PROGRAMS[p].label : courseById.get(l.course_id ?? "")?.title ?? "-"}</td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className={`border text-[10px] ${CHANNEL_BADGE[ch]}`}>{ch}</Badge>
                        {a.utm_campaign && <p className="mt-1 text-xs text-muted-foreground">{a.utm_campaign}</p>}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted-foreground">
                        Email {l.email_consent ? "yes" : "no"} · WhatsApp {l.whatsapp_consent ? "yes" : "no"}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1">
                          <Badge variant="outline" className="text-[10px]">{statusLabel(l.status)}</Badge>
                          {isPaid(l) && <Badge className="bg-green-600 text-[10px] text-white hover:bg-green-600">Paid enrolment</Badge>}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-muted-foreground">{new Date(l.created_at).toLocaleString()}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog open={!!selected} onOpenChange={(o) => { if (!o) setSelectedId(null); }}>
        <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
          {selected && (() => {
            const a = selected.attribution ?? {};
            const p = programOf(selected.course_id);
            const rows: [string, string | null | undefined][] = [
              ["Email", selected.email],
              ["WhatsApp", selected.phone],
              ["Programme", p ? PROGRAMS[p].label : null],
              ["Course", courseById.get(selected.course_id ?? "")?.title],
              ["Captured", new Date(selected.created_at).toLocaleString()],
              ["Source", leadChannel(a)],
              ["UTM source / medium", [a.utm_source, a.utm_medium].filter(Boolean).join(" / ")],
              ["Campaign", [a.utm_campaign, a.utm_content, a.utm_term].filter(Boolean).join(" · ")],
              ["Google Ads click", a.gclid || a.gbraid || a.wbraid ? "Yes" : null],
              ["Referring page", a.referrer],
              ["Email updates consent", selected.email_consent ? "Yes" : "No"],
              ["WhatsApp updates consent", selected.whatsapp_consent ? "Yes" : "No"],
              ["Enrolment", isPaid(selected) ? "Paid enrolment confirmed" : "No paid enrolment found"],
            ];
            return (
              <>
                <DialogHeader><DialogTitle className="font-heading">{selected.contact_name}</DialogTitle></DialogHeader>
                <dl className="grid grid-cols-[150px_1fr] gap-x-3 gap-y-2 text-sm">
                  {rows.filter(([, v]) => v).map(([k, v]) => (
                    <div key={k} className="contents"><dt className="text-muted-foreground">{k}</dt><dd className="break-words">{v}</dd></div>
                  ))}
                </dl>
                <div className="flex flex-wrap gap-2">
                  <Button asChild size="sm" variant="outline"><a href={`mailto:${selected.email}`}><Mail className="mr-1.5 h-4 w-4" />Email</a></Button>
                  {selected.phone && (
                    <Button asChild size="sm" variant="outline">
                      <a href={`https://wa.me/${selected.phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer"><MessageCircle className="mr-1.5 h-4 w-4 text-green-600" />WhatsApp</a>
                    </Button>
                  )}
                </div>
                {!selected.email_consent && !selected.whatsapp_consent && (
                  <p className="text-xs text-muted-foreground">No marketing consent: reply about their roadmap enquiry only.</p>
                )}
                <div>
                  <label htmlFor="roadmap-lead-status" className="mb-1 block text-sm font-medium">Follow-up status</label>
                  <Select value={selected.status} onValueChange={(status) => updateLead.mutate({ id: selected.id, status })}>
                    <SelectTrigger id="roadmap-lead-status"><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {ROADMAP_STATUSES.map((s) => <SelectItem key={s.id} value={s.id}>{s.label}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <label htmlFor="roadmap-lead-notes" className="mb-1 flex items-center gap-1.5 text-sm font-medium"><StickyNote className="h-4 w-4" />Internal notes</label>
                  <Textarea id="roadmap-lead-notes" rows={4} maxLength={4000} value={notes} onChange={(e) => setNotes(e.target.value)} />
                  <Button size="sm" className="mt-2" disabled={updateLead.isPending || notes === (selected.internal_notes ?? "")}
                    onClick={() => updateLead.mutate({ id: selected.id, internal_notes: notes })}>Save notes</Button>
                </div>
              </>
            );
          })()}
        </DialogContent>
      </Dialog>
    </div>
  );
}
