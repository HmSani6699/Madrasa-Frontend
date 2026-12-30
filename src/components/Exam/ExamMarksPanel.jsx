import { useState, useEffect, useCallback } from "react";
import {
  Search,
  Save,
  Loader2,
  ClipboardEdit,
  CheckCircle2,
  AlertCircle,
  UserX,
  RotateCcw,
} from "lucide-react";
import { toast } from "react-hot-toast";
import axiosInstance from "../../api/axiosInstance";
import ServerPagination from "../ServerPagination";
import {
  toBnNumber,
  useDebouncedValue,
  getAvatarTone,
  getStudentInitials,
} from "../../utils/admissionHelpers";
import { getGradeBadgeTone, previewGradeFromScale } from "./examConstants";

const ExamMarksPanel = ({ exams = [], classes = [], refreshToken = 0, onDataChange }) => {
  const [selectedExam, setSelectedExam] = useState("");
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSection, setSelectedSection] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");

  const [sectionOptions, setSectionOptions] = useState([]);
  const [subjectOptions, setSubjectOptions] = useState([]);

  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 350);
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(30);

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loaded, setLoaded] = useState(false);

  const [rows, setRows] = useState([]);
  const [matrixSubjects, setMatrixSubjects] = useState([]);
  const [grades, setGrades] = useState([]);
  const [schedule, setSchedule] = useState({ full_marks: 100, pass_marks: 33 });
  const [summary, setSummary] = useState({});
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 30, totalPages: 1 });
  const [dirtyMap, setDirtyMap] = useState({});

  const isAllSubjects = selectedSubject === "all";

  // Default to first exam when available
  useEffect(() => {
    if (!selectedExam && exams.length > 0) {
      setSelectedExam(String(exams[0].id));
    }
  }, [exams, selectedExam]);

  // Backend-filtered sections & subjects for selected class
  useEffect(() => {
    if (!selectedClass) {
      setSectionOptions([]);
      setSubjectOptions([]);
      setSelectedSection("");
      setSelectedSubject("");
      return;
    }
    let cancelled = false;
    axiosInstance
      .get("/v1/examination/options", {
        params: { class_id: selectedClass, exam_id: selectedExam || undefined },
      })
      .then((res) => {
        if (cancelled || !res.data?.success) return;
        const secs = res.data.data?.sections || [];
        const subs = res.data.data?.subjects || [];
        setSectionOptions(secs);
        setSubjectOptions(subs);
        setSelectedSubject((prev) =>
          prev === "all" || subs.some((s) => String(s.id) === String(prev))
            ? prev
            : subs.length > 0
              ? "all"
              : ""
        );
      })
      .catch(() => {
        if (!cancelled) {
          setSectionOptions([]);
          setSubjectOptions([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [selectedClass, selectedExam]);

  const fetchRoster = useCallback(async () => {
    if (!selectedExam || !selectedClass || !selectedSubject) {
      setLoaded(false);
      setRows([]);
      return;
    }
    setLoading(true);
    try {
      const res = await axiosInstance.get("/v1/examination/marks/roster", {
        params: {
          exam_id: selectedExam,
          class_id: selectedClass,
          section_id: selectedSection || undefined,
          subject_id: selectedSubject,
          search: debouncedSearch || undefined,
          status: statusFilter || undefined,
          page,
          limit,
        },
      });
      if (res.data?.success && res.data?.data) {
        const d = res.data.data;
        setRows(d.rows || []);
        setMatrixSubjects(d.subjects || []);
        setGrades(d.grades || []);
        setSchedule(d.schedule || { full_marks: 100, pass_marks: 33 });
        setSummary(d.summary || {});
        setPagination(d.pagination || { total: 0, page, limit, totalPages: 1 });
        setDirtyMap({});
        setLoaded(true);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "নম্বর তালিকা লোড করা যায়নি");
    } finally {
      setLoading(false);
    }
  }, [
    selectedExam,
    selectedClass,
    selectedSection,
    selectedSubject,
    debouncedSearch,
    statusFilter,
    page,
    limit,
  ]);

  useEffect(() => {
    fetchRoster();
  }, [fetchRoster, refreshToken]);

  useEffect(() => {
    setPage(1);
  }, [selectedExam, selectedClass, selectedSection, selectedSubject, debouncedSearch, statusFilter]);

  const updateRow = (studentId, patch) => {
    setRows((prev) =>
      prev.map((row) => (row.student_id === studentId ? { ...row, ...patch } : row))
    );
    setDirtyMap((prev) => ({ ...prev, [studentId]: true }));
  };

  const updateMatrixCell = (studentId, subjectId, maxMarks, value) => {
    if (value !== "" && (Number(value) < 0 || Number(value) > Number(maxMarks || 100))) return;
    setRows((prev) =>
      prev.map((row) => {
        if (row.student_id !== studentId) return row;
        return {
          ...row,
          marks: {
            ...(row.marks || {}),
            [subjectId]: {
              ...(row.marks?.[subjectId] || {}),
              marks_obtained: value,
            },
          },
        };
      })
    );
    setDirtyMap((prev) => ({ ...prev, [`${studentId}:${subjectId}`]: true }));
  };

  const dirtyCount = Object.keys(dirtyMap).length;

  const handleSaveBulk = async () => {
    if (isAllSubjects) {
      const entries = [];
      for (const r of rows) {
        for (const sub of matrixSubjects) {
          if (!dirtyMap[`${r.student_id}:${sub.id}`]) continue;
          const val = r.marks?.[sub.id]?.marks_obtained;
          if (val !== "" && val !== null && val !== undefined) {
            entries.push({
              student_id: r.student_id,
              subject_id: sub.id,
              marks_obtained: Number(val),
              is_absent: false,
              remarks: r.marks?.[sub.id]?.remarks || null,
            });
          }
        }
      }
      if (entries.length === 0) {
        return toast.error("সংরক্ষণের জন্য কোনো পরিবর্তিত নম্বর নেই");
      }
      setSaving(true);
      try {
        const res = await axiosInstance.post("/v1/examination/marks/bulk", {
          exam_id: selectedExam,
          class_id: selectedClass,
          section_id: selectedSection || null,
          subject_id: "all",
          entries,
        });
        toast.success(res.data?.message || "নম্বর সফলভাবে সংরক্ষিত হয়েছে");
        setDirtyMap({});
        fetchRoster();
        onDataChange?.();
      } catch (err) {
        toast.error(err.response?.data?.message || "নম্বর সংরক্ষণে সমস্যা হয়েছে");
      } finally {
        setSaving(false);
      }
      return;
    }

    const entries = rows
      .filter((r) => dirtyMap[r.student_id] || (r.is_absent && !r.result_id))
      .filter((r) => r.is_absent || (r.marks_obtained !== "" && r.marks_obtained !== null))
      .map((r) => ({
        student_id: r.student_id,
        marks_obtained: r.is_absent ? 0 : Number(r.marks_obtained),
        is_absent: Boolean(r.is_absent),
        remarks: r.remarks || null,
      }));

    if (entries.length === 0) {
      return toast.error("সংরক্ষণের জন্য কোনো পরিবর্তিত নম্বর নেই");
    }

    const maxMarks = Number(schedule.full_marks || 100);
    const invalid = entries.find(
      (e) => !e.is_absent && (!Number.isFinite(e.marks_obtained) || e.marks_obtained < 0 || e.marks_obtained > maxMarks)
    );
    if (invalid) {
      return toast.error(`নম্বর অবশ্যই ০ থেকে ${toBnNumber(maxMarks)} এর মধ্যে হতে হবে`);
    }

    setSaving(true);
    try {
      const res = await axiosInstance.post("/v1/examination/marks/bulk", {
        exam_id: selectedExam,
        class_id: selectedClass,
        section_id: selectedSection || null,
        subject_id: selectedSubject,
        total_marks: maxMarks,
        pass_marks: Number(schedule.pass_marks ?? 33),
        entries,
      });
      toast.success(res.data?.message || "নম্বর সফলভাবে সংরক্ষিত হয়েছে");
      setDirtyMap({});
      fetchRoster();
      onDataChange?.();
    } catch (err) {
      toast.error(err.response?.data?.message || "নম্বর সংরক্ষণে সমস্যা হয়েছে");
    } finally {
      setSaving(false);
    }
  };

  const resetFilters = () => {
    setSearchInput("");
    setStatusFilter("");
    setPage(1);
  };

  return (
    <div className="space-y-4">
      {/* Selector Bar */}
      <div className="p-4 rounded-xl bg-[#f4f8f6] border border-slate-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="space-y-1">
          <label className="text-[11px] font-extrabold text-slate-600">পরীক্ষা *</label>
          <select
            value={selectedExam}
            onChange={(e) => setSelectedExam(e.target.value)}
            className="w-full px-3 py-2 rounded-[8px] bg-white border border-slate-200 text-xs font-bold text-slate-800 outline-none focus:border-[#1C7D5A] cursor-pointer"
          >
            <option value="">পরীক্ষা নির্বাচন করুন</option>
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.name} ({toBnNumber(ex.academic_year)})
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-extrabold text-slate-600">শ্রেণি *</label>
          <select
            value={selectedClass}
            onChange={(e) => {
              setSelectedClass(e.target.value);
              setSelectedSection("");
              setSelectedSubject("");
            }}
            className="w-full px-3 py-2 rounded-[8px] bg-white border border-slate-200 text-xs font-bold text-slate-800 outline-none focus:border-[#1C7D5A] cursor-pointer"
          >
            <option value="">শ্রেণি নির্বাচন করুন</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-extrabold text-slate-600">শাখা (ঐচ্ছিক)</label>
          <select
            value={selectedSection}
            disabled={!selectedClass}
            onChange={(e) => setSelectedSection(e.target.value)}
            className="w-full px-3 py-2 rounded-[8px] bg-white border border-slate-200 text-xs font-bold text-slate-800 outline-none focus:border-[#1C7D5A] disabled:opacity-50 cursor-pointer"
          >
            <option value="">সব শাখা</option>
            {sectionOptions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <label className="text-[11px] font-extrabold text-slate-600">বিষয় *</label>
          <select
            value={selectedSubject}
            disabled={!selectedClass}
            onChange={(e) => setSelectedSubject(e.target.value)}
            className="w-full px-3 py-2 rounded-[8px] bg-white border border-slate-200 text-xs font-bold text-slate-800 outline-none focus:border-[#1C7D5A] disabled:opacity-50 cursor-pointer"
          >
            <option value="">বিষয় নির্বাচন করুন</option>
            {subjectOptions.length > 0 && <option value="all">সকল বিষয়</option>}
            {subjectOptions.map((sub) => (
              <option key={sub.id} value={sub.id}>
                {sub.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Empty selector prompt */}
      {!selectedExam || !selectedClass || !selectedSubject ? (
        <div className="py-16 text-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50">
          <div className="w-12 h-12 rounded-2xl bg-[#eaf4f0] text-[#1C7D5A] flex items-center justify-center mx-auto mb-3">
            <ClipboardEdit className="w-6 h-6" />
          </div>
          <p className="text-sm font-extrabold text-slate-700">নম্বর এন্ট্রি শুরু করতে উপরের ফিল্টার নির্বাচন করুন</p>
          <p className="text-xs font-medium text-slate-500 mt-1">
            পরীক্ষা, শ্রেণি এবং বিষয় নির্বাচন করলে শিক্ষার্থীদের তালিকা ও নির্ধারিত পূর্ণ নম্বর স্বয়ংক্রিয়ভাবে লোড হবে।
          </p>
        </div>
      ) : (
        <>
          {/* Mini Summary Strip & Actions */}
          {loaded && (
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <span className="px-3 py-1.5 rounded-full bg-[#eaf4f0] text-[#123628]">
                  {isAllSubjects
                    ? "বিষয়ভিত্তিক পূর্ণ নম্বর"
                    : `পূর্ণ নম্বর: ${toBnNumber(schedule.full_marks)} • পাস: ${toBnNumber(schedule.pass_marks)}`}
                </span>
                <span className="px-3 py-1.5 rounded-full bg-emerald-50 text-emerald-700 inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  এন্ট্রি হয়েছে: {toBnNumber(summary.enteredCount || 0)}/{toBnNumber(summary.totalStudents || 0)} ({toBnNumber(summary.progressPct || 0)}%)
                </span>
                <span className="px-3 py-1.5 rounded-full bg-amber-50 text-amber-700 inline-flex items-center gap-1">
                  <AlertCircle className="w-3.5 h-3.5" />
                  বাকি: {toBnNumber(summary.pendingCount || 0)}
                </span>
                {summary.avgMarks !== null && summary.avgMarks !== undefined && (
                  <span className="px-3 py-1.5 rounded-full bg-slate-100 text-slate-700">
                    গড়: {toBnNumber(summary.avgMarks)}
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={saving || dirtyCount === 0}
                onClick={handleSaveBulk}
                className="px-5 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-xs cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                {dirtyCount > 0 ? `সংরক্ষণ করুন (${toBnNumber(dirtyCount)} পরিবর্তন)` : "সব সংরক্ষিত"}
              </button>
            </div>
          )}

          {/* Roster Search & Status Filter */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[180px] max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="নাম, রোল বা আইডি খুঁজুন..."
                className="w-full pl-9 pr-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-semibold outline-none focus:border-[#1C7D5A] focus:bg-white"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
            >
              <option value="">সব শিক্ষার্থী</option>
              <option value="entered">এন্ট্রি হয়েছে</option>
              <option value="pending">বাকি আছে</option>
              <option value="passed">উত্তীর্ণ</option>
              <option value="failed">অকৃতকার্য</option>
              <option value="absent">অনুপস্থিত</option>
            </select>

            {(debouncedSearch || statusFilter) && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold text-slate-600 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                রিসেট
              </button>
            )}
          </div>

          {/* Marking Table */}
          {isAllSubjects ? (
            <div className="overflow-x-auto rounded-xl border border-slate-100">
              <table className="w-full">
                <thead className="bg-[#f4f8f6]">
                  <tr className="text-[11px] font-extrabold text-slate-600">
                    <th className="px-4 py-3 text-left whitespace-nowrap">রোল</th>
                    <th className="px-4 py-3 text-left whitespace-nowrap min-w-[170px]">শিক্ষার্থীর নাম</th>
                    {matrixSubjects.map((sub) => (
                      <th key={sub.id} className="px-3 py-3 text-center whitespace-nowrap min-w-[120px]">
                        <div className="text-slate-800 font-extrabold">{sub.name}</div>
                        <div className="text-[10px] font-semibold text-slate-400">
                          পূর্ণমান: {toBnNumber(sub.full_marks)}
                        </div>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {loading ? (
                    <tr>
                      <td colSpan={2 + Math.max(matrixSubjects.length, 1)} className="py-14 text-center">
                        <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A] mx-auto mb-2" />
                        <p className="text-xs font-bold text-slate-500">শিক্ষার্থীর তালিকা লোড হচ্ছে...</p>
                      </td>
                    </tr>
                  ) : rows.length === 0 ? (
                    <tr>
                      <td colSpan={2 + Math.max(matrixSubjects.length, 1)} className="py-14 text-center text-xs font-bold text-slate-500">
                        কোনো শিক্ষার্থী পাওয়া যায়নি
                      </td>
                    </tr>
                  ) : (
                    rows.map((row) => (
                      <tr key={row.student_id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3 text-sm font-black text-[#1C7D5A] whitespace-nowrap">
                          {row.roll_number ? `#${toBnNumber(row.roll_number)}` : "—"}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="flex items-center gap-2.5">
                            {row.photo ? (
                              <img
                                src={row.photo}
                                alt={row.student_name}
                                className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-100"
                              />
                            ) : (
                              <span
                                className={`w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-black shrink-0 ${getAvatarTone(row.student_id)}`}
                              >
                                {getStudentInitials(row.student_name)}
                              </span>
                            )}
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-slate-800 truncate">{row.student_name}</p>
                              <p className="text-[10px] font-bold text-slate-400">
                                {row.student_code}
                                {row.section_name ? ` • ${row.section_name}` : ""}
                              </p>
                            </div>
                          </div>
                        </td>
                        {matrixSubjects.map((sub) => {
                          const cell = row.marks?.[sub.id] || {};
                          const isDirty = Boolean(dirtyMap[`${row.student_id}:${sub.id}`]);
                          return (
                            <td key={sub.id} className="px-3 py-2.5 text-center">
                              <input
                                type="number"
                                step="0.01"
                                min="0"
                                max={sub.full_marks || 100}
                                value={cell.marks_obtained ?? ""}
                                onChange={(e) =>
                                  updateMatrixCell(
                                    row.student_id,
                                    sub.id,
                                    sub.full_marks || 100,
                                    e.target.value
                                  )
                                }
                                placeholder="—"
                                className={`w-24 px-3 py-1.5 rounded-[8px] border text-center text-sm font-black text-slate-800 outline-none focus:border-[#1C7D5A] transition-colors ${
                                  isDirty
                                    ? "border-[#1C7D5A] bg-[#e8f5f0]/70"
                                    : "border-slate-200 bg-[#e8f5f0]/30 focus:bg-white"
                                }`}
                              />
                            </td>
                          );
                        })}
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-xl border border-slate-100">
            <table className="w-full">
              <thead className="bg-[#f4f8f6]">
                <tr className="text-[11px] font-extrabold text-slate-600">
                  <th className="px-4 py-3 text-left">রোল</th>
                  <th className="px-4 py-3 text-left">শিক্ষার্থী</th>
                  <th className="px-4 py-3 text-center">অনুপস্থিত</th>
                  <th className="px-4 py-3 text-center">প্রাপ্ত নম্বর (/{toBnNumber(schedule.full_marks)})</th>
                  <th className="px-4 py-3 text-center">গ্রেড</th>
                  <th className="px-4 py-3 text-left">মন্তব্য</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {loading ? (
                  <tr>
                    <td colSpan="6" className="py-14 text-center">
                      <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A] mx-auto mb-2" />
                      <p className="text-xs font-bold text-slate-500">শিক্ষার্থীর তালিকা লোড হচ্ছে...</p>
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="py-14 text-center text-xs font-bold text-slate-500">
                      কোনো শিক্ষার্থী পাওয়া যায়নি
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => {
                    const isDirty = Boolean(dirtyMap[row.student_id]);
                    const liveGrade = previewGradeFromScale(grades, row.marks_obtained, schedule.full_marks, {
                      isAbsent: row.is_absent,
                      passMarks: schedule.pass_marks,
                    });
                    return (
                      <tr
                        key={row.student_id}
                        className={`transition-colors ${isDirty ? "bg-amber-50/40" : "hover:bg-slate-50/70"}`}
                      >
                        <td className="px-4 py-3 text-sm font-black text-[#1C7D5A] whitespace-nowrap">
                          {row.roll_number ? toBnNumber(row.roll_number) : "—"}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            {row.photo ? (
                              <img
                                src={row.photo}
                                alt={row.student_name}
                                className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-100"
                              />
                            ) : (
                              <span
                                className={`w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-black shrink-0 ${getAvatarTone(row.student_id)}`}
                              >
                                {getStudentInitials(row.student_name)}
                              </span>
                            )}
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-slate-800 truncate">{row.student_name}</p>
                              <p className="text-[10px] font-bold text-slate-400">
                                {row.student_code}
                                {row.section_name ? ` • ${row.section_name}` : ""}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <button
                            type="button"
                            onClick={() =>
                              updateRow(row.student_id, {
                                is_absent: !row.is_absent,
                                marks_obtained: !row.is_absent ? 0 : "",
                              })
                            }
                            className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border inline-flex items-center gap-1 transition-colors cursor-pointer ${
                              row.is_absent
                                ? "bg-rose-600 text-white border-rose-600"
                                : "bg-slate-50 text-slate-500 border-slate-200 hover:bg-rose-50 hover:text-rose-600"
                            }`}
                          >
                            <UserX className="w-3 h-3" />
                            {row.is_absent ? "অনুপস্থিত" : "উপস্থিত"}
                          </button>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            max={schedule.full_marks}
                            disabled={row.is_absent}
                            value={row.is_absent ? "" : row.marks_obtained}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val !== "" && Number(val) > Number(schedule.full_marks)) return;
                              updateRow(row.student_id, { marks_obtained: val });
                            }}
                            placeholder={row.is_absent ? "AB" : "0"}
                            className="w-24 px-3 py-1.5 rounded-[8px] bg-slate-50 border border-slate-200 text-center text-sm font-black text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white disabled:opacity-50"
                          />
                        </td>
                        <td className="px-4 py-3 text-center">
                          {liveGrade ? (
                            <span
                              className={`inline-flex px-2.5 py-0.5 rounded-full border text-[11px] font-black ${getGradeBadgeTone(liveGrade.point)}`}
                            >
                              {liveGrade.label}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400 font-bold">—</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <input
                            type="text"
                            value={row.remarks || ""}
                            onChange={(e) => updateRow(row.student_id, { remarks: e.target.value })}
                            placeholder="মন্তব্য..."
                            className="w-full min-w-[120px] px-2.5 py-1.5 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-medium outline-none focus:border-[#1C7D5A] focus:bg-white"
                          />
                        </td>
                      </tr>
                    );
                  })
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
            onLimitChange={(val) => {
              setLimit(val);
              setPage(1);
            }}
            limitOptions={[20, 30, 50, 100]}
            itemLabel="জন শিক্ষার্থী"
          />
        </>
      )}
    </div>
  );
};

export default ExamMarksPanel;
