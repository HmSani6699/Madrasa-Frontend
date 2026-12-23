import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Users,
  Briefcase,
  Search,
  Printer,
  Eye,
  X,
  Check,
  CreditCard,
  Loader2,
  Sparkles,
  CheckSquare,
  RotateCcw,
} from "lucide-react";
import { toast } from "react-hot-toast";
import printStudioService from "../../services/printStudioService";
import ServerPagination from "../ServerPagination";
import {
  DEFAULT_ID_TEMPLATES,
  ID_CARD_PRESETS,
} from "../PrintStudio/printPresets";
import { IdCardRenderer } from "../PrintStudio/IdCardRenderer";
import { printHtmlElement } from "../PrintStudio/printEngine";
import {
  toBnNumber,
  getAvatarTone,
  getStudentInitials,
  useDebouncedValue,
} from "../../utils/admissionHelpers";

/**
 * Unified server-paginated ID Card generator for both Students and Staff.
 * Zero client-side dataset filtering — every search/filter/page goes to MySQL.
 */
const IdCardStudioPanel = ({
  mode = "student", // "student" | "staff"
  madrasa,
  classes = [],
  sections = [],
  departments = [],
  designations = [],
  deepLinkId = "",
  onDeepLinkHandled,
}) => {
  const isStaff = mode === "staff";
  const targetType = isStaff ? "employee" : "student";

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

  // Template & preset
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [presetOverride, setPresetOverride] = useState("");

  // Selection & print preview
  const [selectedIds, setSelectedIds] = useState([]);
  const [selectingAll, setSelectingAll] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewCards, setPreviewCards] = useState([]);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [previewSide, setPreviewSide] = useState("front"); // "front" | "back" | "both"

  const availableSections = useMemo(() => {
    if (selectedClass === "all") return sections;
    return sections.filter((s) => String(s.class_id) === String(selectedClass));
  }, [sections, selectedClass]);

  // Load templates for this card target type
  useEffect(() => {
    let active = true;
    const loadTemplates = async () => {
      try {
        const res = await printStudioService.getTemplates({
          category: "id_card",
          target_type: targetType,
          limit: 100,
        });
        if (!active) return;
        const dbTemplates = res?.data || [];
        const presets = DEFAULT_ID_TEMPLATES.filter((t) => t.target_type === targetType);
        const combined = [...dbTemplates, ...presets];
        setTemplates(combined);
        const def = combined.find((t) => t.is_default) || combined[0];
        if (def) setSelectedTemplateId(String(def._id));
      } catch (err) {
        console.error("Load ID templates error:", err);
        const presets = DEFAULT_ID_TEMPLATES.filter((t) => t.target_type === targetType);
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

  // Build backend filter params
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

  // Fetch paginated rows from backend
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
      console.error("Card roster fetch error:", err);
      toast.error(isStaff ? "শিক্ষক ও কর্মীদের তালিকা লোড করা যায়নি" : "শিক্ষার্থীদের তালিকা লোড করা যায়নি");
    } finally {
      setLoading(false);
    }
  }, [buildFilterParams, isStaff, page, limit]);

  useEffect(() => {
    fetchRows();
  }, [fetchRows]);

  // Reset to page 1 when filters change
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, selectedClass, selectedSection, selectedDept, selectedDesig, limit]);

  // Deep link handler (?studentId= or ?staffId=)
  useEffect(() => {
    if (!deepLinkId) return;
    let active = true;
    const openDeepLink = async () => {
      setLoadingPreview(true);
      setPreviewOpen(true);
      try {
        const res = isStaff
          ? await printStudioService.getStaffCardsData({ staff_id: deepLinkId, limit: 1 })
          : await printStudioService.getStudentCardsData({ student_id: deepLinkId, limit: 1 });
        if (!active) return;
        const found = res?.data || [];
        if (found.length > 0) {
          setPreviewCards(found);
          setSelectedIds([found[0]._id]);
        } else {
          toast.error("উল্লিখিত আইডির তথ্য পাওয়া যায়নি");
          setPreviewOpen(false);
        }
      } catch {
        toast.error("কার্ডের তথ্য লোড করা যায়নি");
        setPreviewOpen(false);
      } finally {
        if (active) {
          setLoadingPreview(false);
          onDeepLinkHandled?.();
        }
      }
    };
    openDeepLink();
    return () => {
      active = false;
    };
  }, [deepLinkId, isStaff, onDeepLinkHandled]);

  const activeTemplate = useMemo(() => {
    const fallback =
      DEFAULT_ID_TEMPLATES.find((t) => t.target_type === targetType) || DEFAULT_ID_TEMPLATES[0];
    const base = templates.find((t) => String(t._id) === String(selectedTemplateId)) || fallback;
    if (!presetOverride) return base;
    const preset = ID_CARD_PRESETS.find((p) => p.key === presetOverride);
    if (!preset) return base;
    return {
      ...base,
      preset_key: preset.key,
      layout: preset.layout,
      primary_color: preset.primaryColor,
      secondary_color: preset.secondaryColor,
      accent_color: preset.accentColor,
      text_color: preset.textColor,
    };
  }, [templates, selectedTemplateId, presetOverride, targetType]);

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

  const selectAllFiltered = async () => {
    setSelectingAll(true);
    try {
      const res = await printStudioService.getSelectIds({
        type: isStaff ? "staff" : "student",
        ...buildFilterParams(),
      });
      if (res?.success) {
        const ids = res.data || [];
        setSelectedIds(ids);
        toast.success(`${toBnNumber(ids.length)} জন নির্বাচন করা হয়েছে${res.capped ? " (সর্বোচ্চ ৫০০)" : ""}`);
      }
    } catch {
      toast.error("সবাইকে নির্বাচন করা যায়নি");
    } finally {
      setSelectingAll(false);
    }
  };

  const openBulkPreview = async () => {
    if (selectedIds.length === 0) return;
    setPreviewOpen(true);
    setLoadingPreview(true);
    try {
      const res = isStaff
        ? await printStudioService.getStaffCardsData({ ids: selectedIds.join(","), limit: Math.min(selectedIds.length, 500) })
        : await printStudioService.getStudentCardsData({ ids: selectedIds.join(","), limit: Math.min(selectedIds.length, 500) });
      if (res?.success) {
        setPreviewCards(res.data || []);
      }
    } catch {
      toast.error("প্রিন্ট প্রিভিউ লোড করা যায়নি");
      setPreviewOpen(false);
    } finally {
      setLoadingPreview(false);
    }
  };

  const openSinglePreview = (person, e) => {
    e.stopPropagation();
    setSelectedIds([person._id]);
    setPreviewCards([person]);
    setPreviewOpen(true);
  };

  const resetFilters = () => {
    setSearchInput("");
    setSelectedClass("all");
    setSelectedSection("all");
    setSelectedDept("all");
    setSelectedDesig("all");
    setPresetOverride("");
    setPage(1);
  };

  const handlePrint = () => {
    try {
      const isHoriz = activeTemplate.layout === "horizontal";
      printHtmlElement({
        elementId: `printable-${mode}-id-sheet`,
        title: `${isStaff ? "Staff" : "Student"} ID Cards - ${madrasa.name}`,
        orientation: isHoriz && previewSide === "both" ? "landscape" : "portrait",
        marginMm: 6,
      });
    } catch (err) {
      toast.error(err.message || "প্রিন্ট শুরু করা যায়নি");
    }
  };

  const isHorizontal = activeTemplate.layout === "horizontal";
  const cardsPerPage = previewSide === "both" ? 4 : isHorizontal ? 8 : 9;

  const pages = useMemo(() => {
    const chunks = [];
    for (let i = 0; i < previewCards.length; i += cardsPerPage) {
      chunks.push(previewCards.slice(i, i + cardsPerPage));
    }
    return chunks;
  }, [previewCards, cardsPerPage]);

  const hasFilters =
    searchInput.trim() ||
    (isStaff ? selectedDept !== "all" || selectedDesig !== "all" : selectedClass !== "all" || selectedSection !== "all");

  return (
    <div className="space-y-4">
      {/* Filter & Design Controls */}
      <div className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {isStaff ? (
            <>
              <div>
                <label className="text-[11px] font-bold text-slate-500 block mb-1">বিভাগ</label>
                <select
                  value={selectedDept}
                  onChange={(e) => setSelectedDept(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white"
                >
                  <option value="all">সকল বিভাগ</option>
                  {departments.map((d) => (
                    <option key={d} value={d}>
                      {d}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-500 block mb-1">পদবী</label>
                <select
                  value={selectedDesig}
                  onChange={(e) => setSelectedDesig(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white"
                >
                  <option value="all">সকল পদবী</option>
                  {designations.map((d) => (
                    <option key={d._id} value={d._id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="text-[11px] font-bold text-slate-500 block mb-1">শ্রেণি / জামাত</label>
                <select
                  value={selectedClass}
                  onChange={(e) => {
                    setSelectedClass(e.target.value);
                    setSelectedSection("all");
                  }}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white"
                >
                  <option value="all">সকল শ্রেণি</option>
                  {classes.map((c) => (
                    <option key={c._id} value={c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-bold text-slate-500 block mb-1">শাখা / সেকশন</label>
                <select
                  value={selectedSection}
                  onChange={(e) => setSelectedSection(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white"
                >
                  <option value="all">সকল শাখা</option>
                  {availableSections.map((s) => (
                    <option key={s._id} value={s._id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
            </>
          )}

          <div>
            <label className="text-[11px] font-bold text-slate-500 block mb-1">টেমপ্লেট</label>
            <select
              value={selectedTemplateId}
              onChange={(e) => {
                setSelectedTemplateId(e.target.value);
                setPresetOverride("");
              }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white"
            >
              {templates.map((t) => (
                <option key={t._id} value={String(t._id)}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-500 mb-1 flex items-center gap-1">
              <Sparkles className="w-3 h-3 text-[#EAB33C]" />
              নকশা বদলান
            </label>
            <select
              value={presetOverride}
              onChange={(e) => setPresetOverride(e.target.value)}
              className="w-full px-3 py-2 bg-amber-50/70 border border-amber-200/80 rounded-[8px] text-xs font-bold text-slate-800 outline-none focus:border-[#1C7D5A]"
            >
              <option value="">টেমপ্লেটের নিজস্ব নকশা</option>
              {ID_CARD_PRESETS.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-500 block mb-1">
              {isStaff ? "কর্মী খুঁজুন" : "শিক্ষার্থী খুঁজুন"}
            </label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder={isStaff ? "নাম, আইডি বা ফোন..." : "নাম, রোল, আইডি..."}
                className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold outline-none focus:border-[#1C7D5A] focus:bg-white"
              />
            </div>
          </div>
        </div>

        {/* Action & Selection Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleSelectPage}
              className="px-3 py-1.5 rounded-[8px] bg-[#eaf4f0] hover:bg-[#d8ede4] text-[#123628] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              {allPageSelected ? "এই পাতা বাদ দিন" : "এই পাতার সবাই"}
            </button>

            <button
              type="button"
              disabled={selectingAll || pagination.total === 0}
              onClick={selectAllFiltered}
              className="px-3 py-1.5 rounded-[8px] bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              {selectingAll ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Users className="w-3.5 h-3.5" />}
              সব {toBnNumber(pagination.total)} জন সিলেক্ট
            </button>

            {selectedIds.length > 0 && (
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="px-3 py-1.5 rounded-[8px] text-rose-600 hover:bg-rose-50 text-xs font-bold cursor-pointer"
              >
                বাতিল ({toBnNumber(selectedIds.length)})
              </button>
            )}

            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-2.5 py-1.5 rounded-[8px] text-slate-500 hover:text-slate-700 hover:bg-slate-100 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" /> রিসেট
              </button>
            )}
          </div>

          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={openBulkPreview}
            className="px-4 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-2 shadow-sm disabled:opacity-45 cursor-pointer transition-colors"
          >
            <Printer className="w-3.5 h-3.5" />
            প্রিভিউ ও প্রিন্ট ({toBnNumber(selectedIds.length)} জন)
          </button>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-[#f8faf9]">
          <div className="flex items-center gap-2">
            {isStaff ? (
              <Briefcase className="w-4 h-4 text-[#1C7D5A]" />
            ) : (
              <CreditCard className="w-4 h-4 text-[#1C7D5A]" />
            )}
            <h3 className="text-sm font-extrabold text-[#123628]">
              {isStaff ? "শিক্ষক ও কর্মী তালিকা" : "শিক্ষার্থী তালিকা"} ({toBnNumber(pagination.total)} জন)
            </h3>
          </div>
          {activeTemplate && (
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-500 bg-white px-2.5 py-1 rounded-full border border-slate-200/80">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: activeTemplate.primary_color }} />
              {activeTemplate.name}
            </span>
          )}
        </div>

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
                  <th className="py-3 px-4 w-11 text-center">সিলেক্ট</th>
                  <th className="py-3 px-4">{isStaff ? "শিক্ষক / কর্মী" : "শিক্ষার্থী"}</th>
                  <th className="py-3 px-4">{isStaff ? "এমপ্লয়ি আইডি" : "আইডি / দাখেলা"}</th>
                  <th className="py-3 px-4">{isStaff ? "পদবী ও বিভাগ" : "শ্রেণি ও শাখা"}</th>
                  {!isStaff && <th className="py-3 px-4 text-center">রোল</th>}
                  <th className="py-3 px-4">{isStaff ? "মোবাইল" : "পিতা ও মোবাইল"}</th>
                  <th className="py-3 px-4 text-center">রক্ত</th>
                  <th className="py-3 px-4 text-right">প্রিভিউ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((person) => {
                  const checked = selectedIds.includes(person._id);
                  return (
                    <tr
                      key={person._id}
                      onClick={() => toggleSelect(person._id)}
                      className={`cursor-pointer transition-colors ${
                        checked ? "bg-[#eaf4f0]/60" : "hover:bg-slate-50/70"
                      }`}
                    >
                      <td className="py-3 px-4 text-center">
                        <div
                          className={`mx-auto w-5 h-5 rounded-md border-2 flex items-center justify-center transition-all ${
                            checked ? "bg-[#1C7D5A] border-[#1C7D5A]" : "border-slate-300 bg-white"
                          }`}
                        >
                          {checked && <Check className="w-3 h-3 text-white" />}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {person.photo ? (
                            <img
                              src={person.photo}
                              alt=""
                              className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div
                              className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${getAvatarTone(
                                person._id
                              )}`}
                            >
                              {getStudentInitials(person.name)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-slate-800 truncate">{person.name}</p>
                            <p className="text-[11px] text-slate-400 truncate">
                              {isStaff ? person.role : person.residentialType || "—"}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs font-bold text-slate-600">
                        {isStaff ? person.employeeID : person.student_id}
                      </td>
                      <td className="py-3 px-4">
                        <span className="font-bold text-slate-700 text-xs">
                          {isStaff ? person.designation || "—" : person.class || "—"}
                        </span>
                        <span className="text-[11px] text-slate-400 block">
                          {isStaff ? person.department || "—" : person.section || "—"}
                        </span>
                      </td>
                      {!isStaff && (
                        <td className="py-3 px-4 text-center font-extrabold text-[#123628] text-xs">
                          {person.roll_number ? toBnNumber(person.roll_number) : "—"}
                        </td>
                      )}
                      <td className="py-3 px-4 text-xs">
                        {isStaff ? (
                          <span className="font-semibold text-slate-700">{toBnNumber(person.phone || "—")}</span>
                        ) : (
                          <>
                            <p className="font-semibold text-slate-700">{person.fatherName || "—"}</p>
                            <p className="text-[11px] text-slate-400">{toBnNumber(person.phone || "")}</p>
                          </>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        {person.bloodGroup ? (
                          <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[11px] font-bold border border-rose-200/70">
                            {person.bloodGroup}
                          </span>
                        ) : (
                          <span className="text-slate-300 text-xs">—</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={(e) => openSinglePreview(person, e)}
                          className="px-3 py-1.5 rounded-[8px] bg-[#eaf4f0] hover:bg-[#1C7D5A] text-[#123628] hover:text-white text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" /> দেখুন
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {rows.length === 0 && (
                  <tr>
                    <td colSpan={isStaff ? 7 : 8} className="py-16 text-center text-slate-400 text-sm font-bold">
                      {isStaff ? "কোনো শিক্ষক বা কর্মী পাওয়া যায়নি" : "কোনো শিক্ষার্থী পাওয়া যায়নি"}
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
          onLimitChange={setLimit}
          limitOptions={[10, 20, 50]}
          itemLabel={isStaff ? "জন কর্মী" : "জন শিক্ষার্থী"}
        />
      </div>

      {/* Print Preview Modal */}
      {previewOpen && (
        <div className="fixed inset-0 bg-slate-900/75 backdrop-blur-sm z-[120] flex items-center justify-center p-3 md:p-6">
          <div className="bg-white rounded-2xl w-full max-w-6xl max-h-[94vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3 bg-white shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#123628] text-[#EAB33C] flex items-center justify-center">
                  <Printer className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#123628]">
                    {isStaff ? "কর্মী আইডি কার্ড প্রিন্ট" : "শিক্ষার্থী আইডি কার্ড প্রিন্ট"} (
                    {toBnNumber(previewCards.length)} টি • {toBnNumber(pages.length)} A4 পাতা)
                  </h2>
                  <p className="text-xs text-slate-500">টেমপ্লেট: {activeTemplate.name}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center bg-[#f1f4f2] p-1 rounded-full border border-slate-200/70">
                  {[
                    { id: "front", label: "সামনে" },
                    { id: "back", label: "পিছনে" },
                    { id: "both", label: "উভয় পাশ" },
                  ].map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setPreviewSide(s.id)}
                      className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                        previewSide === s.id ? "bg-white text-[#123628] shadow-xs" : "text-slate-600"
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={loadingPreview || previewCards.length === 0}
                  onClick={handlePrint}
                  className="px-4 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-2 shadow-sm disabled:opacity-50 cursor-pointer"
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

            <div className="flex-1 overflow-y-auto p-6 bg-slate-100/90 space-y-6">
              {loadingPreview ? (
                <div className="py-24 flex flex-col items-center gap-3">
                  <Loader2 className="w-8 h-8 animate-spin text-[#1C7D5A]" />
                  <p className="text-xs font-bold text-slate-600">প্রিন্ট শীট তৈরি হচ্ছে...</p>
                </div>
              ) : (
                <div id={`printable-${mode}-id-sheet`} className="space-y-8">
                  {pages.map((pageCards, pIdx) => (
                    <div
                      key={pIdx}
                      className="bg-white mx-auto p-5 shadow-sm rounded-xl border border-slate-200/70 print-page-break"
                      style={{ maxWidth: isHorizontal && previewSide === "both" ? "1050px" : "840px" }}
                    >
                      <div
                        className={`grid gap-4 justify-items-center ${
                          previewSide === "both"
                            ? "grid-cols-1 md:grid-cols-2"
                            : isHorizontal
                            ? "grid-cols-1 sm:grid-cols-2"
                            : "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3"
                        }`}
                      >
                        {pageCards.map((person) => (
                          <div
                            key={person._id}
                            className="p-1 border border-dashed border-slate-300 rounded-2xl avoid-break"
                          >
                            <IdCardRenderer
                              template={activeTemplate}
                              person={person}
                              madrasa={madrasa}
                              targetType={targetType}
                              side={previewSide}
                            />
                          </div>
                        ))}
                      </div>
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

export default IdCardStudioPanel;
