import { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams, Link } from "react-router-dom";
import {
  ClipboardEdit,
  ChevronLeft,
  ChevronRight,
  Save,
  Loader2,
  Lightbulb,
  Info,
  CalendarRange,
  Search,
} from "lucide-react";
import { toast } from "react-hot-toast";
import hifzService from "../../../services/hifzService";
import HifzSubPageShell, { useHifzBootstrap } from "../../../components/Hifz/HifzSubPageShell";
import { toBnNumber, useDebouncedValue } from "../../../utils/admissionHelpers";
import {
  getTodayDateStr,
  addDays,
  hasRowContent,
  ATTENDANCE_OPTIONS,
} from "./hifzUtils";

const emptyRowDraft = (studentId) => ({
  student_id: studentId,
  attendance: "উপস্থিত",
  sabak: { para: "", page: "" },
  sat_sabak: { para: "", page: "", amount: "", mistakes: "" },
  amukhta: { para: "", page: "", amount: "", mistakes: "" },
  daily_tilawat: "",
  teacher_signature: "",
});

const HifzDailyEntryPage = ({ basePath = "/admin/hifz" }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { hifzClasses, loading: loadingInit, refreshing, refetch } = useHifzBootstrap();

  const [selectedClassId, setSelectedClassId] = useState(searchParams.get("class_id") || "");
  const [selectedSectionId, setSelectedSectionId] = useState(searchParams.get("section_id") || "");
  const [sections, setSections] = useState([]);
  const [selectedDate, setSelectedDate] = useState(
    searchParams.get("date") || getTodayDateStr()
  );
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [page, setPage] = useState(1);

  const [rows, setRows] = useState([]);
  const [drafts, setDrafts] = useState({});
  const [weekInfo, setWeekInfo] = useState(null);
  const [summary, setSummary] = useState({ totalStudents: 0, enteredCount: 0 });
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 50, totalPages: 1 });
  const [loadingRows, setLoadingRows] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const inputRefs = useRef({});

  // Auto-select first available class once bootstrap finishes
  useEffect(() => {
    if (hifzClasses.length === 0) return;
    if (selectedClassId && hifzClasses.some((c) => String(c.id) === String(selectedClassId))) {
      return;
    }
    const urlClass = searchParams.get("class_id");
    if (urlClass && hifzClasses.some((c) => String(c.id) === String(urlClass))) {
      setSelectedClassId(String(urlClass));
    } else {
      setSelectedClassId(String(hifzClasses[0].id));
    }
  }, [hifzClasses, selectedClassId, searchParams]);

  // Fetch backend-filtered sections when class changes
  useEffect(() => {
    if (!selectedClassId) {
      setSections([]);
      return;
    }
    let active = true;
    hifzService
      .getOptions(selectedClassId)
      .then((res) => {
        if (active && res?.success) setSections(res.data?.sections || []);
      })
      .catch(() => {
        if (active) setSections([]);
      });
    return () => {
      active = false;
    };
  }, [selectedClassId]);

  const fetchEntries = useCallback(async () => {
    if (!selectedClassId || !selectedDate) return;
    setLoadingRows(true);
    try {
      const res = await hifzService.getDailyEntries({
        class_id: selectedClassId,
        section_id: selectedSectionId || undefined,
        date: selectedDate,
        search: debouncedSearch || undefined,
        page,
        limit: 50,
      });
      if (res?.success && res?.data) {
        const d = res.data;
        const fetchedRows = d.rows || [];
        setRows(fetchedRows);
        setWeekInfo(d.weekInfo || null);
        setSummary(d.summary || { totalStudents: 0, enteredCount: 0 });
        setPagination(d.pagination || { total: 0, page: 1, limit: 50, totalPages: 1 });

        const nextDrafts = {};
        fetchedRows.forEach((r) => {
          nextDrafts[r.student_id] = r.entry
            ? {
                student_id: r.student_id,
                attendance: r.entry.attendance || "উপস্থিত",
                sabak: { para: r.entry.sabak?.para || "", page: r.entry.sabak?.page || "" },
                sat_sabak: {
                  para: r.entry.sat_sabak?.para || "",
                  page: r.entry.sat_sabak?.page || "",
                  amount: r.entry.sat_sabak?.amount || "",
                  mistakes:
                    Number(r.entry.sat_sabak?.mistakes) > 0
                      ? String(r.entry.sat_sabak.mistakes)
                      : "",
                },
                amukhta: {
                  para: r.entry.amukhta?.para || "",
                  page: r.entry.amukhta?.page || "",
                  amount: r.entry.amukhta?.amount || "",
                  mistakes:
                    Number(r.entry.amukhta?.mistakes) > 0
                      ? String(r.entry.amukhta.mistakes)
                      : "",
                },
                daily_tilawat: r.entry.daily_tilawat || "",
                teacher_signature: r.entry.teacher_signature || "",
              }
            : emptyRowDraft(r.student_id);
        });
        setDrafts(nextDrafts);
        setDirty(false);
      }
    } catch (err) {
      console.error("Daily entries fetch error:", err);
      toast.error(err?.response?.data?.message || "দৈনিক তথ্য লোড করা যায়নি");
    } finally {
      setLoadingRows(false);
    }
  }, [selectedClassId, selectedSectionId, selectedDate, debouncedSearch, page]);

  useEffect(() => {
    if (!selectedClassId) return;
    fetchEntries();
    const params = { class_id: selectedClassId, date: selectedDate };
    if (selectedSectionId) params.section_id = selectedSectionId;
    setSearchParams(params, { replace: true });
  }, [selectedClassId, selectedSectionId, selectedDate, fetchEntries, setSearchParams]);

  const updateDraftField = (studentId, group, field, value) => {
    setDirty(true);
    setDrafts((prev) => {
      const current = prev[studentId] || emptyRowDraft(studentId);
      if (!group) return { ...prev, [studentId]: { ...current, [field]: value } };
      return { ...prev, [studentId]: { ...current, [group]: { ...current[group], [field]: value } } };
    });
  };

  const handleCellKeyDown = (e, rowIndex, colKey) => {
    if (e.key === "Enter" || e.key === "ArrowDown") {
      e.preventDefault();
      inputRefs.current[`${rowIndex + 1}_${colKey}`]?.focus();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      inputRefs.current[`${rowIndex - 1}_${colKey}`]?.focus();
    }
  };

  const registerRef = (rowIndex, colKey) => (el) => {
    inputRefs.current[`${rowIndex}_${colKey}`] = el;
  };

  const handleSaveAll = async () => {
    if (!selectedClassId || rows.length === 0) return;
    try {
      setSaving(true);
      const entries = rows.map((r) => drafts[r.student_id] || emptyRowDraft(r.student_id));
      const res = await hifzService.saveDailyEntriesBulk({
        date: selectedDate,
        class_id: selectedClassId,
        section_id: selectedSectionId || "",
        entries,
      });
      if (res?.success) {
        toast.success(res.message || "দৈনিক তথ্য সংরক্ষণ করা হয়েছে");
        await fetchEntries();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "তথ্য সংরক্ষণ করা যায়নি");
    } finally {
      setSaving(false);
    }
  };

  const writtenCount = rows.filter((r) => hasRowContent(drafts[r.student_id])).length;

  return (
    <HifzSubPageShell
      basePath={basePath}
      title="দৈনিক হিফজ এন্ট্রি"
      subtitle="ক্লাস ও তারিখ অনুযায়ী সবার সবক, সাত সবক ও আমুখতা একসাথে লিখুন।"
      icon={ClipboardEdit}
      onRefresh={() => {
        refetch(true);
        fetchEntries();
      }}
      refreshing={refreshing || loadingRows}
      actions={
        <button
          type="button"
          onClick={handleSaveAll}
          disabled={saving || rows.length === 0}
          className="px-4 py-2 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer disabled:opacity-60"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
          সংরক্ষণ করুন
        </button>
      }
    >
      <div className="space-y-4">
        {/* Filter Bar */}
        <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-3">
              <label className="block text-[11px] font-bold text-slate-500 mb-1">ক্লাস</label>
              <select
                value={selectedClassId}
                onChange={(e) => {
                  setSelectedClassId(e.target.value);
                  setSelectedSectionId("");
                  setPage(1);
                }}
                className="w-full px-3 py-2 text-xs font-bold rounded-[8px] border border-slate-200 bg-slate-50 text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
              >
                {hifzClasses.length === 0 && <option value="">ক্লাস পাওয়া যায়নি</option>}
                {hifzClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] font-bold text-slate-500 mb-1">সেকশন</label>
              <select
                value={selectedSectionId}
                onChange={(e) => {
                  setSelectedSectionId(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 text-xs font-bold rounded-[8px] border border-slate-200 bg-slate-50 text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
              >
                <option value="">সব সেকশন</option>
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-4">
              <label className="block text-[11px] font-bold text-slate-500 mb-1">তারিখ</label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setSelectedDate(addDays(selectedDate, -1))}
                  className="p-2 rounded-[8px] border border-slate-200 bg-slate-50 hover:bg-[#e8f5f0] text-slate-600 cursor-pointer"
                  title="আগের দিন"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                  className="flex-1 px-2.5 py-2 text-xs font-bold rounded-[8px] border border-slate-200 bg-slate-50 text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setSelectedDate(addDays(selectedDate, 1))}
                  className="p-2 rounded-[8px] border border-slate-200 bg-slate-50 hover:bg-[#e8f5f0] text-slate-600 cursor-pointer"
                  title="পরের দিন"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDate(getTodayDateStr())}
                  className="px-2.5 py-2 text-xs font-extrabold rounded-[8px] bg-[#e8f5f0] hover:bg-[#d8ede4] text-[#123628] cursor-pointer"
                >
                  আজ
                </button>
              </div>
            </div>

            <div className="md:col-span-3">
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                শিক্ষার্থী খুঁজুন
              </label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="নাম বা রোল..."
                  className="w-full pl-8 pr-2.5 py-2 text-xs font-semibold rounded-[8px] border border-slate-200 bg-slate-50 text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
              </div>
            </div>
          </div>
        </div>

        {/* Table Card */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#f8faf9]">
            <div className="flex items-center gap-2 text-xs font-medium text-slate-600">
              <Lightbulb className="w-4 h-4 text-[#EAB33C] shrink-0" />
              <span>
                হালকা লেখা = আগের দিনের তথ্য। Enter বা ↑ ↓ চাপলে একই কলামে পরের শিক্ষার্থীতে যাবে।
                {weekInfo && (
                  <strong className="text-[#123628] ml-1.5">
                    ({weekInfo.weekdayBn} • {weekInfo.ordinalBn} সপ্তাহ)
                  </strong>
                )}
              </span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              {dirty && (
                <span className="text-[11px] font-bold text-amber-700 bg-amber-50 px-2.5 py-0.5 rounded-full border border-amber-200">
                  অসংরক্ষিত পরিবর্তন
                </span>
              )}
              <span className="text-xs font-extrabold text-[#1C7D5A]">
                এন্ট্রি: {toBnNumber(writtenCount)} / {toBnNumber(rows.length)} (মোট সংরক্ষিত:{" "}
                {toBnNumber(summary.enteredCount || 0)})
              </span>
            </div>
          </div>

          {loadingInit || loadingRows ? (
            <div className="py-16 flex items-center justify-center gap-2 text-slate-500 text-xs font-bold">
              <Loader2 className="w-5 h-5 animate-spin text-[#1C7D5A]" />
              <span>শিক্ষার্থী তালিকা লোড হচ্ছে...</span>
            </div>
          ) : rows.length === 0 ? (
            <div className="py-16 text-center text-sm font-bold text-slate-500">
              এই ক্লাস/সেকশনে কোনো সক্রিয় শিক্ষার্থী পাওয়া যায়নি।
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-xs min-w-[1120px]">
                <thead>
                  <tr className="bg-[#f4f8f6] text-[#123628] border-b border-slate-200/80">
                    <th rowSpan={2} className="px-2 py-2.5 border-r border-slate-200/70 w-12 text-center font-extrabold">
                      রোল
                    </th>
                    <th rowSpan={2} className="px-3 py-2.5 border-r border-slate-200/70 min-w-[175px] text-left font-extrabold">
                      শিক্ষার্থী
                    </th>
                    <th rowSpan={2} className="px-2 py-2.5 border-r border-slate-200/70 w-28 text-center font-extrabold">
                      উপস্থিতি
                    </th>
                    <th colSpan={2} className="px-2 py-1.5 border-r border-b border-slate-200/70 text-center font-extrabold">
                      সবক
                    </th>
                    <th colSpan={4} className="px-2 py-1.5 border-r border-b border-slate-200/70 text-center font-extrabold">
                      সাত সবক
                    </th>
                    <th colSpan={4} className="px-2 py-1.5 border-r border-b border-slate-200/70 text-center font-extrabold">
                      আমুখতা
                    </th>
                    <th rowSpan={2} className="px-2 py-2.5 border-r border-slate-200/70 w-24 text-center font-extrabold">
                      দৈনিক তিলাওয়াত
                    </th>
                    <th rowSpan={2} className="px-2 py-2.5 w-24 text-center font-extrabold">
                      স্বাক্ষর
                    </th>
                  </tr>
                  <tr className="bg-[#f8faf9] text-slate-600 border-b border-slate-200/80 text-[11px] font-bold">
                    <th className="py-1.5 px-1 border-r border-slate-200/60 w-14 text-center">পারা</th>
                    <th className="py-1.5 px-1 border-r border-slate-200/70 w-14 text-center">পৃষ্ঠা</th>
                    <th className="py-1.5 px-1 border-r border-slate-200/60 w-14 text-center">পারা</th>
                    <th className="py-1.5 px-1 border-r border-slate-200/60 w-14 text-center">পৃষ্ঠা</th>
                    <th className="py-1.5 px-1 border-r border-slate-200/60 w-16 text-center">পরিমাণ</th>
                    <th className="py-1.5 px-1 border-r border-slate-200/70 w-12 text-center">ভুল</th>
                    <th className="py-1.5 px-1 border-r border-slate-200/60 w-14 text-center">পারা</th>
                    <th className="py-1.5 px-1 border-r border-slate-200/60 w-14 text-center">পৃষ্ঠা</th>
                    <th className="py-1.5 px-1 border-r border-slate-200/60 w-16 text-center">পরিমাণ</th>
                    <th className="py-1.5 px-1 border-r border-slate-200/70 w-12 text-center">ভুল</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {rows.map((row, rIdx) => {
                    const d = drafts[row.student_id] || emptyRowDraft(row.student_id);
                    const prev = row.previousEntry;
                    const prevLabel =
                      prev?.sabak?.para || prev?.sabak?.page
                        ? `আগে: পারা ${prev.sabak.para || "-"}, পৃ. ${prev.sabak.page || "-"}`
                        : null;
                    const cellCls =
                      "w-full px-1.5 py-1.5 text-center bg-transparent text-slate-800 font-semibold placeholder:text-slate-300 focus:bg-[#e8f5f0]/60 focus:outline-none focus:ring-1 focus:ring-[#1C7D5A] rounded-[6px]";

                    return (
                      <tr key={row.student_id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-2 py-2 border-r border-slate-100 text-center font-bold text-slate-500">
                          {toBnNumber(row.roll_number || (page - 1) * pagination.limit + rIdx + 1)}
                        </td>
                        <td className="px-3 py-1.5 border-r border-slate-100">
                          <div className="flex items-center justify-between gap-1">
                            <div className="min-w-0">
                              <Link
                                to={`${basePath}/weekly-khata?class_id=${selectedClassId}&student_id=${row.student_id}&date=${selectedDate}`}
                                className="font-extrabold text-[#123628] hover:text-[#1C7D5A] hover:underline block truncate"
                              >
                                {row.name}
                              </Link>
                              {prevLabel && (
                                <span className="text-[10px] font-medium text-slate-400 block truncate">
                                  {prevLabel}
                                </span>
                              )}
                            </div>
                            <Link
                              to={`${basePath}/weekly-khata?class_id=${selectedClassId}&student_id=${row.student_id}&date=${selectedDate}`}
                              className="p-1 rounded-[6px] text-slate-400 hover:text-[#1C7D5A] hover:bg-[#e8f5f0] shrink-0"
                              title="সাপ্তাহিক খাতা"
                            >
                              <CalendarRange className="w-3.5 h-3.5" />
                            </Link>
                          </div>
                        </td>
                        <td className="px-1.5 py-1 border-r border-slate-100">
                          <select
                            value={d.attendance}
                            onChange={(e) => updateDraftField(row.student_id, null, "attendance", e.target.value)}
                            className={`w-full px-1.5 py-1.5 rounded-[6px] border text-xs font-bold outline-none cursor-pointer ${
                              d.attendance === "অনুপস্থিত"
                                ? "border-rose-200 bg-rose-50 text-rose-700"
                                : d.attendance === "ছুটি"
                                ? "border-amber-200 bg-amber-50 text-amber-700"
                                : "border-slate-200 bg-slate-50 text-slate-800"
                            }`}
                          >
                            {ATTENDANCE_OPTIONS.map((opt) => (
                              <option key={opt.value} value={opt.value}>
                                {opt.label}
                              </option>
                            ))}
                          </select>
                        </td>

                        <td className="p-0.5 border-r border-slate-100">
                          <input ref={registerRef(rIdx, "sabak_para")} type="text" value={d.sabak.para} placeholder={prev?.sabak?.para || ""} onChange={(e) => updateDraftField(row.student_id, "sabak", "para", e.target.value)} onKeyDown={(e) => handleCellKeyDown(e, rIdx, "sabak_para")} className={cellCls} />
                        </td>
                        <td className="p-0.5 border-r border-slate-100">
                          <input ref={registerRef(rIdx, "sabak_page")} type="text" value={d.sabak.page} placeholder={prev?.sabak?.page || ""} onChange={(e) => updateDraftField(row.student_id, "sabak", "page", e.target.value)} onKeyDown={(e) => handleCellKeyDown(e, rIdx, "sabak_page")} className={cellCls} />
                        </td>

                        <td className="p-0.5 border-r border-slate-100">
                          <input ref={registerRef(rIdx, "sat_para")} type="text" value={d.sat_sabak.para} placeholder={prev?.sat_sabak?.para || ""} onChange={(e) => updateDraftField(row.student_id, "sat_sabak", "para", e.target.value)} onKeyDown={(e) => handleCellKeyDown(e, rIdx, "sat_para")} className={cellCls} />
                        </td>
                        <td className="p-0.5 border-r border-slate-100">
                          <input ref={registerRef(rIdx, "sat_page")} type="text" value={d.sat_sabak.page} placeholder={prev?.sat_sabak?.page || ""} onChange={(e) => updateDraftField(row.student_id, "sat_sabak", "page", e.target.value)} onKeyDown={(e) => handleCellKeyDown(e, rIdx, "sat_page")} className={cellCls} />
                        </td>
                        <td className="p-0.5 border-r border-slate-100">
                          <input ref={registerRef(rIdx, "sat_amt")} type="text" value={d.sat_sabak.amount} placeholder={prev?.sat_sabak?.amount || ""} onChange={(e) => updateDraftField(row.student_id, "sat_sabak", "amount", e.target.value)} onKeyDown={(e) => handleCellKeyDown(e, rIdx, "sat_amt")} className={cellCls} />
                        </td>
                        <td className="p-0.5 border-r border-slate-100">
                          <input ref={registerRef(rIdx, "sat_err")} type="number" min="0" value={d.sat_sabak.mistakes} placeholder={Number(prev?.sat_sabak?.mistakes) > 0 ? String(prev.sat_sabak.mistakes) : ""} onChange={(e) => updateDraftField(row.student_id, "sat_sabak", "mistakes", e.target.value)} onKeyDown={(e) => handleCellKeyDown(e, rIdx, "sat_err")} className={`${cellCls} text-rose-600 font-extrabold`} />
                        </td>

                        <td className="p-0.5 border-r border-slate-100">
                          <input ref={registerRef(rIdx, "amu_para")} type="text" value={d.amukhta.para} placeholder={prev?.amukhta?.para || ""} onChange={(e) => updateDraftField(row.student_id, "amukhta", "para", e.target.value)} onKeyDown={(e) => handleCellKeyDown(e, rIdx, "amu_para")} className={cellCls} />
                        </td>
                        <td className="p-0.5 border-r border-slate-100">
                          <input ref={registerRef(rIdx, "amu_page")} type="text" value={d.amukhta.page} placeholder={prev?.amukhta?.page || ""} onChange={(e) => updateDraftField(row.student_id, "amukhta", "page", e.target.value)} onKeyDown={(e) => handleCellKeyDown(e, rIdx, "amu_page")} className={cellCls} />
                        </td>
                        <td className="p-0.5 border-r border-slate-100">
                          <input ref={registerRef(rIdx, "amu_amt")} type="text" value={d.amukhta.amount} placeholder={prev?.amukhta?.amount || ""} onChange={(e) => updateDraftField(row.student_id, "amukhta", "amount", e.target.value)} onKeyDown={(e) => handleCellKeyDown(e, rIdx, "amu_amt")} className={cellCls} />
                        </td>
                        <td className="p-0.5 border-r border-slate-100">
                          <input ref={registerRef(rIdx, "amu_err")} type="number" min="0" value={d.amukhta.mistakes} placeholder={Number(prev?.amukhta?.mistakes) > 0 ? String(prev.amukhta.mistakes) : ""} onChange={(e) => updateDraftField(row.student_id, "amukhta", "mistakes", e.target.value)} onKeyDown={(e) => handleCellKeyDown(e, rIdx, "amu_err")} className={`${cellCls} text-rose-600 font-extrabold`} />
                        </td>

                        <td className="p-0.5 border-r border-slate-100">
                          <input ref={registerRef(rIdx, "tilawat")} type="text" value={d.daily_tilawat} placeholder={prev?.daily_tilawat || ""} onChange={(e) => updateDraftField(row.student_id, null, "daily_tilawat", e.target.value)} onKeyDown={(e) => handleCellKeyDown(e, rIdx, "tilawat")} className={cellCls} />
                        </td>
                        <td className="p-0.5">
                          <input ref={registerRef(rIdx, "sig")} type="text" value={d.teacher_signature} placeholder="স্বয়ংক্রিয়" onChange={(e) => updateDraftField(row.student_id, null, "teacher_signature", e.target.value)} onKeyDown={(e) => handleCellKeyDown(e, rIdx, "sig")} className={cellCls} />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          {/* Footer: Pagination + Save */}
          <div className="px-4 py-3.5 border-t border-slate-100 bg-[#f4f8f6] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <Info className="w-3.5 h-3.5 text-[#1C7D5A] shrink-0" />
                ফাঁকা লাইন সংরক্ষণ করা হবে না; স্বাক্ষর ফাঁকা থাকলে আপনার নাম স্বয়ংক্রিয়ভাবে বসবে।
              </span>
              {pagination.totalPages > 1 && (
                <div className="inline-flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-2.5 py-1 rounded-[6px] border border-slate-200 bg-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    আগের
                  </button>
                  <span className="text-[11px] font-extrabold text-slate-700">
                    পৃষ্ঠা {toBnNumber(page)} / {toBnNumber(pagination.totalPages)}
                  </span>
                  <button
                    type="button"
                    disabled={page >= pagination.totalPages}
                    onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                    className="px-2.5 py-1 rounded-[6px] border border-slate-200 bg-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                  >
                    পরের
                  </button>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={handleSaveAll}
              disabled={saving || rows.length === 0}
              className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] disabled:opacity-60 text-white text-xs font-extrabold shadow-sm transition-colors cursor-pointer shrink-0"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              সবার তথ্য সংরক্ষণ করুন
            </button>
          </div>
        </div>
      </div>
    </HifzSubPageShell>
  );
};

export default HifzDailyEntryPage;
