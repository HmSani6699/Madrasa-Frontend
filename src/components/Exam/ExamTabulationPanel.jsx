import { useState, useEffect, useCallback } from "react";
import {
  Search,
  Table,
  Loader2,
  Award,
  CheckCircle2,
  XCircle,
  TrendingUp,
  RotateCcw,
  FileText,
  Printer,
  X,
  Send,
  Lock,
} from "lucide-react";
import { toast } from "react-hot-toast";
import axiosInstance from "../../api/axiosInstance";
import ServerPagination from "../ServerPagination";
import ExportMenu from "../ExportMenu";
import {
  toBnNumber,
  useDebouncedValue,
  downloadBackendCsv,
  downloadBackendExcel,
  downloadBackendPdf,
  getAvatarTone,
  getStudentInitials,
} from "../../utils/admissionHelpers";
import { printHtmlReport } from "../../utils/reportExport";
import { RESULT_STATUS_META, getGradeBadgeTone, formatDateBn } from "./examConstants";

const ExamTabulationPanel = ({ exams = [], classes = [], refreshToken = 0, onDataChange }) => {
  const [selectedExam, setSelectedExam] = useState("");
  const [selectedClass, setSelectedClass] = useState("");
  const [selectedSection, setSelectedSection] = useState("");
  const [sectionOptions, setSectionOptions] = useState([]);
  const [readiness, setReadiness] = useState(null);
  const [publishing, setPublishing] = useState(false);

  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 350);
  const [statusFilter, setStatusFilter] = useState("");
  const [sortBy, setSortBy] = useState("merit_asc");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const [loading, setLoading] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [subjects, setSubjects] = useState([]);
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({});
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });

  // Student Marksheet Preview modal
  const [marksheetOpen, setMarksheetOpen] = useState(false);
  const [marksheetLoading, setMarksheetLoading] = useState(false);
  const [marksheet, setMarksheet] = useState(null);

  useEffect(() => {
    if (!selectedExam && exams.length > 0) {
      setSelectedExam(String(exams[0].id));
    }
  }, [exams, selectedExam]);

  useEffect(() => {
    if (!selectedClass) {
      setSectionOptions([]);
      setSelectedSection("");
      return;
    }
    let cancelled = false;
    axiosInstance
      .get("/v1/examination/options", { params: { class_id: selectedClass } })
      .then((res) => {
        if (!cancelled && res.data?.success) {
          setSectionOptions(res.data.data?.sections || []);
        }
      })
      .catch(() => {
        if (!cancelled) setSectionOptions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedClass]);

  const buildParams = useCallback(
    (extra = {}) => ({
      exam_id: selectedExam || undefined,
      class_id: selectedClass || undefined,
      section_id: selectedSection || undefined,
      search: debouncedSearch || undefined,
      status: statusFilter || undefined,
      sortBy,
      page,
      limit,
      ...extra,
    }),
    [selectedExam, selectedClass, selectedSection, debouncedSearch, statusFilter, sortBy, page, limit]
  );

  const fetchTabulation = useCallback(async () => {
    if (!selectedExam || !selectedClass) {
      setLoaded(false);
      setRows([]);
      setSubjects([]);
      return;
    }
    setLoading(true);
    try {
      const res = await axiosInstance.get("/v1/examination/tabulation", {
        params: buildParams(),
      });
      if (res.data?.success && res.data?.data) {
        const d = res.data.data;
        setSubjects(d.subjects || []);
        setRows(d.rows || []);
        setSummary(d.summary || {});
        setPagination(d.pagination || { total: 0, page, limit, totalPages: 1 });
        setLoaded(true);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "ফলাফল শিট লোড করা যায়নি");
    } finally {
      setLoading(false);
    }
  }, [selectedExam, selectedClass, buildParams, page, limit]);

  useEffect(() => {
    fetchTabulation();
  }, [fetchTabulation, refreshToken]);

  useEffect(() => {
    if (!selectedExam || !selectedClass) {
      setReadiness(null);
      return;
    }
    let cancelled = false;
    axiosInstance
      .get("/v1/examination/readiness", {
        params: {
          exam_id: selectedExam,
          class_id: selectedClass,
          section_id: selectedSection || undefined,
        },
      })
      .then((res) => {
        if (!cancelled && res.data?.success) {
          setReadiness(res.data.data || null);
        }
      })
      .catch(() => {
        if (!cancelled) setReadiness(null);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedExam, selectedClass, selectedSection, refreshToken]);

  const activeExamObj = exams.find((e) => String(e.id) === String(selectedExam));
  const isPublished = activeExamObj?.status === "published";

  const handleTogglePublish = async () => {
    if (!selectedExam) return;
    const nextStatus = isPublished ? "completed" : "published";
    if (
      !isPublished &&
      readiness &&
      !readiness.isReadyToPublish &&
      !window.confirm(
        `এখনও সব বিষয়ের নম্বর এন্ট্রি সম্পন্ন হয়নি (${toBnNumber(readiness.completedSubjects)}/${toBnNumber(readiness.totalSubjects)} বিষয় সম্পন্ন)। তবুও কি ফলাফল প্রকাশ করতে চান?`
      )
    ) {
      return;
    }
    setPublishing(true);
    try {
      const res = await axiosInstance.patch(`/v1/examination/exams/${selectedExam}/status`, {
        status: nextStatus,
      });
      if (res.data?.success) {
        toast.success(
          nextStatus === "published"
            ? "ফলাফল সফলভাবে প্রকাশিত হয়েছে! এখন শিক্ষক, অভিভাবক ও শিক্ষার্থীরা মার্কশিট দেখতে পারবেন।"
            : "ফলাফল প্রকাশ বাতিল করা হয়েছে (খসড়া মোড)"
        );
        onDataChange?.();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "ফলাফল স্ট্যাটাস পরিবর্তন করা যায়নি");
    } finally {
      setPublishing(false);
    }
  };

  useEffect(() => {
    setPage(1);
  }, [selectedExam, selectedClass, selectedSection, debouncedSearch, statusFilter, sortBy]);

  const openMarksheet = async (studentId) => {
    setMarksheetOpen(true);
    setMarksheetLoading(true);
    setMarksheet(null);
    try {
      const res = await axiosInstance.get(`/v1/examination/marksheet/${selectedExam}/${studentId}`);
      if (res.data?.success) {
        setMarksheet(res.data.data);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "মার্কশিট লোড করা যায়নি");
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
        { label: "ফলাফল", value: sum.resultStatus === "passed" ? `উত্তীর্ণ (${sum.overallGrade})` : sum.resultStatus === "failed" ? "অকৃতকার্য" : "অপেক্ষমাণ" },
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

  const handleExport = async (kind) => {
    try {
      const params = buildParams({ type: "tabulation" });
      if (kind === "csv") {
        await downloadBackendCsv("/v1/examination/export", params, "tabulation-sheet");
        toast.success("CSV ডাউনলোড হয়েছে");
      } else if (kind === "excel") {
        await downloadBackendExcel("/v1/examination/export", params, "TabulationSheet", "tabulation-sheet");
        toast.success("Excel ডাউনলোড হয়েছে");
      } else {
        await downloadBackendPdf("/v1/examination/export", params, {
          title: "ফলাফল ও মেধা তালিকা (Tabulation Sheet)",
          summaryItems: [
            { label: "মোট শিক্ষার্থী", value: toBnNumber(summary.totalStudents || 0) },
            { label: "উত্তীর্ণ", value: toBnNumber(summary.passedCount || 0) },
            { label: "অকৃতকার্য", value: toBnNumber(summary.failedCount || 0) },
            { label: "পাসের হার", value: `${toBnNumber(summary.passRate || 0)}%` },
          ],
        });
      }
    } catch {
      toast.error("এক্সপোর্ট করতে সমস্যা হয়েছে");
    }
  };

  return (
    <div className="space-y-4">
      {/* Selector Bar */}
      <div className="p-4 rounded-xl bg-[#f4f8f6] border border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-3">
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
      </div>

      {!selectedExam || !selectedClass ? (
        <div className="py-16 text-center rounded-xl border border-dashed border-slate-200 bg-slate-50/50">
          <div className="w-12 h-12 rounded-2xl bg-[#eaf4f0] text-[#1C7D5A] flex items-center justify-center mx-auto mb-3">
            <Table className="w-6 h-6" />
          </div>
          <p className="text-sm font-extrabold text-slate-700">মেধা তালিকা ও ফলাফল শিট দেখতে পরীক্ষা ও শ্রেণি নির্বাচন করুন</p>
          <p className="text-xs font-medium text-slate-500 mt-1">
            সব GPA, মোট নম্বর, পাসের হার ও মেধাক্রম সরাসরি সার্ভার থেকে হিসাব হয়ে আসবে।
          </p>
        </div>
      ) : (
        <>
          {/* Publish Control & Subject Readiness Bar */}
          <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 shadow-2xs">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-extrabold border ${
                    isPublished
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-amber-50 text-amber-700 border-amber-200"
                  }`}
                >
                  {isPublished ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
                  {isPublished ? "ফলাফল প্রকাশিত (অভিভাবক ও শিক্ষক দেখতে পারবেন)" : "খসড়া অবস্থা (এখনও প্রকাশিত হয়নি)"}
                </span>
                {readiness && (
                  <span className="text-xs font-bold text-slate-600">
                    নম্বর এন্ট্রি অগ্রগতি: {toBnNumber(readiness.overallPct)}% ({toBnNumber(readiness.completedSubjects)}/{toBnNumber(readiness.totalSubjects)} বিষয় সম্পন্ন)
                  </span>
                )}
              </div>

              {readiness?.subjects?.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {readiness.subjects.map((s) => (
                    <span
                      key={s.id}
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                        s.isComplete
                          ? "bg-[#e8f5f0] text-[#123628] border-[#1C7D5A]/20"
                          : "bg-slate-50 text-slate-600 border-slate-200"
                      }`}
                    >
                      {s.name}: {toBnNumber(s.enteredCount)}/{toBnNumber(s.totalStudents)} {s.isComplete ? "✓" : ""}
                    </span>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleTogglePublish}
              disabled={publishing}
              className={`px-5 py-2.5 rounded-[8px] text-xs font-extrabold inline-flex items-center justify-center gap-2 shrink-0 cursor-pointer transition-colors disabled:opacity-50 ${
                isPublished
                  ? "bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200"
                  : "bg-[#1C7D5A] hover:bg-[#16674a] text-white shadow-xs"
              }`}
            >
              {publishing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              {isPublished ? "প্রকাশ বাতিল করুন" : "ফলাফল প্রকাশ করুন"}
            </button>
          </div>

          {/* Summary Strip */}
          {loaded && (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 px-4 py-3 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-emerald-700">উত্তীর্ণ</p>
                  <p className="text-xl font-black text-emerald-800">{toBnNumber(summary.passedCount || 0)}</p>
                </div>
                <CheckCircle2 className="w-6 h-6 text-emerald-600/70" />
              </div>
              <div className="rounded-xl border border-rose-100 bg-rose-50/60 px-4 py-3 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-rose-700">অকৃতকার্য</p>
                  <p className="text-xl font-black text-rose-800">{toBnNumber(summary.failedCount || 0)}</p>
                </div>
                <XCircle className="w-6 h-6 text-rose-600/70" />
              </div>
              <div className="rounded-xl border border-slate-100 bg-[#f4f8f6] px-4 py-3 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-slate-600">পাসের হার</p>
                  <p className="text-xl font-black text-[#123628]">{toBnNumber(summary.passRate || 0)}%</p>
                </div>
                <TrendingUp className="w-6 h-6 text-[#1C7D5A]/70" />
              </div>
              <div className="rounded-xl border border-amber-100 bg-amber-50/60 px-4 py-3 flex items-center justify-between">
                <div>
                  <p className="text-[11px] font-bold text-amber-700">সর্বোচ্চ নম্বর / গড় GPA</p>
                  <p className="text-xl font-black text-amber-800">
                    {toBnNumber(summary.highestMarks || 0)}
                    <span className="text-xs font-bold text-amber-700 ml-1.5">
                      ({toBnNumber(Number(summary.averageGpa || 0).toFixed(2))})
                    </span>
                  </p>
                </div>
                <Award className="w-6 h-6 text-amber-600/70" />
              </div>
            </div>
          )}

          {/* Search / Filter / Export */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5 flex-1">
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
                <option value="">সব ফলাফল</option>
                <option value="passed">উত্তীর্ণ</option>
                <option value="failed">অকৃতকার্য</option>
                <option value="pending">অপেক্ষমাণ</option>
              </select>

              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
              >
                <option value="merit_asc">মেধাক্রম অনুযায়ী</option>
                <option value="roll_asc">রোল নম্বর অনুযায়ী</option>
                <option value="total_desc">মোট নম্বর (সর্বোচ্চ)</option>
                <option value="gpa_desc">GPA (সর্বোচ্চ)</option>
                <option value="name_asc">নাম (ক-হ)</option>
              </select>

              {(debouncedSearch || statusFilter || sortBy !== "merit_asc") && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    setStatusFilter("");
                    setSortBy("merit_asc");
                  }}
                  className="px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold text-slate-600 inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  রিসেট
                </button>
              )}
            </div>

            <ExportMenu
              label="এক্সপোর্ট"
              pdfLabel="প্রিন্ট / PDF"
              excelLabel="Excel (.xlsx)"
              csvLabel="CSV (.csv)"
              onExportCSV={() => handleExport("csv")}
              onExportExcel={() => handleExport("excel")}
              onExportPDF={() => handleExport("pdf")}
            />
          </div>

          {/* Tabulation Matrix Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-100">
            <table className="w-full">
              <thead className="bg-[#f4f8f6]">
                <tr className="text-[11px] font-extrabold text-slate-600 whitespace-nowrap">
                  <th className="px-3 py-3 text-center">মেধা</th>
                  <th className="px-3 py-3 text-center">রোল</th>
                  <th className="px-4 py-3 text-left">শিক্ষার্থী</th>
                  {subjects.map((sub) => (
                    <th key={sub.id} className="px-3 py-3 text-center">
                      {sub.name}
                      <span className="block text-[9px] font-bold text-slate-400">
                        ({toBnNumber(sub.full_marks)})
                      </span>
                    </th>
                  ))}
                  <th className="px-3 py-3 text-center bg-[#eaf4f0] text-[#123628]">মোট</th>
                  <th className="px-3 py-3 text-center">GPA</th>
                  <th className="px-3 py-3 text-center">গ্রেড</th>
                  <th className="px-3 py-3 text-center">ফলাফল</th>
                  <th className="px-3 py-3 text-center">মার্কশিট</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 bg-white">
                {loading ? (
                  <tr>
                    <td colSpan={subjects.length + 8} className="py-14 text-center">
                      <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A] mx-auto mb-2" />
                      <p className="text-xs font-bold text-slate-500">ফলাফল শিট প্রস্তুত হচ্ছে...</p>
                    </td>
                  </tr>
                ) : rows.length === 0 ? (
                  <tr>
                    <td colSpan={subjects.length + 8} className="py-14 text-center text-xs font-bold text-slate-500">
                      কোনো ফলাফল পাওয়া যায়নি
                    </td>
                  </tr>
                ) : (
                  rows.map((r) => {
                    const meta = RESULT_STATUS_META[r.result_status] || RESULT_STATUS_META.pending;
                    return (
                      <tr key={r.student_id} className="hover:bg-slate-50/70 transition-colors whitespace-nowrap">
                        <td className="px-3 py-3 text-center">
                          {r.merit_rank ? (
                            <span className="inline-flex min-w-7 h-7 px-1.5 rounded-full bg-[#fef6e4] text-[#b45309] border border-amber-200 items-center justify-center text-xs font-black">
                              {toBnNumber(r.merit_rank)}
                            </span>
                          ) : (
                            <span className="text-xs text-slate-400 font-bold">—</span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-center text-xs font-black text-[#1C7D5A]">
                          {r.roll_number ? toBnNumber(r.roll_number) : "—"}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            {r.photo ? (
                              <img
                                src={r.photo}
                                alt={r.student_name}
                                className="w-8 h-8 rounded-full object-cover shrink-0 border border-slate-100"
                              />
                            ) : (
                              <span
                                className={`w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-black shrink-0 ${getAvatarTone(r.student_id)}`}
                              >
                                {getStudentInitials(r.student_name)}
                              </span>
                            )}
                            <div>
                              <p className="text-sm font-bold text-slate-800">{r.student_name}</p>
                              <p className="text-[10px] font-bold text-slate-400">
                                {r.student_code}
                                {r.section_name ? ` • ${r.section_name}` : ""}
                              </p>
                            </div>
                          </div>
                        </td>
                        {subjects.map((sub) => {
                          const cell = r.subject_marks?.[sub.id];
                          if (!cell || cell.marks === null) {
                            return (
                              <td key={sub.id} className="px-3 py-3 text-center text-xs text-slate-400 font-bold">
                                —
                              </td>
                            );
                          }
                          return (
                            <td key={sub.id} className="px-3 py-3 text-center">
                              <span
                                className={`text-xs font-extrabold ${
                                  cell.is_failed ? "text-rose-600" : "text-slate-700"
                                }`}
                              >
                                {cell.is_absent ? "AB" : toBnNumber(cell.marks)}
                              </span>
                            </td>
                          );
                        })}
                        <td className="px-3 py-3 text-center bg-[#eaf4f0]/40 text-sm font-black text-[#123628]">
                          {toBnNumber(r.total_obtained)}
                        </td>
                        <td className="px-3 py-3 text-center text-xs font-black text-slate-800">
                          {toBnNumber(Number(r.gpa).toFixed(2))}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <span
                            className={`inline-flex px-2 py-0.5 rounded-full border text-[10px] font-black ${getGradeBadgeTone(r.gpa)}`}
                          >
                            {r.overall_grade}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-center">
                          <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${meta.badge}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                            {meta.label}
                          </span>
                        </td>
                        <td className="px-3 py-3 text-center">
                          <button
                            type="button"
                            onClick={() => openMarksheet(r.student_id)}
                            title="মার্কশিট দেখুন ও প্রিন্ট করুন"
                            className="p-1.5 rounded-lg bg-[#e8f5f0] hover:bg-[#d8ede4] text-[#1C7D5A] transition-colors cursor-pointer"
                          >
                            <FileText className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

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
            limitOptions={[10, 20, 50, 100]}
            itemLabel="জন শিক্ষার্থী"
          />
        </>
      )}

      {/* Student Marksheet Modal */}
      {marksheetOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-5 py-4 bg-gradient-to-r from-[#0e3f2d] to-[#176448] text-white flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold">শিক্ষার্থীর নম্বরপত্র (মার্কশিট)</h3>
                {marksheet?.exam && (
                  <p className="text-[11px] font-semibold text-white/80">
                    {marksheet.exam.name} • {toBnNumber(marksheet.exam.academic_year)}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-2">
                {marksheet && (
                  <button
                    type="button"
                    onClick={handlePrintMarksheet}
                    className="px-3.5 py-1.5 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    প্রিন্ট
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setMarksheetOpen(false)}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {marksheetLoading ? (
                <div className="py-16 text-center">
                  <Loader2 className="w-7 h-7 animate-spin text-[#1C7D5A] mx-auto" />
                </div>
              ) : marksheet ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-[#f4f8f6] border border-slate-100 grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                    <div>
                      <span className="text-slate-400 font-bold block">শিক্ষার্থীর নাম</span>
                      <span className="font-extrabold text-slate-800">{marksheet.student.full_name}</span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-bold block">শ্রেণি ও শাখা</span>
                      <span className="font-extrabold text-slate-800">
                        {marksheet.student.class_name}
                        {marksheet.student.section_name ? ` (${marksheet.student.section_name})` : ""}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-bold block">রোল / আইডি</span>
                      <span className="font-extrabold text-slate-800">
                        {toBnNumber(marksheet.student.roll_number || "—")} • {marksheet.student.student_code}
                      </span>
                    </div>
                    {marksheet.student.father_name && (
                      <div>
                        <span className="text-slate-400 font-bold block">পিতার নাম</span>
                        <span className="font-bold text-slate-700">{marksheet.student.father_name}</span>
                      </div>
                    )}
                    <div>
                      <span className="text-slate-400 font-bold block">পরীক্ষার তারিখ</span>
                      <span className="font-bold text-slate-700">
                        {formatDateBn(marksheet.exam.start_date)}
                      </span>
                    </div>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-slate-100">
                    <table className="w-full text-xs">
                      <thead className="bg-[#f4f8f6] text-[11px] font-extrabold text-slate-600">
                        <tr>
                          <th className="px-3 py-2.5 text-left">বিষয়</th>
                          <th className="px-3 py-2.5 text-center">পূর্ণ</th>
                          <th className="px-3 py-2.5 text-center">পাস</th>
                          <th className="px-3 py-2.5 text-center">প্রাপ্ত</th>
                          <th className="px-3 py-2.5 text-center">গ্রেড</th>
                          <th className="px-3 py-2.5 text-center">পয়েন্ট</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {marksheet.subjects.map((s) => (
                          <tr key={s.subject_id}>
                            <td className="px-3 py-2.5 font-bold text-slate-800">{s.subject_name}</td>
                            <td className="px-3 py-2.5 text-center text-slate-600">{toBnNumber(s.full_marks)}</td>
                            <td className="px-3 py-2.5 text-center text-slate-600">{toBnNumber(s.pass_marks)}</td>
                            <td className={`px-3 py-2.5 text-center font-black ${s.status === "failed" ? "text-rose-600" : "text-slate-800"}`}>
                              {s.marks_obtained === null ? "—" : s.is_absent ? "AB" : toBnNumber(s.marks_obtained)}
                            </td>
                            <td className="px-3 py-2.5 text-center font-extrabold">{s.grade_label}</td>
                            <td className="px-3 py-2.5 text-center font-bold">
                              {s.grade_point === null ? "—" : toBnNumber(s.grade_point)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <p className="text-[10px] font-bold text-slate-500">মোট নম্বর</p>
                      <p className="text-base font-black text-slate-900">
                        {toBnNumber(marksheet.summary.totalObtained)} / {toBnNumber(marksheet.summary.totalPossible)}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <p className="text-[10px] font-bold text-slate-500">শতাংশ</p>
                      <p className="text-base font-black text-[#1C7D5A]">{toBnNumber(marksheet.summary.percentage)}%</p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <p className="text-[10px] font-bold text-slate-500">GPA</p>
                      <p className="text-base font-black text-[#123628]">
                        {toBnNumber(Number(marksheet.summary.gpa).toFixed(2))}
                      </p>
                    </div>
                    <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
                      <p className="text-[10px] font-bold text-slate-500">ফলাফল</p>
                      <p
                        className={`text-base font-black ${
                          marksheet.summary.resultStatus === "passed"
                            ? "text-emerald-700"
                            : marksheet.summary.resultStatus === "failed"
                              ? "text-rose-600"
                              : "text-slate-500"
                        }`}
                      >
                        {marksheet.summary.resultStatus === "passed"
                          ? `উত্তীর্ণ (${marksheet.summary.overallGrade})`
                          : marksheet.summary.resultStatus === "failed"
                            ? "অকৃতকার্য"
                            : "অপেক্ষমাণ"}
                      </p>
                    </div>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ExamTabulationPanel;
