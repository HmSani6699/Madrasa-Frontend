import { useState, useEffect, useCallback } from "react";
import {
  Award,
  Search,
  Loader2,
  CheckCircle2,
  XCircle,
  TrendingUp,
  FileText,
  Printer,
  X,
} from "lucide-react";
import { toast } from "react-hot-toast";
import teacherService from "../../services/teacherService";
import { TeacherHero } from "../../components/Teacher/TeacherUI";
import ServerPagination from "../../components/ServerPagination";
import {
  toBnNumber,
  useDebouncedValue,
  getAvatarTone,
  getStudentInitials,
} from "../../utils/admissionHelpers";
import { printHtmlReport } from "../../utils/reportExport";
import { RESULT_STATUS_META, getGradeBadgeTone, formatDateBn } from "../../components/Exam/examConstants";

const PublishedResults = () => {
  const [exams, setExams] = useState([]);
  const [classes, setClasses] = useState([]);
  const [selectedExam, setSelectedExam] = useState("");
  const [selectedClass, setSelectedClass] = useState("");

  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 350);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [loadingMeta, setLoadingMeta] = useState(true);
  const [loading, setLoading] = useState(false);
  const [subjects, setSubjects] = useState([]);
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({});
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });

  const [marksheetOpen, setMarksheetOpen] = useState(false);
  const [marksheetLoading, setMarksheetLoading] = useState(false);
  const [marksheet, setMarksheet] = useState(null);

  useEffect(() => {
    const fetchMeta = async () => {
      try {
        const res = await teacherService.getPublishedResultsMeta();
        if (res?.success && res.data) {
          const exList = res.data.exams || [];
          const clList = res.data.classes || [];
          setExams(exList);
          setClasses(clList);
          if (exList.length > 0) setSelectedExam(String(exList[0].id));
          if (res.data.defaultClassId) {
            setSelectedClass(String(res.data.defaultClassId));
          } else if (clList.length > 0) {
            setSelectedClass(String(clList[0].id));
          }
        }
      } catch (err) {
        console.error("Failed to load published results meta:", err);
        toast.error("প্রকাশিত পরীক্ষার তথ্য লোড করা যায়নি");
      } finally {
        setLoadingMeta(false);
      }
    };
    fetchMeta();
  }, []);

  const fetchResults = useCallback(async () => {
    if (!selectedExam || !selectedClass) {
      setRows([]);
      setSubjects([]);
      return;
    }
    setLoading(true);
    try {
      const res = await teacherService.getPublishedResults({
        exam_id: selectedExam,
        class_id: selectedClass,
        search: debouncedSearch || undefined,
        page,
        limit,
      });
      if (res?.success && res.data) {
        setSubjects(res.data.subjects || []);
        setRows(res.data.rows || []);
        setSummary(res.data.summary || {});
        setPagination(res.data.pagination || { total: 0, page, limit, totalPages: 1 });
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "ফলাফল লোড করা যায়নি");
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, [selectedExam, selectedClass, debouncedSearch, page, limit]);

  useEffect(() => {
    fetchResults();
  }, [fetchResults]);

  useEffect(() => {
    setPage(1);
  }, [selectedExam, selectedClass, debouncedSearch]);

  const openMarksheet = async (studentId) => {
    setMarksheetOpen(true);
    setMarksheetLoading(true);
    setMarksheet(null);
    try {
      const res = await teacherService.getPublishedMarksheet(selectedExam, studentId);
      if (res?.success) {
        setMarksheet(res.data);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "মার্কশিট লোড করা যায়নি");
      setMarksheetOpen(false);
    } finally {
      setMarksheetLoading(false);
    }
  };

  const handlePrintMarksheet = () => {
    if (!marksheet) return;
    const { student, exam, subjects: subRows, summary: sum } = marksheet;
    printHtmlReport({
      title: `${exam.name} — নম্বরপত্র (মার্কশিট)`,
      subtitle: `শিক্ষার্থী: ${student.full_name} • শ্রেণি: ${student.class_name || "-"}${student.section_name ? ` (${student.section_name})` : ""} • রোল: ${student.roll_number || "-"} • আইডি: ${student.student_code}`,
      summaryItems: [
        { label: "মোট প্রাপ্ত নম্বর", value: `${toBnNumber(sum.totalObtained)} / ${toBnNumber(sum.totalPossible)}` },
        { label: "শতাংশ", value: `${toBnNumber(sum.percentage)}%` },
        { label: "GPA", value: toBnNumber(Number(sum.gpa).toFixed(2)) },
        {
          label: "ফলাফল",
          value:
            sum.resultStatus === "passed"
              ? `উত্তীর্ণ (${sum.overallGrade})`
              : sum.resultStatus === "failed"
                ? "অকৃতকার্য"
                : "অপেক্ষমাণ",
        },
      ],
      columns: [
        { label: "বিষয়", align: "left" },
        { label: "পূর্ণ নম্বর", align: "center" },
        { label: "পাস নম্বর", align: "center" },
        { label: "প্রাপ্ত নম্বর", align: "center" },
        { label: "গ্রেড", align: "center" },
        { label: "পয়েন্ট", align: "center" },
      ],
      rows: subRows.map((s) => [
        s.subject_name,
        toBnNumber(s.full_marks),
        toBnNumber(s.pass_marks),
        s.marks_obtained === null ? "—" : s.is_absent ? "AB" : toBnNumber(s.marks_obtained),
        s.grade_label,
        s.grade_point === null ? "—" : toBnNumber(s.grade_point),
      ]),
      signatureLabel: "শ্রেণি শিক্ষক / শিক্ষা সচিব / মুহতামিম",
      orientation: "portrait",
    });
  };

  return (
    <div className="space-y-5 pb-10 animate-in fade-in duration-300">
      <TeacherHero
        eyebrow="শিক্ষক প্যানেল • প্রকাশিত ফলাফল"
        title="প্রকাশিত ফলাফল ও মার্কশিট"
        subtitle="মুহতামিম কর্তৃক প্রকাশিত পরীক্ষার মেধা তালিকা ও শিক্ষার্থীদের মার্কশিট দেখুন ও প্রিন্ট করুন"
        icon={Award}
      />

      {/* Filters */}
      <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div>
          <label className="text-xs font-semibold text-fg-muted block mb-1">প্রকাশিত পরীক্ষা</label>
          <select
            value={selectedExam}
            onChange={(e) => setSelectedExam(e.target.value)}
            disabled={loadingMeta || exams.length === 0}
            className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-xs font-semibold text-fg-main outline-none focus:border-[#1C7D5A]"
          >
            {exams.length === 0 && <option value="">কোনো প্রকাশিত পরীক্ষা নেই</option>}
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>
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
            disabled={loadingMeta || classes.length === 0}
            className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-xs font-semibold text-fg-main outline-none focus:border-[#1C7D5A]"
          >
            {classes.length === 0 && <option value="">কোনো শ্রেণি নেই</option>}
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs font-semibold text-fg-muted block mb-1">শিক্ষার্থী খুঁজুন</label>
          <div className="relative">
            <Search className="w-4 h-4 text-fg-muted absolute left-3 top-3" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="নাম, রোল বা আইডি..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-border bg-background text-xs font-medium text-fg-main outline-none focus:border-[#1C7D5A]"
            />
          </div>
        </div>
      </div>

      {!loadingMeta && exams.length === 0 ? (
        <div className="bg-surface border border-border rounded-2xl py-16 px-4 text-center text-xs text-fg-muted">
          এখনও কোনো পরীক্ষার ফলাফল প্রকাশিত হয়নি। মুহতামিম/অ্যাডমিন ফলাফল প্রকাশ করলে এখানে দেখতে পাবেন।
        </div>
      ) : (
        <>
          {/* Summary KPIs */}
          {rows.length > 0 && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 px-4 py-3 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-emerald-700">উত্তীর্ণ</p>
                  <p className="text-xl font-black text-emerald-800">{toBnNumber(summary.passedCount || 0)}</p>
                </div>
                <CheckCircle2 className="w-6 h-6 text-emerald-600/70" />
              </div>
              <div className="rounded-xl border border-rose-100 bg-rose-50/70 px-4 py-3 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-rose-700">অকৃতকার্য</p>
                  <p className="text-xl font-black text-rose-800">{toBnNumber(summary.failedCount || 0)}</p>
                </div>
                <XCircle className="w-6 h-6 text-rose-600/70" />
              </div>
              <div className="rounded-xl border border-border bg-surface px-4 py-3 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-fg-muted">পাসের হার</p>
                  <p className="text-xl font-black text-fg-main">{toBnNumber(summary.passRate || 0)}%</p>
                </div>
                <TrendingUp className="w-6 h-6 text-[#1C7D5A]/70" />
              </div>
              <div className="rounded-xl border border-amber-100 bg-amber-50/70 px-4 py-3 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-amber-700">গড় GPA</p>
                  <p className="text-xl font-black text-amber-800">
                    {toBnNumber(Number(summary.averageGpa || 0).toFixed(2))}
                  </p>
                </div>
                <Award className="w-6 h-6 text-amber-600/70" />
              </div>
            </div>
          )}

          {/* Tabulation Table */}
          <div className="bg-surface border border-border rounded-2xl shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-[#e8f5f0]/70 dark:bg-[#123628]/40 text-xs font-bold text-fg-muted border-b border-border">
                  <tr>
                    <th className="px-3 py-3 text-center whitespace-nowrap">মেধাক্রম</th>
                    <th className="px-3 py-3 text-left whitespace-nowrap">রোল</th>
                    <th className="px-3 py-3 text-left whitespace-nowrap min-w-[160px]">শিক্ষার্থী</th>
                    {subjects.map((s) => (
                      <th key={s.id} className="px-3 py-3 text-center whitespace-nowrap">
                        <div>{s.name}</div>
                        <div className="text-[10px] font-normal">({toBnNumber(s.full_marks)})</div>
                      </th>
                    ))}
                    <th className="px-3 py-3 text-center whitespace-nowrap">মোট</th>
                    <th className="px-3 py-3 text-center whitespace-nowrap">GPA</th>
                    <th className="px-3 py-3 text-center whitespace-nowrap">ফলাফল</th>
                    <th className="px-3 py-3 text-center whitespace-nowrap">মার্কশিট</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {loading ? (
                    <tr>
                      <td colSpan={7 + subjects.length} className="py-14 text-center">
                        <Loader2 className="w-5 h-5 animate-spin text-[#1C7D5A] mx-auto mb-2" />
                        <span className="text-xs text-fg-muted">ফলাফল লোড হচ্ছে...</span>
                      </td>
                    </tr>
                  ) : rows.length === 0 ? (
                    <tr>
                      <td colSpan={7 + subjects.length} className="py-14 text-center text-xs text-fg-muted">
                        কোনো ফলাফল পাওয়া যায়নি
                      </td>
                    </tr>
                  ) : (
                    rows.map((row) => {
                      const statusMeta = RESULT_STATUS_META[row.result_status] || RESULT_STATUS_META.pending;
                      return (
                        <tr key={row.student_id} className="hover:bg-background/60 transition-colors">
                          <td className="px-3 py-3 text-center whitespace-nowrap">
                            {row.merit_rank ? (
                              <span className="inline-flex w-7 h-7 rounded-full bg-[#e8f5f0] text-[#123628] text-xs font-black items-center justify-center">
                                {toBnNumber(row.merit_rank)}
                              </span>
                            ) : (
                              <span className="text-xs text-fg-muted">—</span>
                            )}
                          </td>
                          <td className="px-3 py-3 font-mono text-xs font-bold text-[#1C7D5A] whitespace-nowrap">
                            {row.roll_number ? `#${toBnNumber(row.roll_number)}` : "—"}
                          </td>
                          <td className="px-3 py-3 whitespace-nowrap">
                            <div className="flex items-center gap-2">
                              {row.photo ? (
                                <img
                                  src={row.photo}
                                  alt={row.student_name}
                                  className="w-7 h-7 rounded-full object-cover shrink-0 border border-border"
                                />
                              ) : (
                                <span
                                  className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${getAvatarTone(row.student_id)}`}
                                >
                                  {getStudentInitials(row.student_name)}
                                </span>
                              )}
                              <div>
                                <p className="text-xs font-bold text-fg-main">{row.student_name}</p>
                                <p className="text-[10px] text-fg-muted">{row.student_code}</p>
                              </div>
                            </div>
                          </td>
                          {subjects.map((sub) => {
                            const cell = row.subject_marks?.[sub.id];
                            return (
                              <td key={sub.id} className="px-3 py-3 text-center text-xs whitespace-nowrap">
                                {!cell || cell.marks === null || cell.marks === undefined ? (
                                  <span className="text-fg-muted">—</span>
                                ) : cell.is_absent ? (
                                  <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 font-bold text-[10px]">AB</span>
                                ) : (
                                  <span className={`font-bold ${!cell.is_failed ? "text-fg-main" : "text-rose-600"}`}>
                                    {toBnNumber(cell.marks)}
                                  </span>
                                )}
                              </td>
                            );
                          })}
                          <td className="px-3 py-3 text-center font-bold text-xs whitespace-nowrap">
                            {toBnNumber(row.total_obtained)} / {toBnNumber(row.total_possible)}
                          </td>
                          <td className="px-3 py-3 text-center whitespace-nowrap">
                            <span
                              className={`inline-flex px-2 py-0.5 rounded-full border text-[11px] font-bold ${getGradeBadgeTone(row.gpa)}`}
                            >
                              {toBnNumber(Number(row.gpa).toFixed(2))} ({row.overall_grade})
                            </span>
                          </td>
                          <td className="px-3 py-3 text-center whitespace-nowrap">
                            <span className={`inline-flex px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${statusMeta.cls}`}>
                              {statusMeta.label}
                            </span>
                          </td>
                          <td className="px-3 py-3 text-center whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => openMarksheet(row.student_id)}
                              className="px-2.5 py-1.5 rounded-lg bg-[#e8f5f0] hover:bg-[#d5ebe2] text-[#123628] text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5" />
                              মার্কশিট
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {rows.length > 0 && (
              <div className="p-3 border-t border-border">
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
                  limitOptions={[20, 30, 50]}
                  itemLabel="জন শিক্ষার্থী"
                />
              </div>
            )}
          </div>
        </>
      )}

      {/* Marksheet Preview Modal */}
      {marksheetOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-200">
            <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between sticky top-0 bg-white z-10">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-[#1C7D5A]" />
                <h3 className="text-base font-extrabold text-[#123628]">শিক্ষার্থীর নম্বরপত্র (Marksheet)</h3>
              </div>
              <div className="flex items-center gap-2">
                {marksheet && (
                  <button
                    type="button"
                    onClick={handlePrintMarksheet}
                    className="px-3.5 py-1.5 rounded-lg bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    প্রিন্ট
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMarksheetOpen(false)}
                  className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {marksheetLoading ? (
              <div className="py-16 text-center">
                <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A] mx-auto mb-2" />
                <p className="text-xs font-bold text-slate-500">মার্কশিট তৈরি হচ্ছে...</p>
              </div>
            ) : marksheet ? (
              <div className="p-6 space-y-5">
                <div className="rounded-xl bg-[#f4f8f6] border border-slate-100 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-base font-black text-[#123628]">{marksheet.student.full_name}</p>
                    <p className="text-xs font-bold text-slate-500 mt-0.5">
                      শ্রেণি: {marksheet.student.class_name || "—"}
                      {marksheet.student.section_name ? ` (${marksheet.student.section_name})` : ""} • রোল:{" "}
                      {toBnNumber(marksheet.student.roll_number || "—")} • আইডি: {marksheet.student.student_code}
                    </p>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-xs font-extrabold text-[#1C7D5A]">{marksheet.exam.name}</p>
                    <p className="text-[11px] font-bold text-slate-400">
                      শিক্ষাবর্ষ: {toBnNumber(marksheet.exam.academic_year)} • {formatDateBn(marksheet.exam.start_date)}
                    </p>
                  </div>
                </div>

                <div className="overflow-x-auto rounded-xl border border-slate-100">
                  <table className="w-full text-xs">
                    <thead className="bg-[#f4f8f6] text-slate-600 font-extrabold">
                      <tr>
                        <th className="px-3.5 py-2.5 text-left">বিষয়</th>
                        <th className="px-3.5 py-2.5 text-center">পূর্ণ নম্বর</th>
                        <th className="px-3.5 py-2.5 text-center">পাস নম্বর</th>
                        <th className="px-3.5 py-2.5 text-center">প্রাপ্ত নম্বর</th>
                        <th className="px-3.5 py-2.5 text-center">গ্রেড</th>
                        <th className="px-3.5 py-2.5 text-center">পয়েন্ট</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {marksheet.subjects.map((sub) => (
                        <tr key={sub.subject_id}>
                          <td className="px-3.5 py-2.5 font-bold text-slate-800">{sub.subject_name}</td>
                          <td className="px-3.5 py-2.5 text-center font-bold text-slate-500">{toBnNumber(sub.full_marks)}</td>
                          <td className="px-3.5 py-2.5 text-center font-bold text-slate-500">{toBnNumber(sub.pass_marks)}</td>
                          <td className="px-3.5 py-2.5 text-center font-black text-slate-800">
                            {sub.marks_obtained === null ? "—" : sub.is_absent ? "AB" : toBnNumber(sub.marks_obtained)}
                          </td>
                          <td className="px-3.5 py-2.5 text-center font-black text-[#1C7D5A]">{sub.grade_label}</td>
                          <td className="px-3.5 py-2.5 text-center font-bold text-slate-600">
                            {sub.grade_point === null ? "—" : toBnNumber(sub.grade_point)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 text-center">
                    <p className="text-[10px] font-bold text-slate-500">মোট নম্বর</p>
                    <p className="text-sm font-black text-slate-800 mt-0.5">
                      {toBnNumber(marksheet.summary.totalObtained)} / {toBnNumber(marksheet.summary.totalPossible)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 text-center">
                    <p className="text-[10px] font-bold text-slate-500">শতাংশ</p>
                    <p className="text-sm font-black text-slate-800 mt-0.5">{toBnNumber(marksheet.summary.percentage)}%</p>
                  </div>
                  <div className="rounded-xl bg-[#eaf4f0] border border-[#1C7D5A]/20 p-3 text-center">
                    <p className="text-[10px] font-bold text-[#123628]">GPA</p>
                    <p className="text-sm font-black text-[#1C7D5A] mt-0.5">
                      {toBnNumber(Number(marksheet.summary.gpa).toFixed(2))} ({marksheet.summary.overallGrade})
                    </p>
                  </div>
                  <div className="rounded-xl bg-slate-50 border border-slate-100 p-3 text-center">
                    <p className="text-[10px] font-bold text-slate-500">ফলাফল</p>
                    <p
                      className={`text-sm font-black mt-0.5 ${
                        marksheet.summary.resultStatus === "passed" ? "text-emerald-700" : "text-rose-600"
                      }`}
                    >
                      {(RESULT_STATUS_META[marksheet.summary.resultStatus] || RESULT_STATUS_META.pending).label}
                    </p>
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      )}
    </div>
  );
};

export default PublishedResults;
