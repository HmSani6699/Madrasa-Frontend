import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Plus,
  Award,
  Search,
  Edit3,
  Trash2,
  Eye,
  X,
  Copy,
  Star,
  Sparkles,
  Loader2,
  ShieldCheck,
} from "lucide-react";
import { toast } from "react-hot-toast";
import printStudioService from "../../services/printStudioService";
import {
  CERTIFICATE_PRESETS,
  DEFAULT_CERTIFICATE_TEMPLATES,
  STUDENT_CERTIFICATE_TYPES,
  EMPLOYEE_CERTIFICATE_TYPES,
} from "../PrintStudio/printPresets";
import { CertificateRenderer } from "../PrintStudio/CertificateRenderer";
import { useDebouncedValue } from "../../utils/admissionHelpers";

const SAMPLE_STUDENT = {
  name: "মুহাম্মদ আব্দুল্লাহ আল-মামুন",
  fatherName: "মাওলানা আব্দুর রহমান",
  motherName: "মোসাম্মৎ খাদিজা বেগম",
  class: "হিফজ / অষ্টম শ্রেণি",
  section: "শাখা-ক",
  roll_number: "01",
  admissionNo: "MS-2026-104",
  academicYear: "2026",
  dob: "2012-03-18",
  address: "মিরপুর-১০, ঢাকা-১২১৬",
};

const SAMPLE_EMPLOYEE = {
  name: "মাওলানা আবু বকর সিদ্দিক",
  employeeID: "EMP-2026-07",
  designation: "সিনিয়র মুহাদ্দিস",
  department: "কিতাব বিভাগ",
  joinDate: "2021-01-10",
  address: "যাত্রাবাড়ী, ঢাকা",
};

const PLACEHOLDER_TOKENS = [
  { token: "{{name}}", label: "নাম" },
  { token: "{{father_name}}", label: "পিতা" },
  { token: "{{mother_name}}", label: "মাতা" },
  { token: "{{class}}", label: "শ্রেণি" },
  { token: "{{section}}", label: "শাখা" },
  { token: "{{roll}}", label: "রোল" },
  { token: "{{admission_no}}", label: "আইডি" },
  { token: "{{session}}", label: "শিক্ষাবর্ষ" },
  { token: "{{dob}}", label: "জন্ম তারিখ" },
  { token: "{{address}}", label: "ঠিকানা" },
  { token: "{{designation}}", label: "পদবী" },
  { token: "{{department}}", label: "বিভাগ" },
  { token: "{{join_date}}", label: "যোগদান" },
  { token: "{{custom_note}}", label: "বিশেষ কৃতিত্ব" },
];

const INITIAL_FORM = {
  category: "certificate",
  target_type: "student",
  name: "",
  title: "প্রত্যয়ন পত্র / প্রশংসাপত্র",
  arabic_title: "شهادة دراسية وتصديق",
  subtitle: "OFFICIAL INSTITUTIONAL CERTIFICATE",
  certificate_type: STUDENT_CERTIFICATE_TYPES[0].value,
  preset_key: "royal_gold",
  layout: "landscape",
  primary_color: "#123628",
  secondary_color: "#1C7D5A",
  accent_color: "#C99327",
  paper_bg: "#fffdf8",
  show_photo: false,
  show_qr: true,
  show_watermark: true,
  show_bismillah: true,
  body_template: STUDENT_CERTIFICATE_TYPES[0].defaultBody,
  left_sign_label: "শ্রেণি শিক্ষক / নাজিম",
  middle_sign_label: "নাজিমে তালিমাত",
  right_sign_label: "মুহতামিম / অধ্যক্ষ",
  is_default: false,
  status: "active",
};

/**
 * Certificate Design Template Studio matching CardTemplatesPanel and madrasa-theme.
 */
