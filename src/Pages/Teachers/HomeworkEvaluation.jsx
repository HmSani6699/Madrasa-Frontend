import { useState, useEffect, useCallback, useMemo } from "react";
import {
  ClipboardCheck,
  BarChart3,
  Printer,
  Download,
  Search,
  Users,
  CheckCircle2,
  Clock,
  AlertCircle,
  Loader2,
  Save,
  BookOpen,
  Calendar,
  FileText,
  Award,
  Eye,
} from "lucide-react";
import { toast } from "react-hot-toast";
import teacherService from "../../services/teacherService";
import StudentAvatar from "../../components/StudentAvatar";
import PrintLetterhead from "../../components/PrintLetterhead";
import { TeacherHero } from "../../components/Teacher/TeacherUI";

const EVAL_STATUSES = [
  {
    value: "Submitted",
    label: "জমা দিয়েছে",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-200/30 dark:text-emerald-800 dark:border-emerald-800/60",
    barCls: "bg-emerald-500",
    dotCls: "bg-emerald-500",
  },
  {
    value: "Checked",
    label: "মূল্যায়িত",
    cls: "bg-[#e8f5f0] text-[#1C7D5A] border-[#1C7D5A]/30 dark:bg-[#1C7D5A]/20 dark:text-emerald-800 dark:border-[#1C7D5A]/40",
    barCls: "bg-[#1C7D5A]",
    dotCls: "bg-[#1C7D5A]",
  },
  {
    value: "Late",
    label: "বিলম্বে জমা",
    cls: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-800/60",
    barCls: "bg-amber-500",
    dotCls: "bg-amber-500",
  },
  {
    value: "Incomplete",
    label: "অসম্পূর্ণ",
    cls: "bg-orange-50 text-orange-700 border-orange-200 dark:bg-orange-950/30 dark:text-orange-300 dark:border-orange-800/60",
    barCls: "bg-orange-500",
    dotCls: "bg-orange-500",
  },
  {
    value: "Pending",
    label: "বাকি আছে",
    cls: "bg-white text-[#EAB33C] border-rose-200 dark:bg-white-50  dark:border-[#EAB33C]",
    barCls: "bg-rose-500",
    dotCls: "bg-rose-500",
  },
];

const STATUS_MAP = Object.fromEntries(EVAL_STATUSES.map((s) => [s.value, s]));

const csvEscape = (val) => `"${String(val ?? "").replace(/"/g, '""')}"`;

const formatDateBn = (dateVal) => {
  if (!dateVal) return "—";
  const d = new Date(dateVal);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleDateString("bn-BD");
};

const summarizeHomeworkEvaluations = (hw) => {
  if (hw?.counts && typeof hw.counts === "object") {
    const Submitted = Number(hw.counts.Submitted || 0);
    const Checked = Number(hw.counts.Checked || 0);
    const Late = Number(hw.counts.Late || 0);
    const Incomplete = Number(hw.counts.Incomplete || 0);
    const total = Number(hw.totalStudents || 0);
    const completed = Number(hw.completedCount ?? Submitted + Checked + Late);
    const pending = Number(
      hw.counts.Pending ?? Math.max(0, total - (completed + Incomplete))
    );
    const rate =
      hw.completionRate !== undefined
        ? Number(hw.completionRate)
        : total > 0
          ? Math.round((completed / total) * 100)
          : 0;
    return { Submitted, Checked, Late, Incomplete, Pending: pending, total, completed, rate };
  }

  const evals = Array.isArray(hw.evaluations) ? hw.evaluations : [];
  const counts = { Submitted: 0, Checked: 0, Late: 0, Incomplete: 0, Pending: 0 };
  evals.forEach((ev) => {
    if (counts[ev.status] !== undefined) counts[ev.status] += 1;
  });

  const total = hw.totalStudents || evals.length || 0;
  const accounted = counts.Submitted + counts.Checked + counts.Late + counts.Incomplete;
  // Students without an explicit evaluation entry are treated as Pending.
  const pending = Math.max(counts.Pending, total - accounted);
  const completed = counts.Submitted + counts.Checked + counts.Late;
  const rate = total > 0 ? Math.round((completed / total) * 100) : 0;

  return { ...counts, Pending: pending, total, completed, rate };
};

