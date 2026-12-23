import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import {
  CalendarRange,
  ChevronLeft,
  ChevronRight,
  Printer,
  Save,
  Loader2,
  ArrowRight,
} from "lucide-react";
import { toast } from "react-hot-toast";
import hifzService from "../../../services/hifzService";
import { useAuth } from "../../../context/AuthContext";
import HifzSubPageShell, { useHifzBootstrap } from "../../../components/Hifz/HifzSubPageShell";
import { toBnNumber } from "../../../utils/admissionHelpers";
import {
  getTodayDateStr,
  addDays,
  getSaturdayWeekStart,
  WEEK_ORDINAL_BN,
} from "./hifzUtils";
import { printSingleWeekKhata, printStudentMonthKhata } from "./hifzPrintUtils";

const HifzWeeklyKhataPage = ({ basePath = "/admin/hifz" }) => {
  const { currentMadrasa } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const { hifzClasses, loading: loadingInit, refreshing, refetch } = useHifzBootstrap();

  const [sections, setSections] = useState([]);
  const [students, setStudents] = useState([]);

  const [selectedClassId, setSelectedClassId] = useState(searchParams.get("class_id") || "");
  const [selectedSectionId, setSelectedSectionId] = useState(searchParams.get("section_id") || "");
  const [selectedStudentId, setSelectedStudentId] = useState(searchParams.get("student_id") || "");
  const [weekStart, setWeekStart] = useState(() =>
    getSaturdayWeekStart(
      searchParams.get("week_start") || searchParams.get("date") || getTodayDateStr()
    )
  );

  const [khata, setKhata] = useState(null);
  const [daysDraft, setDaysDraft] = useState([]);
  const [reviewDraft, setReviewDraft] = useState({
    assigned_saturday_paras: "",
    recited_total_paras: "",
    recited_which_paras: "",
    saturday_lokma_count: "",
  });
  const [loadingKhata, setLoadingKhata] = useState(false);
  const [saving, setSaving] = useState(false);
  const [printingMonth, setPrintingMonth] = useState(false);
  const inputRefs = useRef({});

  // Auto-select first Hifz class from bootstrap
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

  // Backend-filtered sections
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

  // Fast backend student roster (replaces heavy daily-entries call)
  useEffect(() => {
    if (!selectedClassId) {
      setStudents([]);
      return;
    }
    let active = true;
    hifzService
      .getStudentsRoster({
        class_id: selectedClassId,
        section_id: selectedSectionId || undefined,
      })
      .then((res) => {
        if (!active || !res?.success) return;
        const list = res.data || [];
        setStudents(list);
        setSelectedStudentId((prev) => {
          if (prev && list.some((s) => String(s.student_id) === String(prev))) return String(prev);
          const urlSid = searchParams.get("student_id");
          if (urlSid && list.some((s) => String(s.student_id) === String(urlSid))) return String(urlSid);
          return list[0]?.student_id ? String(list[0].student_id) : "";
        });
      })
      .catch(() => {
        if (active) setStudents([]);
      });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedClassId, selectedSectionId]);

  const fetchWeeklyKhata = useCallback(async () => {
    if (!selectedStudentId || !weekStart) {
      setKhata(null);
      setDaysDraft([]);
      return;
    }
    try {
      setLoadingKhata(true);
      const res = await hifzService.getWeeklyKhata({
        student_id: selectedStudentId,
        week_start: weekStart,
      });
      if (res?.success && res?.data) {
        setKhata(res.data);
        setDaysDraft(
          (res.data.days || []).map((d) => ({
            date: d.date,
            weekdayBn: d.weekdayBn,
            shortDateBn: d.shortDateBn,
            attendance: d.attendance || "",
            sabak: { para: d.sabak?.para || "", page: d.sabak?.page || "" },
            sat_sabak: {
              para: d.sat_sabak?.para || "",
              page: d.sat_sabak?.page || "",
              amount: d.sat_sabak?.amount || "",
              mistakes: Number(d.sat_sabak?.mistakes) > 0 ? String(d.sat_sabak.mistakes) : "",
            },
            amukhta: {
              para: d.amukhta?.para || "",
              page: d.amukhta?.page || "",
              amount: d.amukhta?.amount || "",
              mistakes: Number(d.amukhta?.mistakes) > 0 ? String(d.amukhta.mistakes) : "",
            },
            daily_tilawat: d.daily_tilawat || "",
            teacher_signature: d.teacher_signature || "",
          }))
        );
        const rev = res.data.weekly_review || {};
        setReviewDraft({
          assigned_saturday_paras: rev.assigned_saturday_paras || "",
          recited_total_paras: rev.recited_total_paras || "",
          recited_which_paras: rev.recited_which_paras || "",
          saturday_lokma_count:
            Number(rev.saturday_lokma_count) > 0 ? String(rev.saturday_lokma_count) : "",
        });
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "সাপ্তাহিক খাতা লোড করা যায়নি");
    } finally {
      setLoadingKhata(false);
    }
  }, [selectedStudentId, weekStart]);

  useEffect(() => {
    fetchWeeklyKhata();
    if (selectedClassId) {
      const p = { class_id: selectedClassId, week_start: weekStart };
      if (selectedSectionId) p.section_id = selectedSectionId;
      if (selectedStudentId) p.student_id = selectedStudentId;
      setSearchParams(p, { replace: true });
    }
  }, [fetchWeeklyKhata, selectedClassId, selectedSectionId, selectedStudentId, weekStart, setSearchParams]);

  const currentStudentIndex = useMemo(
    () => students.findIndex((s) => String(s.student_id) === String(selectedStudentId)),
    [students, selectedStudentId]
  );

  const selectedClassName = useMemo(
    () => hifzClasses.find((c) => String(c.id) === String(selectedClassId))?.name || "",
    [hifzClasses, selectedClassId]
  );

  const updateDayField = (dayIndex, group, field, value) => {
    setDaysDraft((prev) =>
      prev.map((d, idx) => {
        if (idx !== dayIndex) return d;
        if (!group) return { ...d, [field]: value };
        return { ...d, [group]: { ...d[group], [field]: value } };
      })
    );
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

  const saveKhata = async (advanceNext = false) => {
    if (!selectedStudentId) return;
    try {
      setSaving(true);
      const res = await hifzService.saveWeeklyKhata({
        student_id: selectedStudentId,
        week_start: weekStart,
        days: daysDraft.map((d) => ({
          date: d.date,
          attendance: d.attendance || "",
          sabak: d.sabak,
          sat_sabak: d.sat_sabak,
          amukhta: d.amukhta,
          daily_tilawat: d.daily_tilawat,
          teacher_signature: d.teacher_signature,
        })),
        weekly_review: reviewDraft,
      });
      if (res?.success) {
        toast.success(res.message || "সাপ্তাহিক খাতা সংরক্ষণ করা হয়েছে");
        if (advanceNext && currentStudentIndex >= 0 && currentStudentIndex < students.length - 1) {
          setSelectedStudentId(String(students[currentStudentIndex + 1].student_id));
        } else {
          await fetchWeeklyKhata();
        }
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "সংরক্ষণ করা যায়নি");
    } finally {
      setSaving(false);
    }
  };

  const handlePrintWeek = () => {
    if (!khata) return;
    try {
      printSingleWeekKhata({
        madrasa: currentMadrasa,
        khataData: { ...khata, days: daysDraft, weekly_review: reviewDraft },
        className: selectedClassName,
      });
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handlePrintMonth = async () => {
    if (!selectedStudentId) return;
    try {
      setPrintingMonth(true);
      const month = khata?.weekInfo?.monthStr || weekStart.slice(0, 7);
      const res = await hifzService.getPrintData({ student_id: selectedStudentId, month });
      if (res?.success) {
        printStudentMonthKhata({ madrasa: currentMadrasa, printData: res.data });
      }
    } catch (err) {
      toast.error(err.message || "মাসিক খাতা প্রিন্ট করা যায়নি");
    } finally {
      setPrintingMonth(false);
    }
  };

  const weekInfo = khata?.weekInfo;

  return (
    <HifzSubPageShell
      basePath={basePath}
      title="সাপ্তাহিক হিফজ খাতা"
      subtitle="একজন শিক্ষার্থীর ৭ দিনের (শনিবার–শুক্রবার) সবক, আমুখতা ও শনিবারের পরীক্ষার বিবরণ।"
      icon={CalendarRange}
      onRefresh={() => {
        refetch(true);
        fetchWeeklyKhata();
      }}
      refreshing={refreshing || loadingKhata}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handlePrintWeek}
            disabled={!khata}
            className="px-3.5 py-2 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            <Printer className="w-3.5 h-3.5" />
            সপ্তাহ প্রিন্ট
          </button>
          <button
            type="button"
            onClick={handlePrintMonth}
            disabled={!khata || printingMonth}
            className="px-3.5 py-2 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {printingMonth ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Printer className="w-3.5 h-3.5" />}
            পুরো মাস প্রিন্ট
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Filter Bar */}
        <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-2">
              <label className="block text-[11px] font-bold text-slate-500 mb-1">ক্লাস</label>
              <select
                value={selectedClassId}
                onChange={(e) => {
                  setSelectedClassId(e.target.value);
                  setSelectedSectionId("");
                  setSelectedStudentId("");
                }}
                className="w-full px-3 py-2 text-xs font-bold rounded-[8px] border border-slate-200 bg-slate-50 text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
              >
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
                  setSelectedStudentId("");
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
              <label className="block text-[11px] font-bold text-slate-500 mb-1">শিক্ষার্থী</label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={currentStudentIndex <= 0}
                  onClick={() =>
                    currentStudentIndex > 0 &&
                    setSelectedStudentId(String(students[currentStudentIndex - 1].student_id))
                  }
                  className="p-2 rounded-[8px] border border-slate-200 bg-slate-50 hover:bg-[#e8f5f0] disabled:opacity-40 text-slate-600 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <select
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs font-bold rounded-[8px] border border-slate-200 bg-slate-50 text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
                >
                  {students.length === 0 && <option value="">কোনো শিক্ষার্থী নেই</option>}
                  {students.map((st, idx) => (
                    <option key={st.student_id} value={st.student_id}>
                      {toBnNumber(st.roll_number || idx + 1)}. {st.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={currentStudentIndex < 0 || currentStudentIndex >= students.length - 1}
                  onClick={() =>
                    currentStudentIndex >= 0 &&
                    currentStudentIndex < students.length - 1 &&
                    setSelectedStudentId(String(students[currentStudentIndex + 1].student_id))
                  }
                  className="p-2 rounded-[8px] border border-slate-200 bg-slate-50 hover:bg-[#e8f5f0] disabled:opacity-40 text-slate-600 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="md:col-span-4">
              <label className="block text-[11px] font-bold text-slate-500 mb-1">
                সপ্তাহ (শনিবার থেকে শুক্রবার)
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setWeekStart(addDays(weekStart, -7))}
                  className="p-2 rounded-[8px] border border-slate-200 bg-slate-50 hover:bg-[#e8f5f0] text-slate-600 cursor-pointer"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <input
                  type="date"
                  value={weekStart}
                  onChange={(e) => e.target.value && setWeekStart(getSaturdayWeekStart(e.target.value))}
                  className="flex-1 px-2.5 py-2 text-xs font-bold rounded-[8px] border border-slate-200 bg-slate-50 text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
                <button
                  type="button"
                  onClick={() => setWeekStart(addDays(weekStart, 7))}
                  className="p-2 rounded-[8px] border border-slate-200 bg-slate-50 hover:bg-[#e8f5f0] text-slate-600 cursor-pointer"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setWeekStart(getSaturdayWeekStart(getTodayDateStr()))}
                  className="px-2.5 py-2 text-xs font-extrabold rounded-[8px] bg-[#e8f5f0] hover:bg-[#d8ede4] text-[#123628] whitespace-nowrap cursor-pointer"
                >
                  এই সপ্তাহ
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Authentic Khata Card */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
          {loadingInit || loadingKhata ? (
            <div className="py-16 flex items-center justify-center gap-2 text-slate-500 text-xs font-bold">
              <Loader2 className="w-5 h-5 animate-spin text-[#1C7D5A]" />
              <span>সাপ্তাহিক খাতা লোড হচ্ছে...</span>
            </div>
          ) : !khata ? (
            <div className="py-16 text-center text-sm font-bold text-slate-500">
              কোনো শিক্ষার্থী নির্বাচন করা হয়নি।
            </div>
          ) : (
            <div className="p-4 sm:p-5 space-y-4">
              {/* Khata Header */}
              <div className="flex flex-col md:flex-row md:items-center gap-4 pb-3 border-b border-slate-100">
                <div className="px-4 py-2 rounded-xl border-2 border-[#123628] bg-[#eaf4f0] text-[#123628] text-base font-extrabold shrink-0 text-center">
                  সাপ্তাহিক তথ্য-
                </div>
                <div className="flex-1 space-y-1 text-sm">
                  <div className="flex items-baseline gap-2 border-b border-dashed border-slate-200 pb-1">
                    <span className="font-bold text-slate-500 shrink-0 text-xs">ছাত্র/ছাত্রীর নাম :</span>
                    <span className="font-extrabold text-slate-900">
                      {khata.student.name}{" "}
                      {khata.student.roll_number ? `(রোল ${toBnNumber(khata.student.roll_number)})` : ""}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs pt-0.5">
                    <div>
                      <span className="font-bold text-slate-500">ক্লাস : </span>
                      <span className="font-extrabold text-slate-800">{khata.class_name || selectedClassName}</span>
                    </div>
                    <div>
                      <span className="font-bold text-slate-500">মাস : </span>
                      <span className="font-extrabold text-slate-800">
                        {weekInfo?.monthNameBn} {weekInfo?.yearBn}
                      </span>
                    </div>
                    <div>
                      <span className="font-bold text-slate-500">সপ্তাহ : </span>
                      <span className="font-extrabold text-[#1C7D5A]">
                        {weekInfo?.ordinalBn} ({weekInfo?.shortRangeBn})
                      </span>
                    </div>
                  </div>
                </div>
              </div>

              {/* 7-Day Register Table */}
              <div className="overflow-x-auto rounded-xl border border-slate-200/80">
                <table className="w-full border-collapse text-xs min-w-[1040px]">
                  <thead>
                    <tr className="bg-[#f4f8f6] text-[#123628] border-b border-slate-200/80">
                      <th rowSpan={2} className="px-3 py-2 border-r border-slate-200/70 w-28 text-left font-extrabold">বার</th>
                      <th colSpan={2} className="px-2 py-1.5 border-r border-b border-slate-200/70 text-center font-extrabold">সবক</th>
                      <th colSpan={4} className="px-2 py-1.5 border-r border-b border-slate-200/70 text-center font-extrabold">সাত সবক</th>
                      <th colSpan={4} className="px-2 py-1.5 border-r border-b border-slate-200/70 text-center font-extrabold">আমুখতা</th>
                      <th rowSpan={2} className="px-2 py-2 border-r border-slate-200/70 w-24 text-center font-extrabold">দৈনিক তিলাওয়াত</th>
                      <th rowSpan={2} className="px-2 py-2 border-r border-slate-200/70 w-28 text-center font-extrabold">শিক্ষকের স্বাক্ষর</th>
                      <th rowSpan={2} className="px-2 py-2 w-20 text-center font-extrabold">তারিখ</th>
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
                    {daysDraft.map((day, dIdx) => {
                      const cellCls =
                        "w-full px-1.5 py-2 text-center bg-transparent text-slate-800 font-semibold focus:bg-[#e8f5f0]/60 focus:outline-none focus:ring-1 focus:ring-[#1C7D5A] rounded-[6px]";
                      return (
                        <tr
                          key={day.date}
                          className={dIdx === 0 ? "bg-[#eaf4f0]/40" : "hover:bg-slate-50/70"}
                        >
                          <td className="px-2.5 py-1.5 border-r border-slate-100">
                            <div className="font-extrabold text-slate-800">{day.weekdayBn}</div>
                            <select
                              value={day.attendance}
                              onChange={(e) => updateDayField(dIdx, null, "attendance", e.target.value)}
                              className={`mt-1 w-full px-1.5 py-0.5 rounded-[6px] border text-[11px] font-bold outline-none cursor-pointer ${
                                day.attendance === "অনুপস্থিত"
                                  ? "border-rose-200 bg-rose-50 text-rose-700"
                                  : day.attendance === "ছুটি"
                                  ? "border-amber-200 bg-amber-50 text-amber-700"
                                  : "border-slate-200 bg-slate-50 text-slate-700"
                              }`}
                            >
                              <option value="">--</option>
                              <option value="উপস্থিত">উপস্থিত</option>
                              <option value="অনুপস্থিত">অনুপস্থিত</option>
                              <option value="ছুটি">ছুটি</option>
                            </select>
                          </td>
                          <td className="p-0.5 border-r border-slate-100"><input ref={registerRef(dIdx, "sabak_para")} type="text" value={day.sabak.para} onChange={(e) => updateDayField(dIdx, "sabak", "para", e.target.value)} onKeyDown={(e) => handleCellKeyDown(e, dIdx, "sabak_para")} className={cellCls} /></td>
                          <td className="p-0.5 border-r border-slate-100"><input ref={registerRef(dIdx, "sabak_page")} type="text" value={day.sabak.page} onChange={(e) => updateDayField(dIdx, "sabak", "page", e.target.value)} onKeyDown={(e) => handleCellKeyDown(e, dIdx, "sabak_page")} className={cellCls} /></td>
                          <td className="p-0.5 border-r border-slate-100"><input ref={registerRef(dIdx, "sat_para")} type="text" value={day.sat_sabak.para} onChange={(e) => updateDayField(dIdx, "sat_sabak", "para", e.target.value)} onKeyDown={(e) => handleCellKeyDown(e, dIdx, "sat_para")} className={cellCls} /></td>
                          <td className="p-0.5 border-r border-slate-100"><input ref={registerRef(dIdx, "sat_page")} type="text" value={day.sat_sabak.page} onChange={(e) => updateDayField(dIdx, "sat_sabak", "page", e.target.value)} onKeyDown={(e) => handleCellKeyDown(e, dIdx, "sat_page")} className={cellCls} /></td>
                          <td className="p-0.5 border-r border-slate-100"><input ref={registerRef(dIdx, "sat_amt")} type="text" value={day.sat_sabak.amount} onChange={(e) => updateDayField(dIdx, "sat_sabak", "amount", e.target.value)} onKeyDown={(e) => handleCellKeyDown(e, dIdx, "sat_amt")} className={cellCls} /></td>
                          <td className="p-0.5 border-r border-slate-100"><input ref={registerRef(dIdx, "sat_err")} type="number" min="0" value={day.sat_sabak.mistakes} onChange={(e) => updateDayField(dIdx, "sat_sabak", "mistakes", e.target.value)} onKeyDown={(e) => handleCellKeyDown(e, dIdx, "sat_err")} className={`${cellCls} text-rose-600 font-extrabold`} /></td>
                          <td className="p-0.5 border-r border-slate-100"><input ref={registerRef(dIdx, "amu_para")} type="text" value={day.amukhta.para} onChange={(e) => updateDayField(dIdx, "amukhta", "para", e.target.value)} onKeyDown={(e) => handleCellKeyDown(e, dIdx, "amu_para")} className={cellCls} /></td>
                          <td className="p-0.5 border-r border-slate-100"><input ref={registerRef(dIdx, "amu_page")} type="text" value={day.amukhta.page} onChange={(e) => updateDayField(dIdx, "amukhta", "page", e.target.value)} onKeyDown={(e) => handleCellKeyDown(e, dIdx, "amu_page")} className={cellCls} /></td>
                          <td className="p-0.5 border-r border-slate-100"><input ref={registerRef(dIdx, "amu_amt")} type="text" value={day.amukhta.amount} onChange={(e) => updateDayField(dIdx, "amukhta", "amount", e.target.value)} onKeyDown={(e) => handleCellKeyDown(e, dIdx, "amu_amt")} className={cellCls} /></td>
                          <td className="p-0.5 border-r border-slate-100"><input ref={registerRef(dIdx, "amu_err")} type="number" min="0" value={day.amukhta.mistakes} onChange={(e) => updateDayField(dIdx, "amukhta", "mistakes", e.target.value)} onKeyDown={(e) => handleCellKeyDown(e, dIdx, "amu_err")} className={`${cellCls} text-rose-600 font-extrabold`} /></td>
                          <td className="p-0.5 border-r border-slate-100"><input ref={registerRef(dIdx, "tilawat")} type="text" value={day.daily_tilawat} onChange={(e) => updateDayField(dIdx, null, "daily_tilawat", e.target.value)} onKeyDown={(e) => handleCellKeyDown(e, dIdx, "tilawat")} className={cellCls} /></td>
                          <td className="p-0.5 border-r border-slate-100"><input ref={registerRef(dIdx, "sig")} type="text" value={day.teacher_signature} placeholder="স্বয়ংক্রিয়" onChange={(e) => updateDayField(dIdx, null, "teacher_signature", e.target.value)} onKeyDown={(e) => handleCellKeyDown(e, dIdx, "sig")} className={cellCls} /></td>
                          <td className="px-2 py-2 text-center font-semibold text-slate-500 whitespace-nowrap">{day.shortDateBn}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Bottom Saturday Exam Boxes */}
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl border border-slate-200/80 bg-[#f8faf9] space-y-2.5">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs font-bold text-slate-700">
                    <span>সপ্তাহ:</span>
                    {WEEK_ORDINAL_BN.map((ord, idx) => {
                      const active = idx + 1 === (weekInfo?.weekNumber || 1);
                      return (
                        <span
                          key={ord}
                          className={`px-2.5 py-0.5 rounded-full ${
                            active
                              ? "border-2 border-[#1C7D5A] bg-[#e8f5f0] text-[#123628] font-extrabold"
                              : "text-slate-400"
                          }`}
                        >
                          {ord}
                        </span>
                      );
                    })}
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">
                      বণ্টনকৃত সাপ্তাহিক শনিবার পারাসমূহ
                    </label>
                    <input
                      type="text"
                      value={reviewDraft.assigned_saturday_paras}
                      onChange={(e) =>
                        setReviewDraft((p) => ({ ...p, assigned_saturday_paras: e.target.value }))
                      }
                      placeholder="যেমন: ১-৫ পারা"
                      className="w-full px-3 py-2 text-xs font-semibold rounded-[8px] border border-slate-200 bg-white focus:border-[#1C7D5A] outline-none"
                    />
                  </div>
                </div>

                <div className="p-4 rounded-xl border border-slate-200/80 bg-[#f8faf9] space-y-2.5">
                  <p className="text-xs font-extrabold text-[#123628]">তিলাওয়াতকৃত সাপ্তাহিক শনিবার পারা</p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 mb-1">মোট</label>
                      <input
                        type="text"
                        value={reviewDraft.recited_total_paras}
                        onChange={(e) =>
                          setReviewDraft((p) => ({ ...p, recited_total_paras: e.target.value }))
                        }
                        placeholder="যেমন: ৪ পারা"
                        className="w-full px-3 py-2 text-xs font-semibold rounded-[8px] border border-slate-200 bg-white focus:border-[#1C7D5A] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 mb-1">কোন কোন পারা</label>
                      <input
                        type="text"
                        value={reviewDraft.recited_which_paras}
                        onChange={(e) =>
                          setReviewDraft((p) => ({ ...p, recited_which_paras: e.target.value }))
                        }
                        placeholder="যেমন: ১, ২, ৩, ৪"
                        className="w-full px-3 py-2 text-xs font-semibold rounded-[8px] border border-slate-200 bg-white focus:border-[#1C7D5A] outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-500 mb-1">মোট লোকমা</label>
                      <input
                        type="number"
                        min="0"
                        value={reviewDraft.saturday_lokma_count}
                        onChange={(e) =>
                          setReviewDraft((p) => ({ ...p, saturday_lokma_count: e.target.value }))
                        }
                        placeholder="০"
                        className="w-full px-3 py-2 text-xs font-extrabold text-rose-600 rounded-[8px] border border-slate-200 bg-white focus:border-[#1C7D5A] outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Footer */}
              <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => saveKhata(false)}
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold shadow-sm cursor-pointer disabled:opacity-60"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  সংরক্ষণ করুন
                </button>
                {currentStudentIndex >= 0 && currentStudentIndex < students.length - 1 && (
                  <button
                    type="button"
                    onClick={() => saveKhata(true)}
                    disabled={saving}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-xs font-extrabold shadow-sm cursor-pointer disabled:opacity-60"
                  >
                    সংরক্ষণ ও পরের শিক্ষার্থী
                    <ArrowRight className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </HifzSubPageShell>
  );
};

export default HifzWeeklyKhataPage;
