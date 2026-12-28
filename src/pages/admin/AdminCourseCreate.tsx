import { useState, useRef, useEffect } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft, ArrowRight, Check, Upload, Image, Loader2, Save, Send, Video, FileAudio, File, X, Eye, EyeOff
} from "lucide-react";
import { formatNaira } from "@/lib/format-currency";
import { logAdminActivity } from "@/lib/admin-logger";
import { CurriculumBuilder } from "@/components/admin/CurriculumBuilder";
import { courses as staticCourses } from "@/data/courses";
import { resolveCourseDurationWeeks, resolveCourseStartDate } from "@/hooks/useCourses";
import { IMMUTABLE_CACHE_CONTROL, prepareImageForUpload, uniqueStoragePath } from "@/lib/image-upload";
import { resolveMediaUrl } from "@/lib/media-url";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const STEPS = [
  { label: "Basics", description: "Title, category & cover" },
  { label: "Curriculum", description: "Modules, lessons & quizzes" },
  { label: "Additional", description: "Pricing, outcomes & publish" },
];

const PRODUCT_TYPES = ["Simple Product", "Grouped Product", "External Product", "Variable Product"];
const COURSE_TYPES = ["Virtual Course", "Downloadable Course", "Tutor-Led Program"];
const DIFFICULTIES = ["Beginner", "Intermediate", "Expert"];

const inputClass = "w-full px-3 py-2 rounded-lg border border-border bg-background text-sm focus:outline-none focus:ring-2 focus:ring-primary/30";