const HomeworkEvaluation = () => {
  const [activeTab, setActiveTab] = useState("student"); // 'student' | 'summary'

  const [homeworks, setHomeworks] = useState([]);
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [loading, setLoading] = useState(true);

  const [filterClass, setFilterClass] = useState("all");
  const [filterSubject, setFilterSubject] = useState("all");
  const [selectedHwId, setSelectedHwId] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  const [evalHomework, setEvalHomework] = useState(null);
  const [evalRows, setEvalRows] = useState([]);
  const [evalLoading, setEvalLoading] = useState(false);
  const [savingEval, setSavingEval] = useState(false);
  const [hasChanges, setHasChanges] = useState(false);

  const fetchMetaAndHomeworks = useCallback(async () => {
    try {
      setLoading(true);
      const hwRes = await teacherService.getHomework({
        class_id: filterClass,
        subject_id: filterSubject,
        includeMeta: true,
      });
      if (hwRes?.success) {
        setHomeworks(hwRes.data || []);
        if (hwRes.meta) {
          setClasses(hwRes.meta.classes || []);
          setSubjects(hwRes.meta.subjects || []);
        }
      }
    } catch (err) {
      console.error("Failed to load evaluation metadata:", err);
      toast.error("বাড়ির কাজের তথ্য লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  }, [filterClass, filterSubject]);

  useEffect(() => {
    fetchMetaAndHomeworks();
  }, [fetchMetaAndHomeworks]);

  // Keep selectedHwId valid whenever homeworks list changes
  useEffect(() => {
    if (homeworks.length === 0) {
      setSelectedHwId("");
      setEvalRows([]);
      setEvalHomework(null);
      return;
    }
    const stillExists = homeworks.some((hw) => hw.id === selectedHwId);
    if (!stillExists) {
      setSelectedHwId(homeworks[0].id);
    }
  }, [homeworks, selectedHwId]);

  const selectedHwMeta = useMemo(
    () => homeworks.find((hw) => hw.id === selectedHwId) || null,
    [homeworks, selectedHwId]
  );

  const fetchStudentEvaluation = useCallback(async (hwId) => {
    if (!hwId) return;
    try {
      setEvalLoading(true);
      const res = await teacherService.getHomeworkEvaluation(hwId);
      if (res?.success) {
        setEvalHomework(res.data.homework || null);
        setEvalRows(res.data.students || []);
        setHasChanges(false);
      }
    } catch (err) {
      console.error("Failed to load student evaluation:", err);
      toast.error("শিক্ষার্থীদের মূল্যায়ন তালিকা লোড করা যায়নি");
    } finally {
      setEvalLoading(false);
    }
  }, []);

  useEffect(() => {
    if (selectedHwId) {
      fetchStudentEvaluation(selectedHwId, selectedHwMeta?.class_id);
    }
  }, [selectedHwId, selectedHwMeta?.class_id, fetchStudentEvaluation]);

  const handleEvalChange = (studentId, field, value) => {
    setEvalRows((prev) =>
      prev.map((row) => (row.student_id === studentId ? { ...row, [field]: value } : row))
    );
    setHasChanges(true);
  };

  const handleBulkStatus = (status) => {
    setEvalRows((prev) => prev.map((row) => ({ ...row, status })));
    setHasChanges(true);
  };

  const handleSaveEvaluation = async () => {
    if (!selectedHwId || evalRows.length === 0) return;
    try {
      setSavingEval(true);
      const payload = evalRows.map((r) => ({
        student_id: r.student_id,
        status: r.status,
        remarks: r.remarks || "",
      }));
      const res = await teacherService.saveHomeworkEvaluation(selectedHwId, payload);
      if (res?.success) {
        toast.success(res.message || "মূল্যায়ন সংরক্ষণ করা হয়েছে");
        setHasChanges(false);
        fetchMetaAndHomeworks();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "মূল্যায়ন সংরক্ষণ ব্যর্থ হয়েছে");
    } finally {
      setSavingEval(false);
    }
  };

  // Live stats for the selected homework
  const studentStats = useMemo(() => {
    const counts = { Submitted: 0, Checked: 0, Late: 0, Incomplete: 0, Pending: 0 };
    evalRows.forEach((r) => {
      if (counts[r.status] !== undefined) counts[r.status] += 1;
    });
    const total = evalRows.length;
    const completed = counts.Submitted + counts.Checked + counts.Late;
    const pendingOrIncomplete = counts.Pending + counts.Incomplete;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { counts, total, completed, pendingOrIncomplete, completionRate };
  }, [evalRows]);

  // Filtered student rows
  const filteredEvalRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return evalRows.filter((row) => {
      if (statusFilter !== "all" && row.status !== statusFilter) return false;
      if (!q) return true;
      return (
        (row.name || "").toLowerCase().includes(q) ||
        String(row.roll || "").toLowerCase().includes(q)
      );
    });
  }, [evalRows, searchQuery, statusFilter]);

  // Summary report rows across all homeworks
  const summaryRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return homeworks
      .filter((hw) => {
        if (!q) return true;
        return (
          (hw.title || "").toLowerCase().includes(q) ||
          (hw.className || "").toLowerCase().includes(q) ||
          (hw.subjectName || "").toLowerCase().includes(q)
        );
      })
      .map((hw) => ({
        ...hw,
        stats: summarizeHomeworkEvaluations(hw),
      }));
  }, [homeworks, searchQuery]);

  const overallSummaryKPI = useMemo(() => {
    const totalHomeworks = summaryRows.length;
    let totalEntries = 0;
    let totalCompleted = 0;
    let totalChecked = 0;
    let totalPending = 0;
    summaryRows.forEach((r) => {
      totalEntries += r.stats.total;
      totalCompleted += r.stats.completed;
      totalChecked += r.stats.Checked;
      totalPending += r.stats.Pending + r.stats.Incomplete;
    });
    const avgRate = totalEntries > 0 ? Math.round((totalCompleted / totalEntries) * 100) : 0;
    return { totalHomeworks, totalCompleted, totalChecked, totalPending, avgRate };
  }, [summaryRows]);

  const handleExportCSV = () => {
    if (activeTab === "student") {
      if (!filteredEvalRows.length) {
        toast.error("ডাউনলোড করার মতো কোনো মূল্যায়ন তথ্য নেই");
        return;
      }
      const headers = ["Roll", "Student Name", "Homework", "Class", "Subject", "Status", "Remarks"];
      const csvLines = [
        headers.join(","),
        ...filteredEvalRows.map((r) =>
          [
            csvEscape(r.roll),
            csvEscape(r.name),
            csvEscape(selectedHwMeta?.title || evalHomework?.title || ""),
            csvEscape(selectedHwMeta?.className || ""),
            csvEscape(selectedHwMeta?.subjectName || ""),
            csvEscape(STATUS_MAP[r.status]?.label || r.status),
            csvEscape(r.remarks || ""),
          ].join(",")
        ),
      ];
      const blob = new Blob(["\uFEFF" + csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Homework_Evaluation_Report.csv`;
      link.click();
      URL.revokeObjectURL(url);
      return;
    }

    if (!summaryRows.length) {
      toast.error("ডাউনলোড করার মতো কোনো রিপোর্ট নেই");
      return;
    }
    const headers = [
      "Title",
      "Class",
      "Subject",
      "Due Date",
      "Total Students",
      "Submitted",
      "Checked",
      "Late",
      "Incomplete",
      "Pending",
      "Completion %",
    ];
    const csvLines = [
      headers.join(","),
      ...summaryRows.map((r) =>
        [
          csvEscape(r.title),
          csvEscape(r.className),
          csvEscape(r.subjectName),
          csvEscape(formatDateBn(r.dueDate)),
          r.stats.total,
          r.stats.Submitted,
          r.stats.Checked,
          r.stats.Late,
          r.stats.Incomplete,
          r.stats.Pending,
          `${r.stats.rate}%`,
        ].join(",")
      ),
    ];
    const blob = new Blob(["\uFEFF" + csvLines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Homework_Overall_Report.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      <TeacherHero
        eyebrow="শিক্ষক প্যানেল • বাড়ির কাজ"
        title="বাড়ির কাজ মূল্যায়ন ও রিপোর্ট"
        subtitle="শিক্ষার্থীভিত্তিক মূল্যায়ন সংরক্ষণ এবং সামগ্রিক জমার হারের রিপোর্ট"
        icon={ClipboardCheck}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex p-1 rounded-full bg-white/12 border border-white/20 backdrop-blur-xs">
              <button
                type="button"
                onClick={() => {
                  setActiveTab("student");
                  setSearchQuery("");
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === "student"
                    ? "bg-white text-[#123628] shadow-xs"
                    : "text-white/90 hover:text-white"
                }`}
              >
                <ClipboardCheck className="w-3.5 h-3.5" />
                শিক্ষার্থীভিত্তিক
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTab("summary");
                  setSearchQuery("");
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${
                  activeTab === "summary"
                    ? "bg-white text-[#123628] shadow-xs"
                    : "text-white/90 hover:text-white"
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                সামগ্রিক রিপোর্ট
              </button>
            </div>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] border border-white/20 bg-white/12 hover:bg-white/20 text-xs font-bold text-white backdrop-blur-xs cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              প্রিন্ট
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-xs font-extrabold shadow-sm cursor-pointer"
            >
              <Download className="w-4 h-4" />
              CSV ডাউনলোড
            </button>
          </div>
        }
      />

      {/* Print-only Heading */}
      <PrintLetterhead
        title={
          activeTab === "student"
            ? `বাড়ির কাজ মূল্যায়ন রিপোর্ট — ${selectedHwMeta?.title || evalHomework?.title || ""}`
            : "বাড়ির কাজ সামগ্রিক মূল্যায়ন রিপোর্ট"
        }
        subtitle={
          activeTab === "student" && selectedHwMeta
            ? `শ্রেণি: ${selectedHwMeta.className}${
                selectedHwMeta.sectionName ? ` (${selectedHwMeta.sectionName})` : ""
              } • বিষয়: ${selectedHwMeta.subjectName} • শেষ তারিখ: ${formatDateBn(
                selectedHwMeta.dueDate
              )}`
            : ""
        }
      />

      {/* Filter & Report Selector Bar */}
      <div className="bg-surface border border-border rounded-2xl p-4 sm:p-5 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 print:hidden">
        <div>
          <label className="text-xs font-semibold text-fg-muted block mb-1.5">শ্রেণি</label>
          <select
            value={filterClass}
            onChange={(e) => setFilterClass(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-xs font-semibold text-fg-main outline-none focus:border-[#1C7D5A]"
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
          <label className="text-xs font-semibold text-fg-muted block mb-1.5">বিষয়</label>
          <select
            value={filterSubject}
            onChange={(e) => setFilterSubject(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-xs font-semibold text-fg-main outline-none focus:border-[#1C7D5A]"
          >
            <option value="all">সকল বিষয়</option>
            {subjects.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        {activeTab === "student" && (
          <div>
            <label className="text-xs font-semibold text-fg-muted block mb-1.5">
              বাড়ির কাজ নির্বাচন করুন
            </label>
            <select
              value={selectedHwId}
              onChange={(e) => {
                setSelectedHwId(e.target.value);
                setStatusFilter("all");
              }}
              disabled={homeworks.length === 0}
              className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-xs font-semibold text-fg-main outline-none focus:border-[#1C7D5A] disabled:opacity-50"
            >
              {homeworks.length === 0 ? (
                <option value="">কোনো বাড়ির কাজ নেই</option>
              ) : (
                homeworks.map((hw) => (
                  <option key={hw.id} value={hw.id}>
                    {hw.title} — {hw.className} ({hw.subjectName})
                  </option>
                ))
              )}
            </select>
          </div>
        )}

        <div className={activeTab === "summary" ? "sm:col-span-2" : ""}>
          <label className="text-xs font-semibold text-fg-muted block mb-1.5">অনুসন্ধান</label>
          <div className="relative">
            <Search className="w-4 h-4 text-fg-muted absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                activeTab === "student"
                  ? "শিক্ষার্থীর নাম বা রোল..."
                  : "বাড়ির কাজের শিরোনাম, শ্রেণি বা বিষয়..."
              }
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-border bg-background text-xs font-medium text-fg-main outline-none focus:border-[#1C7D5A]"
            />
          </div>
        </div>
      </div>

      {/* Content Area */}
      {loading ? (
        <div className="bg-surface border border-border rounded-2xl py-16 flex items-center justify-center gap-2 text-fg-muted text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-[#1C7D5A]" />
          <span>তথ্য লোড হচ্ছে...</span>
        </div>
      ) : homeworks.length === 0 ? (
        <div className="bg-surface border border-border rounded-2xl py-14 text-center space-y-2">
          <BookOpen className="w-8 h-8 text-[#1C7D5A]/50 mx-auto" />
          <p className="text-sm font-bold text-fg-main">কোনো বাড়ির কাজ পাওয়া যায়নি</p>
          <p className="text-xs text-fg-muted">
            মূল্যায়ন রিপোর্ট দেখার জন্য প্রথমে বাড়ির কাজ যুক্ত করুন অথবা ফিল্টার পরিবর্তন করুন।
          </p>
        </div>
      ) : activeTab === "student" ? (
        <>
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-surface border border-border rounded-[10px] p-4 shadow-xs flex items-center justify-between">
              <div>
                <p className="text-xs text-fg-muted font-semibold">মোট শিক্ষার্থী</p>
                <p className="text-2xl font-bold text-fg-main mt-1">{studentStats.total}</p>
              </div>
              <div className="p-3 rounded-xl bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A]">
                <Users className="w-5 h-5" />
              </div>
            </div>

            <div className="bg-surface border border-border rounded-[10px] p-4 shadow-xs flex items-center justify-between">
              <div>
                <p className="text-xs text-fg-muted font-semibold">জমা দিয়েছে / সম্পন্ন</p>
                <div className="flex items-baseline gap-2 mt-1">
                  <p className="text-2xl font-bold text-emerald-600">{studentStats.completed}</p>
                  <span className="text-xs font-bold text-[#1C7D5A]">
                    ({studentStats.completionRate}%)
                  </span>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-200/30 text-emerald-600">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            </div>

            <div className="bg-surface border border-border rounded-[10px] p-4 shadow-xs flex items-center justify-between">
              <div>
                <p className="text-xs text-fg-muted font-semibold">মূল্যায়িত (Checked)</p>
                <p className="text-2xl font-bold text-[#1C7D5A] mt-1">
                  {studentStats.counts.Checked}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-200/30 text-[#ffae00]">
                <Award className="w-5 h-5" />
              </div>
            </div>

            <div className="bg-surface border border-border rounded-[10px] p-4 shadow-xs flex items-center justify-between">
              <div>
                <p className="text-xs text-fg-muted font-semibold">বাকি / অসম্পূর্ণ</p>
                <p className="text-2xl font-bold text-rose-600 mt-1">
                  {studentStats.pendingOrIncomplete}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-200/30 text-rose-600">
                <AlertCircle className="w-5 h-5" />
              </div>
            </div>
          </div>

          {/* Selected Homework Report Header & Progress Breakdown */}
          {selectedHwMeta && (
            <div className="bg-surface border border-border rounded-2xl p-4 sm:p-5 shadow-xs space-y-4">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A]">
                      {selectedHwMeta.className}
                      {selectedHwMeta.sectionName ? ` (${selectedHwMeta.sectionName})` : ""}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-background border border-border text-fg-main">
                      {selectedHwMeta.subjectName}
                    </span>
                    <span className="inline-flex items-center gap-1 text-fg-muted">
                      <Calendar className="w-3.5 h-3.5 text-rose-500" />
                      শেষ তারিখ: {formatDateBn(selectedHwMeta.dueDate)}
                    </span>
                  </div>
                  <h2 className="text-base font-bold text-fg-main">{selectedHwMeta.title}</h2>
                  {selectedHwMeta.description && (
                    <p className="text-xs text-fg-muted">{selectedHwMeta.description}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 print:hidden">
                  <button
                    type="button"
                    onClick={() => handleBulkStatus("Submitted")}
                    disabled={evalLoading || evalRows.length === 0}
                    className="px-3 py-1.5 rounded-[6px] bg-[#EAB33C] hover:bg-[#d6a02e] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    সবাই &ldquo;জমা দিয়েছে&rdquo;
                  </button>
                  <button
                    type="button"
                    onClick={() => handleBulkStatus("Checked")}
                    disabled={evalLoading || evalRows.length === 0}
                    className="px-3 py-1.5 rounded-[6px] border border-[#1C7D5A] text-[#1C7D5A] hover:bg-[#e8f5f0] text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    সবাই &ldquo;মূল্যায়িত&rdquo;
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveEvaluation}
                    disabled={savingEval || evalLoading || evalRows.length === 0}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-[6px] bg-[#1C7D5A] hover:bg-[#123628] text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                  >
                    {savingEval ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                    মূল্যায়ন সংরক্ষণ করুন
                    {hasChanges && (
                      <span className="w-2 h-2 rounded-full bg-[#EAB33C]" title="অসংরক্ষিত পরিবর্তন" />
                    )}
                  </button>
                </div>
              </div>

              {/* Status Distribution Bar + Filter Chips */}
              <div className="space-y-2.5 pt-2 border-t border-border">
                <div className="w-full h-2.5 rounded-full bg-background border border-border overflow-hidden flex">
                  {studentStats.total > 0 &&
                    EVAL_STATUSES.map((st) => {
                      const count = studentStats.counts[st.value] || 0;
                      const widthPct = (count / studentStats.total) * 100;
                      if (widthPct <= 0) return null;
                      return (
                        <div
                          key={st.value}
                          className={`${st.barCls} h-full transition-all duration-300`}
                          style={{ width: `${widthPct}%` }}
                          title={`${st.label}: ${count} জন`}
                        />
                      );
                    })}
                </div>

                <div className="flex flex-wrap items-center gap-2 print:hidden">
                  <button
                    type="button"
                    onClick={() => setStatusFilter("all")}
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${statusFilter === "all"
                      ? "bg-[#1C7D5A] text-white border-[#1C7D5A]"
                      : "bg-background text-fg-muted border-border hover:text-fg-main"
                      }`}
                  >
                    সকল ({studentStats.total})
                  </button>
                  {EVAL_STATUSES.map((st) => {
                    const count = studentStats.counts[st.value] || 0;
                    const active = statusFilter === st.value;
                    return (
                      <button
                        key={st.value}
                        type="button"
                        onClick={() => setStatusFilter(active ? "all" : st.value)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${active
                          ? "bg-[#123628] text-white border-[#123628]"
                          : `${st.cls} hover:opacity-85`
                          }`}
                      >
                        <span className={`w-2 h-2 rounded-full ${active ? "bg-white" : st.dotCls}`} />
                        {st.label} ({count})
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Student Evaluation & Report Table */}
          <div className="bg-surface border border-border rounded-[10px] shadow-xs overflow-hidden">
            {evalLoading ? (
              <div className="py-16 flex items-center justify-center gap-2 text-fg-muted text-sm">
                <Loader2 className="w-5 h-5 animate-spin text-[#1C7D5A]" />
                <span>শিক্ষার্থীদের মূল্যায়ন লোড হচ্ছে...</span>
              </div>
            ) : filteredEvalRows.length === 0 ? (
              <div className="py-14 text-center text-xs text-fg-muted">
                নির্বাচিত শ্রেণি বা ফিল্টারে কোনো শিক্ষার্থী পাওয়া যায়নি।
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#e8f5f0]/60 dark:bg-[#123628]/40 text-xs font-bold text-fg-muted border-b border-border">
                    <tr>
                      <th className="px-4 py-3 text-left w-20">রোল</th>
                      <th className="px-4 py-3 text-left">শিক্ষার্থী</th>
                      <th className="px-4 py-3 text-left w-52">মূল্যায়নের অবস্থা</th>
                      <th className="px-4 py-3 text-left">মন্তব্য</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredEvalRows.map((row) => {
                      const statusMeta = STATUS_MAP[row.status] || STATUS_MAP.Pending;
                      return (
                        <tr key={row.student_id} className="hover:bg-background/60 transition-colors">
                          <td className="px-4 py-3 font-mono text-xs font-bold text-fg-muted">
                            #{row.roll}
                          </td>
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3 min-w-0">
                              <StudentAvatar src={row.photo} name={row.name} />
                              <span className="text-xs sm:text-sm font-bold text-fg-main truncate">
                                {row.name}
                              </span>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <select
                              value={row.status}
                              onChange={(e) =>
                                handleEvalChange(row.student_id, "status", e.target.value)
                              }
                              className={`w-full px-3 py-1.5 rounded-[8px] border text-xs font-bold outline-none cursor-pointer print:hidden ${statusMeta.cls}`}
                            >
                              {EVAL_STATUSES.map((st) => (
                                <option key={st.value} value={st.value}>
                                  {st.label}
                                </option>
                              ))}
                            </select>
                            <span
                              className={`hidden print:inline-block px-2.5 py-0.5 rounded-full border text-xs font-bold ${statusMeta.cls}`}
                            >
                              {statusMeta.label}
                            </span>
                          </td>
                          <td className="px-4 py-3">
                            <input
                              type="text"
                              value={row.remarks}
                              onChange={(e) =>
                                handleEvalChange(row.student_id, "remarks", e.target.value)
                              }
                              placeholder="মন্তব্য লিখুন (ঐচ্ছিক)..."
                              className="w-full px-3 py-1.5 rounded-lg border border-border bg-background text-xs text-fg-main outline-none focus:border-[#1C7D5A] print:border-none print:bg-transparent print:px-0"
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
        </>
      ) : (
        <>
          {/* Overall Summary Report KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            <div className="bg-surface border border-border rounded-[10px] p-4 shadow-xs flex items-center justify-between">
              <div>
                <p className="text-xs text-fg-muted font-semibold">মোট বাড়ির কাজ</p>
                <p className="text-2xl font-bold text-fg-main mt-1">
                  {overallSummaryKPI.totalHomeworks}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A]">
                <BookOpen className="w-5 h-5" />
              </div>
            </div>

            <div className="bg-surface border border-border rounded-[10px] p-4 shadow-xs flex items-center justify-between">
              <div>
                <p className="text-xs text-fg-muted font-semibold">গড় জমার হার</p>
                <p className="text-2xl font-bold text-[#1C7D5A] mt-1">
                  {overallSummaryKPI.avgRate}%
                </p>
              </div>
              <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-200/30 text-emerald-600">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            </div>

            <div className="bg-surface border border-border rounded-[10px] p-4 shadow-xs flex items-center justify-between">
              <div>
                <p className="text-xs text-fg-muted font-semibold">মোট মূল্যায়িত</p>
                <p className="text-2xl font-bold text-emerald-600 mt-1">
                  {overallSummaryKPI.totalChecked}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-[#EAB33C]">
                <Award className="w-5 h-5" />
              </div>
            </div>

            <div className="bg-surface border border-border rounded-[10px] p-4 shadow-xs flex items-center justify-between">
              <div>
                <p className="text-xs text-fg-muted font-semibold">মোট বাকি / অসম্পূর্ণ</p>
                <p className="text-2xl font-bold text-rose-600 mt-1">
                  {overallSummaryKPI.totalPending}
                </p>
              </div>
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 text-rose-600">
                <Clock className="w-5 h-5" />
              </div>
            </div>
          </div>

          {/* Overall Homework Report Table */}
          <div className="bg-surface border border-border rounded-[10px] shadow-xs overflow-hidden">
            {summaryRows.length === 0 ? (
              <div className="py-14 text-center text-xs text-fg-muted">
                ফিল্টার অনুযায়ী কোনো রিপোর্ট পাওয়া যায়নি।
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-[#e8f5f0]/60 dark:bg-[#123628]/40 text-xs font-bold text-fg-muted border-b border-border">
                    <tr>
                      <th className="px-4 py-3 text-left">বাড়ির কাজ</th>
                      <th className="px-4 py-3 text-left">শ্রেণি ও বিষয়</th>
                      <th className="px-4 py-3 text-center">শেষ তারিখ</th>
                      <th className="px-4 py-3 text-center">মোট</th>
                      <th className="px-4 py-3 text-center">জমা</th>
                      <th className="px-4 py-3 text-center">মূল্যায়িত</th>
                      <th className="px-4 py-3 text-center">বিলম্বে</th>
                      <th className="px-4 py-3 text-center">অসম্পূর্ণ</th>
                      <th className="px-4 py-3 text-center">বাকি</th>
                      <th className="px-4 py-3 text-center">জমার হার</th>
                      <th className="px-4 py-3 text-right print:hidden">অ্যাকশন</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {summaryRows.map((hw) => {
                      const s = hw.stats;
                      return (
                        <tr key={hw.id} className="hover:bg-background/60 transition-colors">
                          <td className="px-4 py-3 font-bold text-fg-main">{hw.title}</td>
                          <td className="px-4 py-3">
                            <p className="text-xs font-bold text-fg-main">
                              {hw.className}
                              {hw.sectionName ? ` (${hw.sectionName})` : ""}
                            </p>
                            <p className="text-[11px] text-[#1C7D5A] font-semibold">
                              {hw.subjectName}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-center text-xs text-fg-muted">
                            {formatDateBn(hw.dueDate)}
                          </td>
                          <td className="px-4 py-3 text-center font-bold text-fg-main">
                            {s.total}
                          </td>
                          <td className="px-4 py-3 text-center font-bold text-emerald-600">
                            {s.Submitted}
                          </td>
                          <td className="px-4 py-3 text-center font-bold text-[#1C7D5A]">
                            {s.Checked}
                          </td>
                          <td className="px-4 py-3 text-center font-bold text-amber-600">
                            {s.Late}
                          </td>
                          <td className="px-4 py-3 text-center font-bold text-orange-600">
                            {s.Incomplete}
                          </td>
                          <td className="px-4 py-3 text-center font-bold text-rose-600">
                            {s.Pending}
                          </td>
                          <td className="px-4 py-3 text-center">
                            <div className="flex flex-col items-center gap-1">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${s.rate >= 80
                                  ? "bg-emerald-50 text-emerald-700"
                                  : s.rate >= 50
                                    ? "bg-amber-50 text-amber-700"
                                    : "bg-rose-50 text-rose-700"
                                  }`}
                              >
                                {s.rate}%
                              </span>
                              <div className="w-16 h-1.5 rounded-full bg-border overflow-hidden">
                                <div
                                  className="h-full bg-[#1C7D5A] rounded-full"
                                  style={{ width: `${s.rate}%` }}
                                />
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-right print:hidden">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedHwId(hw.id);
                                setStatusFilter("all");
                                setSearchQuery("");
                                setActiveTab("student");
                              }}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 hover:bg-[#1C7D5A] text-[#1C7D5A] hover:text-white text-xs font-bold transition-colors cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              বিস্তারিত
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};

export default HomeworkEvaluation;
