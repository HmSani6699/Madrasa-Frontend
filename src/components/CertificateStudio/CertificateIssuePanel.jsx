import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Search,
  Printer,
  Eye,
  X,
  Check,
  Award,
  Loader2,
  Sparkles,
  CheckSquare,
  RotateCcw,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileEdit,
} from "lucide-react";
import { toast } from "react-hot-toast";
import printStudioService from "../../services/printStudioService";
import ServerPagination from "../ServerPagination";
import {
  CERTIFICATE_PRESETS,
  DEFAULT_CERTIFICATE_TEMPLATES,
  STUDENT_CERTIFICATE_TYPES,
  EMPLOYEE_CERTIFICATE_TYPES,
  formatDateDisplay,
} from "../PrintStudio/printPresets";
import { CertificateRenderer } from "../PrintStudio/CertificateRenderer";
import { printHtmlElement } from "../PrintStudio/printEngine";
import {
  toBnNumber,
  getAvatarTone,
  getStudentInitials,
  useDebouncedValue,
} from "../../utils/admissionHelpers";

/**
 * Unified server-paginated Certificate Generator for both Students and Staff.
 * Designed for comfort and clarity for madrasa Muhtamims / Principals.
 */
const CertificateIssuePanel = ({
  mode = "student", // "student" | "staff"
  madrasa,
  classes = [],
  sections = [],
  departments = [],
  designations = [],
  onIssued,
}) => {
  const isStaff = mode === "staff";
  const targetType = isStaff ? "employee" : "student";
  const certTypes = isStaff ? EMPLOYEE_CERTIFICATE_TYPES : STUDENT_CERTIFICATE_TYPES;

  const [rows, setRows] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });

  // Filters
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [selectedClass, setSelectedClass] = useState("all");
  const [selectedSection, setSelectedSection] = useState("all");
  const [selectedDept, setSelectedDept] = useState("all");
  const [selectedDesig, setSelectedDesig] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 350);

  // Certificate configuration
  const [certType, setCertType] = useState(certTypes[0].value);
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [presetOverride, setPresetOverride] = useState(certTypes[0].presetKey || "");
  const [issueDate, setIssueDate] = useState(new Date().toISOString().split("T")[0]);
  const [achievementNote, setAchievementNote] = useState("প্রথম স্থান / বিশেষ কৃতিত্ব");
  const [remarks, setRemarks] = useState("");
  const [customBody, setCustomBody] = useState(certTypes[0].defaultBody);
  const [showBodyEditor, setShowBodyEditor] = useState(false);

  // Selection & Preview
  const [selectedIds, setSelectedIds] = useState([]);
  const [selectingAll, setSelectingAll] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewDocs, setPreviewDocs] = useState([]);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [issuing, setIssuing] = useState(false);

  const availableSections = useMemo(() => {
    if (selectedClass === "all") return sections;
    return sections.filter((s) => String(s.class_id) === String(selectedClass));
  }, [sections, selectedClass]);

  // Reset type & selection when switching between student / staff
  useEffect(() => {
    const types = isStaff ? EMPLOYEE_CERTIFICATE_TYPES : STUDENT_CERTIFICATE_TYPES;
    setCertType(types[0].value);
    setPresetOverride(types[0].presetKey || "");
    setCustomBody(types[0].defaultBody);
    setSelectedIds([]);
  }, [isStaff]);

  // Load templates for target type
  useEffect(() => {
    let active = true;
    const loadTemplates = async () => {
      try {
        const res = await printStudioService.getTemplates({
          category: "certificate",
          target_type: targetType,
          limit: 100,
        });
        if (!active) return;
        const dbTemplates = res?.data || [];
        const presets = DEFAULT_CERTIFICATE_TEMPLATES.filter((t) => t.target_type === targetType);
        const combined = [...dbTemplates, ...presets];
        setTemplates(combined);
        const def = combined.find((t) => t.is_default) || combined[0];
        if (def) setSelectedTemplateId(String(def._id));
      } catch (err) {
        console.error("Load certificate templates error:", err);
        const presets = DEFAULT_CERTIFICATE_TEMPLATES.filter((t) => t.target_type === targetType);
        if (active) {
          setTemplates(presets);
          if (presets[0]) setSelectedTemplateId(String(presets[0]._id));
        }
      }
    };
    loadTemplates();
    return () => {
      active = false;
    };
  }, [targetType]);

  const buildFilterParams = useCallback(() => {
    const params = {};
    if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
    if (isStaff) {
      if (selectedDept !== "all") params.department = selectedDept;
      if (selectedDesig !== "all") params.designation_id = selectedDesig;
    } else {
      if (selectedClass !== "all") params.class_id = selectedClass;
      if (selectedSection !== "all") params.section_id = selectedSection;
    }
    return params;
  }, [debouncedSearch, isStaff, selectedDept, selectedDesig, selectedClass, selectedSection]);

  const fetchRows = useCallback(async () => {
    setLoading(true);
    try {
      const params = { ...buildFilterParams(), page, limit };
      const res = isStaff
        ? await printStudioService.getStaffCardsData(params)
        : await printStudioService.getStudentCardsData(params);
      if (res?.success) {
        setRows(res.data || []);
        setPagination(res.pagination || { page, limit, total: (res.data || []).length, totalPages: 1 });
      }
    } catch (err) {
      console.error("Fetch certificate roster error:", err);
      toast.error(isStaff ? "শিক্ষক ও কর্মী তালিকা লোড করা যায়নি" : "শিক্ষার্থী তালিকা লোড করা যায়নি");
    } finally {
      setLoading(false);
    }
  }, [buildFilterParams, page, limit, isStaff]);

  useEffect(() => {
    fetchRows();
  }, [fetchRows]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, selectedClass, selectedSection, selectedDept, selectedDesig]);

  const handleCertTypeChange = (val) => {
    setCertType(val);
    const meta = certTypes.find((t) => t.value === val);
    if (meta) {
      setCustomBody(meta.defaultBody);
      setPresetOverride(meta.presetKey);
    }
  };

  const activeTemplate = useMemo(() => {
    const base =
      templates.find((t) => String(t._id) === String(selectedTemplateId)) ||
      DEFAULT_CERTIFICATE_TEMPLATES.find((t) => t.target_type === targetType) ||
      DEFAULT_CERTIFICATE_TEMPLATES[0];
    const typeMeta = certTypes.find((t) => t.value === certType);
    const presetKey = presetOverride || base.preset_key || "royal_gold";
    const preset = CERTIFICATE_PRESETS.find((p) => p.key === presetKey);

    return {
      ...base,
      certificate_type: certType,
      title: certType.split(" (")[0],
      arabic_title: typeMeta?.arabicTitle || base.arabic_title,
      preset_key: presetKey,
      layout: preset?.orientation || base.layout || "landscape",
      primary_color: preset?.primaryColor || base.primary_color,
      secondary_color: preset?.secondaryColor || base.secondary_color,
      accent_color: preset?.accentColor || base.accent_color,
      paper_bg: preset?.paperBg || base.paper_bg,
      body_template: customBody || base.body_template,
    };
  }, [templates, selectedTemplateId, presetOverride, certType, certTypes, customBody, targetType]);

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const pageIds = useMemo(() => rows.map((r) => r._id), [rows]);
  const allPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));

  const toggleSelectPage = () => {
    if (allPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const handleSelectAllFiltered = async () => {
    setSelectingAll(true);
    try {
      const res = await printStudioService.getSelectIds({
        ...buildFilterParams(),
        type: isStaff ? "staff" : "student",
      });
      if (res?.success) {
        const ids = res.data || [];
        setSelectedIds(ids);
        if (res.capped) {
          toast("একবারে সর্বোচ্চ ৫০০ জন নির্বাচন করা হয়েছে", { icon: "ℹ️" });
        } else {
          toast.success(`${toBnNumber(ids.length)} জন নির্বাচন করা হয়েছে`);
        }
      }
    } catch {
      toast.error("সবাইকে নির্বাচন করা যায়নি");
    } finally {
      setSelectingAll(false);
    }
  };

  const openPreviewForRecipients = async (explicitRows = null) => {
    setPreviewOpen(true);
    if (explicitRows && explicitRows.length > 0) {
      setPreviewDocs(
        explicitRows.map((rec, i) => ({
          recipient: rec,
          certificateNo: `PREVIEW-${new Date().getFullYear()}-${String(i + 1).padStart(3, "0")}`,
          issueDate,
          customData: isStaff ? { remarks } : { achievement: achievementNote, remarks },
          bodyText: customBody,
          isSaved: false,
        }))
      );
      return;
    }

    if (selectedIds.length === 0) return;

    // If every selected ID is already in current rows, avoid redundant request
    const rowMap = new Map(rows.map((r) => [r._id, r]));
    const allInPage = selectedIds.every((id) => rowMap.has(id));
    if (allInPage) {
      const list = selectedIds.map((id) => rowMap.get(id)).filter(Boolean);
      setPreviewDocs(
        list.map((rec, i) => ({
          recipient: rec,
          certificateNo: `PREVIEW-${new Date().getFullYear()}-${String(i + 1).padStart(3, "0")}`,
          issueDate,
          customData: isStaff ? { remarks } : { achievement: achievementNote, remarks },
          bodyText: customBody,
          isSaved: false,
        }))
      );
      return;
    }

    setLoadingPreview(true);
    try {
      const params = { ids: selectedIds.join(","), limit: selectedIds.length };
      const res = isStaff
        ? await printStudioService.getStaffCardsData(params)
        : await printStudioService.getStudentCardsData(params);
      const list = res?.data || [];
      setPreviewDocs(
        list.map((rec, i) => ({
          recipient: rec,
          certificateNo: `PREVIEW-${new Date().getFullYear()}-${String(i + 1).padStart(3, "0")}`,
          issueDate,
          customData: isStaff ? { remarks } : { achievement: achievementNote, remarks },
          bodyText: customBody,
          isSaved: false,
        }))
      );
    } catch {
      toast.error("প্রিভিউ ডেটা লোড করা যায়নি");
      setPreviewOpen(false);
    } finally {
      setLoadingPreview(false);
    }
  };

  const handlePrintOnly = () => {
    try {
      const orientation = activeTemplate.layout === "portrait" ? "portrait" : "landscape";
      printHtmlElement({
        elementId: `printable-certificates-${mode}`,
        title: `${certType} - ${madrasa.name}`,
        orientation,
        marginMm: 6,
      });
    } catch (err) {
      toast.error(err.message || "প্রিন্ট শুরু করা যায়নি");
    }
  };

  const handleIssueAndPrint = async () => {
    const targetIds = previewDocs.map((d) => d.recipient?._id || d.recipient?.id).filter(Boolean);
    if (!targetIds.length) {
      handlePrintOnly();
      return;
    }

    // Only pass numeric DB template IDs (skip preset_cert_* string IDs)
    const numericTplId = /^\d+$/.test(String(selectedTemplateId)) ? Number(selectedTemplateId) : null;

    setIssuing(true);
    try {
      const res = await printStudioService.bulkIssueCertificates({
        target_type: targetType,
        target_ids: targetIds,
        type: certType,
        template_id: numericTplId,
        preset_key: activeTemplate.preset_key,
        issue_date: issueDate,
        custom_data: isStaff ? { remarks } : { achievement: achievementNote, remarks },
        body_text: customBody,
        remarks,
      });

      if (res?.success) {
        const savedDocs = (res.data || []).map((cert) => ({
          recipient: cert.content_snapshot || {},
          certificateNo: cert.certificate_no || cert.serial_no,
          issueDate: cert.issue_date,
          customData: cert.custom_data || {},
          bodyText: cert.body_text || customBody,
          isSaved: true,
        }));
        if (savedDocs.length > 0) setPreviewDocs(savedDocs);
        toast.success(res.message || "সার্টিফিকেট সফলভাবে ইস্যু ও সংরক্ষণ হয়েছে");
        if (onIssued) onIssued();
        setTimeout(() => {
          handlePrintOnly();
        }, 300);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "সার্টিফিকেট ইস্যু করতে সমস্যা হয়েছে");
    } finally {
      setIssuing(false);
    }
  };

  const clearFilters = () => {
    setSearchInput("");
    setSelectedClass("all");
    setSelectedSection("all");
    setSelectedDept("all");
    setSelectedDesig("all");
  };

  const hasActiveFilters =
    searchInput.trim() ||
    (isStaff ? selectedDept !== "all" || selectedDesig !== "all" : selectedClass !== "all" || selectedSection !== "all");

  const allPreviewSaved = previewDocs.length > 0 && previewDocs.every((d) => d.isSaved);

  return (
    <div className="space-y-4">
      {/* ================= CERTIFICATE SETUP CARD ================= */}
      <div className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-lg bg-[#eaf4f0] text-[#1C7D5A] flex items-center justify-center">
              <Award className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm font-extrabold text-slate-800">
                {isStaff ? "শিক্ষক ও কর্মী সার্টিফিকেট সেটিংস" : "শিক্ষার্থী সার্টিফিকেট সেটিংস"}
              </h2>
              <p className="text-[11px] font-medium text-slate-400">
                সার্টিফিকেটের ধরন ও ডিজাইন বেছে নিয়ে নিচের তালিকা থেকে প্রাপক নির্বাচন করুন
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowBodyEditor((v) => !v)}
            className="px-3 py-1.5 rounded-[8px] bg-[#eaf4f0] hover:bg-[#d8ede4] text-[#123628] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <FileEdit className="w-3.5 h-3.5 text-[#1C7D5A]" />
            লেখা ও মন্তব্য পরিবর্তন
            {showBodyEditor ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">সার্টিফিকেটের ধরন</label>
            <select
              value={certType}
              onChange={(e) => handleCertTypeChange(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-bold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
            >
              {certTypes.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">টেমপ্লেট</label>
            <select
              value={selectedTemplateId}
              onChange={(e) => setSelectedTemplateId(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-bold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
            >
              {templates.map((t) => (
                <option key={t._id} value={String(t._id)}>
                  {t.name} {t.is_default ? "★" : ""}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1 inline-flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[#c99327]" />
              ডিজাইন ফ্রেম
            </label>
            <select
              value={presetOverride}
              onChange={(e) => setPresetOverride(e.target.value)}
              className="w-full px-3 py-2 bg-[#fef9ec] border border-[#F2B83B]/40 rounded-[8px] text-xs font-bold text-[#123628] outline-none focus:border-[#1C7D5A] cursor-pointer"
            >
              <option value="">টেমপ্লেটের ডিফল্ট ফ্রেম</option>
              {CERTIFICATE_PRESETS.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-600 block mb-1">প্রদানের তারিখ</label>
            <input
              type="date"
              value={issueDate}
              onChange={(e) => setIssueDate(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-bold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
            />
          </div>
        </div>

        {showBodyEditor && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 pt-3 border-t border-slate-100 animate-in fade-in duration-200">
            <div className="lg:col-span-8">
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-bold text-slate-600">
                  সার্টিফিকেটের মূল লেখা (প্রয়োজনে সরাসরি সম্পাদনা করুন)
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const meta = certTypes.find((t) => t.value === certType);
                    if (meta) setCustomBody(meta.defaultBody);
                  }}
                  className="text-[11px] font-bold text-[#1C7D5A] hover:underline cursor-pointer"
                >
                  ডিফল্ট লেখায় ফিরুন
                </button>
              </div>
              <textarea
                rows={4}
                value={customBody}
                onChange={(e) => setCustomBody(e.target.value)}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-xs leading-relaxed font-medium text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
              />
            </div>

            <div className="lg:col-span-4 space-y-2.5">
              {!isStaff && (
                <div>
                  <label className="text-[11px] font-bold text-slate-600 block mb-1">কৃতিত্ব / অবস্থান (ঐচ্ছিক)</label>
                  <input
                    type="text"
                    value={achievementNote}
                    onChange={(e) => setAchievementNote(e.target.value)}
                    placeholder="যেমন: প্রথম স্থান / বিশেষ কৃতিত্ব"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>
              )}
              <div>
                <label className="text-[11px] font-bold text-slate-600 block mb-1">বিশেষ মন্তব্য (Remarks)</label>
                <textarea
                  rows={isStaff ? 4 : 2}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="প্রয়োজনে অতিরিক্ত নোট লিখুন..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ================= ROSTER TABLE CARD ================= */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        {/* Filter & Action Toolbar */}
        <div className="p-4 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative flex-1 min-w-[200px] max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={isStaff ? "নাম, আইডি বা পদবী খুঁজুন..." : "নাম, রোল বা আইডি খুঁজুন..."}
                className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
              />
            </div>

            {isStaff ? (
              <>
                <select
                  value={selectedDept}
                  onChange={(e) => setSelectedDept(e.target.value)}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] cursor-pointer"
                >
                  <option value="all">সকল বিভাগ</option>
                  {departments.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
                <select
                  value={selectedDesig}
                  onChange={(e) => setSelectedDesig(e.target.value)}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] cursor-pointer"
                >
                  <option value="all">সকল পদবী</option>
                  {designations.map((d) => (
                    <option key={d._id} value={String(d._id)}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </>
            ) : (
              <>
                <select
                  value={selectedClass}
                  onChange={(e) => {
                    setSelectedClass(e.target.value);
                    setSelectedSection("all");
                  }}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] cursor-pointer"
                >
                  <option value="all">সকল শ্রেণি</option>
                  {classes.map((c) => (
                    <option key={c._id} value={String(c._id)}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <select
                  value={selectedSection}
                  onChange={(e) => setSelectedSection(e.target.value)}
                  className="px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] cursor-pointer"
                >
                  <option value="all">সকল শাখা</option>
                  {availableSections.map((s) => (
                    <option key={s._id} value={String(s._id)}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </>
            )}

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="px-2.5 py-2 rounded-[8px] text-xs font-bold text-slate-500 hover:text-rose-600 hover:bg-rose-50 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> রিসেট
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSelectAllFiltered}
              disabled={selectingAll || pagination.total === 0}
              className="px-3 py-2 rounded-[8px] bg-[#eaf4f0] hover:bg-[#d8ede4] text-[#123628] text-xs font-bold inline-flex items-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
            >
              {selectingAll ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckSquare className="w-3.5 h-3.5 text-[#1C7D5A]" />}
              সবাইকে নির্বাচন
            </button>

            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="px-3 py-2 rounded-[8px] border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                বাতিল ({toBnNumber(selectedIds.length)})
              </button>
            )}

            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => openPreviewForRecipients(null)}
              className="px-4 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm transition-colors disabled:opacity-45 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5" />
              প্রিভিউ ও ইস্যু ({toBnNumber(selectedIds.length)})
            </button>
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="py-16 flex flex-col items-center gap-3">
            <Loader2 className="w-7 h-7 animate-spin text-[#1C7D5A]" />
            <p className="text-xs font-bold text-slate-500">তালিকা লোড হচ্ছে...</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-[#f4f8f6] border-b border-slate-100 text-[11px] font-extrabold text-slate-600">
                  <th className="py-3 px-4 w-12">
                    <button
                      type="button"
                      onClick={toggleSelectPage}
                      aria-label="এই পেজের সবাইকে নির্বাচন করুন"
                      className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-colors cursor-pointer ${
                        allPageSelected ? "bg-[#1C7D5A] border-[#1C7D5A]" : "border-slate-300 bg-white"
                      }`}
                    >
                      {allPageSelected && <Check className="w-3.5 h-3.5 text-white" />}
                    </button>
                  </th>
                  <th className="py-3 px-4">{isStaff ? "শিক্ষক / কর্মী" : "শিক্ষার্থী"}</th>
                  <th className="py-3 px-4">{isStaff ? "কর্মী আইডি" : "পিতার নাম"}</th>
                  <th className="py-3 px-4">{isStaff ? "পদবী ও বিভাগ" : "শ্রেণি ও শাখা"}</th>
                  <th className="py-3 px-4">{isStaff ? "যোগদানের তারিখ" : "রোল"}</th>
                  <th className="py-3 px-4 text-right">একশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((rec) => {
                  const checked = selectedIds.includes(rec._id);
                  const tone = getAvatarTone(rec._id || rec.name);
                  return (
                    <tr
                      key={rec._id}
                      onClick={() => toggleSelect(rec._id)}
                      className={`cursor-pointer transition-colors ${
                        checked ? "bg-[#eaf4f0]/60" : "hover:bg-slate-50/70"
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div
                          className={`w-5 h-5 rounded-md border-2 flex items-center justify-center transition-colors ${
                            checked ? "bg-[#1C7D5A] border-[#1C7D5A]" : "border-slate-300 bg-white"
                          }`}
                        >
                          {checked && <Check className="w-3.5 h-3.5 text-white" />}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {rec.photo ? (
                            <img
                              src={rec.photo}
                              alt=""
                              className="w-9 h-9 rounded-full object-cover border border-slate-100 shrink-0"
                            />
                          ) : (
                            <div
                              className="w-9 h-9 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0"
                              style={{ backgroundColor: tone.bg, color: tone.text }}
                            >
                              {getStudentInitials(rec.name)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-slate-800 truncate">{rec.name}</p>
                            <p className="text-[11px] font-mono text-slate-400">
                              {isStaff ? toBnNumber(rec.phone || "—") : rec.student_id || "—"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 text-xs font-semibold text-slate-600">
                        {isStaff ? (
                          <span className="font-mono font-bold text-slate-700">{rec.employeeID || "—"}</span>
                        ) : (
                          rec.fatherName || "—"
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {isStaff ? (
                          <div>
                            <span className="text-xs font-bold text-[#1C7D5A]">{rec.designation || "—"}</span>
                            <span className="text-[11px] text-slate-400 block">{rec.department || "—"}</span>
                          </div>
                        ) : (
                          <span className="text-xs font-bold text-slate-700">
                            {rec.class || "—"} {rec.section ? `(${rec.section})` : ""}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs font-extrabold text-[#123628]">
                        {isStaff
                          ? rec.joinDate
                            ? formatDateDisplay(rec.joinDate, true)
                            : "—"
                          : rec.roll_number
                          ? toBnNumber(rec.roll_number)
                          : "—"}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openPreviewForRecipients([rec]);
                          }}
                          className="px-3 py-1.5 rounded-[8px] bg-[#eaf4f0] hover:bg-[#1C7D5A] text-[#123628] hover:text-white text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" /> প্রিভিউ
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-16 text-center">
                      <p className="text-sm font-bold text-slate-400">
                        {isStaff ? "কোনো শিক্ষক বা কর্মী পাওয়া যায়নি" : "কোনো শিক্ষার্থী পাওয়া যায়নি"}
                      </p>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        <ServerPagination
          page={pagination.page}
          limit={pagination.limit}
          total={pagination.total}
          totalPages={pagination.totalPages}
          onPageChange={setPage}
          onLimitChange={(nextLimit) => {
            setLimit(nextLimit);
            setPage(1);
          }}
          itemLabel={isStaff ? "জন শিক্ষক/কর্মী" : "জন শিক্ষার্থী"}
        />
      </div>

      {/* ================= PREVIEW & ISSUE MODAL ================= */}
      {previewOpen && (
        <div className="fixed inset-0 bg-slate-900/80 backdrop-blur-sm z-[120] flex items-center justify-center p-3 md:p-6">
          <div className="bg-white rounded-2xl w-full max-w-6xl max-h-[94vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-white shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#123628] text-[#F2B83B] flex items-center justify-center shrink-0">
                  <Award className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-slate-800">
                    সার্টিফিকেট প্রিন্ট প্রিভিউ ({toBnNumber(previewDocs.length)}টি)
                  </h2>
                  <p className="text-[11px] font-semibold text-slate-500">
                    {certType} • {allPreviewSaved ? "রেজিস্টারে সংরক্ষিত" : "সংরক্ষণ করলে অফিসিয়াল নম্বর বসবে"}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {!allPreviewSaved && !loadingPreview && previewDocs.length > 0 && (
                  <button
                    type="button"
                    onClick={handleIssueAndPrint}
                    disabled={issuing}
                    className="px-4 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm disabled:opacity-50 cursor-pointer"
                  >
                    {issuing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
                    সংরক্ষণ ও প্রিন্ট করুন
                  </button>
                )}
                <button
                  type="button"
                  onClick={handlePrintOnly}
                  disabled={loadingPreview || previewDocs.length === 0}
                  className="px-4 py-2 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm disabled:opacity-50 cursor-pointer"
                >
                  <Printer className="w-4 h-4" /> প্রিন্ট / PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(false)}
                  className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-[8px] cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5 sm:p-6 bg-slate-200/75">
              {loadingPreview ? (
                <div className="py-24 flex flex-col items-center gap-3">
                  <Loader2 className="w-8 h-8 animate-spin text-[#1C7D5A]" />
                  <p className="text-sm font-bold text-slate-600">সার্টিফিকেট প্রস্তুত হচ্ছে...</p>
                </div>
              ) : (
                <div id={`printable-certificates-${mode}`} className="space-y-8">
                  {previewDocs.map((doc, idx) => (
                    <div key={`${doc.certificateNo}-${idx}`} className="print-page-break">
                      <CertificateRenderer
                        template={activeTemplate}
                        recipient={doc.recipient}
                        targetType={targetType}
                        madrasa={madrasa}
                        certificateNo={doc.certificateNo}
                        issueDate={doc.issueDate}
                        customData={doc.customData}
                        customBodyText={doc.bodyText}
                      />
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CertificateIssuePanel;
