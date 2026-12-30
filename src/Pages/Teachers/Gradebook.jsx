import { useState, useEffect, useCallback, useMemo } from "react";
import {
  GraduationCap,
  Search,
  Save,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Lock,
} from "lucide-react";
import { toast } from "react-hot-toast";
import teacherService from "../../services/teacherService";
import { TeacherHero } from "../../components/Teacher/TeacherUI";

const Gradebook = () => {
  const [exams, setExams] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);

  const [selectedExam, setSelectedExam] = useState("");
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSubject, setSelectedSubject] = useState("");

  const [rows, setRows] = useState([]);
  const [matrixSubjects, setMatrixSubjects] = useState([]);
  const [dirtyCells, setDirtyCells] = useState({});
  const [isExamPublished, setIsExamPublished] = useState(false);
  const [grades, setGrades] = useState([]);
  const [totalMarks, setTotalMarks] = useState(100);
  const [passMarks, setPassMarks] = useState(33);
  const [searchTerm, setSearchTerm] = useState("");

  const isAllSubjects = selectedSubject === "all";

  const [loadingMeta, setLoadingMeta] = useState(true);
  const [loadingRows, setLoadingRows] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchInitial = async () => {
      try {
        const res = await teacherService.getGradebookMeta();
        if (res?.success && res.data) {
          const exList = res.data.exams || [];
          const clList = res.data.classes || [];
          setExams(exList);
          setClasses(clList);
          setGrades(res.data.grades || []);
          if (exList.length > 0) setSelectedExam(String(exList[0].id));
          if (clList.length > 0) setSelectedClass(String(clList[0].id));
        }
      } catch (err) {
        console.error("Failed to load exam/class metadata:", err);
        toast.error("পরীক্ষা ও শ্রেণির তথ্য লোড করা যায়নি");
      } finally {
        setLoadingMeta(false);
      }
    };
    fetchInitial();
  }, []);

  useEffect(() => {
    if (!selectedClass) {
      setSubjects([]);
      setSelectedSubject("");
      return;
    }
    const fetchSubjects = async () => {
      try {
        const res = await teacherService.getGradebookMeta({ class_id: selectedClass });
        if (res?.success && res.data) {
          const list = res.data.subjects || [];
          setSubjects(list);
          setSelectedSubject(list.length > 1 ? "all" : list[0]?.id ? String(list[0].id) : "");
        }
      } catch (err) {
        console.error("Failed to load subjects:", err);
      }
    };
    fetchSubjects();
  }, [selectedClass]);

  const fetchGradebookRows = useCallback(async () => {
    if (!selectedExam || !selectedClass || !selectedSubject) {
      setRows([]);
      setMatrixSubjects([]);
      return;
    }
    try {
      setLoadingRows(true);
      const res = await teacherService.getGradebook({
        exam_id: selectedExam,
        class_id: selectedClass,
        subject_id: selectedSubject,
      });
      if (res?.success) {
        setRows(res.data.rows || []);
        setMatrixSubjects(res.data.subjects || []);
        setIsExamPublished(Boolean(res.data.exam?.is_published));
        setGrades(res.data.grades || []);
        setTotalMarks(res.data.total_marks || 100);
        setPassMarks(res.data.pass_marks || 33);
        setDirtyCells({});
      }
    } catch (err) {
      console.error("Failed to load gradebook:", err);
      toast.error(err?.response?.data?.message || "নম্বর তালিকা লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoadingRows(false);
    }
  }, [selectedExam, selectedClass, selectedSubject]);

  useEffect(() => {
    fetchGradebookRows();
  }, [fetchGradebookRows]);

  const handleRowChange = (studentId, field, value) => {
    if (field === "marks_obtained") {
      if (value !== "" && (Number(value) < 0 || Number(value) > Number(totalMarks))) return;
    }
    setRows((prev) =>
      prev.map((row) => (row.student_id === studentId ? { ...row, [field]: value } : row))
    );
  };

  const handleMatrixMarkChange = (studentId, subjectId, maxMarks, value) => {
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
    setDirtyCells((prev) => ({ ...prev, [`${studentId}:${subjectId}`]: true }));
  };

  const getGradeLabel = (marks) => {
    if (marks === "" || marks === null || marks === undefined) return null;
    const pct = totalMarks > 0 ? (Number(marks) / Number(totalMarks)) * 100 : 0;
    const matched = grades.find((g) => pct >= g.min_marks && pct <= g.max_marks);
    return matched ? matched.name : Number(marks) >= passMarks ? "পাস" : "ফেল";
  };

  const handleSaveMarks = async () => {
    if (!selectedExam || !selectedClass || !selectedSubject) {
      toast.error("অনুগ্রহ করে পরীক্ষা, শ্রেণি ও বিষয় নির্বাচন করুন");
      return;
    }

    let entries = [];
    if (isAllSubjects) {
      for (const r of rows) {
        for (const sub of matrixSubjects) {
          if (!dirtyCells[`${r.student_id}:${sub.id}`]) continue;
          const val = r.marks?.[sub.id]?.marks_obtained;
          if (val !== "" && val !== null && val !== undefined) {
            entries.push({
              student_id: r.student_id,
              subject_id: sub.id,
              marks_obtained: Number(val),
              remarks: r.marks?.[sub.id]?.remarks || "",
            });
          }
        }
      }
      if (entries.length === 0) {
        toast.error("সংরক্ষণের জন্য অন্তত একটি বিষয়ের নম্বর লিখুন");
        return;
      }
    } else {
      entries = rows
        .filter((r) => r.marks_obtained !== "" && r.marks_obtained !== null && r.marks_obtained !== undefined)
        .map((r) => ({
          student_id: r.student_id,
          marks_obtained: Number(r.marks_obtained),
          remarks: r.remarks || "",
        }));

      if (entries.length === 0) {
        toast.error("অন্তত একজন শিক্ষার্থীর নম্বর লিখুন");
        return;
      }
    }

    try {
      setSaving(true);
      const res = await teacherService.saveGradebook({
        exam_id: selectedExam,
        class_id: selectedClass,
        subject_id: selectedSubject,
        total_marks: Number(totalMarks),
        entries,
      });
      if (res?.success) {
        toast.success(res.message || "নম্বর সফলভাবে সংরক্ষণ করা হয়েছে");
        fetchGradebookRows();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "নম্বর সংরক্ষণ ব্যর্থ হয়েছে");
    } finally {
      setSaving(false);
    }
  };

  const filteredRows = useMemo(() => {
    if (!searchTerm.trim()) return rows;
    const q = searchTerm.toLowerCase();
    return rows.filter(
      (r) =>
        (r.name || "").toLowerCase().includes(q) ||
        String(r.roll || "").toLowerCase().includes(q) ||
        String(r.student_code || "").toLowerCase().includes(q)
    );
  }, [rows, searchTerm]);

  const enteredCount = useMemo(() => {
    if (isAllSubjects) {
      return rows.filter((r) =>
        matrixSubjects.some((sub) => {
          const val = r.marks?.[sub.id]?.marks_obtained;
          return val !== "" && val !== null && val !== undefined;
        })
      ).length;
    }
    return rows.filter((r) => r.marks_obtained !== "" && r.marks_obtained !== null).length;
  }, [isAllSubjects, rows, matrixSubjects]);

  return (
    <div className="space-y-5 pb-10 animate-in fade-in duration-300">
      <TeacherHero
        eyebrow="শিক্ষক প্যানেল • পরীক্ষা ব্যবস্থাপনা"
        title="পরীক্ষার নম্বর এন্ট্রি"
        subtitle="পরীক্ষা, শ্রেণি ও বিষয় নির্বাচন করে শিক্ষার্থীদের প্রাপ্ত নম্বর সংরক্ষণ করুন"
        icon={GraduationCap}
        actions={
          <button
            type="button"
            onClick={handleSaveMarks}
            disabled={saving || rows.length === 0 || isExamPublished}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-xs sm:text-sm font-extrabold shadow-sm transition-colors cursor-pointer disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : isExamPublished ? <Lock className="w-4 h-4" /> : <Save className="w-4 h-4" />}
            {isExamPublished ? "ফলাফল প্রকাশিত (লক)" : "নম্বর সংরক্ষণ করুন"}
          </button>
        }
      />

      {/* Published Lock Banner */}
      {isExamPublished && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 flex items-center gap-2.5 text-xs font-bold text-amber-800">
          <Lock className="w-4 h-4 shrink-0" />
          <span>এই পরীক্ষার ফলাফল মুহতামিম/অ্যাডমিন কর্তৃক প্রকাশিত হয়ে গেছে। এখন নম্বর পরিবর্তন করা যাবে না।</span>
        </div>
      )}

      {/* Filters */}
      <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label className="text-xs font-semibold text-fg-muted block mb-1">পরীক্ষা</label>
          <select
            value={selectedExam}
            onChange={(e) => setSelectedExam(e.target.value)}
            disabled={loadingMeta}
            className="w-full px-3.5 py-2.5 rounded-[8px] border border-border bg-background text-xs font-semibold text-fg-main outline-none focus:border-[#1C7D5A]"
          >
            {exams.length === 0 && <option value="">কোনো পরীক্ষা নেই</option>}
            {exams.map((ex) => (
              <option key={ex.id || ex._id} value={ex.id || ex._id}>
                {ex.academic_year ? `${ex.name} (${ex.academic_year})` : ex.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs font-semibold text-fg-muted block mb-1">শ্রেণি</label>
          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            disabled={loadingMeta}
            className="w-full px-3.5 py-2.5 rounded-[8px] border border-border bg-background text-xs font-semibold text-fg-main outline-none focus:border-[#1C7D5A]"
          >
            {classes.length === 0 && <option value="">কোনো শ্রেণি নেই</option>}
            {classes.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs font-semibold text-fg-muted block mb-1">বিষয়</label>
          <select
            value={selectedSubject}
            onChange={(e) => setSelectedSubject(e.target.value)}
            disabled={!selectedClass || subjects.length === 0}
            className="w-full px-3.5 py-2.5 rounded-[8px] border border-border bg-background text-xs font-semibold text-fg-main outline-none focus:border-[#1C7D5A] disabled:opacity-60"
          >
            {subjects.length === 0 && <option value="">কোনো বিষয় নেই</option>}
            {subjects.length > 0 && <option value="all">সকল বিষয়</option>}
            {subjects.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs font-semibold text-fg-muted block mb-1">পূর্ণমান (Total Marks)</label>
          {isAllSubjects ? (
            <div className="w-full px-3.5 py-2.5 rounded-[8px] border border-border bg-[#e8f5f0]/40 dark:bg-[#123628]/30 text-xs font-semibold text-[#1C7D5A]">
              বিষয়ভিত্তিক পূর্ণমান
            </div>
          ) : (
            <input
              type="number"
              min={1}
              max={1000}
              value={totalMarks}
              onChange={(e) => setTotalMarks(Math.max(1, Number(e.target.value) || 100))}
              className="w-full px-3.5 py-2.5 rounded-[8px] border border-border bg-background text-xs font-bold text-fg-main outline-none focus:border-[#1C7D5A]"
            />
          )}
        </div>
      </div>

      {/* Gradebook Table */}
      <div className="bg-surface border border-border rounded-2xl shadow-xs overflow-hidden">
        <div className="p-4 border-b border-border flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <span className="text-sm font-bold text-fg-main">শিক্ষার্থীদের নম্বর তালিকা</span>
            <span className="px-2.5 py-0.5 rounded-full bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A] text-[11px] font-bold">
              এন্ট্রি সম্পন্ন: {enteredCount} / {rows.length}
            </span>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-fg-muted absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="নাম বা রোল খুঁজুন..."
              className="w-full pl-9 pr-3 py-2 rounded-[8px] border border-border bg-background text-xs font-medium text-fg-main outline-none focus:border-[#1C7D5A]"
            />
          </div>
        </div>

        {loadingRows ? (
          <div className="py-16 flex items-center justify-center gap-2 text-fg-muted text-sm">
            <Loader2 className="w-5 h-5 animate-spin text-[#1C7D5A]" />
            <span>তথ্য লোড হচ্ছে...</span>
          </div>
        ) : !loadingMeta && classes.length === 0 ? (
          <div className="py-14 px-4 text-center text-xs text-fg-muted">
            আপনার জন্য কোনো শ্রেণি বা বিষয় নির্ধারিত নেই। অ্যাডমিন বা তালিমাত প্যানেল থেকে রুটিন বা বিষয় নির্ধারণ করা হলে এখানে দেখতে পাবেন।
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="py-14 text-center text-xs text-fg-muted">
            নির্বাচিত পরীক্ষা, শ্রেণি ও বিষয়ের জন্য কোনো শিক্ষার্থী পাওয়া যায়নি।
          </div>
        ) : isAllSubjects ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#e8f5f0]/70 dark:bg-[#123628]/40 text-xs font-bold text-fg-muted border-b border-border">
                <tr>
                  <th className="px-4 py-3 text-left whitespace-nowrap">রোল</th>
                  <th className="px-4 py-3 text-left whitespace-nowrap min-w-[160px]">শিক্ষার্থীর নাম</th>
                  {matrixSubjects.map((sub) => (
                    <th key={sub.id} className="px-3 py-3 text-center whitespace-nowrap min-w-[120px]">
                      <div className="text-fg-main font-bold">{sub.name}</div>
                      <div className="text-[10px] font-medium text-fg-muted">পূর্ণমান: {sub.full_marks}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredRows.map((row) => (
                  <tr key={row.student_id} className="hover:bg-background/60 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-fg-muted whitespace-nowrap">
                      #{row.roll}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <p className="font-bold text-fg-main">{row.name}</p>
                      {row.student_code && (
                        <p className="text-[11px] text-fg-muted">{row.student_code}</p>
                      )}
                    </td>
                    {matrixSubjects.map((sub) => {
                      const cell = row.marks?.[sub.id] || {};
                      const isDirty = Boolean(dirtyCells[`${row.student_id}:${sub.id}`]);
                      return (
                        <td key={sub.id} className="px-3 py-2.5 text-center">
                          <input
                            type="number"
                            min={0}
                            max={sub.full_marks || 100}
                            value={cell.marks_obtained ?? ""}
                            onChange={(e) =>
                              handleMatrixMarkChange(
                                row.student_id,
                                sub.id,
                                sub.full_marks || 100,
                                e.target.value
                              )
                            }
                            placeholder="—"
                            className={`w-24 px-3 py-1.5 rounded-[8px] border text-center text-sm font-bold text-fg-main outline-none focus:border-[#1C7D5A] transition-colors ${isDirty
                                ? "border-[#1C7D5A] bg-[#e8f5f0]/70 dark:bg-[#1C7D5A]/20"
                                : "border-border bg-[#e8f5f0]/30 dark:bg-background"
                              }`}
                          />
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#e8f5f0]/60 dark:bg-[#123628]/40 text-xs font-bold text-fg-muted border-b border-border">
                <tr>
                  <th className="px-4 py-3 text-left">রোল</th>
                  <th className="px-4 py-3 text-left">শিক্ষার্থীর নাম</th>
                  <th className="px-4 py-3 text-center">প্রাপ্ত নম্বর (/{totalMarks})</th>
                  <th className="px-4 py-3 text-center">গ্রেড / ফলাফল</th>
                  <th className="px-4 py-3 text-left">মন্তব্য (Remarks)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredRows.map((row) => {
                  const gradeLabel = getGradeLabel(row.marks_obtained);
                  const passed =
                    row.marks_obtained !== "" && Number(row.marks_obtained) >= Number(passMarks);

                  return (
                    <tr key={row.student_id} className="hover:bg-background/60 transition-colors">
                      <td className="px-4 py-3 font-mono text-xs font-bold text-fg-muted">
                        #{row.roll}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-fg-main">{row.name}</p>
                        {row.student_code && (
                          <p className="text-[11px] text-fg-muted">{row.student_code}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <input
                          type="number"
                          min={0}
                          max={totalMarks}
                          value={row.marks_obtained}
                          onChange={(e) =>
                            handleRowChange(row.student_id, "marks_obtained", e.target.value)
                          }
                          placeholder="00"
                          className="w-24 px-3 py-1.5 rounded-[8px] border border-border bg-background text-center text-sm font-bold text-fg-main outline-none focus:border-[#1C7D5A]"
                        />
                      </td>
                      <td className="px-4 py-3 text-center">
                        {gradeLabel ? (
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${passed
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-rose-50 text-rose-700"
                              }`}
                          >
                            {passed ? (
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            ) : (
                              <AlertCircle className="w-3.5 h-3.5" />
                            )}
                            {gradeLabel}
                          </span>
                        ) : (
                          <span className="text-xs text-fg-muted">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <input
                          type="text"
                          value={row.remarks}
                          onChange={(e) => handleRowChange(row.student_id, "remarks", e.target.value)}
                          placeholder="মন্তব্য..."
                          className="w-full min-w-[150px] px-3 py-1.5 rounded-[8px] border border-border bg-background text-xs text-fg-main outline-none focus:border-[#1C7D5A]"
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default Gradebook;