const CertificateTemplatesPanel = ({ madrasa, onTemplatesChanged }) => {
  const [savedTemplates, setSavedTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 250);
  const [filterTarget, setFilterTarget] = useState("all");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState(INITIAL_FORM);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchTemplates = useCallback(async () => {
    setLoading(true);
    try {
      const res = await printStudioService.getTemplates({ category: "certificate", limit: 100 });
      if (res?.success) setSavedTemplates(res.data || []);
    } catch (err) {
      console.error("Failed loading certificate templates:", err);
      toast.error("সার্টিফিকেট টেমপ্লেট লোড করা যায়নি");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchTemplates();
  }, [fetchTemplates]);

  const allTemplates = useMemo(() => {
    const merged = [...savedTemplates, ...DEFAULT_CERTIFICATE_TEMPLATES];
    const q = debouncedSearch.trim().toLowerCase();
    return merged.filter((t) => {
      const matchTarget = filterTarget === "all" || t.target_type === filterTarget || t.target_type === "all";
      const matchSearch =
        !q ||
        (t.name || "").toLowerCase().includes(q) ||
        (t.title || "").toLowerCase().includes(q) ||
        (t.certificate_type || "").toLowerCase().includes(q);
      return matchTarget && matchSearch;
    });
  }, [savedTemplates, filterTarget, debouncedSearch]);

  const applyPreset = (preset) => {
    setFormData((prev) => ({
      ...prev,
      preset_key: preset.key,
      layout: preset.orientation,
      primary_color: preset.primaryColor,
      secondary_color: preset.secondaryColor,
      accent_color: preset.accentColor,
      paper_bg: preset.paperBg,
    }));
  };

  const handleTargetTypeChange = (targetType) => {
    const types = targetType === "employee" ? EMPLOYEE_CERTIFICATE_TYPES : STUDENT_CERTIFICATE_TYPES;
    const first = types[0];
    setFormData((prev) => ({
      ...prev,
      target_type: targetType,
      certificate_type: first.value,
      arabic_title: first.arabicTitle,
      body_template: first.defaultBody,
      title: first.value.split(" (")[0],
    }));
  };

  const handleCertTypeChange = (val) => {
    const allTypes = [...STUDENT_CERTIFICATE_TYPES, ...EMPLOYEE_CERTIFICATE_TYPES];
    const found = allTypes.find((x) => x.value === val);
    if (!found) {
      setFormData((prev) => ({ ...prev, certificate_type: val }));
      return;
    }
    const preset = CERTIFICATE_PRESETS.find((p) => p.key === found.presetKey);
    setFormData((prev) => ({
      ...prev,
      certificate_type: found.value,
      title: found.value.split(" (")[0],
      arabic_title: found.arabicTitle,
      body_template: found.defaultBody,
      preset_key: found.presetKey,
      layout: found.orientation,
      ...(preset
        ? {
            primary_color: preset.primaryColor,
            secondary_color: preset.secondaryColor,
            accent_color: preset.accentColor,
            paper_bg: preset.paperBg,
          }
        : {}),
    }));
  };

  const openModal = (base = null) => {
    if (base) {
      setEditingId(base.isPreset ? null : base._id);
      setFormData({
        ...INITIAL_FORM,
        ...base,
        name: base.isPreset ? `${base.name} (কপি)` : base.name,
      });
    } else {
      setEditingId(null);
      setFormData(INITIAL_FORM);
    }
    setIsModalOpen(true);
  };

  const insertToken = (token) => {
    setFormData((prev) => ({
      ...prev,
      body_template: `${prev.body_template || ""}${prev.body_template ? " " : ""}${token}`,
    }));
  };

  const handleSetDefault = async (template) => {
    if (template.isPreset) return;
    try {
      await printStudioService.setDefaultTemplate(template._id);
      toast.success("ডিফল্ট টেমপ্লেট হিসেবে সেট করা হয়েছে");
      fetchTemplates();
    } catch {
      toast.error("ডিফল্ট সেট করা যায়নি");
    }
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
        category: "certificate",
        target_type: formData.target_type,
        name: formData.name.trim(),
        title: formData.title,
        arabic_title: formData.arabic_title,
        subtitle: formData.subtitle,
        certificate_type: formData.certificate_type,
        preset_key: formData.preset_key,
        layout: formData.layout,
        primary_color: formData.primary_color,
        secondary_color: formData.secondary_color,
        accent_color: formData.accent_color,
        paper_bg: formData.paper_bg,
        show_photo: formData.show_photo,
        show_qr: formData.show_qr,
        show_watermark: formData.show_watermark,
        show_bismillah: formData.show_bismillah,
        body_template: formData.body_template,
        left_sign_label: formData.left_sign_label,
        middle_sign_label: formData.middle_sign_label,
        right_sign_label: formData.right_sign_label,
        is_default: formData.is_default,
        status: "active",
      };

      if (editingId) {
        await printStudioService.updateTemplate(editingId, payload);
        toast.success("সার্টিফিকেট টেমপ্লেট আপডেট হয়েছে");
      } else {
        await printStudioService.createTemplate(payload);
        toast.success("নতুন সার্টিফিকেট টেমপ্লেট সংরক্ষণ করা হয়েছে");
      }
      setIsModalOpen(false);
      fetchTemplates();
      if (onTemplatesChanged) onTemplatesChanged();
    } catch (err) {
      toast.error(err.response?.data?.message || "টেমপ্লেট সংরক্ষণ ব্যর্থ হয়েছে");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget || deleteTarget.isPreset) return;
    try {
      await printStudioService.deleteTemplate(deleteTarget._id);
      toast.success("টেমপ্লেট মুছে ফেলা হয়েছে");
      setDeleteTarget(null);
      fetchTemplates();
      if (onTemplatesChanged) onTemplatesChanged();
    } catch {
      toast.error("মুছতে সমস্যা হয়েছে");
    }
  };

  const currentTypeOptions =
    formData.target_type === "employee" ? EMPLOYEE_CERTIFICATE_TYPES : STUDENT_CERTIFICATE_TYPES;

  return (
    <div className="space-y-4">
      {/* 6 Ornamental Presets Quick Start */}
      <div className="bg-gradient-to-r from-[#123628] to-[#1C7D5A] rounded-2xl p-5 text-white shadow-[0_10px_26px_-14px_rgba(18,54,40,0.45)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#F2B83B]" />
            <div>
              <h2 className="text-sm sm:text-base font-extrabold">৬টি রেডিমেড সার্টিফিকেট ডিজাইন প্রিসেট</h2>
              <p className="text-[11px] text-white/75">যেকোনো নকশায় ক্লিক করে নিজের মতো সাজিয়ে সংরক্ষণ করুন</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => openModal(null)}
            className="px-4 py-2 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm transition-colors cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            নতুন টেমপ্লেট তৈরি
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          {CERTIFICATE_PRESETS.map((p) => (
            <button
              type="button"
              key={p.key}
              onClick={() =>
                openModal({
                  ...INITIAL_FORM,
                  name: `সার্টিফিকেট — ${p.name.split(" (")[0]}`,
                  preset_key: p.key,
                  layout: p.orientation,
                  primary_color: p.primaryColor,
                  secondary_color: p.secondaryColor,
                  accent_color: p.accentColor,
                  paper_bg: p.paperBg,
                  isPreset: true,
                })
              }
              className="bg-white/10 hover:bg-white/20 border border-white/15 rounded-xl p-3 text-left transition-all cursor-pointer"
            >
              <div className="flex items-center gap-1.5 mb-1.5">
                <span className="w-3 h-3 rounded-full border border-white/50" style={{ backgroundColor: p.primaryColor }} />
                <span className="w-3 h-3 rounded-full border border-white/50" style={{ backgroundColor: p.accentColor }} />
                <span className="text-[9px] font-bold ml-auto text-[#F2B83B]">{p.badge}</span>
              </div>
              <p className="text-xs font-bold leading-snug line-clamp-1">{p.name}</p>
              <p className="text-[10px] text-white/75 line-clamp-2 mt-0.5">{p.description}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="টেমপ্লেট খুঁজুন..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold outline-none focus:border-[#1C7D5A] focus:bg-white"
          />
        </div>

        <div className="flex items-center gap-1 bg-[#f1f4f2] p-1 rounded-full border border-slate-200/70 w-fit">
          {[
            { id: "all", label: "সবগুলো" },
            { id: "student", label: "শিক্ষার্থী" },
            { id: "employee", label: "শিক্ষক ও কর্মী" },
          ].map((tab) => (
            <button
              type="button"
              key={tab.id}
              onClick={() => setFilterTarget(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                filterTarget === tab.id ? "bg-white text-[#123628] shadow-xs" : "text-slate-600 hover:text-[#123628]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Templates Grid */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-100 p-16 flex flex-col items-center gap-3">
          <Loader2 className="w-7 h-7 animate-spin text-[#1C7D5A]" />
          <p className="text-xs font-bold text-slate-500">সার্টিফিকেট টেমপ্লেট লোড হচ্ছে...</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {allTemplates.map((template) => (
            <div
              key={template._id}
              className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] hover:border-[#1C7D5A]/40 hover:shadow-[0_12px_26px_-14px_rgba(28,125,90,0.28)] transition-all overflow-hidden flex flex-col"
            >
              <div className="bg-[#f4f8f6] p-4 border-b border-slate-100 relative overflow-hidden">
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        template.isPreset ? "bg-slate-800 text-white" : "bg-emerald-600 text-white"
                      }`}
                    >
                      {template.isPreset ? "সিস্টেম প্রিসেট" : "সংরক্ষিত"}
                    </span>
                    {template.is_default && (
                      <span className="px-2.5 py-0.5 rounded-full bg-[#F2B83B] text-[#123628] text-[10px] font-extrabold inline-flex items-center gap-1">
                        <Star className="w-3 h-3 fill-current" /> ডিফল্ট
                      </span>
                    )}
                  </div>
                  <div className="flex gap-1.5">
                    {!template.isPreset && !template.is_default && (
                      <button
                        type="button"
                        onClick={() => handleSetDefault(template)}
                        title="ডিফল্ট করুন"
                        className="p-2 bg-white hover:bg-[#fef6e4] text-slate-500 hover:text-[#d97706] rounded-[8px] border border-slate-200 cursor-pointer"
                      >
                        <Star className="w-3.5 h-3.5" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openModal(template)}
                      className="p-2 bg-white hover:bg-[#eaf4f0] text-slate-600 hover:text-[#1C7D5A] rounded-[8px] border border-slate-200 cursor-pointer"
                    >
                      {template.isPreset ? <Copy className="w-3.5 h-3.5" /> : <Edit3 className="w-3.5 h-3.5" />}
                    </button>
                    {!template.isPreset && (
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(template)}
                        className="p-2 bg-white hover:bg-rose-50 text-slate-600 hover:text-rose-600 rounded-[8px] border border-slate-200 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="h-[250px] overflow-hidden rounded-xl pointer-events-none flex items-start justify-center bg-slate-200/45 p-2">
                  <div className="w-[820px] scale-[0.5] origin-top shrink-0">
                    <CertificateRenderer
                      template={template}
                      recipient={template.target_type === "employee" ? SAMPLE_EMPLOYEE : SAMPLE_STUDENT}
                      targetType={template.target_type === "employee" ? "employee" : "student"}
                      madrasa={madrasa}
                    />
                  </div>
                </div>
              </div>

              <div className="p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <span className="text-[11px] font-bold text-[#1C7D5A]">
                    {template.target_type === "employee" ? "শিক্ষক ও কর্মী" : "শিক্ষার্থী"} •{" "}
                    {template.layout === "portrait" ? "পোর্ট্রেট লেটারহেড" : "ল্যান্ডস্কেপ সার্টিফিকেট"}
                  </span>
                  <h3 className="text-sm sm:text-base font-extrabold text-slate-800 truncate">{template.name}</h3>
                </div>
                <button
                  type="button"
                  onClick={() => openModal(template)}
                  className="px-3.5 py-2 bg-[#eaf4f0] hover:bg-[#1C7D5A] text-[#123628] hover:text-white rounded-[8px] text-xs font-bold transition-colors inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <Eye className="w-3.5 h-3.5" />
                  {template.isPreset ? "কাস্টমাইজ করুন" : "সম্পাদনা"}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Split-Pane Certificate Designer Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-900/75 backdrop-blur-sm z-[120] flex items-center justify-center p-3 md:p-6">
          <div className="bg-white rounded-2xl w-full max-w-6xl max-h-[94vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-[#f8faf9] shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#123628] text-[#F2B83B] flex items-center justify-center">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-800">
                    {editingId ? "সার্টিফিকেট টেমপ্লেট সম্পাদনা" : "সার্টিফিকেট ডিজাইন স্টুডিও"}
                  </h2>
                  <p className="text-[11px] text-slate-500">ডায়নামিক তথ্যসহ বাংলা ও আরবি সার্টিফিকেট ডিজাইন করুন</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-200/70 rounded-[8px] cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
              <div className="lg:col-span-5 p-5 space-y-4 border-b lg:border-b-0 lg:border-r border-slate-100 overflow-y-auto">
                <div>
                  <label className="text-[11px] font-bold text-slate-700 block mb-2">১. ফ্রেম ও ডিজাইন প্রিসেট</label>
                  <div className="grid grid-cols-2 gap-2">
                    {CERTIFICATE_PRESETS.map((p) => (
                      <button
                        type="button"
                        key={p.key}
                        onClick={() => applyPreset(p)}
                        className={`p-2 rounded-[8px] border text-left transition-all cursor-pointer ${
                          formData.preset_key === p.key
                            ? "border-[#1C7D5A] bg-[#eaf4f0] ring-1 ring-[#1C7D5A]"
                            : "border-slate-200 hover:border-slate-300"
                        }`}
                      >
                        <div className="flex items-center gap-1 mb-0.5">
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.primaryColor }} />
                          <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: p.accentColor }} />
                          <span className="text-[9px] font-bold ml-auto text-slate-400">
                            {p.orientation === "portrait" ? "পোর্ট্রেট" : "ল্যান্ডস্কেপ"}
                          </span>
                        </div>
                        <p className="text-[11px] font-bold text-slate-800 line-clamp-1">{p.name}</p>
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="col-span-2">
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">টেমপ্লেটের নাম *</label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold outline-none focus:border-[#1C7D5A] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">প্রাপক শ্রেণি</label>
                    <select
                      value={formData.target_type}
                      onChange={(e) => handleTargetTypeChange(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold outline-none focus:border-[#1C7D5A]"
                    >
                      <option value="student">শিক্ষার্থী</option>
                      <option value="employee">শিক্ষক ও কর্মী</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">সার্টিফিকেটের ধরন</label>
                    <select
                      value={formData.certificate_type}
                      onChange={(e) => handleCertTypeChange(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold outline-none focus:border-[#1C7D5A]"
                    >
                      {currentTypeOptions.map((t) => (
                        <option key={t.value} value={t.value}>
                          {t.value}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">শিরোনাম</label>
                    <input
                      type="text"
                      value={formData.title}
                      onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold outline-none focus:border-[#1C7D5A]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-bold text-slate-700 block mb-1">আরবি শিরোনাম</label>
                    <input
                      type="text"
                      value={formData.arabic_title}
                      onChange={(e) => setFormData({ ...formData, arabic_title: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold outline-none focus:border-[#1C7D5A]"
                    />
                  </div>
                </div>

                {/* Body Template & Placeholder Pills */}
                <div>
                  <label className="text-[11px] font-bold text-slate-700 block mb-1">
                    সার্টিফিকেটের মূল লেখা (ক্লিক করে তথ্য যোগ করুন)
                  </label>
                  <div className="flex flex-wrap gap-1 mb-2">
                    {PLACEHOLDER_TOKENS.map((tok) => (
                      <button
                        type="button"
                        key={tok.token}
                        onClick={() => insertToken(tok.token)}
                        className="px-2 py-0.5 bg-[#eaf4f0] hover:bg-[#1C7D5A] text-[#123628] hover:text-white border border-emerald-200/80 rounded-md text-[10px] font-bold transition-colors cursor-pointer"
                      >
                        + {tok.label}
                      </button>
                    ))}
                  </div>
                  <textarea
                    rows={5}
                    value={formData.body_template}
                    onChange={(e) => setFormData({ ...formData, body_template: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs leading-relaxed font-medium outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>

                {/* Colors */}
                <div className="grid grid-cols-4 gap-2">
                  {[
                    { key: "primary_color", label: "প্রাইমারি" },
                    { key: "secondary_color", label: "সেকেন্ডারি" },
                    { key: "accent_color", label: "গোল্ড" },
                    { key: "paper_bg", label: "পেপার" },
                  ].map((c) => (
                    <div key={c.key} className="bg-slate-50 border border-slate-200 rounded-[8px] p-1.5 flex items-center gap-1.5">
                      <input
                        type="color"
                        value={formData[c.key] || "#123628"}
                        onChange={(e) => setFormData({ ...formData, [c.key]: e.target.value })}
                        className="w-5 h-5 rounded cursor-pointer border-0 bg-transparent"
                      />
                      <span className="text-[10px] font-bold text-slate-600">{c.label}</span>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-2 gap-2">
                  {[
                    { key: "show_photo", label: "প্রাপকের ছবি (লেটারহেডে)" },
                    { key: "show_qr", label: "QR ভেরিফিকেশন" },
                    { key: "show_bismillah", label: "বিসমিল্লাহ হেডার" },
                    { key: "is_default", label: "ডিফল্ট টেমপ্লেট" },
                  ].map((opt) => (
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

                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 block mb-1">বাম স্বাক্ষর</label>
                    <input
                      type="text"
                      value={formData.left_sign_label}
                      onChange={(e) => setFormData({ ...formData, left_sign_label: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-[8px] text-[11px] font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 block mb-1">মাঝের স্বাক্ষর</label>
                    <input
                      type="text"
                      value={formData.middle_sign_label}
                      onChange={(e) => setFormData({ ...formData, middle_sign_label: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-[8px] text-[11px] font-semibold"
                    />
                  </div>
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 block mb-1">ডান স্বাক্ষর</label>
                    <input
                      type="text"
                      value={formData.right_sign_label}
                      onChange={(e) => setFormData({ ...formData, right_sign_label: e.target.value })}
                      className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-[8px] text-[11px] font-semibold"
                    />
                  </div>
                </div>
              </div>

              {/* Right Live Preview */}
              <div className="lg:col-span-7 bg-slate-200/70 p-5 flex flex-col justify-between gap-4 overflow-y-auto">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-slate-600 inline-flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                    লাইভ সার্টিফিকেট প্রিভিউ ({formData.layout === "portrait" ? "A4 পোর্ট্রেট" : "A4 ল্যান্ডস্কেপ"})
                  </span>
                </div>

                <div className="flex-1 flex items-center justify-center overflow-auto py-2">
                  <div className="w-full">
                    <CertificateRenderer
                      template={formData}
                      recipient={formData.target_type === "employee" ? SAMPLE_EMPLOYEE : SAMPLE_STUDENT}
                      targetType={formData.target_type}
                      madrasa={madrasa}
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-300/70">
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="px-4 py-2 rounded-[8px] bg-white border border-slate-200 text-slate-600 text-xs font-bold cursor-pointer"
                  >
                    বাতিল
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-5 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold shadow-sm inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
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
            <p className="text-xs text-slate-500">"{deleteTarget.name}" স্থায়ীভাবে মুছে যাবে।</p>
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
                className="px-4 py-2 rounded-[8px] bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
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

export default CertificateTemplatesPanel;