export default function AdminCourseCreate() {
  const navigate = useNavigate();
  const { courseId } = useParams();
  const isEditing = !!courseId;
  const { toast } = useToast();
  const qc = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [step, setStep] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [autoSaveTimer, setAutoSaveTimer] = useState<NodeJS.Timeout | null>(null);
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null);
  const [autoSaving, setAutoSaving] = useState(false);

  const [form, setForm] = useState({
    // Step 1
    product_type: "Simple Product",
    course_type: "Virtual Course",
    title: "",
    description: "",
    category: "",
    category_id: null as string | null,
    difficulty: "Beginner",
    duration_hours: 10,
    start_date: "",
    duration_weeks: null as number | null,
    flexible_scheduling: false,
    learning_outcomes: "",
    whats_included: "",
    // Step 2
    thumbnail_url: null as string | null,
    intro_video_url: "",
    price: 0,
    discount_price: null as number | null,
    early_bird_price: null as number | null,
    currency: "NGN",
    discount_start: "",
    discount_end: "",
    // Step 3
    max_enrollment: null as number | null,
    enrollment_start: "",
    enrollment_end: "",
    upsell_course_ids: [] as string[],
    cross_sell_course_ids: [] as string[],
    // Step 4
    purchase_note: "",
    enable_reviews: true,
    status: "draft",
    instructor_id: null as string | null,
    // Tags
    tag_ids: [] as string[],
  });

  const isUuid = UUID_REGEX.test(courseId || "");

  // Load existing course for editing
  const { data: existingCourse } = useQuery({
    queryKey: ["admin-course-edit", courseId],
    queryFn: async () => {
      if (!courseId) return null;

      if (isUuid) {
        const { data, error } = await supabase
          .from("courses")
          .select("*")
          .eq("id", courseId)
          .maybeSingle();
        if (error) console.warn("Error querying course by ID:", error);
        if (data) return data;
      } else {
        const { data, error } = await supabase
          .from("courses")
          .select("*")
          .eq("slug", courseId)
          .maybeSingle();
        if (error) console.warn("Error querying course by slug:", error);
        if (data) return data;
      }

      // Check static courses fallback
      const staticMatch = staticCourses.find(
        (sc) =>
          sc.id.toLowerCase() === courseId.toLowerCase() ||
          (sc.slug || "").toLowerCase() === courseId.toLowerCase()
      );
      if (staticMatch) {
        return {
          id: staticMatch.id,
          slug: staticMatch.slug || staticMatch.id,
          title: staticMatch.title,
          description: staticMatch.description,
          category: staticMatch.category,
          category_id: null,
          difficulty: staticMatch.difficulty,
          duration_hours: staticMatch.durationHours,
          learning_outcomes: staticMatch.learningOutcomes,
          whats_included: staticMatch.whatsIncluded ?? [],
          thumbnail_url: staticMatch.thumbnailUrl,
          price: staticMatch.price,
          discount_price: staticMatch.discountPrice ?? null,
          early_bird_price: null,
          currency: "NGN",
          is_published: staticMatch.isPublished !== false,
          status: staticMatch.isPublished !== false ? "published" : "draft",
          instructor_id: null,
          product_type: "Simple Product",
          course_type: "Virtual Course",
          intro_video_url: null,
          discount_start: null,
          discount_end: null,
          max_enrollment: null,
          enrollment_start: null,
          enrollment_end: null,
          purchase_note: null,
          enable_reviews: true,
          upsell_course_ids: [],
          cross_sell_course_ids: [],
        } as any;
      }
      return null;
    },
    enabled: isEditing,
  });

  useEffect(() => {
    if (existingCourse) {
      setForm({
        product_type: (existingCourse as any).product_type || "Simple Product",
        course_type: (existingCourse as any).course_type || "Virtual Course",
        title: existingCourse.title,
        description: existingCourse.description ?? "",
        category: existingCourse.category,
        category_id: existingCourse.category_id ?? null,
        difficulty: existingCourse.difficulty,
        duration_hours: Number(existingCourse.duration_hours),
        start_date: resolveCourseStartDate(existingCourse as any) ?? "",
        duration_weeks: resolveCourseDurationWeeks(existingCourse as any),
        flexible_scheduling: (existingCourse as any).flexible_scheduling === true,
        learning_outcomes: (existingCourse.learning_outcomes ?? []).join("\n"),
        whats_included: ((existingCourse as any).whats_included ?? []).join("\n"),
        thumbnail_url: existingCourse.thumbnail_url ?? null,
        intro_video_url: (existingCourse as any).intro_video_url ?? "",
        price: Number(existingCourse.price),
        discount_price: (existingCourse as any).discount_price ? Number((existingCourse as any).discount_price) : null,
        early_bird_price: (existingCourse as any).early_bird_price ? Number((existingCourse as any).early_bird_price) : null,
        currency: (existingCourse as any).currency ?? "NGN",
        discount_start: (existingCourse as any).discount_start ?? "",
        discount_end: (existingCourse as any).discount_end ?? "",
        max_enrollment: (existingCourse as any).max_enrollment ?? null,
        enrollment_start: (existingCourse as any).enrollment_start ?? "",
        enrollment_end: (existingCourse as any).enrollment_end ?? "",
        upsell_course_ids: (existingCourse as any).upsell_course_ids ?? [],
        cross_sell_course_ids: (existingCourse as any).cross_sell_course_ids ?? [],
        purchase_note: (existingCourse as any).purchase_note ?? "",
        enable_reviews: (existingCourse as any).enable_reviews ?? true,
        status: (existingCourse as any).status ?? "draft",
        instructor_id: existingCourse.instructor_id ?? null,
        tag_ids: [],
      });
    }
  }, [existingCourse]);

  // Load existing course tags safely (only when courseId is a valid UUID)
  const { data: existingTags = [] } = useQuery({
    queryKey: ["admin-course-tags", courseId],
    queryFn: async () => {
      if (!isUuid) return [];
      const { data, error } = await supabase.from("course_tags").select("tag_id").eq("course_id", courseId!);
      if (error) {
        console.warn("Error querying course tags:", error);
        return [];
      }
      return data.map((t) => t.tag_id);
    },
    enabled: isEditing && isUuid,
  });

  useEffect(() => {
    if (existingTags.length > 0) {
      setForm(prev => ({ ...prev, tag_ids: existingTags }));
    }
  }, [existingTags]);

  const { data: instructors = [] } = useQuery({
    queryKey: ["admin-instructors-list"],
    queryFn: async () => {
      const { data, error } = await supabase.from("instructors").select("id, name").order("name");
      if (error) throw error;
      return data;
    },
  });

  const { data: allCourses = [] } = useQuery({
    queryKey: ["admin-courses-list-all"],
    queryFn: async () => {
      const { data, error } = await supabase.from("courses").select("id, title").order("title");
      if (error) throw error;
      return data;
    },
  });

  const { data: categories = [] } = useQuery({
    queryKey: ["admin-categories-list"],
    queryFn: async () => {
      const { data, error } = await supabase.from("categories").select("id, name").order("order_index");
      if (error) throw error;
      return data;
    },
  });

  const { data: allTags = [] } = useQuery({
    queryKey: ["admin-tags-list"],
    queryFn: async () => {
      const { data, error } = await supabase.from("tags").select("id, name").order("name");
      if (error) throw error;
      return data;
    },
  });

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const prepared = await prepareImageForUpload(file, "thumbnail");
      const fileName = uniqueStoragePath("courses", prepared.ext);
      const { error } = await supabase.storage.from("course-thumbnails").upload(fileName, prepared.file, {
        cacheControl: IMMUTABLE_CACHE_CONTROL,
        upsert: false,
        contentType: prepared.contentType,
      });
      if (error) { toast({ title: "Upload failed", description: error.message, variant: "destructive" }); return; }
      const { data: urlData } = supabase.storage.from("course-thumbnails").getPublicUrl(fileName);
      setForm(prev => ({ ...prev, thumbnail_url: urlData.publicUrl }));
      toast({ title: "Thumbnail uploaded!" });
    } catch (err) {
      toast({
        title: "Upload failed",
        description: err instanceof Error ? err.message : "Could not process image.",
        variant: "destructive",
      });
    } finally {
      setUploading(false);
    }
  };

  const buildPayload = (statusOverride?: string) => ({
    title: form.title,
    description: form.description,
    category: form.category,
    category_id: form.category_id,
    difficulty: form.difficulty,
    duration_hours: form.duration_hours,
    start_date: form.start_date || null,
    duration_weeks: form.duration_weeks,
    flexible_scheduling: form.flexible_scheduling,
    learning_outcomes: form.learning_outcomes.split("\n").map(s => s.trim()).filter(Boolean),
    whats_included: form.whats_included.split("\n").map(s => s.trim()).filter(Boolean),
    thumbnail_url: form.thumbnail_url,
    price: form.price,
    is_published: (statusOverride || form.status) === "published",
    instructor_id: form.instructor_id || null,
    product_type: form.product_type,
    course_type: form.course_type,
    intro_video_url: form.intro_video_url || null,
    discount_price: form.discount_price,
    early_bird_price: form.early_bird_price,
    currency: form.currency,
    discount_start: form.discount_start || null,
    discount_end: form.discount_end || null,
    max_enrollment: form.max_enrollment,
    enrollment_start: form.enrollment_start || null,
    enrollment_end: form.enrollment_end || null,
    purchase_note: form.purchase_note || null,
    enable_reviews: form.enable_reviews,
    status: statusOverride || form.status,
    upsell_course_ids: form.upsell_course_ids,
    cross_sell_course_ids: form.cross_sell_course_ids,
  } as any);

  const saveMutation = useMutation({
    mutationFn: async (statusOverride?: string) => {
      const payload = buildPayload(statusOverride);
      const targetId = existingCourse?.id || courseId;
      const targetIsUuid = UUID_REGEX.test(targetId || "");

      let savedCourseId: string | null = null;

      if (isEditing) {
        let dbId: string | null = null;
        if (targetIsUuid) {
          const { data } = await supabase.from("courses").select("id").eq("id", targetId!).maybeSingle();
          if (data) dbId = data.id;
        } else {
          const { data } = await supabase.from("courses").select("id").eq("slug", targetId!).maybeSingle();
          if (data) dbId = data.id;
        }

        if (dbId) {
          const { error } = await supabase.from("courses").update(payload).eq("id", dbId);
          if (error) throw error;
          savedCourseId = dbId;
        } else {
          // If not yet recorded in DB (e.g. from static courses), insert as a new course row
          const newId = targetIsUuid ? targetId! : crypto.randomUUID();
          const { data, error } = await supabase
            .from("courses")
            .insert({
              ...payload,
              id: newId,
              slug: payload.slug || targetId,
            })
            .select("id")
            .single();
          if (error) throw error;
          savedCourseId = data.id;
        }
      } else {
        const { data, error } = await supabase.from("courses").insert(payload).select("id").single();
        if (error) throw error;
        savedCourseId = data.id;
      }

      // Sync tags if savedCourseId is a valid UUID
      if (savedCourseId && UUID_REGEX.test(savedCourseId)) {
        await supabase.from("course_tags").delete().eq("course_id", savedCourseId);
        if (form.tag_ids.length > 0) {
          await supabase.from("course_tags").insert(
            form.tag_ids.map((tag_id) => ({ course_id: savedCourseId!, tag_id }))
          );
        }
      }

      await logAdminActivity(
        isEditing ? "update" : "create",
        "course",
        savedCourseId ?? undefined,
        { title: form.title }
      );
    },
    onSuccess: (_, statusOverride) => {
      qc.invalidateQueries({ queryKey: ["admin-courses"] });
      qc.invalidateQueries({ queryKey: ["courses"] });
      qc.invalidateQueries({ queryKey: ["public-instructors"] });
      qc.invalidateQueries({ queryKey: ["instructor-courses"] });
      toast({ title: statusOverride === "published" ? "Course Published!" : "Course Saved" });
      navigate("/admin/courses");
    },
    onError: (e: any) =>
      toast({ title: "Error saving course", description: e.message, variant: "destructive" }),
  });

  // Auto-save draft 3s after the last edit (only when we already have a valid UUID courseId in DB)
  useEffect(() => {
    if (!form.title || !courseId) return;
    const canAutoSave = UUID_REGEX.test(courseId);
    if (!canAutoSave) return;
    if (autoSaveTimer) clearTimeout(autoSaveTimer);
    const timer = setTimeout(async () => {
      setAutoSaving(true);
      try {
        const { error } = await supabase.from("courses").update(buildPayload()).eq("id", courseId);
        if (!error) setLastSavedAt(new Date());
      } catch {
        // silent catch for auto-save
      }
      setAutoSaving(false);
    }, 3000);
    setAutoSaveTimer(timer);
    return () => {
      if (timer) clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [form, courseId]);

  const canProceed = () => {
    if (step === 0) return form.title.trim().length > 0;
    return true;
  };

  // When advancing past Basics on a NEW course, auto-create a draft so the
  // Curriculum step has a courseId to attach modules/lessons to.
  const handleNext = async () => {
    if (step === 0) {
      if (!isEditing) {
        try {
          const payload = buildPayload("draft");
          const { data, error } = await supabase.from("courses").insert(payload).select("id").single();
          if (error) throw error;
          if (form.tag_ids.length > 0) {
            await supabase
              .from("course_tags")
              .insert(form.tag_ids.map((tag_id) => ({ course_id: data.id, tag_id })));
          }
          await logAdminActivity("create", "course", data.id, { title: form.title });
          toast({ title: "Draft saved", description: "You can now build the curriculum." });
          navigate(`/admin/courses/${data.id}/edit`, { replace: true });
          setStep(1);
          return;
        } catch (e: any) {
          toast({ title: "Could not save draft", description: e.message, variant: "destructive" });
          return;
        }
      } else if (!UUID_REGEX.test(courseId || "")) {
        // Course is being edited by slug or static ID; ensure it has a DB row with a valid UUID
        try {
          const { data: existing } = await supabase
            .from("courses")
            .select("id")
            .eq("slug", courseId!)
            .maybeSingle();
          if (existing) {
            navigate(`/admin/courses/${existing.id}/edit`, { replace: true });
          } else {
            const newId = crypto.randomUUID();
            const { data, error } = await supabase
              .from("courses")
              .insert({
                ...buildPayload("draft"),
                id: newId,
                slug: form.title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
              })
              .select("id")
              .single();
            if (error) throw error;
            navigate(`/admin/courses/${data.id}/edit`, { replace: true });
          }
        } catch (err: any) {
          console.warn("Could not ensure UUID before navigating to curriculum:", err);
        }
      }
    }
    setStep((s) => s + 1);
  };

  return (
    <div className="max-w-7xl mx-auto space-y-4 sm:space-y-6">
      {/* Sticky header */}
      <div className="sticky top-0 z-20 -mx-3 sm:-mx-6 px-3 sm:px-6 py-3 bg-background/90 backdrop-blur border-b border-border flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Button variant="ghost" size="icon" onClick={() => navigate("/admin/courses")} className="shrink-0">
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div className="min-w-0">
            <h1 className="font-heading text-base sm:text-xl font-bold truncate">
              {isEditing ? (form.title || "Edit Course") : "Create New Course"}
            </h1>
            <p className="text-[11px] sm:text-xs text-muted-foreground hidden sm:flex items-center gap-2">
              <span>Step {step + 1} of {STEPS.length} · {STEPS[step].label}</span>
              {autoSaving && <span className="text-primary inline-flex items-center gap-1"><Loader2 className="h-3 w-3 animate-spin" /> Auto-saving…</span>}
              {!autoSaving && lastSavedAt && <span className="text-primary">✓ Saved {lastSavedAt.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>}
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <Button
            size="sm"
            variant="outline"
            onClick={() => saveMutation.mutate("draft")}
            disabled={saveMutation.isPending || !form.title}
            className="h-8 px-2 sm:px-3"
          >
            <Save className="h-3.5 w-3.5 sm:mr-1" />
            <span className="hidden sm:inline">Save Draft</span>
          </Button>
          <Button
            size="sm"
            onClick={() => saveMutation.mutate("published")}
            disabled={saveMutation.isPending || !form.title}
            className="h-8 px-2 sm:px-3"
          >
            <Send className="h-3.5 w-3.5 sm:mr-1" />
            <span className="hidden sm:inline">{form.status === "published" ? "Update" : "Publish"}</span>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-[240px_minmax(0,1fr)] gap-4 sm:gap-6">
        {/* Left: vertical step nav (desktop) / horizontal scroll (mobile) */}
        <aside className="lg:sticky lg:top-20 lg:self-start">
          <div className="bg-card rounded-2xl border border-border p-3 sm:p-4">
            <p className="hidden lg:block text-[10px] uppercase tracking-widest text-muted-foreground mb-3 px-1">Course Builder</p>
            <ul className="flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible scrollbar-thin -mx-1 px-1">
              {STEPS.map((s, i) => {
                const done = i < step;
                const active = i === step;
                const reachable = i <= step || isEditing;
                return (
                  <li key={s.label} className="shrink-0 lg:shrink">
                    <button
                      onClick={() => reachable && setStep(i)}
                      disabled={!reachable}
                      className={`w-full text-left flex items-center gap-3 px-3 py-2.5 rounded-xl transition-colors ${
                        active
                          ? "bg-primary/10 border border-primary/30"
                          : reachable
                            ? "hover:bg-muted/60 border border-transparent"
                            : "opacity-50 cursor-not-allowed border border-transparent"
                      }`}
                    >
                      <div className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-xs font-semibold ${
                        done ? "bg-green-500 text-white" : active ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
                      }`}>
                        {done ? <Check className="h-3.5 w-3.5" /> : i + 1}
                      </div>
                      <div className="min-w-0">
                        <p className={`text-sm font-medium leading-tight ${active ? "text-foreground" : "text-muted-foreground"}`}>{s.label}</p>
                        <p className="hidden lg:block text-[10px] text-muted-foreground/80 leading-tight mt-0.5">{s.description}</p>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        </aside>

        {/* Right: step content */}
        <div className="min-w-0">
        <AnimatePresence mode="wait">
          <motion.div key={step} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }} transition={{ duration: 0.2 }}
            className="bg-card rounded-2xl border border-border p-4 sm:p-6 space-y-5">

          {/* ───────────── STEP 1 - BASICS ───────────── */}
          {step === 0 && (
            <>
              <div>
                <h2 className="font-heading text-lg font-semibold">Basics</h2>
                <p className="text-xs text-muted-foreground">Title, description, category, and cover media.</p>
              </div>

              <div>
                <label className="text-sm font-medium block mb-1">Course Title *</label>
                <input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} required className={inputClass} placeholder="e.g. Cloud Engineering Accelerator - 3-Month Hands-On Bootcamp" />
              </div>

              <div>
                <label className="text-sm font-medium block mb-1">Description</label>
                <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} rows={5} className={inputClass} placeholder="Detailed course overview…" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium block mb-1">Category</label>
                  <select
                    value={form.category}
                    onChange={e => {
                      const selected = categories.find(c => c.name === e.target.value);
                      setForm({ ...form, category: e.target.value, category_id: selected?.id ?? null });
                    }}
                    className={inputClass}
                  >
                    <option value="">Select a category</option>
                    {categories.map(c => <option key={c.id} value={c.name}>{c.name}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">Difficulty Level</label>
                  <select value={form.difficulty} onChange={e => setForm({ ...form, difficulty: e.target.value })} className={inputClass}>
                    {DIFFICULTIES.map(d => <option key={d}>{d}</option>)}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-sm font-medium block mb-1">Course Type</label>
                  <select value={form.course_type} onChange={e => setForm({ ...form, course_type: e.target.value })} className={inputClass}>
                    {COURSE_TYPES.map(t => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">Product Type</label>
                  <select value={form.product_type} onChange={e => setForm({ ...form, product_type: e.target.value })} className={inputClass}>
                    {PRODUCT_TYPES.map(t => <option key={t}>{t}</option>)}
                  </select>
                </div>
              </div>

              {/* Tags */}
              <div>
                <label className="text-sm font-medium block mb-1">Tags</label>
                <div className="flex flex-wrap gap-2 mb-2">
                  {form.tag_ids.map(tid => {
                    const tag = allTags.find(t => t.id === tid);
                    return tag ? (
                      <span key={tid} className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-primary/10 text-primary font-medium">
                        {tag.name}
                        <button type="button" onClick={() => setForm(prev => ({ ...prev, tag_ids: prev.tag_ids.filter(id => id !== tid) }))}
                          className="hover:text-destructive"><X className="h-3 w-3" /></button>
                      </span>
                    ) : null;
                  })}
                </div>
                <select
                  value=""
                  onChange={e => {
                    if (e.target.value && !form.tag_ids.includes(e.target.value)) {
                      setForm(prev => ({ ...prev, tag_ids: [...prev.tag_ids, e.target.value] }));
                    }
                  }}
                  className={inputClass}
                >
                  <option value="">Add a tag…</option>
                  {allTags.filter(t => !form.tag_ids.includes(t.id)).map(t => (
                    <option key={t.id} value={t.id}>{t.name}</option>
                  ))}
                </select>
              </div>

              {/* Quick Pricing */}
              <div className="border-t border-border pt-5">
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <label className="text-sm font-semibold flex items-center gap-1.5">
                      <span>Course Pricing</span>
                      <span className="text-xs font-normal text-muted-foreground">- set or edit price directly</span>
                    </label>
                  </div>
                  {form.price > 0 && (
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-primary/10 text-primary">
                      {formatNaira(form.price)}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="text-xs font-medium block mb-1 text-foreground">
                      Selling Price (₦) <span className="text-destructive">*</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm font-semibold">₦</span>
                      <input
                        type="number"
                        min="0"
                        step="500"
                        value={form.price}
                        onChange={e => setForm({ ...form, price: Number(e.target.value) })}
                        className={`${inputClass} pl-8 font-semibold`}
                        placeholder="e.g. 45000"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-medium block mb-1 text-foreground">
                      Original / Strikethrough Price (₦) <span className="text-xs text-muted-foreground font-normal">(Optional)</span>
                    </label>
                    <div className="relative">
                      <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm font-semibold">₦</span>
                      <input
                        type="number"
                        min="0"
                        step="500"
                        value={form.discount_price ?? ""}
                        onChange={e => setForm({ ...form, discount_price: e.target.value ? Number(e.target.value) : null })}
                        className={`${inputClass} pl-8`}
                        placeholder="e.g. 75000 (shows strike-through discount)"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Featured Image */}
              <div className="border-t border-border pt-5">
                <label className="text-sm font-medium block mb-2">Course Cover Image</label>
                <div className="flex items-center gap-4">
                  {form.thumbnail_url ? (
                    <div className="relative w-32 h-20 rounded-lg overflow-hidden border border-border">
                      <img src={resolveMediaUrl(form.thumbnail_url) ?? form.thumbnail_url} alt="Course thumbnail preview" loading="lazy" className="w-full h-full object-cover" />
                      <button type="button" onClick={() => setForm(prev => ({ ...prev, thumbnail_url: null }))}
                        className="absolute top-1 right-1 bg-background/80 rounded-full w-5 h-5 flex items-center justify-center text-xs hover:text-destructive">×</button>
                    </div>
                  ) : (
                    <div className="w-32 h-20 rounded-lg border-2 border-dashed border-border flex items-center justify-center">
                      <Image className="h-6 w-6 text-muted-foreground" />
                    </div>
                  )}
                  <div>
                    <input ref={fileRef} type="file" accept="image/*" onChange={handleUpload} className="hidden" />
                    <Button type="button" variant="outline" size="sm" onClick={() => fileRef.current?.click()} disabled={uploading} className="gap-1.5">
                      {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                      {uploading ? "Uploading..." : "Upload Image"}
                    </Button>
                  </div>
                </div>
              </div>

              {/* Intro video */}
              <div>
                <label className="text-sm font-medium block mb-1">Intro Video URL</label>
                <div className="flex items-center gap-2">
                  <Video className="h-4 w-4 text-muted-foreground" />
                  <input value={form.intro_video_url} onChange={e => setForm({ ...form, intro_video_url: e.target.value })} className={inputClass} placeholder="https://youtube.com/..." />
                </div>
              </div>
            </>
          )}

          {/* ───────────── STEP 2 - CURRICULUM ───────────── */}
          {step === 1 && (
            <>
              {courseId ? (
                <CurriculumBuilder courseId={courseId} />
              ) : (
                <div className="text-center py-10 text-muted-foreground text-sm">
                  Save the course basics first to start building the curriculum.
                </div>
              )}
            </>
          )}

          {/* ───────────── STEP 3 - ADDITIONAL ───────────── */}
          {step === 2 && (
            <>
              <div>
                <h2 className="font-heading text-lg font-semibold">Additional</h2>
                <p className="text-xs text-muted-foreground">Outcomes, audience, duration, pricing, and publish.</p>
              </div>

              {/* Overview */}
              <div className="space-y-4">
                <div>
                  <label className="text-sm font-medium block mb-1">What Will I Learn?</label>
                  <textarea
                    value={form.learning_outcomes}
                    onChange={e => setForm({ ...form, learning_outcomes: e.target.value })}
                    rows={4}
                    className={inputClass}
                    placeholder="Define the key takeaways from this course (one benefit per line)"
                  />
                </div>

                <div>
                  <label className="text-sm font-medium block mb-1">What's Included</label>
                  <textarea
                    value={form.whats_included}
                    onChange={e => setForm({ ...form, whats_included: e.target.value })}
                    rows={5}
                    className={inputClass}
                    placeholder={"List what students get with this course (one item per line)\nExamples:\nCertificate of completion\nLifetime access\nDownloadable resources\nLive Q&A sessions"}
                  />
                  <p className="text-[11px] text-muted-foreground mt-1">Shown on the course page sidebar. Leave empty to use defaults.</p>
                </div>

                <div>
                  <label className="text-sm font-medium block mb-1">Instructor</label>
                  <select value={form.instructor_id ?? ""} onChange={e => setForm({ ...form, instructor_id: e.target.value || null })} className={inputClass}>
                    <option value="">No instructor assigned</option>
                    {instructors.map(inst => <option key={inst.id} value={inst.id}>{inst.name}</option>)}
                  </select>
                </div>

                <div>
                  <label className="text-sm font-medium block mb-1">Total Course Duration (hours)</label>
                  <input type="number" step="0.5" value={form.duration_hours} onChange={e => setForm({ ...form, duration_hours: Number(e.target.value) })} className={inputClass} />
                  <label className="block text-sm mt-3">Programme length (weeks)
                    <input type="number" min="1" max="104" step="1" value={form.duration_weeks ?? ""} onChange={e => setForm({ ...form, duration_weeks: e.target.value ? Number(e.target.value) : null })} className={inputClass} />
                    <span className="text-xs text-muted-foreground">Used for weekly payment deadlines; teaching hours are separate.</span>
                  </label>
                  <label className="block text-sm mt-3">Course start date
                    <input type="date" value={form.start_date} onChange={e => setForm({ ...form, start_date: e.target.value })} className={inputClass} />
                  </label>
                  <label className="flex items-center gap-2 text-sm mt-3">
                    <input type="checkbox" checked={form.flexible_scheduling} onChange={e => setForm({ ...form, flexible_scheduling: e.target.checked })} /> Flexible scheduling available
                  </label>
                </div>

                <div>
                  <label className="text-sm font-medium block mb-1">Requirements / Instructions for Students</label>
                  <textarea
                    value={form.purchase_note}
                    onChange={e => setForm({ ...form, purchase_note: e.target.value })}
                    rows={3}
                    className={inputClass}
                    placeholder="Additional requirements or special instructions (one per line)"
                  />
                </div>
              </div>

              {/* Pricing */}
              <div className="border-t border-border pt-5">
                <h3 className="font-heading font-semibold text-sm mb-3">Pricing</h3>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                  <div>
                    <label className="text-sm font-medium block mb-1">Regular Price</label>
                    <input type="number" value={form.price} onChange={e => setForm({ ...form, price: Number(e.target.value) })} className={inputClass} />
                  </div>
                  <div>
                    <label className="text-sm font-medium block mb-1">Discount Price</label>
                    <input type="number" value={form.discount_price ?? ""} onChange={e => setForm({ ...form, discount_price: e.target.value ? Number(e.target.value) : null })} className={inputClass} placeholder="Optional" />
                  </div>
                  <div>
                    <label className="text-sm font-medium block mb-1">Early Bird Price</label>
                    <input type="number" value={form.early_bird_price ?? ""} onChange={e => setForm({ ...form, early_bird_price: e.target.value ? Number(e.target.value) : null })} className={inputClass} placeholder="Optional" />
                  </div>
                  <div>
                    <label className="text-sm font-medium block mb-1">Currency</label>
                    <select value={form.currency} onChange={e => setForm({ ...form, currency: e.target.value })} className={inputClass}>
                      <option value="NGN">NGN (₦)</option>
                      <option value="USD">USD ($)</option>
                      <option value="GBP">GBP (£)</option>
                      <option value="EUR">EUR (€)</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                  <div>
                    <label className="text-sm font-medium block mb-1">Discount Start Date</label>
                    <input type="datetime-local" value={form.discount_start} onChange={e => setForm({ ...form, discount_start: e.target.value })} className={inputClass} />
                  </div>
                  <div>
                    <label className="text-sm font-medium block mb-1">Discount End Date</label>
                    <input type="datetime-local" value={form.discount_end} onChange={e => setForm({ ...form, discount_end: e.target.value })} className={inputClass} />
                  </div>
                </div>
              </div>

              {/* Enrollment */}
              <div className="border-t border-border pt-5">
                <h3 className="font-heading font-semibold text-sm mb-3">Enrollment</h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="text-sm font-medium block mb-1">Max Enrollment</label>
                    <input type="number" value={form.max_enrollment ?? ""} onChange={e => setForm({ ...form, max_enrollment: e.target.value ? Number(e.target.value) : null })} className={inputClass} placeholder="Unlimited" />
                  </div>
                  <div>
                    <label className="text-sm font-medium block mb-1">Enrollment Opens</label>
                    <input type="datetime-local" value={form.enrollment_start} onChange={e => setForm({ ...form, enrollment_start: e.target.value })} className={inputClass} />
                  </div>
                  <div>
                    <label className="text-sm font-medium block mb-1">Enrollment Closes</label>
                    <input type="datetime-local" value={form.enrollment_end} onChange={e => setForm({ ...form, enrollment_end: e.target.value })} className={inputClass} />
                  </div>
                </div>
              </div>

              {/* Product links */}
              <div className="border-t border-border pt-5 space-y-4">
                <h3 className="font-heading font-semibold text-sm">Related Courses</h3>
                <div>
                  <label className="text-sm font-medium block mb-1">Upsell Courses</label>
                  <select multiple value={form.upsell_course_ids} onChange={e => setForm({ ...form, upsell_course_ids: Array.from(e.target.selectedOptions, o => o.value) })}
                    className={`${inputClass} min-h-[100px]`}>
                    {allCourses.filter(c => c.id !== courseId).map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                  </select>
                  <p className="text-[10px] text-muted-foreground mt-1">Hold Ctrl/Cmd to select multiple</p>
                </div>
                <div>
                  <label className="text-sm font-medium block mb-1">Cross-Sell Courses</label>
                  <select multiple value={form.cross_sell_course_ids} onChange={e => setForm({ ...form, cross_sell_course_ids: Array.from(e.target.selectedOptions, o => o.value) })}
                    className={`${inputClass} min-h-[100px]`}>
                    {allCourses.filter(c => c.id !== courseId).map(c => <option key={c.id} value={c.id}>{c.title}</option>)}
                  </select>
                </div>
              </div>

              {/* Website Visibility & Publishing */}
              <div className="border-t border-border pt-5 space-y-4">
                <div>
                  <h3 className="font-heading font-semibold text-sm">Website Visibility</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">Control whether this course is public on the website or hidden in draft mode.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setForm({ ...form, status: "published" })}
                    className={`flex items-start gap-3 p-3.5 rounded-xl border text-left transition-all ${
                      form.status === "published"
                        ? "border-emerald-500 bg-emerald-50/50 dark:bg-emerald-950/30 text-emerald-950 dark:text-emerald-200 ring-1 ring-emerald-500"
                        : "border-border hover:border-muted-foreground/30 text-foreground"
                    }`}
                  >
                    <Eye className="h-4 w-4 text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0" />
                    <div>
                      <div className="text-sm font-semibold flex items-center gap-1.5">
                        <span>Visible on Website</span>
                        {form.status === "published" && (
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                        )}
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        Published publicly in catalog, search, and available for enrollments.
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setForm({ ...form, status: "draft" })}
                    className={`flex items-start gap-3 p-3.5 rounded-xl border text-left transition-all ${
                      form.status !== "published"
                        ? "border-amber-500 bg-amber-50/50 dark:bg-amber-950/30 text-amber-950 dark:text-amber-200 ring-1 ring-amber-500"
                        : "border-border hover:border-muted-foreground/30 text-foreground"
                    }`}
                  >
                    <EyeOff className="h-4 w-4 text-amber-600 dark:text-amber-400 mt-0.5 shrink-0" />
                    <div>
                      <div className="text-sm font-semibold flex items-center gap-1.5">
                        <span>Hidden from Website</span>
                      </div>
                      <div className="text-xs text-muted-foreground mt-0.5">
                        Draft mode. Hidden from public visitors and catalog; only staff can preview.
                      </div>
                    </div>
                  </button>
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <input type="checkbox" checked={form.enable_reviews} onChange={e => setForm({ ...form, enable_reviews: e.target.checked })} id="reviews" className="rounded" />
                  <label htmlFor="reviews" className="text-sm">Enable Reviews on Course Page</label>
                </div>
              </div>
            </>
          )}
          </motion.div>
        </AnimatePresence>

          {/* Step navigation */}
          <div className="flex justify-between gap-2 flex-wrap mt-4">
            <Button variant="outline" onClick={() => setStep(s => s - 1)} disabled={step === 0}>
              <ArrowLeft className="h-4 w-4 mr-1" /> Previous
            </Button>
            <div className="flex gap-2 flex-wrap">
              {step === STEPS.length - 1 ? (
                <>
                  <Button variant="outline" onClick={() => saveMutation.mutate("draft")} disabled={saveMutation.isPending}>
                    <Save className="h-4 w-4 mr-1" /> Save Draft
                  </Button>
                  <Button onClick={() => saveMutation.mutate("published")} disabled={saveMutation.isPending || !form.title}>
                    <Send className="h-4 w-4 mr-1" /> {saveMutation.isPending ? "Publishing..." : "Publish Course"}
                  </Button>
                </>
              ) : (
                <Button onClick={handleNext} disabled={!canProceed()}>
                  Next <ArrowRight className="h-4 w-4 ml-1" />
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
