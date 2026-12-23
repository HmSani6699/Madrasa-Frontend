import { Component, Suspense, lazy, useCallback, useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import {
  FileBarChart,
  Search,
  X,
  LayoutGrid,
  Wallet,
  GraduationCap,
  CalendarCheck,
  BookOpen,
  UtensilsCrossed,
  Receipt,
  AlertCircle,
  TrendingUp,
  Landmark,
  Banknote,
  HeartHandshake,
  Bus,
  UserPlus,
  UserCheck,
  Users,
  ClipboardCheck,
  Trophy,
  BookMarked,
  Clock,
  ArrowLeft,
  ArrowUpRight,
  ExternalLink,
  RefreshCw,
  History,
  FileSpreadsheet,
  Sparkles,
  RotateCcw,
} from "lucide-react";
import { toast } from "react-hot-toast";
import axiosInstance from "../../api/axiosInstance";
import portalService from "../../services/portalService";
import { useExamBootstrap } from "../../components/Exam/ExamSubPageShell";
import { formatBDT, formatBnNumber } from "../../components/mohtamimDashboard/formatters";

// Lazy-loaded real API-backed report modules (fast initial load, zero bloat)
const FreeCollectionReport = lazy(() => import("../Accounting/FreeCollectionReport"));
const DueFeesReport = lazy(() => import("../Accounting/DueFeesReport"));
const IncomeExpenseReport = lazy(() => import("../Accounting/IncomeExpenseReport"));
const AccountLedgerReport = lazy(() => import("../Accounting/AccountLedgerReport"));
const SalaryReport = lazy(() => import("../Accounting/SalaryReport"));
const DonationReport = lazy(() => import("../Accounting/DonationReport"));
const BoardingTransportReport = lazy(() => import("../Accounting/BoardingTransportReport"));
const AdmissionReports = lazy(() => import("./AdmissionReports"));
const StudentAcademicReport = lazy(() => import("./AcademicReports/StudentAcademicReport"));
const StudentAttendanceReport = lazy(() => import("./StudentAttendanceReport"));
const StaffAttendanceReport = lazy(() => import("./StaffAttendanceReport"));
const ExamAttendanceReport = lazy(() => import("./ExamAttendanceReport"));
const ClassRoutineReport = lazy(() => import("./AcademicReports/ClassRoutineReport"));
const HifzMonthlyReportPage = lazy(() => import("./Hifz/HifzMonthlyReportPage"));
const BoardingReportsPage = lazy(() => import("./Boarding/BoardingReportsPage"));
const ExamTabulationPanel = lazy(() => import("../../components/Exam/ExamTabulationPanel"));
const HomeworkReportsPanel = lazy(() => import("../../components/Homework/HomeworkReportsPanel"));

const RECENT_STORAGE_KEY = "madrasasheba_recent_reports_v1";

// Lightweight wrapper to bootstrap Exam Tabulation Panel inside Reports Center
const EmbeddedExamTabulation = () => {
  const { exams, classes, loading, refreshing, refetch } = useExamBootstrap();
  const [refreshToken, setRefreshToken] = useState(0);

  if (loading && exams.length === 0) {
    return <ReportLoadingSkeleton />;
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => {
            refetch(true);
            setRefreshToken((prev) => prev + 1);
          }}
          disabled={refreshing}
          className="px-3.5 py-2 rounded-[8px] bg-[#e8f5f0] hover:bg-[#d8ede4] border border-[#1C7D5A]/25 text-[#123628] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-[#1C7D5A] ${refreshing ? "animate-spin" : ""}`} />
          রিফ্রেশ
        </button>
      </div>
      <ExamTabulationPanel exams={exams} classes={classes} refreshToken={refreshToken} />
    </div>
  );
};

// Lightweight wrapper to bootstrap Homework Reports Panel inside Reports Center
const EmbeddedHomeworkReports = () => {
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshToken, setRefreshToken] = useState(0);

  const loadBootstrap = useCallback(async (isRefresh = false) => {
    try {
      if (!isRefresh) setLoading(true);
      const res = await axiosInstance.get("/v1/homework/bootstrap");
      if (res.data?.success && res.data?.data) {
        setClasses(res.data.data.classes || []);
        setSubjects(res.data.data.subjects || []);
        setTeachers(res.data.data.teachers || []);
      }
    } catch {
      toast.error("বাড়ির কাজের প্রাথমিক তথ্য লোড করা যায়নি");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBootstrap(false);
  }, [loadBootstrap]);

  if (loading && classes.length === 0) {
    return <ReportLoadingSkeleton />;
  }

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => {
            loadBootstrap(true);
            setRefreshToken((prev) => prev + 1);
          }}
          className="px-3.5 py-2 rounded-[8px] bg-[#e8f5f0] hover:bg-[#d8ede4] border border-[#1C7D5A]/25 text-[#123628] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5 text-[#1C7D5A]" />
          রিফ্রেশ
        </button>
      </div>
      <HomeworkReportsPanel
        classes={classes}
        subjects={subjects}
        teachers={teachers}
        refreshToken={refreshToken}
      />
    </div>
  );
};

