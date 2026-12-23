import { useState, useEffect } from "react";
import { X, Loader2, BookOpen, CalendarDays, Save } from "lucide-react";
import { toast } from "react-hot-toast";
import axiosInstance from "../../api/axiosInstance";

const EMPTY_FORM = {
  title: "",
  class_id: "",
  section_id: "",
  subject_id: "",
  teacher_id: "",
  assignedDate: "",
  dueDate: "",
  max_marks: "",
  attachment: "",
  description: "",
};

const HomeworkFormModal = ({
  isOpen,
  mode = "add",
  initialData = null,
  classes = [],
  teachers = [],
  defaultDate = "",
  onClose,
  onSaved,
}) => {
  const [form, setForm] = useState(EMPTY_FORM);
  const [sectionOptions, setSectionOptions] = useState([]);
  const [subjectOptions, setSubjectOptions] = useState([]);
  const [optionsLoading, setOptionsLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Initialize form when modal opens
  useEffect(() => {
    if (!isOpen) return;
    if (mode === "edit" && initialData) {
      setForm({
        title: initialData.title || "",
        class_id: initialData.class_id ? String(initialData.class_id) : "",
        section_id: initialData.section_id ? String(initialData.section_id) : "",
        subject_id: initialData.subject_id ? String(initialData.subject_id) : "",
        teacher_id: initialData.teacher_id ? String(initialData.teacher_id) : "",
        assignedDate: initialData.assigned_date || defaultDate,
        dueDate: initialData.due_date || defaultDate,
        max_marks:
          initialData.max_marks !== null && initialData.max_marks !== undefined
            ? String(initialData.max_marks)
            : "",
        attachment: initialData.attachment_url || "",
        description: initialData.description || "",
      });
    } else {
      const today = defaultDate || new Date().toISOString().slice(0, 10);
      setForm({
        ...EMPTY_FORM,
        assignedDate: today,
        dueDate: today,
      });
      setSectionOptions([]);
      setSubjectOptions([]);
    }
  }, [isOpen, mode, initialData, defaultDate]);

  // Load sections & subjects for selected class from backend (zero frontend filtering)
  useEffect(() => {
    if (!isOpen) return;
    if (!form.class_id) {
      setSectionOptions([]);
      setSubjectOptions([]);
      return;
    }

    let cancelled = false;
    const loadClassOptions = async () => {
      setOptionsLoading(true);
      try {
        const res = await axiosInstance.get("/v1/homework/options", {
          params: { class_id: form.class_id },
        });
        if (!cancelled && res.data?.success) {
          setSectionOptions(res.data.data?.sections || []);
          setSubjectOptions(res.data.data?.subjects || []);
        }
      } catch (err) {
        if (!cancelled) {
          console.error("Failed to load class options:", err);
          toast.error("শাখা ও বিষয়ের তালিকা লোড করতে সমস্যা হয়েছে");
        }
      } finally {
        if (!cancelled) setOptionsLoading(false);
      }
    };

    loadClassOptions();
    return () => {
      cancelled = true;
    };
  }, [isOpen, form.class_id]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.class_id || !form.subject_id || !form.dueDate) {
      toast.error("শিরোনাম, শ্রেণি, বিষয় এবং জমার শেষ তারিখ আবশ্যক");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        class_id: Number(form.class_id),
        section_id: form.section_id ? Number(form.section_id) : null,
        subject_id: Number(form.subject_id),
        teacher_id: form.teacher_id ? Number(form.teacher_id) : null,
        assignedDate: form.assignedDate || undefined,
        dueDate: form.dueDate,
        max_marks: form.max_marks !== "" ? Number(form.max_marks) : null,
        attachment: form.attachment.trim() || null,
        description: form.description.trim() || null,
      };

      const res =
        mode === "edit" && initialData?.id
          ? await axiosInstance.put(`/v1/homework/${initialData.id}`, payload)
          : await axiosInstance.post("/v1/homework", payload);

      if (res.data?.success) {
        toast.success(
          res.data.message ||
          (mode === "edit"
            ? "বাড়ির কাজ সফলভাবে হালনাগাদ হয়েছে"
            : "বাড়ির কাজ সফলভাবে যুক্ত করা হয়েছে")
        );
        onSaved?.(res.data.data);
        onClose();
      }
    } catch (err) {
      console.error("Save homework error:", err);
      toast.error(err.response?.data?.message || "বাড়ির কাজ সংরক্ষণ করতে সমস্যা হয়েছে");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6">
      <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#0e3f2d] via-[#176448] to-[#267a59] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BookOpen className="w-5 h-5 text-[#F2B83B]" />

            <div>
              <h2 className="text-lg font-extrabold tracking-tight">
                {mode === "edit" ? "বাড়ির কাজ সম্পাদনা করুন" : "নতুন বাড়ির কাজ যুক্ত করুন"}
              </h2>

            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto flex-1 flex flex-col">
          <div className="p-6 space-y-4">
            <div className="space-y-1.5">
              <label className="text-xs font-extrabold text-slate-700">
                বাড়ির কাজের শিরোনাম <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                value={form.title}
                onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="যেমন: অধ্যায় ৪-এর অনুশীলনী ও আরবি শব্দার্থ মুখস্থ"
                className="w-full px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white transition-all"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-slate-700">
                  শ্রেণি <span className="text-rose-500">*</span>
                </label>
                <select
                  value={form.class_id}
                  onChange={(e) =>
                    setForm((prev) => ({
                      ...prev,
                      class_id: e.target.value,
                      section_id: "",
                      subject_id: "",
                    }))
                  }
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
                  required
                >
                  <option value="">শ্রেণি নির্বাচন করুন</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
                  শাখা (ঐচ্ছিক)
                  {optionsLoading && <Loader2 className="w-3 h-3 animate-spin text-[#1C7D5A]" />}
                </label>
                <select
                  value={form.section_id}
                  onChange={(e) => setForm((prev) => ({ ...prev, section_id: e.target.value }))}
                  disabled={!form.class_id || optionsLoading}
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white disabled:opacity-60 cursor-pointer"
                >
                  <option value="">সব শাখার জন্য</option>
                  {sectionOptions.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-slate-700">
                  বিষয় <span className="text-rose-500">*</span>
                </label>
                <select
                  value={form.subject_id}
                  onChange={(e) => setForm((prev) => ({ ...prev, subject_id: e.target.value }))}
                  disabled={!form.class_id || optionsLoading}
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white disabled:opacity-60 cursor-pointer"
                  required
                >
                  <option value="">বিষয় নির্বাচন করুন</option>
                  {subjectOptions.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-slate-700">
                  দায়িত্বপ্রাপ্ত শিক্ষক (ঐচ্ছিক)
                </label>
                <select
                  value={form.teacher_id}
                  onChange={(e) => setForm((prev) => ({ ...prev, teacher_id: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
                >
                  <option value="">স্বয়ংক্রিয়ভাবে নির্ধারণ করুন</option>
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                      {t.designation_name ? ` (${t.designation_name})` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
                  <CalendarDays className="w-3.5 h-3.5 text-[#1C7D5A]" />
                  প্রদানের তারিখ
                </label>
                <input
                  type="date"
                  value={form.assignedDate}
                  onChange={(e) => setForm((prev) => ({ ...prev, assignedDate: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
                  <CalendarDays className="w-3.5 h-3.5 text-amber-600" />
                  জমার শেষ তারিখ <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  value={form.dueDate}
                  onChange={(e) => setForm((prev) => ({ ...prev, dueDate: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                  required
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-slate-700">পূর্ণমান (ঐচ্ছিক)</label>
                <input
                  type="number"
                  min="0"
                  max="1000"
                  step="0.5"
                  value={form.max_marks}
                  onChange={(e) => setForm((prev) => ({ ...prev, max_marks: e.target.value }))}
                  placeholder="যেমন: ১০ বা ১০০"
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-extrabold text-slate-700">সংযুক্তি লিংক (ঐচ্ছিক)</label>
                <input
                  type="url"
                  value={form.attachment}
                  onChange={(e) => setForm((prev) => ({ ...prev, attachment: e.target.value }))}
                  placeholder="https://..."
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-extrabold text-slate-700">বিস্তারিত বিবরণ ও নির্দেশনা</label>
              <textarea
                rows={4}
                value={form.description}
                onChange={(e) => setForm((prev) => ({ ...prev, description: e.target.value }))}
                placeholder="পৃষ্ঠা নম্বর, অনুশীলনী বা বিশেষ নির্দেশনা এখানে লিখুন..."
                className="w-full px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-medium text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white resize-y"
              />
            </div>
          </div>

          {/* Footer */}
          <div className="px-6 py-4 bg-[#f4f8f6] border-t border-slate-100 flex items-center justify-end gap-3 mt-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-[8px] bg-white border border-slate-200 text-slate-600 text-sm font-bold hover:bg-slate-50 transition-colors cursor-pointer"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-sm font-extrabold inline-flex items-center gap-2 shadow-sm disabled:opacity-60 transition-colors cursor-pointer"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              {mode === "edit" ? "পরিবর্তন সংরক্ষণ করুন" : "বাড়ির কাজ সংরক্ষণ করুন"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default HomeworkFormModal;
