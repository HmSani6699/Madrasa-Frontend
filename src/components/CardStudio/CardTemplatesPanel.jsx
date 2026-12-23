import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Plus,
  Search,
  CreditCard,
  FileText,
  Edit3,
  Trash2,
  X,
  Check,
  Sparkles,
  Star,
  Copy,
  Eye,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { toast } from "react-hot-toast";
import printStudioService from "../../services/printStudioService";
import {
  ID_CARD_PRESETS,
  ID_CARD_AVAILABLE_FIELDS,
  DEFAULT_ID_TEMPLATES,
  ADMIT_CARD_PRESETS,
  DEFAULT_ADMIT_TEMPLATES,
} from "../PrintStudio/printPresets";
import { IdCardRenderer } from "../PrintStudio/IdCardRenderer";
import { AdmitCardRenderer } from "../PrintStudio/AdmitCardRenderer";
import { toBnNumber, useDebouncedValue } from "../../utils/admissionHelpers";

const SAMPLE_STUDENT = {
  name: "মুহাম্মদ আব্দুল্লাহ আল-মামুন",
  student_id: "MS-2026-104",
  roll_number: "01",
  class: "হিফজ / পঞ্চম শ্রেণি",
  section: "শাখা-ক",
  fatherName: "মাওলানা আব্দুর রহমান",
  bloodGroup: "O+",
  phone: "01711-000000",
  academicYear: "2026",
  dob: "2013-05-14",
  address: "মিরপুর-১০, ঢাকা",
};

const SAMPLE_EMPLOYEE = {
  name: "মাওলানা আবু বকর সিদ্দিক",
  employeeID: "EMP-2026-07",
  designation: "সিনিয়র মুহাদ্দিস",
  department: "কিতাব বিভাগ",
  bloodGroup: "A+",
  phone: "01811-000000",
  joinDate: "2022-01-10",
  address: "যাত্রাবাড়ী, ঢাকা",
};

const INITIAL_ID_FORM = {
  category: "id_card",
  target_type: "student",
  name: "",
  title: "শিক্ষার্থী পরিচয়পত্র",
  arabic_title: "بطاقة هوية الطالب",
  preset_key: "emerald_mihrab",
  layout: "vertical",
  primary_color: "#123628",
  secondary_color: "#1C7D5A",
  accent_color: "#EAB33C",
  text_color: "#ffffff",
  fields: ["id_no", "class", "section", "roll", "fatherName", "bloodGroup", "phone"],
  show_photo: true,
  show_qr: true,
  show_barcode: false,
  show_back_side: true,
  show_watermark: true,
  show_arabic_header: true,
  right_sign_label: "মুহতামিম / অধ্যক্ষ",
  back_note: "কার্ডটি পাওয়া গেলে অনুগ্রহ করে মাদ্রাসা অফিসে জমা দিন।",
  valid_thru: "ডিসেম্বর ২০২৬",
  is_default: false,
  status: "active",
};

const INITIAL_ADMIT_FORM = {
  category: "admit_card",
  target_type: "student",
  name: "",
  title: "প্রবেশপত্র / ADMIT CARD",
  arabic_title: "بطاقة دخول الامتحان",
  preset_key: "islamic_heritage",
  layout: "portrait",
  primary_color: "#123628",
  secondary_color: "#1C7D5A",
  accent_color: "#EAB33C",
  paper_bg: "#fcfaf2",
  show_photo: true,
  show_qr: true,
  show_subject_table: true,
  show_room_no: true,
  show_seat_no: true,
  show_bismillah: true,
  instructions: [
    "পরীক্ষা শুরুর অন্তত ২০ মিনিট পূর্বে পরীক্ষার হলে নিজ আসনে উপস্থিত হতে হবে।",
    "প্রবেশপত্র ছাড়া কোনো পরীক্ষার্থীকে পরীক্ষার হলে প্রবেশ করতে দেওয়া হবে না।",
    "পরীক্ষার হলে মোবাইল ফোন বা যেকোনো অসদুপায় সম্পূর্ণ নিষিদ্ধ।",
  ],
  left_sign_label: "নাজিমে তালিমাত / পরীক্ষা নিয়ন্ত্রক",
  right_sign_label: "মুহতামিম / অধ্যক্ষ",
  is_default: false,
  status: "active",
};