const REPORT_CATEGORIES = [
  {
    key: "finance",
    label: "আর্থিক ও হিসাব",
    shortLabel: "আর্থিক",
    description: "ফি আদায়, বকেয়া, আয়-ব্যয়, অ্যাকাউন্ট লেজার, বেতন ও অনুদান রিপোর্ট",
    icon: Wallet,
    tone: "bg-[#e8f5f0] text-[#1C7D5A] border-[#1C7D5A]/20",
  },
  {
    key: "students",
    label: "শিক্ষার্থী ও ভর্তি",
    shortLabel: "শিক্ষার্থী",
    description: "ভর্তি তালিকা, শিক্ষার্থী তথ্য ও একাডেমিক অগ্রগতি রিপোর্ট",
    icon: GraduationCap,
    tone: "bg-[#fef6e4] text-[#b47b12] border-[#EAB33C]/30",
  },
  {
    key: "attendance",
    label: "হাজিরা",
    shortLabel: "হাজিরা",
    description: "মাসিক ছাত্র, শিক্ষক-স্টাফ ও পরীক্ষার হল হাজিরা রিপোর্ট",
    icon: CalendarCheck,
    tone: "bg-emerald-50 text-emerald-700 border-emerald-200/70",
  },
  {
    key: "academic",
    label: "একাডেমিক ও পরীক্ষা",
    shortLabel: "একাডেমিক",
    description: "ফলাফল ও মেধা তালিকা, হিফজ মাসিক খাতা, বাড়ির কাজ ও রুটিন",
    icon: BookOpen,
    tone: "bg-blue-50 text-blue-700 border-blue-200/70",
  },
  {
    key: "boarding",
    label: "বোর্ডিং",
    shortLabel: "বোর্ডিং",
    description: "দৈনিক কিচেন সামারি স্লিপ ও মাসিক বোর্ডিং খরচ-বিল রিপোর্ট",
    icon: UtensilsCrossed,
    tone: "bg-amber-50 text-amber-700 border-amber-200/70",
  },
];

