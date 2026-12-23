import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Search,
  Printer,
  X,
  Check,
  FileText,
  Tag,
  ClipboardList,
  Loader2,
  Sparkles,
  CheckSquare,
  Users,
  RotateCcw,
} from "lucide-react";
import { toast } from "react-hot-toast";
import printStudioService from "../../services/printStudioService";
import ServerPagination from "../ServerPagination";
import {
  ADMIT_CARD_PRESETS,
  DEFAULT_ADMIT_TEMPLATES,
} from "../PrintStudio/printPresets";
import { AdmitCardRenderer, SeatStickerCard } from "../PrintStudio/AdmitCardRenderer";
import { printHtmlElement } from "../PrintStudio/printEngine";
import {
  toBnNumber,
  getAvatarTone,
  getStudentInitials,
  useDebouncedValue,
} from "../../utils/admissionHelpers";

/**
 * Unified Admit Card, Seat Sticker & Hall Attendance Sheet generator.
 * Uses real `exams` rows from backend bootstrap + server-side pagination.
 */
const AdmitCardStudioPanel = ({
  madrasa,
  exams = [],
  classes = [],
  sections = [],
}) => {
  const [templates, setTemplates] = useState([]);
  const [students, setStudents] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 1 });

  // Filters
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [selectedExamId, setSelectedExamId] = useState("");
  const [selectedClass, setSelectedClass] = useState("all");
  const [selectedSection, setSelectedSection] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 350);

  // Design & print options
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [presetOverride, setPresetOverride] = useState("");
  const [defaultRoom, setDefaultRoom] = useState("হল রুম-০১");
  const [seatPrefix, setSeatPrefix] = useState("S-");
  const [printMode, setPrintMode] = useState("admit"); // "admit" | "sticker" | "hall_sheet"

  // Selection & preview
  const [selectedIds, setSelectedIds] = useState([]);
  const [selectingAll, setSelectingAll] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewStudents, setPreviewStudents] = useState([]);
  const [loadingPreview, setLoadingPreview] = useState(false);

  // Set default exam once loaded
  useEffect(() => {
    if (!selectedExamId && exams.length > 0) {
      setSelectedExamId(String(exams[0]._id));
    }
  }, [exams, selectedExamId]);

  // Load admit card templates
  useEffect(() => {
    let active = true;
    const loadTemplates = async () => {
      try {
        const res = await printStudioService.getTemplates({
          category: "admit_card",
          limit: 100,
        });
        if (!active) return;
        const combined = [...(res?.data || []), ...DEFAULT_ADMIT_TEMPLATES];
        setTemplates(combined);
        const def = combined.find((t) => t.is_default) || combined[0];
        if (def) setSelectedTemplateId(String(def._id));
      } catch {
        if (active) {
          setTemplates(DEFAULT_ADMIT_TEMPLATES);
          if (DEFAULT_ADMIT_TEMPLATES[0]) setSelectedTemplateId(String(DEFAULT_ADMIT_TEMPLATES[0]._id));
        }
      }
    };
    loadTemplates();
    return () => {
      active = false;
    };
  }, []);

  const availableSections = useMemo(() => {
    if (selectedClass === "all") return sections;
    return sections.filter((s) => String(s.class_id) === String(selectedClass));
  }, [sections, selectedClass]);

  const buildFilterParams = useCallback(() => {
    const params = {};
    if (selectedExamId) params.exam_id = selectedExamId;
    if (selectedClass !== "all") params.class_id = selectedClass;
    if (selectedSection !== "all") params.section_id = selectedSection;
    if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
    return params;
  }, [selectedExamId, selectedClass, selectedSection, debouncedSearch]);

  const fetchAdmitData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await printStudioService.getAdmitCardData({
        ...buildFilterParams(),
        page,
        limit,
      });
      if (res?.success) {
        setStudents(res.data?.students || []);
        setSchedules(res.data?.schedules || []);
        setPagination(res.pagination || { page, limit, total: (res.data?.students || []).length, totalPages: 1 });
      }
    } catch (err) {
      console.error("Failed loading admit data:", err);
      toast.error("প্রবেশপত্রের তথ্য লোড করা যায়নি");
    } finally {
      setLoading(false);
    }
  }, [buildFilterParams, page, limit]);

  useEffect(() => {
    fetchAdmitData();
  }, [fetchAdmitData]);

  useEffect(() => {
    setPage(1);
  }, [selectedExamId, selectedClass, selectedSection, debouncedSearch, limit]);

  const selectedExam = useMemo(
    () => exams.find((e) => String(e._id) === String(selectedExamId)) || { name: "বার্ষিক পরীক্ষা" },
    [exams, selectedExamId]
  );

  const activeTemplate = useMemo(() => {
    const base = templates.find((t) => String(t._id) === String(selectedTemplateId)) || DEFAULT_ADMIT_TEMPLATES[0];
    if (!presetOverride) return base;
    const preset = ADMIT_CARD_PRESETS.find((p) => p.key === presetOverride);
    if (!preset) return base;
    return {
      ...base,
      preset_key: preset.key,
      primary_color: preset.primaryColor,
      secondary_color: preset.secondaryColor,
      accent_color: preset.accentColor,
      paper_bg: preset.paperBg,
      show_subject_table: preset.density === "compact" ? false : base.show_subject_table,
    };
  }, [templates, selectedTemplateId, presetOverride]);

  const toggleSelect = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const pageIds = useMemo(() => students.map((s) => s._id), [students]);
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
        type: "student",
        ...buildFilterParams(),
      });
      if (res?.success) {
        const ids = res.data || [];
        setSelectedIds(ids);
        toast.success(`${toBnNumber(ids.length)} জন পরীক্ষার্থী নির্বাচন করা হয়েছে`);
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
      const res = await printStudioService.getAdmitCardData({
        exam_id: selectedExamId || undefined,
        class_id: selectedClass !== "all" ? selectedClass : undefined,
        ids: selectedIds.join(","),
        limit: Math.min(selectedIds.length, 500),
      });
      if (res?.success) {
        setPreviewStudents(res.data?.students || []);
        if (res.data?.schedules) setSchedules(res.data.schedules);
      }
    } catch {
      toast.error("প্রিভিউ লোড করা যায়নি");
      setPreviewOpen(false);
    } finally {
      setLoadingPreview(false);
    }
  };

  const openSinglePreview = (stu, e) => {
    e.stopPropagation();
    setSelectedIds([stu._id]);
    setPreviewStudents([stu]);
    setPreviewOpen(true);
  };

  const resetFilters = () => {
    setSelectedClass("all");
    setSelectedSection("all");
    setSearchInput("");
    setPresetOverride("");
    setPage(1);
  };

  const handlePrint = () => {
    try {
      printHtmlElement({
        elementId: "printable-admit-batch",
        title: `${printMode === "sticker" ? "Seat Stickers" : printMode === "hall_sheet" ? "Hall Attendance" : "Admit Cards"} - ${selectedExam.name}`,
        orientation: "portrait",
        marginMm: 7,
      });
    } catch (err) {
      toast.error(err.message || "প্রিন্ট শুরু করা যায়নি");
    }
  };

  const isCompact = activeTemplate.preset_key === "compact_ticket";
  const perPage = printMode === "sticker" ? 12 : isCompact ? 4 : 2;
  const pages = useMemo(() => {
    const chunks = [];
    for (let i = 0; i < previewStudents.length; i += perPage) {
      chunks.push(previewStudents.slice(i, i + perPage));
    }
    return chunks;
  }, [previewStudents, perPage]);

  const hasFilters = selectedClass !== "all" || selectedSection !== "all" || searchInput.trim();

  return (
    <div className="space-y-4">
      {/* Filter Controls Card */}
      <div className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3">
          <div>
            <label className="text-[11px] font-bold text-slate-500 block mb-1">পরীক্ষা</label>
            <select
              value={selectedExamId}
              onChange={(e) => setSelectedExamId(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white"
            >
              {exams.length === 0 && <option value="">কোনো পরীক্ষা নেই</option>}
              {exams.map((ex) => (
                <option key={ex._id} value={String(ex._id)}>
                  {ex.name} ({toBnNumber(ex.academic_year || "")})
                </option>
              ))}
            </select>
          </div>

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
            <label className="text-[11px] font-bold text-slate-500 block mb-1">শাখা</label>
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
              <option value="">নিজস্ব নকশা</option>
              {ADMIT_CARD_PRESETS.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[11px] font-bold text-slate-500 block mb-1">পরীক্ষার্থী খুঁজুন</label>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="নাম, রোল বা আইডি..."
                className="w-full pl-8 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold outline-none focus:border-[#1C7D5A] focus:bg-white"
              />
            </div>
          </div>
        </div>

        {/* Mode, Hall & Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            {/* Print Output Mode */}
            <div className="flex items-center bg-[#f1f4f2] p-1 rounded-full border border-slate-200/70">
              {[
                { id: "admit", label: "প্রবেশপত্র", icon: FileText },
                { id: "sticker", label: "সিট স্টিকার", icon: Tag },
                { id: "hall_sheet", label: "হল হাজিরা", icon: ClipboardList },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setPrintMode(m.id)}
                  className={`px-3 py-1 rounded-full text-xs font-bold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                    printMode === m.id ? "bg-white text-[#123628] shadow-xs" : "text-slate-600"
                  }`}
                >
                  <m.icon className="w-3.5 h-3.5" />
                  {m.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5 text-xs">
              <input
                type="text"
                value={defaultRoom}
                onChange={(e) => setDefaultRoom(e.target.value)}
                placeholder="হল রুম"
                title="ডিফল্ট পরীক্ষার হল"
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-[8px] font-bold text-slate-700 w-28 outline-none focus:border-[#1C7D5A]"
              />
              <input
                type="text"
                value={seatPrefix}
                onChange={(e) => setSeatPrefix(e.target.value)}
                placeholder="সিট প্রিফিক্স"
                title="সিট নম্বর প্রিফিক্স"
                className="px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-[8px] font-bold text-slate-700 w-20 outline-none focus:border-[#1C7D5A]"
              />
            </div>

            <span className="text-[11px] font-bold text-[#1C7D5A] bg-[#eaf4f0] px-2.5 py-1 rounded-full">
              রুটিন: {toBnNumber(schedules.length)}টি বিষয়
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={toggleSelectPage}
              className="px-3 py-1.5 rounded-[8px] bg-[#eaf4f0] hover:bg-[#d8ede4] text-[#123628] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              {allPageSelected ? "এই পাতা বাদ" : "এই পাতা"}
            </button>
            <button
              type="button"
              disabled={selectingAll || pagination.total === 0}
              onClick={selectAllFiltered}
              className="px-3 py-1.5 rounded-[8px] bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {selectingAll ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Users className="w-3.5 h-3.5" />}
              সব {toBnNumber(pagination.total)} জন
            </button>
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-2 py-1.5 rounded-[8px] text-slate-500 hover:bg-slate-100 text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
              </button>
            )}
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={openBulkPreview}
              className="px-4 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-2 shadow-sm disabled:opacity-45 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              প্রিভিউ ও প্রিন্ট ({toBnNumber(selectedIds.length)})
            </button>
          </div>
        </div>
      </div>

      {/* Candidates Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 flex items-center justify-between bg-[#f8faf9]">
          <h3 className="text-sm font-extrabold text-[#123628]">
            পরীক্ষার্থীদের তালিকা ({toBnNumber(pagination.total)} জন)
          </h3>
          {selectedIds.length > 0 && (
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="text-xs font-bold text-rose-600 hover:underline cursor-pointer"
            >
              নির্বাচন বাতিল ({toBnNumber(selectedIds.length)})
            </button>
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
                  <th className="py-3 px-4">পরীক্ষার্থী</th>
                  <th className="py-3 px-4">আইডি</th>
                  <th className="py-3 px-4">শ্রেণি ও শাখা</th>
                  <th className="py-3 px-4 text-center">রোল</th>
                  <th className="py-3 px-4">হল ও সিট</th>
                  <th className="py-3 px-4 text-right">প্রিভিউ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((stu, idx) => {
                  const checked = selectedIds.includes(stu._id);
                  const seatNo = `${seatPrefix}${toBnNumber(stu.roll_number || idx + 1)}`;
                  return (
                    <tr
                      key={stu._id}
                      onClick={() => toggleSelect(stu._id)}
                      className={`cursor-pointer transition-colors ${
                        checked ? "bg-[#eaf4f0]/60" : "hover:bg-slate-50/70"
                      }`}
                    >
                      <td className="py-3 px-4 text-center">
                        <div
                          className={`mx-auto w-5 h-5 rounded-md border-2 flex items-center justify-center ${
                            checked ? "bg-[#1C7D5A] border-[#1C7D5A]" : "border-slate-300 bg-white"
                          }`}
                        >
                          {checked && <Check className="w-3 h-3 text-white" />}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-3">
                          {stu.photo ? (
                            <img src={stu.photo} alt="" className="w-9 h-9 rounded-full object-cover border border-slate-200 shrink-0" />
                          ) : (
                            <div
                              className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${getAvatarTone(
                                stu._id
                              )}`}
                            >
                              {getStudentInitials(stu.name)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-bold text-slate-800 truncate">{stu.name}</p>
                            <p className="text-[11px] text-slate-400 truncate">পিতা: {stu.fatherName || "—"}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs font-bold text-slate-600">{stu.student_id}</td>
                      <td className="py-3 px-4">
                        <span className="font-bold text-slate-700 text-xs">{stu.class || "—"}</span>
                        {stu.section && <span className="text-[11px] text-slate-400 block">{stu.section}</span>}
                      </td>
                      <td className="py-3 px-4 text-center font-extrabold text-[#123628] text-xs">
                        {stu.roll_number ? toBnNumber(stu.roll_number) : "—"}
                      </td>
                      <td className="py-3 px-4 text-xs font-bold text-slate-600">
                        {defaultRoom} • <span className="text-[#1C7D5A]">{seatNo}</span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={(e) => openSinglePreview(stu, e)}
                          className="px-3 py-1.5 rounded-[8px] bg-[#eaf4f0] hover:bg-[#1C7D5A] text-[#123628] hover:text-white text-xs font-bold cursor-pointer transition-colors"
                        >
                          দেখুন
                        </button>
                      </td>
                    </tr>
                  );
                })}
                {students.length === 0 && (
                  <tr>
                    <td colSpan={7} className="py-16 text-center text-slate-400 text-sm font-bold">
                      কোনো পরীক্ষার্থী পাওয়া যায়নি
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
          itemLabel="জন পরীক্ষার্থী"
        />
      </div>

      {/* Preview Modal */}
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
                    {printMode === "sticker"
                      ? "সিট স্টিকার প্রিন্ট"
                      : printMode === "hall_sheet"
                      ? "হল হাজিরা শীট"
                      : "প্রবেশপত্র প্রিন্ট"}
                  </h2>
                  <p className="text-xs text-slate-500">
                    {selectedExam.name} • মোট {toBnNumber(previewStudents.length)} জন
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={loadingPreview || previewStudents.length === 0}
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
                <div id="printable-admit-batch" className="space-y-6">
                  {printMode === "hall_sheet" ? (
                    <div className="bg-white max-w-[820px] mx-auto p-8 rounded-xl shadow-sm space-y-5 border border-slate-200/70">
                      <div className="text-center border-b-2 border-[#123628] pb-3">
                        <h2 className="text-xl font-black text-[#123628]">{madrasa.name}</h2>
                        <p className="text-xs text-slate-600">{madrasa.address}</p>
                        <div className="mt-2 inline-block px-4 py-1 rounded-full bg-[#123628] text-white text-xs font-bold">
                          হল হাজিরা শীট — {selectedExam.name} ({defaultRoom})
                        </div>
                      </div>

                      <table className="w-full border-collapse text-xs">
                        <thead>
                          <tr className="bg-[#f4f8f6] text-slate-700">
                            <th className="border border-slate-300 p-2 text-center w-12">ক্রম</th>
                            <th className="border border-slate-300 p-2 text-left">রোল ও সিট</th>
                            <th className="border border-slate-300 p-2 text-left">পরীক্ষার্থীর নাম</th>
                            <th className="border border-slate-300 p-2 text-left">শ্রেণি</th>
                            <th className="border border-slate-300 p-2 text-center w-36">পরীক্ষার্থীর স্বাক্ষর</th>
                            <th className="border border-slate-300 p-2 text-center w-28">পরিদর্শকের স্বাক্ষর</th>
                          </tr>
                        </thead>
                        <tbody>
                          {previewStudents.map((stu, i) => (
                            <tr key={stu._id}>
                              <td className="border border-slate-300 p-2 text-center font-bold">{toBnNumber(i + 1)}</td>
                              <td className="border border-slate-300 p-2 font-bold">
                                রোল: {toBnNumber(stu.roll_number || i + 1)} ({seatPrefix}
                                {toBnNumber(stu.roll_number || i + 1)})
                              </td>
                              <td className="border border-slate-300 p-2 font-bold text-slate-800">{stu.name}</td>
                              <td className="border border-slate-300 p-2">{stu.class || "—"}</td>
                              <td className="border border-slate-300 p-2" />
                              <td className="border border-slate-300 p-2" />
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    pages.map((chunk, pIdx) => (
                      <div
                        key={pIdx}
                        className="bg-white max-w-[850px] mx-auto p-5 rounded-xl shadow-sm border border-slate-200/70 print-page-break"
                      >
                        <div
                          className={`grid gap-4 ${
                            printMode === "sticker"
                              ? "grid-cols-1 sm:grid-cols-2 md:grid-cols-3"
                              : isCompact
                              ? "grid-cols-1 md:grid-cols-2"
                              : "grid-cols-1"
                          }`}
                        >
                          {chunk.map((stu, idx) => {
                            const seatInfo = {
                              roomNo: defaultRoom,
                              seatNo: `${seatPrefix}${toBnNumber(stu.roll_number || idx + 1)}`,
                            };
                            return printMode === "sticker" ? (
                              <SeatStickerCard
                                key={stu._id}
                                student={stu}
                                exam={selectedExam}
                                madrasa={madrasa}
                                seatInfo={seatInfo}
                                primaryColor={activeTemplate.primary_color}
                                accentColor={activeTemplate.accent_color}
                              />
                            ) : (
                              <AdmitCardRenderer
                                key={stu._id}
                                template={activeTemplate}
                                student={stu}
                                exam={selectedExam}
                                schedules={schedules}
                                madrasa={madrasa}
                                seatInfo={seatInfo}
                              />
                            );
                          })}
                        </div>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdmitCardStudioPanel;