/**
 * Unified Design Template Studio for both ID Cards and Admit Cards.
 * Replaces separate IdCardTemplate + AdmitCardTemplate pages with one crisp screen.
 */
const CardTemplatesPanel = ({ madrasa, onTemplatesChanged, initialFilter = "all" }) => {
  const [filterMode, setFilterMode] = useState(initialFilter); // "all" | "id_student" | "id_employee" | "admit_card"
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 300);

  const [savedTemplates, setSavedTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(INITIAL_ID_FORM);
  const [previewSide, setPreviewSide] = useState("both");
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchTemplates = useCallback(async () => {
    setLoading(true);
    try {
      const params = { limit: 100 };
      if (filterMode === "admit_card") {
        params.category = "admit_card";
      } else if (filterMode === "id_student") {
        params.category = "id_card";
        params.target_type = "student";
      } else if (filterMode === "id_employee") {
        params.category = "id_card";
        params.target_type = "employee";
      }
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();

      const res = await printStudioService.getTemplates(params);
      if (res?.success) {
        const onlyCardTpls = (res.data || []).filter(
          (t) => t.category === "id_card" || t.category === "admit_card"
        );
        setSavedTemplates(onlyCardTpls);
      }
    } catch {
      toast.error("টেমপ্লেট লোড করা যায়নি");
    } finally {
      setLoading(false);
    }
  }, [filterMode, debouncedSearch]);

  useEffect(() => {
    fetchTemplates();
  }, [fetchTemplates]);

  const builtinPresets = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    let list = [];
    if (filterMode === "all") {
      list = [...DEFAULT_ID_TEMPLATES, ...DEFAULT_ADMIT_TEMPLATES];
    } else if (filterMode === "id_student") {
      list = DEFAULT_ID_TEMPLATES.filter((t) => t.target_type === "student");
    } else if (filterMode === "id_employee") {
      list = DEFAULT_ID_TEMPLATES.filter((t) => t.target_type === "employee");
    } else {
      list = DEFAULT_ADMIT_TEMPLATES;
    }
    if (!q) return list;
    return list.filter(
      (t) =>
        (t.name || "").toLowerCase().includes(q) ||
        (t.title || "").toLowerCase().includes(q)
    );
  }, [filterMode, debouncedSearch]);

  const allTemplates = useMemo(
    () => [...savedTemplates, ...builtinPresets],
    [savedTemplates, builtinPresets]
  );

  const openDesigner = (category = "id_card", base = null) => {
    const isAdmit = (base?.category || category) === "admit_card";
    const defaults = isAdmit ? INITIAL_ADMIT_FORM : INITIAL_ID_FORM;
    if (base) {
      setEditingId(base.isPreset ? null : base._id);
      setFormData({
        ...defaults,
        ...base,
        category: isAdmit ? "admit_card" : "id_card",
        name: base.isPreset ? `${base.name} (কপি)` : base.name,
        instructions: isAdmit
          ? Array.isArray(base.instructions)
            ? base.instructions
            : INITIAL_ADMIT_FORM.instructions
          : undefined,
      });
    } else {
      setEditingId(null);
      setFormData({
        ...defaults,
        target_type: filterMode === "id_employee" && !isAdmit ? "employee" : "student",
      });
    }
    setPreviewSide("both");
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e?.preventDefault();
    if (!formData.name.trim()) {
      toast.error("টেমপ্লেটের নাম লিখুন");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        ...formData,
        name: formData.name.trim(),
        status: "active",
      };
      if (payload.category === "admit_card" && Array.isArray(payload.instructions)) {
        payload.instructions = payload.instructions.filter((i) => i.trim() !== "");
      }
      if (editingId) {
        await printStudioService.updateTemplate(editingId, payload);
        toast.success("টেমপ্লেট আপডেট হয়েছে");
      } else {
        await printStudioService.createTemplate(payload);
        toast.success("নতুন টেমপ্লেট সংরক্ষণ হয়েছে");
      }
      setModalOpen(false);
      fetchTemplates();
      onTemplatesChanged?.();
    } catch (err) {
      toast.error(err.response?.data?.message || "সংরক্ষণ ব্যর্থ হয়েছে");
    } finally {
      setSaving(false);
    }
  };

  const handleSetDefault = async (template) => {
    if (template.isPreset) {
      openDesigner(template.category, { ...template, is_default: true });
      return;
    }
    try {
      await printStudioService.setDefaultTemplate(template._id);
      toast.success("ডিফল্ট টেমপ্লেট নির্ধারিত হয়েছে");
      fetchTemplates();
    } catch {
      toast.error("ডিফল্ট সেট করা যায়নি");
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || deleteTarget.isPreset) return;
    try {
      await printStudioService.deleteTemplate(deleteTarget._id);
      toast.success("টেমপ্লেট মুছে ফেলা হয়েছে");
      setDeleteTarget(null);
      fetchTemplates();
      onTemplatesChanged?.();
    } catch {
      toast.error("মুছতে সমস্যা হয়েছে");
    }
  };

  const isAdmitForm = formData.category === "admit_card";

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center bg-[#f1f4f2] p-1 rounded-full border border-slate-200/70">
            {[
              { id: "all", label: "সবগুলো" },
              { id: "id_student", label: "শিক্ষার্থী আইডি" },
              { id: "id_employee", label: "কর্মী আইডি" },
              { id: "admit_card", label: "প্রবেশপত্র" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterMode(tab.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  filterMode === tab.id ? "bg-white text-[#123628] shadow-xs" : "text-slate-600"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="টেমপ্লেট খুঁজুন..."
              className="pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold outline-none focus:border-[#1C7D5A] focus:bg-white w-48 sm:w-56"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => openDesigner("id_card")}
            className="px-3.5 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> আইডি টেমপ্লেট
          </button>
          <button
            type="button"
            onClick={() => openDesigner("admit_card")}
            className="px-3.5 py-2 rounded-[8px] bg-[#eaf4f0] hover:bg-[#d8ede4] text-[#123628] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> প্রবেশপত্র টেমপ্লেট
          </button>
        </div>
      </div>

      {/* Quick Presets Strip */}
      <div className="bg-gradient-to-br from-[#0e3f2d] via-[#176448] to-[#2c7a5c] rounded-2xl p-4 sm:p-5 text-white shadow-sm">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#F2B83B]" />
            <h3 className="text-sm font-extrabold">
              {filterMode === "admit_card"
                ? `১২টি রেডিমেড প্রবেশপত্র নকশা`
                : `৮টি রেডিমেড আইডি কার্ড নকশা`}
            </h3>
          </div>
          <span className="text-[11px] text-white/75 hidden sm:inline">
            ক্লিক করে সরাসরি কাস্টমাইজ করুন
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
          {(filterMode === "admit_card" ? ADMIT_CARD_PRESETS.slice(0, 8) : ID_CARD_PRESETS).map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() =>
                filterMode === "admit_card"
                  ? openDesigner("admit_card", {
                      ...INITIAL_ADMIT_FORM,
                      name: `প্রবেশপত্র — ${p.name}`,
                      preset_key: p.key,
                      primary_color: p.primaryColor,
                      secondary_color: p.secondaryColor,
                      accent_color: p.accentColor,
                      paper_bg: p.paperBg,
                      show_subject_table: p.density !== "compact",
                      isPreset: true,
                    })
                  : openDesigner("id_card", {
                      ...INITIAL_ID_FORM,
                      name: p.name,
                      preset_key: p.key,
                      layout: p.layout,
                      primary_color: p.primaryColor,
                      secondary_color: p.secondaryColor,
                      accent_color: p.accentColor,
                      text_color: p.textColor,
                      target_type: p.layout === "horizontal" ? "employee" : "student",
                      title: p.layout === "horizontal" ? "শিক্ষক ও কর্মকর্তা পরিচয়পত্র" : "শিক্ষার্থী পরিচয়পত্র",
                      isPreset: true,
                    })
              }
              className="bg-white/10 hover:bg-white/20 border border-white/15 rounded-xl p-2 text-left transition-all cursor-pointer"
            >
              <div className="flex items-center gap-1 mb-1">
                <span className="w-3 h-3 rounded-full border border-white/50" style={{ backgroundColor: p.primaryColor }} />
                <span className="w-3 h-3 rounded-full border border-white/50" style={{ backgroundColor: p.accentColor }} />
              </div>
              <p className="text-[10.5px] font-bold leading-snug line-clamp-1">{p.name}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Templates Grid */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-100 py-16 flex flex-col items-center gap-3">
          <Loader2 className="w-7 h-7 animate-spin text-[#1C7D5A]" />
          <p className="text-xs font-bold text-slate-500">টেমপ্লেট লোড হচ্ছে...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {allTemplates.map((template) => {
            const isAdmit = template.category === "admit_card";
            const isHoriz = template.layout === "horizontal";
            const sample = template.target_type === "employee" ? SAMPLE_EMPLOYEE : SAMPLE_STUDENT;
            return (
              <div
                key={`${template.category}-${template._id}`}
                className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] hover:border-[#1C7D5A]/40 transition-all overflow-hidden flex flex-col"
              >
                <div className="bg-[#f4f8f6] p-4 flex items-center justify-center h-[265px] relative border-b border-slate-100 overflow-hidden">
                  {isAdmit ? (
                    <div className="w-full max-w-[440px] scale-[0.58] origin-center pointer-events-none">
                      <AdmitCardRenderer
                        template={template}
                        student={SAMPLE_STUDENT}
                        exam={{ name: "বার্ষিক পরীক্ষা ২০২৬" }}
                        madrasa={madrasa}
                      />
                    </div>
                  ) : (
                    <div className={`${isHoriz ? "scale-[0.72]" : "scale-[0.64]"} origin-center pointer-events-none`}>
                      <IdCardRenderer
                        template={template}
                        person={sample}
                        madrasa={madrasa}
                        targetType={template.target_type === "employee" ? "employee" : "student"}
                        side="front"
                      />
                    </div>
                  )}

                  <div className="absolute top-3 left-3 flex items-center gap-1.5">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        template.isPreset ? "bg-slate-800/85 text-white" : "bg-emerald-600 text-white"
                      }`}
                    >
                      {template.isPreset ? "প্রিসেট" : "সংরক্ষিত"}
                    </span>
                    {template.is_default && (
                      <span className="px-2 py-0.5 rounded-full bg-[#F2B83B] text-[#123628] text-[10px] font-extrabold inline-flex items-center gap-1">
                        <Star className="w-2.5 h-2.5 fill-current" /> ডিফল্ট
                      </span>
                    )}
                  </div>

                  <div className="absolute top-3 right-3 flex gap-1">
                    <button
                      type="button"
                      onClick={() => openDesigner(template.category, template)}
                      title={template.isPreset ? "কপি করে কাস্টমাইজ করুন" : "সম্পাদনা"}
                      className="p-1.5 bg-white hover:bg-[#eaf4f0] text-slate-600 hover:text-[#1C7D5A] rounded-[8px] border border-slate-200 cursor-pointer"
                    >
                      {template.isPreset ? <Copy className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
                    </button>
                    {!template.isPreset && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(template)}
                        title="মুছে ফেলুন"
                        className="p-1.5 bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-600 rounded-[8px] border border-slate-200 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                  <div>
                    <span className="text-[11px] font-bold text-[#1C7D5A]">
                      {isAdmit
                        ? "প্রবেশপত্র"
                        : template.target_type === "employee"
                        ? "কর্মী আইডি কার্ড"
                        : "শিক্ষার্থী আইডি কার্ড"}
                    </span>
                    <h4 className="text-sm font-extrabold text-slate-800 mt-0.5 line-clamp-1">{template.name}</h4>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => openDesigner(template.category, template)}
                      className="flex-1 py-1.5 px-3 rounded-[8px] bg-[#eaf4f0] hover:bg-[#1C7D5A] text-[#123628] hover:text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      {template.isPreset ? "কাস্টমাইজ" : "এডিট"}
                    </button>
                    {!template.is_default && (
                      <button
                        type="button"
                        onClick={() => handleSetDefault(template)}
                        className="py-1.5 px-3 rounded-[8px] bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200/80 text-xs font-bold cursor-pointer"
                      >
                        ডিফল্ট
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
          {allTemplates.length === 0 && (
            <div className="col-span-full bg-white rounded-2xl border border-slate-100 py-14 text-center text-slate-400 text-sm font-bold">
              কোনো টেমপ্লেট পাওয়া যায়নি
            </div>
          )}
        </div>
      )}

      {/* Split-Pane Designer Modal */}
      {modalOpen && (
        <div className="fixed inset-0 bg-slate-900/75 backdrop-blur-sm z-[120] flex items-center justify-center p-3 md:p-6">
          <div className="bg-white rounded-2xl w-full max-w-6xl max-h-[94vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-[#f8faf9] shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#123628] text-[#EAB33C] flex items-center justify-center">
                  {isAdmitForm ? <FileText className="w-4 h-4" /> : <CreditCard className="w-4 h-4" />}
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-[#123628]">
                    {editingId ? "টেমপ্লেট সম্পাদনা" : isAdmitForm ? "নতুন প্রবেশপত্র টেমপ্লেট" : "নতুন আইডি কার্ড টেমপ্লেট"}
                  </h2>
                  <p className="text-[11px] text-slate-500">ডানপাশে লাইভ প্রিভিউ দেখে সংরক্ষণ করুন</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 rounded-[8px] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-6 p-5 space-y-5 border-b lg:border-b-0 lg:border-r border-slate-100 overflow-y-auto">
                {/* Preset picker */}
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-2">১. নকশা প্রিসেট</label>
                  <div className="grid grid-cols-2 gap-2 max-h-44 overflow-y-auto pr-1">
                    {(isAdmitForm ? ADMIT_CARD_PRESETS : ID_CARD_PRESETS).map((p) => (
                      <button
                        type="button"
                        key={p.key}
                        onClick={() =>
                          setFormData((prev) => ({
                            ...prev,
                            preset_key: p.key,
                            layout: isAdmitForm ? "portrait" : p.layout,
                            primary_color: p.primaryColor,
                            secondary_color: p.secondaryColor,
                            accent_color: p.accentColor,
                            text_color: p.textColor || prev.text_color,
                            paper_bg: p.paperBg || prev.paper_bg,
                          }))
                        }
                        className={`p-2 rounded-[8px] border text-left transition-all cursor-pointer ${
                          formData.preset_key === p.key
                            ? "border-[#1C7D5A] bg-[#eaf4f0]"
                            : "border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-center gap-1 mb-0.5">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.primaryColor }} />
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.accentColor }} />
                        </div>
                        <p className="text-[11px] font-bold text-slate-800 line-clamp-1">{p.name}</p>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Core fields */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="sm:col-span-2">
                    <label className="text-xs font-bold text-slate-700 block mb-1">টেমপ্লেটের নাম *</label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold outline-none focus:border-[#1C7D5A] focus:bg-white"
                    />
                  </div>

                  {!isAdmitForm && (
                    <>
                      <div>
                        <label className="text-xs font-bold text-slate-700 block mb-1">প্রযোজ্য</label>
                        <select
                          value={formData.target_type}
                          onChange={(e) =>
                            setFormData((prev) => ({
                              ...prev,
                              target_type: e.target.value,
                              title: e.target.value === "employee" ? "শিক্ষক ও কর্মকর্তা পরিচয়পত্র" : "শিক্ষার্থী পরিচয়পত্র",
                              fields:
                                e.target.value === "employee"
                                  ? ["id_no", "designation", "department", "bloodGroup", "phone", "joinDate"]
                                  : ["id_no", "class", "section", "roll", "fatherName", "bloodGroup", "phone"],
                            }))
                          }
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-bold outline-none focus:border-[#1C7D5A]"
                        >
                          <option value="student">শিক্ষার্থী</option>
                          <option value="employee">শিক্ষক ও স্টাফ</option>
                        </select>
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-700 block mb-1">অরিয়েন্টেশন</label>
                        <select
                          value={formData.layout}
                          onChange={(e) => setFormData({ ...formData, layout: e.target.value })}
                          className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-bold outline-none focus:border-[#1C7D5A]"
                        >
                          <option value="vertical">লম্বা (Portrait)</option>
                          <option value="horizontal">আড়াআড়ি (Landscape)</option>
                        </select>
                      </div>
                    </>
                  )}

                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">শিরোনাম</label>
                    <input
                      type="text"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold outline-none focus:border-[#1C7D5A]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      {isAdmitForm ? "আরবি শিরোনাম" : "মেয়াদ (Valid Thru)"}
                    </label>
                    <input
                      type="text"
                      value={isAdmitForm ? formData.arabic_title || "" : formData.valid_thru || ""}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          [isAdmitForm ? "arabic_title" : "valid_thru"]: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold outline-none focus:border-[#1C7D5A]"
                    />
                  </div>
                </div>

                {/* Colors */}
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { key: "primary_color", label: "প্রাইমারি" },
                    { key: "accent_color", label: "গোল্ড" },
                    { key: isAdmitForm ? "paper_bg" : "secondary_color", label: isAdmitForm ? "পেপার" : "সেকেন্ডারি" },
                  ].map((c) => (
                    <div key={c.key} className="bg-slate-50 border border-slate-200 rounded-[8px] p-2 flex items-center gap-2">
                      <input
                        type="color"
                        value={formData[c.key] || "#123628"}
                        onChange={(e) => setFormData({ ...formData, [c.key]: e.target.value })}
                        className="w-7 h-7 rounded cursor-pointer border-0 bg-transparent"
                      />
                      <span className="text-[11px] font-bold text-slate-600">{c.label}</span>
                    </div>
                  ))}
                </div>

                {/* ID Card fields */}
                {!isAdmitForm && (
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-2">প্রদর্শিত তথ্য</label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {ID_CARD_AVAILABLE_FIELDS.map((f) => {
                        const active = (formData.fields || []).includes(f.key);
                        return (
                          <button
                            type="button"
                            key={f.key}
                            onClick={() =>
                              setFormData((prev) => ({
                                ...prev,
                                fields: active
                                  ? (prev.fields || []).filter((x) => x !== f.key)
                                  : [...(prev.fields || []), f.key],
                              }))
                            }
                            className={`px-2.5 py-1.5 rounded-[8px] border text-xs font-bold flex items-center justify-between cursor-pointer ${
                              active ? "bg-[#eaf4f0] border-[#1C7D5A] text-[#123628]" : "bg-white border-slate-200 text-slate-500"
                            }`}
                          >
                            <span className="truncate">{f.label}</span>
                            {active && <Check className="w-3 h-3 text-[#1C7D5A]" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Toggles */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {(isAdmitForm
                    ? [
                        { key: "show_photo", label: "ছবি দেখান" },
                        { key: "show_subject_table", label: "রুটিন টেবিল" },
                        { key: "show_room_no", label: "হল কক্ষ" },
                        { key: "show_seat_no", label: "সিট নং" },
                        { key: "show_qr", label: "QR কোড" },
                        { key: "is_default", label: "ডিফল্ট" },
                      ]
                    : [
                        { key: "show_photo", label: "ছবি দেখান" },
                        { key: "show_qr", label: "QR কোড" },
                        { key: "show_barcode", label: "বারকোড" },
                        { key: "show_arabic_header", label: "আরবি হেডার" },
                        { key: "show_watermark", label: "ওয়াটারমার্ক" },
                        { key: "is_default", label: "ডিফল্ট" },
                      ]
                  ).map((opt) => (
                    <label
                      key={opt.key}
                      className="flex items-center gap-2 p-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(formData[opt.key])}
                        onChange={(e) => setFormData({ ...formData, [opt.key]: e.target.checked })}
                        className="accent-[#1C7D5A] w-4 h-4"
                      />
                      {opt.label}
                    </label>
                  ))}
                </div>

                {/* Instructions (Admit only) */}
                {isAdmitForm && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-slate-700">নির্দেশাবলি</label>
                      <button
                        type="button"
                        onClick={() =>
                          setFormData({ ...formData, instructions: [...(formData.instructions || []), ""] })
                        }
                        className="px-2.5 py-1 rounded-[8px] bg-[#123628] text-white text-[10px] font-bold cursor-pointer"
                      >
                        + যোগ করুন
                      </button>
                    </div>
                    <div className="space-y-1.5">
                      {(formData.instructions || []).map((inst, idx) => (
                        <div key={idx} className="flex gap-1.5">
                          <input
                            type="text"
                            value={inst}
                            onChange={(e) => {
                              const copy = [...formData.instructions];
                              copy[idx] = e.target.value;
                              setFormData({ ...formData, instructions: copy });
                            }}
                            className="flex-1 px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-[8px] text-xs outline-none focus:border-[#1C7D5A]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setFormData({
                                ...formData,
                                instructions: formData.instructions.filter((_, i) => i !== idx),
                              })
                            }
                            className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-[8px] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      {isAdmitForm ? "বাম স্বাক্ষর পদবী" : "স্বাক্ষর পদবী"}
                    </label>
                    <input
                      type="text"
                      value={isAdmitForm ? formData.left_sign_label || "" : formData.right_sign_label || ""}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          [isAdmitForm ? "left_sign_label" : "right_sign_label"]: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold outline-none focus:border-[#1C7D5A]"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-700 block mb-1">
                      {isAdmitForm ? "ডান স্বাক্ষর পদবী" : "পিছনের নির্দেশনা"}
                    </label>
                    <input
                      type="text"
                      value={isAdmitForm ? formData.right_sign_label || "" : formData.back_note || ""}
                      onChange={(e) =>
                        setFormData({
                          ...formData,
                          [isAdmitForm ? "right_sign_label" : "back_note"]: e.target.value,
                        })
                      }
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold outline-none focus:border-[#1C7D5A]"
                    />
                  </div>
                </div>
              </div>

              {/* Right Live Preview */}
              <div className="lg:col-span-6 bg-[#f4f8f6] p-5 flex flex-col justify-between gap-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-slate-500 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    লাইভ প্রিভিউ
                  </span>
                  {!isAdmitForm && (
                    <div className="flex items-center bg-white p-1 rounded-full border border-slate-200">
                      {[
                        { id: "front", label: "সামনে" },
                        { id: "back", label: "পিছনে" },
                        { id: "both", label: "উভয় পাশ" },
                      ].map((s) => (
                        <button
                          type="button"
                          key={s.id}
                          onClick={() => setPreviewSide(s.id)}
                          className={`px-3 py-1 rounded-full text-xs font-bold cursor-pointer ${
                            previewSide === s.id ? "bg-[#123628] text-white" : "text-slate-600"
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex-1 flex items-center justify-center overflow-auto py-3">
                  {isAdmitForm ? (
                    <div className="w-full max-w-[600px]">
                      <AdmitCardRenderer
                        template={formData}
                        student={SAMPLE_STUDENT}
                        exam={{ name: "বার্ষিক পরীক্ষা ২০২৬" }}
                        madrasa={madrasa}
                      />
                    </div>
                  ) : (
                    <IdCardRenderer
                      template={formData}
                      person={formData.target_type === "employee" ? SAMPLE_EMPLOYEE : SAMPLE_STUDENT}
                      madrasa={madrasa}
                      targetType={formData.target_type}
                      side={previewSide}
                    />
                  )}
                </div>

                <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-200/80">
                  <button
                    type="button"
                    onClick={() => setModalOpen(false)}
                    className="px-4 py-2 rounded-[8px] bg-white border border-slate-200 text-slate-600 text-xs font-bold cursor-pointer"
                  >
                    বাতিল
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
                  >
                    {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
                    {editingId ? "আপডেট করুন" : "সংরক্ষণ করুন"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[130] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl">
            <h3 className="text-base font-extrabold text-slate-800">টেমপ্লেট মুছে ফেলবেন?</h3>
            <p className="text-xs text-slate-500">"{deleteTarget.name}" স্থায়ীভাবে মুছে যাবে।</p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 rounded-[8px] bg-slate-100 text-slate-700 text-xs font-bold cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={handleDelete}
                className="px-4 py-2 rounded-[8px] bg-rose-600 text-white text-xs font-bold cursor-pointer"
              >
                হ্যাঁ, মুছে ফেলুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CardTemplatesPanel;