const REPORT_CATALOG = [
  // Finance & Accounting (7)
  {
    key: "fee_collection",
    category: "finance",
    title: "ফি আদায় রিপোর্ট",
    shortTitle: "ফি আদায়",
    keywords: "fee collection receipt আদায় ফি রসিদ পেমেন্ট",
    icon: Receipt,
    directPath: "/admin/accounting/report/free-collection",
    badges: ["PDF", "CSV"],
    render: () => <FreeCollectionReport />,
  },
  {
    key: "due_fees",
    category: "finance",
    title: "বকেয়া ফি রিপোর্ট",
    shortTitle: "বকেয়া ফি",
    keywords: "due pending বকেয়া বাকি পাওনা arrears",
    icon: AlertCircle,
    directPath: "/admin/accounting/report/due-fees",
    badges: ["PDF", "CSV"],
    render: () => <DueFeesReport />,
  },
  {
    key: "income_expense",
    category: "finance",
    title: "আয়-ব্যয় রিপোর্ট",
    shortTitle: "আয়-ব্যয়",
    description: "তারিখ ও খাতভিত্তিক সকল আয়, ব্যয় এবং নিট ব্যালেন্সের হিসাব বিবরণী",
    keywords: "income expense ledger আয় ব্যয় খরচ লাভ",
    icon: TrendingUp,
    directPath: "/admin/accounting/report/income-expense",
    badges: ["PDF", "CSV"],
    render: () => <IncomeExpenseReport />,
  },
  {
    key: "accounts_ledger",
    category: "finance",
    title: "অ্যাকাউন্টস লেজার",
    shortTitle: "লেজার",
    description: "ক্যাশ, ব্যাংক ও মোবাইল ব্যাংকিং অ্যাকাউন্টের লেনদেন ও বর্তমান ব্যালেন্স",
    keywords: "accounts bank cash ledger ক্যাশ ব্যাংক ব্যালেন্স লেজার",
    icon: Landmark,
    directPath: "/admin/accounting/report/accounts",
    badges: ["PDF", "CSV"],
    render: () => <AccountLedgerReport />,
  },
  {
    key: "salary",
    category: "finance",
    title: "বেতন ও পেরোল রিপোর্ট",
    shortTitle: "বেতন",
    description: "শিক্ষক ও স্টাফদের মাসিক বেতন, বোনাস, কর্তন ও পরিশোধ বিবরণী",
    keywords: "salary payroll বেতন পেরোল শিক্ষক স্টাফ",
    icon: Banknote,
    directPath: "/admin/accounting/report/salary",
    badges: ["PDF", "CSV"],
    render: () => <SalaryReport />,
  },
  {
    key: "donation",
    category: "finance",
    title: "অনুদান রিপোর্ট",
    shortTitle: "অনুদান",
    description: "দাতাভিত্তিক যাকাত, সদকা, লিল্লাহ ও সাধারণ অনুদানের বিস্তারিত রিপোর্ট",
    keywords: "donation zakat sadaqah অনুদান দান যাকাত লিল্লাহ",
    icon: HeartHandshake,
    directPath: "/admin/accounting/report/donation",
    badges: ["PDF", "CSV"],
    render: () => <DonationReport />,
  },
  {
    key: "boarding_transport",
    category: "finance",
    title: "বোর্ডিং ও ট্রান্সপোর্ট ফি",
    shortTitle: "বোর্ডিং/গাড়ি ফি",
    description: "বোর্ডিং বিল, বাজার খরচ, পরিবহন বিল ও গাড়ির খরচের আর্থিক সারসংক্ষেপ",
    keywords: "boarding transport vehicle fee bill বোর্ডিং ট্রান্সপোর্ট পরিবহন বিল",
    icon: Bus,
    directPath: "/admin/accounting/report/boarding-transport",
    badges: ["PDF", "CSV"],
    render: () => <BoardingTransportReport />,
  },

  // Students & Admission (2)
  {
    key: "admission",
    category: "students",
    title: "ভর্তি রিপোর্ট",
    shortTitle: "ভর্তি",
    description: "শ্রেণি, শিক্ষাবর্ষ, লিঙ্গ ও তারিখ অনুযায়ী ভর্তি হওয়া শিক্ষার্থীর পূর্ণাঙ্গ তালিকা",
    keywords: "admission student ভর্তি নতুন ছাত্র তালিকা",
    icon: UserPlus,
    directPath: "/admin/admission/report",
    badges: ["PDF", "Excel"],
    render: () => <AdmissionReports />,
  },
  {
    key: "student_academic",
    category: "students",
    title: "শিক্ষার্থীর একাডেমিক রিপোর্ট",
    shortTitle: "একাডেমিক কার্ড",
    description: "একক শিক্ষার্থী অথবা শ্রেণিভিত্তিক বিষয়ওয়ারী নম্বর ও মূল্যায়ন রিপোর্ট",
    keywords: "student academic report card marks ছাত্র মূল্যায়ন নম্বর",
    icon: GraduationCap,
    directPath: "/admin/academic/reports/student",
    badges: ["Print"],
    render: () => <StudentAcademicReport />,
  },

  // Attendance (3)
  {
    key: "student_attendance",
    category: "attendance",
    title: "ছাত্র হাজিরা রিপোর্ট",
    shortTitle: "ছাত্র হাজিরা",
    description: "মাসিক শ্রেণি ও সেকশনভিত্তিক ছাত্রদের উপস্থিতি, অনুপস্থিতি ও শতাংশ লেজার",
    keywords: "student attendance হাজিরা উপস্থিতি অনুপস্থিতি ছাত্র",
    icon: UserCheck,
    directPath: "/admin/attendance/report/student",
    badges: ["A4 Print", "CSV"],
    render: () => <StudentAttendanceReport />,
  },
  {
    key: "staff_attendance",
    category: "attendance",
    title: "স্টাফ হাজিরা রিপোর্ট",
    shortTitle: "স্টাফ হাজিরা",
    description: "বিভাগভিত্তিক শিক্ষক ও কর্মচারীদের মাসিক হাজিরা এবং ছুটি-দেরির হিসাব",
    keywords: "staff teacher attendance শিক্ষক স্টাফ হাজিরা",
    icon: Users,
    directPath: "/admin/attendance/report/staff",
    badges: ["A4 Print", "CSV"],
    render: () => <StaffAttendanceReport />,
  },
  {
    key: "exam_attendance",
    category: "attendance",
    title: "পরীক্ষা হাজিরা রিপোর্ট",
    shortTitle: "পরীক্ষা হাজিরা",
    description: "পরীক্ষার হল ও রোলভিত্তিক পরীক্ষার্থীদের উপস্থিতি-অনুপস্থিতির তালিকা",
    keywords: "exam attendance hall পরীক্ষা হাজিরা হল রোল",
    icon: ClipboardCheck,
    directPath: "/admin/attendance/report/exam",
    badges: ["A4 Print", "CSV"],
    render: () => <ExamAttendanceReport />,
  },

  // Academic & Exam (4)
  {
    key: "exam_tabulation",
    category: "academic",
    title: "ফলাফল ও মেধা তালিকা",
    shortTitle: "ট্যাবুলেশন",
    description: "ট্যাবুলেশন শিট, GPA, পাসের হার, মেধাক্রম ও একক মার্কশিট প্রিন্ট",
    keywords: "exam result tabulation merit gpa মার্কশিট ফলাফল মেধা তালিকা",
    icon: Trophy,
    directPath: "/admin/exam/tabulation",
    badges: ["Marksheet", "Print"],
    render: () => <EmbeddedExamTabulation />,
  },
  {
    key: "hifz_monthly",
    category: "academic",
    title: "হিফজ মাসিক রিপোর্ট",
    shortTitle: "হিফজ খাতা",
    description: "মাসভিত্তিক উপস্থিতি, সবক, সাত-সবক, আমুখতা ও ভুল-লোকমার প্রিন্টেবল খাতা",
    keywords: "hifz sabak monthly khata হিফজ সবক লোকমা খাতা",
    icon: BookMarked,
    directPath: "/admin/hifz/monthly-report",
    badges: ["Khata Print", "CSV"],
    render: () => <HifzMonthlyReportPage basePath="/admin/hifz" embedded />,
  },
  {
    key: "homework",
    category: "academic",
    title: "বাড়ির কাজ রিপোর্ট",
    shortTitle: "বাড়ির কাজ",
    description: "বিষয় ও শিক্ষার্থীভিত্তিক বাড়ির কাজ প্রদান এবং মূল্যায়ন অগ্রগতি রিপোর্ট",
    keywords: "homework evaluation বাড়ির কাজ মূল্যায়ন",
    icon: BookOpen,
    directPath: "/admin/homework?tab=reports",
    badges: ["Excel", "CSV", "Print"],
    render: () => <EmbeddedHomeworkReports />,
  },
  {
    key: "class_routine",
    category: "academic",
    title: "ক্লাস রুটিন রিপোর্ট",
    shortTitle: "ক্লাস রুটিন",
    description: "শ্রেণি ও সেকশনভিত্তিক সাপ্তাহিক পিরিয়ড রুটিন প্রদর্শন ও প্রিন্ট",
    keywords: "class routine schedule ক্লাস রুটিন সময়সূচি",
    icon: Clock,
    directPath: "/admin/academic/reports/routine",
    badges: ["Print"],
    render: () => <ClassRoutineReport />,
  },

  // Boarding (1)
  {
    key: "boarding",
    category: "boarding",
    title: "বোর্ডিং ও কিচেন রিপোর্ট",
    shortTitle: "কিচেন স্লিপ",
    description: "দৈনিক খাবারের কিচেন সামারি স্লিপ ও মাসিক মিল-খরচ এবং বিলের সারসংক্ষেপ",
    keywords: "boarding kitchen meal slip bazar বোর্ডিং কিচেন খাবার বাজার",
    icon: UtensilsCrossed,
    directPath: "/admin/boarding/reports",
    badges: ["Print"],
    render: () => <BoardingReportsPage embedded />,
  },
];

const CATEGORY_MAP = Object.fromEntries(REPORT_CATEGORIES.map((c) => [c.key, c]));
const REPORT_MAP = Object.fromEntries(REPORT_CATALOG.map((r) => [r.key, r]));

const readRecentKeys = () => {
  try {
    const raw = localStorage.getItem(RECENT_STORAGE_KEY);
    const parsed = JSON.parse(raw || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((k) => Boolean(REPORT_MAP[k])).slice(0, 4);
  } catch {
    return [];
  }
};

const writeRecentKey = (key) => {
  try {
    const prev = readRecentKeys().filter((k) => k !== key);
    localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify([key, ...prev].slice(0, 4)));
  } catch {
    // ignore storage errors
  }
};

const ReportLoadingSkeleton = () => (
  <div className="bg-surface border border-border rounded-2xl p-6 space-y-4 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
    <div className="flex items-center justify-between gap-4">
      <div className="h-6 w-52 bg-slate-100 dark:bg-slate-800 rounded-lg animate-pulse" />
      <div className="flex gap-2">
        <div className="h-9 w-24 bg-slate-100 dark:bg-slate-800 rounded-[8px] animate-pulse" />
        <div className="h-9 w-24 bg-slate-100 dark:bg-slate-800 rounded-[8px] animate-pulse" />
      </div>
    </div>
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
      {[1, 2, 3, 4].map((i) => (
        <div key={i} className="h-20 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
      ))}
    </div>
    <div className="h-64 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
  </div>
);

class ReportErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      message: error?.message || "রিপোর্টটি লোড করার সময় একটি সমস্যা হয়েছে।",
    };
  }

  componentDidCatch(error) {
    console.error("Report viewer error:", error);
  }

  componentDidUpdate(prevProps) {
    if (prevProps.resetKey !== this.props.resetKey && this.state.hasError) {
      this.setState({ hasError: false, message: "" });
    }
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="bg-surface border border-rose-200 dark:border-rose-900/50 rounded-2xl p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 flex items-center justify-center mx-auto">
            <AlertCircle className="w-6 h-6" />
          </div>
          <h3 className="text-base font-extrabold text-slate-900 dark:text-fg-main">
            রিপোর্ট লোড করা যায়নি
          </h3>
          <p className="text-xs text-slate-500 max-w-md mx-auto">{this.state.message}</p>
          <div className="flex items-center justify-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: "" })}
              className="px-4 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              আবার চেষ্টা করুন
            </button>
            <button
              type="button"
              onClick={this.props.onBackToOverview}
              className="px-4 py-2 rounded-[8px] bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
            >
              সব রিপোর্ট দেখুন
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const ReportsCenterPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchQuery, setSearchQuery] = useState("");
  const [recentKeys, setRecentKeys] = useState(() => readRecentKeys());
  const [snapshot, setSnapshot] = useState(null);
  const [snapshotLoading, setSnapshotLoading] = useState(true);

  const paramReport = searchParams.get("report") || "";
  const paramCategory = searchParams.get("category") || "all";

  // Resolve valid active report & category from URL params
  const activeReport = REPORT_MAP[paramReport] || null;
  const activeCategoryKey = activeReport
    ? activeReport.category
    : CATEGORY_MAP[paramCategory]
      ? paramCategory
      : "all";

  const isOverview = !activeReport;

  // Record recently opened report for quick UX access
  useEffect(() => {
    if (!activeReport) return;
    writeRecentKey(activeReport.key);
    setRecentKeys(readRecentKeys());
  }, [activeReport]);

  // Load lightweight real KPI snapshot from backend API (no fake/hardcoded numbers)
  useEffect(() => {
    const controller = new AbortController();
    const fetchSnapshot = async () => {
      try {
        setSnapshotLoading(true);
        const res = await portalService.getMohtamimDashboard({}, { signal: controller.signal });
        if (!controller.signal.aborted && res?.success && res?.data) {
          setSnapshot(res.data);
        }
      } catch {
        // Non-critical snapshot: silently ignore so reports remain usable
      } finally {
        if (!controller.signal.aborted) setSnapshotLoading(false);
      }
    };
    fetchSnapshot();
    return () => controller.abort();
  }, []);

  const openOverview = useCallback(() => {
    setSearchParams({}, { replace: true });
  }, [setSearchParams]);

  const selectCategory = useCallback(
    (categoryKey) => {
      if (categoryKey === "all") {
        setSearchParams({}, { replace: true });
        return;
      }
      const firstInCategory = REPORT_CATALOG.find((r) => r.category === categoryKey);
      if (firstInCategory) {
        setSearchParams({ category: categoryKey, report: firstInCategory.key }, { replace: true });
      } else {
        setSearchParams({ category: categoryKey }, { replace: true });
      }
    },
    [setSearchParams]
  );

  const openReport = useCallback(
    (reportKey) => {
      const target = REPORT_MAP[reportKey];
      if (!target) return;
      setSearchParams({ category: target.category, report: target.key }, { replace: true });
    },
    [setSearchParams]
  );

  const categoryCounts = useMemo(() => {
    const counts = { all: REPORT_CATALOG.length };
    for (const c of REPORT_CATEGORIES) counts[c.key] = 0;
    for (const r of REPORT_CATALOG) counts[r.category] = (counts[r.category] || 0) + 1;
    return counts;
  }, []);

  const normalizedQuery = searchQuery.trim().toLowerCase();

  const filteredOverviewGroups = useMemo(() => {
    const matches = (r) => {
      if (!normalizedQuery) return true;
      const haystack = `${r.title} ${r.shortTitle} ${r.description} ${r.keywords} ${CATEGORY_MAP[r.category]?.label || ""}`.toLowerCase();
      return haystack.includes(normalizedQuery);
    };

    return REPORT_CATEGORIES.map((cat) => ({
      ...cat,
      reports: REPORT_CATALOG.filter((r) => r.category === cat.key && matches(r)),
    })).filter((g) => g.reports.length > 0);
  }, [normalizedQuery]);

  const categoryReports = useMemo(
    () =>
      activeCategoryKey === "all"
        ? []
        : REPORT_CATALOG.filter((r) => r.category === activeCategoryKey),
    [activeCategoryKey]
  );

  const recentReports = useMemo(
    () => recentKeys.map((k) => REPORT_MAP[k]).filter(Boolean),
    [recentKeys]
  );

  const totalMatches = filteredOverviewGroups.reduce((sum, g) => sum + g.reports.length, 0);

  const activeCategoryMeta = CATEGORY_MAP[activeCategoryKey] || null;
  const ActiveReportIcon = activeReport?.icon || FileBarChart;

  const kpiItems = [
    {
      label: "মোট রিপোর্ট মডিউল",
      value: `${formatBnNumber(REPORT_CATALOG.length)}টি`,
      icon: FileSpreadsheet,
      iconCls: "bg-white/15 text-[#F2B83B]",
    },
    {
      label: "মোট শিক্ষার্থী",
      value: snapshotLoading ? "..." : `${formatBnNumber(snapshot?.academic?.kpis?.totalStudents ?? 0)} জন`,
      icon: GraduationCap,
      iconCls: "bg-white/15 text-emerald-200",
    },
    {
      label: "চলতি মাসের আয়",
      value: snapshotLoading ? "..." : formatBDT(snapshot?.financial?.kpis?.thisMonthIncome ?? 0),
      icon: TrendingUp,
      iconCls: "bg-white/15 text-[#F2B83B]",
    },
    {
      label: "মোট বকেয়া পাওনা",
      value: snapshotLoading ? "..." : formatBDT(snapshot?.financial?.kpis?.totalDue ?? 0),
      icon: AlertCircle,
      iconCls: "bg-white/15 text-amber-200",
    },
  ];

  return (
    <div className="space-y-5 pb-10 animate-in fade-in duration-300">
      {/* Compact Executive Hero Header (madrasa-theme) */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0e3f2d] via-[#176448] to-[#3a8d6b] px-5 py-5 sm:px-7 sm:py-6 shadow-[0_14px_30px_-14px_rgba(18,54,40,0.42)]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <div className="absolute -top-14 -right-10 w-56 h-56 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-16 left-1/3 w-64 h-64 rounded-full bg-[#F2B83B]/15 blur-3xl" />
        </div>

        <div className="relative z-10 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/15 text-[11px] font-bold text-white/95 backdrop-blur-xs">
                <Sparkles className="w-3.5 h-3.5 text-[#F2B83B]" />
                সকল রিপোর্ট এক পেজে • লাইভ ব্যাকএন্ড ডাটা
              </div>

              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-white/14 border border-white/20 flex items-center justify-center shrink-0">
                  <FileBarChart className="w-6 h-6 text-[#F2B83B]" />
                </div>
                <div>
                  <h1 className="text-2xl sm:text-[28px] font-extrabold text-white tracking-tight leading-tight">
                    সমন্বিত রিপোর্ট সেন্টার
                  </h1>
                  <p className="text-xs sm:text-sm font-medium text-white/85 mt-0.5">
                    আর্থিক হিসাব, ভর্তি, হাজিরা, পরীক্ষা, হিফজ, বাড়ির কাজ ও বোর্ডিংয়ের সব রিপোর্ট এক জায়গা থেকে দেখুন, প্রিন্ট ও এক্সপোর্ট করুন।
                  </p>
                </div>
              </div>
            </div>

            {/* Global Quick Report Search */}
            <div className="w-full lg:w-80 shrink-0">
              <div className="relative">
                <Search className="w-4 h-4 text-white/70 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (activeReport && e.target.value.trim()) {
                      openOverview();
                    }
                  }}
                  placeholder="রিপোর্ট খুঁজুন (বকেয়া, হাজিরা, বেতন...)"
                  className="w-full pl-10 pr-9 py-2.5 rounded-[8px] bg-white/14 hover:bg-white/18 focus:bg-white focus:text-slate-900 placeholder:text-white/70 focus:placeholder:text-slate-400 border border-white/25 focus:border-[#F2B83B] text-white text-sm font-semibold outline-none transition-all backdrop-blur-xs"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery("")}
                    aria-label="অনুসন্ধান মুছুন"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-white/80 hover:text-white hover:bg-white/15 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Real Live Snapshot Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
            {kpiItems.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.label}
                  className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl bg-[#0d291e]/40 border border-white/12 backdrop-blur-xs"
                >
                  <div className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${item.iconCls}`}>
                    <Icon className="w-4.5 h-4.5" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold text-white/75 truncate">{item.label}</p>
                    <p className="text-sm sm:text-base font-black text-white truncate">{item.value}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Category Pill Navigation Bar */}
      <div className="bg-surface border border-border rounded-2xl p-2 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
        <div className="flex items-center gap-1.5 overflow-x-auto custom-scrollbar pb-0.5">
          <button
            type="button"
            onClick={openOverview}
            className={`shrink-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-extrabold transition-all cursor-pointer ${isOverview
              ? "bg-[#123628] text-[#F2B83B] shadow-xs"
              : "bg-[#f1f4f2] dark:bg-background text-slate-700 dark:text-fg-muted hover:bg-[#e8f5f0] hover:text-[#123628]"
              }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            <span>সকল রিপোর্ট</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${isOverview ? "bg-white/15 text-white" : "bg-white dark:bg-surface text-slate-600"
                }`}
            >
              {formatBnNumber(categoryCounts.all)}
            </span>
          </button>

          {REPORT_CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const isActive = !isOverview && activeCategoryKey === cat.key;
            return (
              <button
                key={cat.key}
                type="button"
                onClick={() => selectCategory(cat.key)}
                className={`shrink-0 inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-xs font-extrabold transition-all cursor-pointer ${isActive
                  ? "bg-[#1C7D5A] text-white shadow-xs"
                  : "bg-[#f1f4f2] dark:bg-background text-slate-700 dark:text-fg-muted hover:bg-[#e8f5f0] hover:text-[#123628]"
                  }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? "text-[#F2B83B]" : "text-[#1C7D5A]"}`} />
                <span>{cat.label}</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${isActive ? "bg-white/20 text-white" : "bg-white dark:bg-surface text-slate-600"
                    }`}
                >
                  {formatBnNumber(categoryCounts[cat.key])}
                </span>
              </button>
            );
          })}
        </div>

        {/* Sub-Report Pill Switcher when a Category is Active */}
        {!isOverview && categoryReports.length > 1 && (
          <div className="mt-2 pt-2 border-t border-border/80 flex items-center gap-1.5 overflow-x-auto custom-scrollbar">
            {categoryReports.map((rep) => {
              const Icon = rep.icon;
              const isCurrent = activeReport?.key === rep.key;
              return (
                <button
                  key={rep.key}
                  type="button"
                  onClick={() => openReport(rep.key)}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] text-xs font-bold border transition-all cursor-pointer ${isCurrent
                    ? "bg-[#e8f5f0] text-[#123628] border-[#1C7D5A]/45 shadow-2xs"
                    : "bg-transparent text-slate-600 dark:text-fg-muted border-transparent hover:bg-slate-50 dark:hover:bg-background hover:text-[#123628]"
                    }`}
                >
                  <Icon className={`w-3.5 h-3.5 ${isCurrent ? "text-[#1C7D5A]" : "text-slate-400"}`} />
                  <span>{rep.shortTitle}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* OVERVIEW MODE: All Reports Hub Grid */}
      {isOverview ? (
        <div className="space-y-6">
          {/* Recently Used Reports Quick Strip */}
          {!normalizedQuery && recentReports.length > 0 && (
            <div className="bg-surface border border-border rounded-2xl p-4 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.12)]">
              <div className="flex items-center gap-2 mb-3">
                <span className="w-7 h-7 rounded-lg bg-[#fef6e4] text-[#b47b12] flex items-center justify-center">
                  <History className="w-4 h-4" />
                </span>
                <h2 className="text-sm font-extrabold text-[#123628] dark:text-fg-main">
                  সম্প্রতি দেখা রিপোর্ট
                </h2>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                {recentReports.map((rep) => {
                  const Icon = rep.icon;
                  return (
                    <button
                      key={rep.key}
                      type="button"
                      onClick={() => openReport(rep.key)}
                      className="flex items-center justify-between gap-2.5 p-3 rounded-xl bg-[#f8faf9] dark:bg-background border border-slate-100 dark:border-border hover:border-[#1C7D5A]/40 hover:bg-[#e8f5f0]/60 transition-all text-left cursor-pointer group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-8 h-8 rounded-lg bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center shrink-0">
                          <Icon className="w-4 h-4" />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-[#123628] dark:text-fg-main truncate">
                            {rep.title}
                          </p>
                          <p className="text-[10px] font-semibold text-slate-500 truncate">
                            {CATEGORY_MAP[rep.category]?.label}
                          </p>
                        </div>
                      </div>
                      <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-[#1C7D5A] shrink-0 transition-colors" />
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Grouped Report Cards */}
          {totalMatches === 0 ? (
            <div className="bg-surface border border-dashed border-border rounded-2xl p-12 text-center space-y-3">
              <Search className="w-8 h-8 text-slate-300 mx-auto" />
              <h3 className="text-base font-extrabold text-slate-800 dark:text-fg-main">
                কোনো রিপোর্ট খুঁজে পাওয়া যায়নি
              </h3>
              <p className="text-xs text-slate-500">
                &ldquo;{searchQuery}&rdquo; দিয়ে কোনো রিপোর্ট মেলেনি। অন্য কিওয়ার্ড দিয়ে চেষ্টা করুন।
              </p>
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                className="px-4 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-bold cursor-pointer"
              >
                সব রিপোর্ট দেখুন
              </button>
            </div>
          ) : (
            filteredOverviewGroups.map((group) => {
              const GroupIcon = group.icon;
              return (
                <section key={group.key} className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-1">
                    <div className="flex items-center gap-3">
                      <span
                        className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${group.tone}`}
                      >
                        <GroupIcon className="w-4.5 h-4.5" />
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <h2 className="text-base sm:text-lg font-extrabold text-[#123628] dark:text-fg-main">
                            {group.label}
                          </h2>
                          <span className="px-2 py-0.5 rounded-full bg-[#f1f4f2] dark:bg-background text-[10px] font-black text-slate-600 dark:text-fg-muted">
                            {formatBnNumber(group.reports.length)}টি
                          </span>
                        </div>
                        <p className="text-xs text-slate-500">{group.description}</p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                    {group.reports.map((rep) => {
                      const RepIcon = rep.icon;
                      return (
                        <button
                          key={rep.key}
                          type="button"
                          onClick={() => openReport(rep.key)}
                          className="group bg-surface border border-slate-100 dark:border-border rounded-2xl p-4 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] hover:border-[#1C7D5A]/45 hover:shadow-[0_12px_26px_-14px_rgba(28,125,90,0.28)] hover:-translate-y-0.5 transition-all duration-200 flex flex-col justify-between text-left cursor-pointer"
                        >
                          <div className="space-y-3">
                            <div className="flex items-start justify-between gap-2">
                              <span className="w-10 h-10 rounded-xl bg-[#e8f5f0] group-hover:bg-[#1C7D5A] text-[#1C7D5A] group-hover:text-white flex items-center justify-center transition-colors shrink-0">
                                <RepIcon className="w-5 h-5" />
                              </span>
                              <div className="flex flex-wrap justify-end gap-1">
                                {rep.badges.map((b) => (
                                  <span
                                    key={b}
                                    className="px-2 py-0.5 rounded-full bg-[#f4f8f6] dark:bg-background border border-slate-200/70 dark:border-border text-[10px] font-bold text-slate-600 dark:text-fg-muted"
                                  >
                                    {b}
                                  </span>
                                ))}
                              </div>
                            </div>

                            <div>
                              <h3 className="text-sm font-extrabold text-[#123628] dark:text-fg-main group-hover:text-[#1C7D5A] transition-colors leading-snug">
                                {rep.title}
                              </h3>
                              <p className="text-[11px] font-medium text-slate-500 mt-1 line-clamp-2 leading-relaxed">
                                {rep.description}
                              </p>
                            </div>
                          </div>

                          <div className="mt-4 pt-3 border-t border-slate-100 dark:border-border flex items-center justify-between text-[11px] font-extrabold text-[#1C7D5A]">
                            <span>রিপোর্ট খুলুন</span>
                            <ArrowUpRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              );
            })
          )}
        </div>
      ) : (
        /* ACTIVE REPORT VIEWER MODE */
        <div className="space-y-4">
          {/* Active Report Context Toolbar */}


          {/* Embedded Live Report Component */}
          <ReportErrorBoundary
            resetKey={activeReport.key}
            onBackToOverview={openOverview}
          >
            <Suspense fallback={<ReportLoadingSkeleton />}>
              <div key={activeReport.key} className="min-w-0">
                {activeReport.render()}
              </div>
            </Suspense>
          </ReportErrorBoundary>
        </div>
      )}
    </div>
  );
};

export default ReportsCenterPage;
