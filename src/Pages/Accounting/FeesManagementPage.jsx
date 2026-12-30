import { useState, useEffect, useCallback } from "react";
import { useSearchParams, useLocation, useNavigate } from "react-router-dom";
import {
  Wallet,
  Receipt,
  AlertCircle,
  Users,
  CalendarCheck,
  Search,
  FilterX,
  SlidersHorizontal,
  Printer,
  Ban,
  Loader2,
  RefreshCw,
  Settings,
  Banknote,
  ArrowRight,
  AlertTriangle,
  X,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { useAuth } from "../../context/AuthContext";
import { usePortalSettings } from "../../context/PortalSettingsContext";
import accountantService from "../../services/accountantService";
import ServerPagination from "../../components/ServerPagination";
import ExportMenu from "../../components/ExportMenu";
import Voucher from "../../components/Voucher";
import FeeCollectTab from "../../components/Finance/FeeCollectTab";
import FeeSetupTab from "../../components/Finance/FeeSetupTab";
import { exportFeesExcel, exportFeesPDF } from "./feesExportUtils";
import { toBnNumber } from "../../utils/admissionHelpers";
import {
  PAYMENT_MODES,
  PAYMENT_MODE_LABELS,
  MONTHS_BN,
  formatBdt,
  formatBnDate,
  getMonthLabelBn,
  downloadBlobFile,
  getTodayDate,
} from "../../components/Finance/financeHelpers";

const TABS = [
  { key: "collect", label: "ফি আদায়", icon: Banknote },
  { key: "collections", label: "আদায়ের তালিকা", icon: Receipt },
  { key: "dues", label: "বকেয়া তালিকা", icon: AlertCircle },
  { key: "setup", label: "ফি ধরন ও সেটআপ", icon: Settings },
];

const FeesManagementPage = ({ defaultTab = "collect" }) => {
  const { currentMadrasa } = useAuth();
  const { settings } = usePortalSettings();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const initialTab = searchParams.get("tab") || defaultTab;
  const [activeTab, setActiveTab] = useState(
    TABS.some((t) => t.key === initialTab) ? initialTab : "collect"
  );

  const [classes, setClasses] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [preselectedStudent, setPreselectedStudent] = useState(() => {
    if (location.state?.preselectedStudent) return location.state.preselectedStudent;
    const stuIdParam = searchParams.get("studentId");
    if (stuIdParam && !Number.isNaN(Number(stuIdParam))) {
      return { id: Number(stuIdParam), student_id: Number(stuIdParam) };
    }
    return null;
  });

  // Overview KPIs (server-computed)
  const [overview, setOverview] = useState({
    todayCollected: 0,
    todayReceipts: 0,
    monthCollected: 0,
    monthReceipts: 0,
    totalDue: 0,
    dueInvoices: 0,
    dueStudents: 0,
    activeStudents: 0,
  });
  const [loadingOverview, setLoadingOverview] = useState(true);

  // Collections tab state (100% server-side)
  const [colRows, setColRows] = useState([]);
  const [colLoading, setColLoading] = useState(false);
  const [colSummary, setColSummary] = useState({ totalCollected: 0, totalDiscount: 0, totalCount: 0 });
  const [colPage, setColPage] = useState(1);
  const [colLimit, setColLimit] = useState(15);
  const [colPagination, setColPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [colSearchInput, setColSearchInput] = useState("");
  const [colSearch, setColSearch] = useState("");
  const [colClass, setColClass] = useState("all");
  const [colMethod, setColMethod] = useState("all");
  const [colStartDate, setColStartDate] = useState("");
  const [colEndDate, setColEndDate] = useState("");

  // Dues tab state (100% server-side)
  const [dueRows, setDueRows] = useState([]);
  const [dueLoading, setDueLoading] = useState(false);
  const [dueSummary, setDueSummary] = useState({ totalDue: 0, invoiceCount: 0, studentCount: 0 });
  const [duePage, setDuePage] = useState(1);
  const [dueLimit, setDueLimit] = useState(15);
  const [duePagination, setDuePagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [dueSearchInput, setDueSearchInput] = useState("");
  const [dueSearch, setDueSearch] = useState("");
  const [dueClass, setDueClass] = useState("all");
  const [dueMonth, setDueMonth] = useState("all");
  const [dueYear, setDueYear] = useState(String(new Date().getFullYear()));

  // Collections filter modal state
  const [colFilterOpen, setColFilterOpen] = useState(false);
  const [draftColClass, setDraftColClass] = useState("all");
  const [draftColMethod, setDraftColMethod] = useState("all");
  const [draftColStartDate, setDraftColStartDate] = useState("");
  const [draftColEndDate, setDraftColEndDate] = useState("");

  // Export, Voucher & Void
  const [exporting, setExporting] = useState(false);
  const [pdfExporting, setPdfExporting] = useState(false);
  const [voucherData, setVoucherData] = useState(null);
  const [voidTarget, setVoidTarget] = useState(null);
  const [voiding, setVoiding] = useState(false);

  const switchTab = (tabKey) => {
    setActiveTab(tabKey);
    const next = new URLSearchParams(searchParams);
    next.set("tab", tabKey);
    setSearchParams(next, { replace: true });
  };

  // Load static reference data & overview
  const fetchOverview = useCallback(async () => {
    setLoadingOverview(true);
    try {
      const res = await accountantService.getFeeOverview();
      if (res?.data) setOverview(res.data);
    } catch {
      // silent fallback
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  const fetchRefs = useCallback(async () => {
    try {
      const [clsRes, accRes] = await Promise.all([
        accountantService.getClasses().catch(() => ({ data: [] })),
        accountantService.getAccounts().catch(() => ({ data: [] })),
      ]);
      setClasses(Array.isArray(clsRes?.data) ? clsRes.data : []);
      setAccounts(Array.isArray(accRes?.data) ? accRes.data : []);
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    fetchOverview();
    fetchRefs();
  }, [fetchOverview, fetchRefs]);

  // Honor preselected student passed via router state (e.g. from DueFeesReport or VoucherModal)
  useEffect(() => {
    const incoming = location.state?.preselectedStudent;
    if (incoming) {
      setPreselectedStudent(incoming);
      setActiveTab("collect");
    }
  }, [location.state]);

  const handleClearPreselect = useCallback(() => {
    setPreselectedStudent(null);
    if (location.state?.preselectedStudent) {
      window.history.replaceState({}, document.title, `${location.pathname}${location.search}`);
    }
  }, [location.state, location.pathname, location.search]);

  // Debounce searches
  useEffect(() => {
    const t = setTimeout(() => {
      setColSearch(colSearchInput.trim());
      setColPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [colSearchInput]);

  useEffect(() => {
    const t = setTimeout(() => {
      setDueSearch(dueSearchInput.trim());
      setDuePage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [dueSearchInput]);

  // Server-side Collections fetch
  const fetchCollections = useCallback(async () => {
    if (activeTab !== "collections") return;
    setColLoading(true);
    try {
      const res = await accountantService.getFeeTransactions({
        page: colPage,
        limit: colLimit,
        search: colSearch || undefined,
        class_id: colClass !== "all" ? colClass : undefined,
        payment_method: colMethod !== "all" ? colMethod : undefined,
        start_date: colStartDate || undefined,
        end_date: colEndDate || undefined,
      });
      setColRows(Array.isArray(res?.data) ? res.data : []);
      if (res?.pagination) setColPagination(res.pagination);
      if (res?.summary) setColSummary(res.summary);
    } catch (err) {
      toast.error(err?.response?.data?.message || "আদায়ের তালিকা লোড করা যায়নি");
    } finally {
      setColLoading(false);
    }
  }, [activeTab, colPage, colLimit, colSearch, colClass, colMethod, colStartDate, colEndDate]);

  useEffect(() => {
    fetchCollections();
  }, [fetchCollections]);

  // Server-side Dues fetch
  const fetchDues = useCallback(async () => {
    if (activeTab !== "dues") return;
    setDueLoading(true);
    try {
      const res = await accountantService.getDueFees({
        page: duePage,
        limit: dueLimit,
        search: dueSearch || undefined,
        class_id: dueClass !== "all" ? dueClass : undefined,
        month: dueMonth !== "all" ? dueMonth : undefined,
        year: dueYear !== "all" ? dueYear : undefined,
      });
      setDueRows(Array.isArray(res?.data) ? res.data : []);
      if (res?.pagination) setDuePagination(res.pagination);
      if (res?.summary) setDueSummary(res.summary);
    } catch (err) {
      toast.error(err?.response?.data?.message || "বকেয়া তালিকা লোড করা যায়নি");
    } finally {
      setDueLoading(false);
    }
  }, [activeTab, duePage, dueLimit, dueSearch, dueClass, dueMonth, dueYear]);

  useEffect(() => {
    fetchDues();
  }, [fetchDues]);

  const openColFilterModal = () => {
    setDraftColClass(colClass);
    setDraftColMethod(colMethod);
    setDraftColStartDate(colStartDate);
    setDraftColEndDate(colEndDate);
    setColFilterOpen(true);
  };

  const applyColFilters = (e) => {
    e?.preventDefault();
    setColClass(draftColClass);
    setColMethod(draftColMethod);
    setColStartDate(draftColStartDate);
    setColEndDate(draftColEndDate);
    setColPage(1);
    setColFilterOpen(false);
  };

  const resetColFilters = () => {
    setColSearchInput("");
    setColClass("all");
    setColMethod("all");
    setColStartDate("");
    setDraftColClass("all");
    setDraftColMethod("all");
    setDraftColStartDate("");
    setDraftColEndDate("");
    setColEndDate("");
    setColPage(1);
  };

  const activeColFilterCount = [
    colClass !== "all",
    colMethod !== "all",
    Boolean(colStartDate),
    Boolean(colEndDate),
  ].filter(Boolean).length;

  useEffect(() => {
    if (!colFilterOpen) return;
    const onKeyDown = (e) => {
      if (e.key === "Escape") setColFilterOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [colFilterOpen]);

  const buildFilterLabel = (type) => {
    const parts = [];
    if (type === "dues") {
      if (dueClass !== "all") {
        const cls = classes.find((c) => String(c.id || c._id) === String(dueClass));
        if (cls) parts.push(`শ্রেণি: ${cls.name}`);
      }
      if (dueMonth !== "all") parts.push(`মাস: ${getMonthLabelBn(dueMonth)}`);
      if (dueYear !== "all") parts.push(`সাল: ${toBnNumber(dueYear)}`);
      if (dueSearch) parts.push(`খোঁজ: "${dueSearch}"`);
    } else {
      if (colClass !== "all") {
        const cls = classes.find((c) => String(c.id || c._id) === String(colClass));
        if (cls) parts.push(`শ্রেণি: ${cls.name}`);
      }
      if (colMethod !== "all") parts.push(`মাধ্যম: ${PAYMENT_MODE_LABELS[colMethod] || colMethod}`);
      if (colStartDate || colEndDate) {
        parts.push(`তারিখ: ${colStartDate ? formatBnDate(colStartDate) : "..."} – ${colEndDate ? formatBnDate(colEndDate) : "..."}`);
      }
      if (colSearch) parts.push(`খোঁজ: "${colSearch}"`);
    }
    return parts.join(" • ");
  };

  const handleExport = async (type, format = "csv") => {
    const isPdf = format === "pdf";
    if (isPdf) setPdfExporting(true);
    else setExporting(true);

    try {
      const baseParams =
        type === "dues"
          ? {
            search: dueSearch || undefined,
            class_id: dueClass !== "all" ? dueClass : undefined,
            month: dueMonth !== "all" ? dueMonth : undefined,
            year: dueYear !== "all" ? dueYear : undefined,
          }
          : {
            search: colSearch || undefined,
            class_id: colClass !== "all" ? colClass : undefined,
            payment_method: colMethod !== "all" ? colMethod : undefined,
            start_date: colStartDate || undefined,
            end_date: colEndDate || undefined,
          };

      if (format === "csv") {
        const blob = await accountantService.exportFeesCsv({ type, ...baseParams });
        downloadBlobFile(blob, `${type === "dues" ? "due-fees" : "fee-collections"}-${getTodayDate()}.csv`);
        toast.success("CSV ফাইল ডাউনলোড হয়েছে");
        return;
      }

      const res =
        type === "dues"
          ? await accountantService.getDueFees({ ...baseParams, page: 1, limit: 5000 })
          : await accountantService.getFeeTransactions({ ...baseParams, page: 1, limit: 5000 });

      const rows = Array.isArray(res?.data) ? res.data : [];
      if (!rows.length) {
        toast.error("এক্সপোর্ট করার মতো কোনো তথ্য পাওয়া যায়নি");
        return;
      }

      const filterLabel = buildFilterLabel(type);
      if (format === "excel") {
        exportFeesExcel({
          type,
          rows,
          filterLabel,
          madrasaName: currentMadrasa?.name || "মাদ্রাসা ব্যবস্থাপনা",
        });
        toast.success("Excel ফাইল ডাউনলোড হয়েছে");
      } else if (isPdf) {
        await exportFeesPDF({
          type,
          rows,
          filterLabel,
          currentMadrasa,
          settings,
        });
        toast.success("PDF ফাইল ডাউনলোড হয়েছে");
      }
    } catch {
      toast.error(`${format.toUpperCase()} এক্সপোর্ট করা যায়নি`);
    } finally {
      if (isPdf) setPdfExporting(false);
      else setExporting(false);
    }
  };

  const handleReprint = async (row) => {
    try {
      const res = await accountantService.getFeeTransactionDetail(row.id);
      const tx = res?.data || row;
      setVoucherData({
        receiptNo: tx.receipt_no,
        date: tx.date,
        studentName: tx.student_name || "শিক্ষার্থী",
        studentId: tx.student_code || tx.student_id,
        className: tx.class_name || "",
        roll: tx.roll_number || "",
        amount: Number(tx.amount || 0),
        subtotal: Number(tx.subtotal || tx.amount || 0),
        discount: Number(tx.discount || 0),
        paidAmount: Number(tx.amount || 0),
        remainingDue: Number(tx.remaining_due || 0),
        purpose: tx.description || "টিউশন ও মাদ্রাসা ফি",
        badgeTitle: "Fee\nReceipt",
        modalTitle: "অফিসিয়াল ফি আদায়ের রসিদ",
        partyTitle: "শিক্ষার্থীর তথ্য",
        partyName: tx.student_name || "",
        partySubtitle: `${tx.class_name || ""}${tx.roll_number ? ` • রোল: ${tx.roll_number}` : ""}`,
        partyIdText: tx.student_code ? `আইডি: ${tx.student_code}` : "",
        summaryTitle: "পেমেন্ট সারসংক্ষেপ",
        summaryYearLabel: "তারিখ",
        year: tx.date,
        summaryRightValue: PAYMENT_MODE_LABELS[tx.payment_method] || tx.payment_method,
        summaryRightLabel: "পেমেন্ট মাধ্যম",
        feeDetails: Array.isArray(tx.fee_details) ? tx.fee_details : [],
      });
    } catch {
      toast.error("রসিদের বিস্তারিত লোড করা যায়নি");
    }
  };

  const handleConfirmVoid = async () => {
    if (!voidTarget) return;
    setVoiding(true);
    try {
      const res = await accountantService.voidTransaction(voidTarget.id);
      toast.success(res?.message || "রসিদ বাতিল করা হয়েছে");
      setVoidTarget(null);
      await Promise.all([fetchOverview(), fetchCollections()]);
    } catch (err) {
      toast.error(err?.response?.data?.message || "বাতিল করা যায়নি");
    } finally {
      setVoiding(false);
    }
  };

  const jumpToCollectForDue = (dueRow) => {
    setPreselectedStudent({
      id: dueRow.student_id,
      student_id: dueRow.student_id,
      student_code: dueRow.student_code,
      full_name: dueRow.student_name,
      class_name: dueRow.class_name,
      roll_number: dueRow.roll_number,
      guardian_phone: dueRow.guardian_phone,
    });
    switchTab("collect");
  };

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      {/* ================= HERO BANNER ================= */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0e3f2d] via-[#176448] to-[#3a8d6b] px-6 py-7 sm:px-8 sm:py-8 shadow-[0_14px_30px_-14px_rgba(18,54,40,0.42)]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <div className="absolute -top-16 -right-12 w-64 h-64 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-20 left-1/3 w-72 h-72 rounded-full bg-[#F2B83B]/15 blur-3xl" />
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/15 text-[11px] font-bold text-white/95 backdrop-blur-xs">
              <Wallet className="w-3.5 h-3.5 text-[#F2B83B]" />
              শিক্ষার্থী টিউশন ও ফি ব্যবস্থাপনা
            </span>
            <h1 className="text-2xl sm:text-[32px] font-extrabold text-white tracking-tight leading-tight">
              ফি ও বেতন
            </h1>
            <p className="text-xs sm:text-sm font-medium text-white/80 max-w-xl">
              দ্রুত ফি আদায়, রসিদ প্রিন্ট, বকেয়া ট্র্যাকিং এবং শ্রেণিভিত্তিক ফি সেটআপ — সবকিছু এক জায়গায়
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                fetchOverview();
                if (activeTab === "collections") fetchCollections();
                if (activeTab === "dues") fetchDues();
              }}
              className="px-4 py-2.5 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-bold inline-flex items-center gap-2 backdrop-blur-xs transition-colors cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              রিফ্রেশ
            </button>
            <button
              type="button"
              onClick={() => switchTab("setup")}
              className="px-4 py-2.5 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-bold inline-flex items-center gap-2 backdrop-blur-xs transition-colors cursor-pointer"
            >
              <Settings className="w-4 h-4" />
              ফি সেটআপ
            </button>
            <button
              type="button"
              onClick={() => switchTab("collect")}
              className="px-5 py-2.5 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-sm font-extrabold inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
            >
              <Banknote className="w-4 h-4" />
              ফি আদায় করুন
            </button>
          </div>
        </div>
      </div>

      {/* ================= KPI STAT CARDS ================= */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">আজকের আদায়</span>
            <span className="w-9 h-9 rounded-xl bg-[#e7f8ef] text-[#16a34a] flex items-center justify-center">
              <CalendarCheck className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xl sm:text-[26px] font-black text-slate-900 leading-none">
              {loadingOverview ? "—" : formatBdt(overview.todayCollected)}
            </p>
            <span className="text-[11px] font-semibold text-slate-400">
              {toBnNumber(overview.todayReceipts)} রসিদ
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">চলতি মাসের আদায়</span>
            <span className="w-9 h-9 rounded-xl bg-[#eaf4f0] text-[#1C7D5A] flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xl sm:text-[26px] font-black text-[#1C7D5A] leading-none">
              {loadingOverview ? "—" : formatBdt(overview.monthCollected)}
            </p>
            <span className="text-[11px] font-semibold text-slate-400">
              {toBnNumber(overview.monthReceipts)} রসিদ
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">মোট বকেয়া</span>
            <span className="w-9 h-9 rounded-xl bg-[#feecec] text-[#e11d48] flex items-center justify-center">
              <AlertCircle className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xl sm:text-[26px] font-black text-rose-600 leading-none">
              {loadingOverview ? "—" : formatBdt(overview.totalDue)}
            </p>
            <span className="text-[11px] font-semibold text-slate-400">
              {toBnNumber(overview.dueInvoices)} বিল
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">বকেয়া শিক্ষার্থী</span>
            <span className="w-9 h-9 rounded-xl bg-[#fef6e4] text-[#d97706] flex items-center justify-center">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xl sm:text-[26px] font-black text-slate-900 leading-none">
              {loadingOverview ? "—" : toBnNumber(overview.dueStudents)}
            </p>
            <span className="text-[11px] font-semibold text-slate-400">
              মোট {toBnNumber(overview.activeStudents)} জন
            </span>
          </div>
        </div>
      </div>

      {/* ================= SEGMENTED TABS ================= */}
      <div className="flex flex-wrap items-center gap-2 bg-[#f1f4f2] p-1.5 rounded-full border border-slate-200/70 w-fit">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => switchTab(tab.key)}
              className={`px-4 py-2 rounded-full text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 transition-all cursor-pointer ${active
                ? "bg-white text-[#123628] shadow-xs"
                : "text-slate-600 hover:text-[#123628]"
                }`}
            >
              <Icon className={`w-4 h-4 ${active ? "text-[#1C7D5A]" : "text-slate-400"}`} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* ================= TAB CONTENT ================= */}
      {activeTab === "collect" && (
        <FeeCollectTab
          classes={classes}
          accounts={accounts}
          preselectedStudent={preselectedStudent}
          onClearPreselect={handleClearPreselect}
          onSuccess={fetchOverview}
        />
      )}

      {activeTab === "collections" && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
          <div className="p-4 bg-[#f8faf9] border-b border-slate-100 space-y-3">
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={colSearchInput}
                  onChange={(e) => setColSearchInput(e.target.value)}
                  placeholder="রসিদ নং, নাম, আইডি বা রোল..."
                  className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-[8px] text-xs sm:text-sm font-medium outline-none focus:border-[#1C7D5A]"
                />
              </div>

              <div className="flex items-center gap-2 flex-wrap justify-end">
                <button
                  type="button"
                  onClick={openColFilterModal}
                  className={`px-3.5 py-2.5 rounded-[8px] border text-xs font-bold inline-flex items-center gap-2 cursor-pointer transition-colors ${activeColFilterCount > 0
                    ? "bg-[#1C7D5A] hover:bg-[#16674a] text-white"
                    : "bg-[#1C7D5A] hover:bg-[#16674a] text-white"
                    }`}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-[#ffffff]" />
                  <span>ফিল্টার</span>
                  {activeColFilterCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-[#1C7D5A] text-white text-[10px] font-extrabold leading-none">
                      {toBnNumber(activeColFilterCount)}
                    </span>
                  )}
                </button>

                {(colSearchInput || activeColFilterCount > 0) && (
                  <button
                    type="button"
                    onClick={resetColFilters}
                    title="সব ফিল্টার মুছুন"
                    className="px-3 py-2 rounded-[8px] bg-white border border-slate-200 hover:bg-rose-50 hover:border-rose-200 text-slate-600 hover:text-rose-600 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <FilterX className="w-3.5 h-3.5" />
                    রিসেট
                  </button>
                )}

                <ExportMenu
                  label="এক্সপোর্ট"
                  pdfLabel="PDF (.pdf)"
                  excelLabel="Excel (.xlsx)"
                  csvLabel="CSV (.csv)"
                  preparingLabel="PDF তৈরি হচ্ছে..."
                  disabled={exporting || colLoading}
                  pdfLoading={pdfExporting}
                  onExportPDF={() => handleExport("collections", "pdf")}
                  onExportExcel={() => handleExport("collections", "excel")}
                  onExportCSV={() => handleExport("collections", "csv")}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">


              {activeColFilterCount > 0 && (
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                  {colClass !== "all" && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-700">
                      শ্রেণি: {classes.find((c) => String(c.id || c._id) === String(colClass))?.name || colClass}
                      <button
                        type="button"
                        onClick={() => {
                          setColClass("all");
                          setColPage(1);
                        }}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                  {colMethod !== "all" && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-700">
                      মাধ্যম: {PAYMENT_MODE_LABELS[colMethod] || colMethod}
                      <button
                        type="button"
                        onClick={() => {
                          setColMethod("all");
                          setColPage(1);
                        }}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                  {(colStartDate || colEndDate) && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-700">
                      তারিখ: {colStartDate ? formatBnDate(colStartDate) : "শুরু"} – {colEndDate ? formatBnDate(colEndDate) : "বর্তমান"}
                      <button
                        type="button"
                        onClick={() => {
                          setColStartDate("");
                          setColEndDate("");
                          setColPage(1);
                        }}
                        className="text-slate-400 hover:text-rose-600 cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            {colLoading ? (
              <div className="py-16 flex flex-col items-center gap-2 text-slate-400">
                <Loader2 className="w-7 h-7 animate-spin text-[#1C7D5A]" />
                <span className="text-xs font-bold">রসিদ লোড হচ্ছে...</span>
              </div>
            ) : colRows.length === 0 ? (
              <div className="py-16 text-center text-sm font-bold text-slate-400">
                কোনো ফি আদায়ের রসিদ পাওয়া যায়নি
              </div>
            ) : (
              <table className="w-full text-left border-collapse min-w-[820px]">
                <thead className="bg-[#f4f8f6] text-[11px] font-extrabold text-slate-600 uppercase">
                  <tr>
                    <th className="px-5 py-3">রসিদ নং</th>
                    <th className="px-4 py-3">শিক্ষার্থী</th>
                    <th className="px-4 py-3">শ্রেণি</th>
                    <th className="px-4 py-3 text-center">মাধ্যম</th>
                    <th className="px-4 py-3 text-right">ছাড়</th>
                    <th className="px-4 py-3 text-right">আদায়</th>
                    <th className="px-4 py-3 text-center">তারিখ</th>
                    <th className="px-5 py-3 text-right">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {colRows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3 font-mono text-xs font-bold text-slate-700">
                        {row.receipt_no}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-bold text-slate-800">{row.student_name || "—"}</p>
                        <p className="text-[11px] text-slate-500">
                          {row.student_code || ""}
                          {row.roll_number ? ` • রোল ${toBnNumber(row.roll_number)}` : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-slate-600">
                        {row.class_name || "—"}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
                          {PAYMENT_MODE_LABELS[row.payment_method] || row.payment_method}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right text-xs font-bold text-amber-600">
                        {formatBdt(row.discount)}
                      </td>
                      <td className="px-4 py-3 text-right font-black text-[#1C7D5A]">
                        {formatBdt(row.amount)}
                      </td>
                      <td className="px-4 py-3 text-center text-xs font-semibold text-slate-600">
                        {formatBnDate(row.date)}
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleReprint(row)}
                            className="px-2.5 py-1.5 rounded-[8px] bg-slate-100 hover:bg-[#1C7D5A] text-slate-700 hover:text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <Printer className="w-3.5 h-3.5" /> রসিদ
                          </button>
                          <button
                            type="button"
                            onClick={() => setVoidTarget(row)}
                            title="বাতিল করুন"
                            className="p-1.5 rounded-[8px] text-rose-500 hover:bg-rose-50 cursor-pointer"
                          >
                            <Ban className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <ServerPagination
            page={colPagination.page}
            limit={colLimit}
            total={colPagination.total}
            totalPages={colPagination.totalPages}
            onPageChange={setColPage}
            onLimitChange={(val) => {
              setColLimit(val);
              setColPage(1);
            }}
            limitOptions={[15, 30, 50]}
            itemLabel="টি রসিদ"
          />
        </div>
      )}

      {activeTab === "dues" && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
          <div className="p-4 bg-[#f8faf9] border-b border-slate-100 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-center">
              <div className="relative lg:col-span-2">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={dueSearchInput}
                  onChange={(e) => setDueSearchInput(e.target.value)}
                  placeholder="শিক্ষার্থীর নাম, রোল, আইডি বা ফি খাত..."
                  className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-[8px] text-xs sm:text-sm font-medium outline-none focus:border-[#1C7D5A]"
                />
              </div>

              <select
                value={dueClass}
                onChange={(e) => {
                  setDueClass(e.target.value);
                  setDuePage(1);
                }}
                className="px-3 py-2 bg-white border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A]"
              >
                <option value="all">সকল শ্রেণি</option>
                {classes.map((c) => (
                  <option key={c.id || c._id} value={c.id || c._id}>
                    {c.name}
                  </option>
                ))}
              </select>

              <select
                value={dueMonth}
                onChange={(e) => {
                  setDueMonth(e.target.value);
                  setDuePage(1);
                }}
                className="px-3 py-2 bg-white border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A]"
              >
                <option value="all">সকল মাস</option>
                {MONTHS_BN.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.bn}
                  </option>
                ))}
              </select>

              <select
                value={dueYear}
                onChange={(e) => {
                  setDueYear(e.target.value);
                  setDuePage(1);
                }}
                className="px-3 py-2 bg-white border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A]"
              >
                <option value="all">সকল সাল</option>
                {[2024, 2025, 2026, 2027].map((y) => (
                  <option key={y} value={y}>
                    {toBnNumber(y)}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-2 justify-end">
                {(dueSearchInput || dueClass !== "all" || dueMonth !== "all") && (
                  <button
                    type="button"
                    onClick={() => {
                      setDueSearchInput("");
                      setDueClass("all");
                      setDueMonth("all");
                      setDueYear(String(new Date().getFullYear()));
                      setDuePage(1);
                    }}
                    className="p-2 rounded-[8px] bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 cursor-pointer"
                  >
                    <FilterX className="w-4 h-4" />
                  </button>
                )}
                <ExportMenu
                  label="এক্সপোর্ট"
                  pdfLabel="PDF (.pdf)"
                  excelLabel="Excel (.xlsx)"
                  csvLabel="CSV (.csv)"
                  preparingLabel="PDF তৈরি হচ্ছে..."
                  disabled={exporting || dueLoading}
                  pdfLoading={pdfExporting}
                  onExportPDF={() => handleExport("dues", "pdf")}
                  onExportExcel={() => handleExport("dues", "excel")}
                  onExportCSV={() => handleExport("dues", "csv")}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs font-bold">
              <span className="px-2.5 py-1 rounded-full bg-rose-50 text-rose-700">
                মোট বকেয়া: {formatBdt(dueSummary.totalDue)}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700">
                বকেয়া ইনভয়েস: {toBnNumber(dueSummary.invoiceCount)} টি
              </span>
              <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600">
                শিক্ষার্থী: {toBnNumber(dueSummary.studentCount)} জন
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            {dueLoading ? (
              <div className="py-16 flex flex-col items-center gap-2 text-slate-400">
                <Loader2 className="w-7 h-7 animate-spin text-[#1C7D5A]" />
                <span className="text-xs font-bold">বকেয়া তালিকা লোড হচ্ছে...</span>
              </div>
            ) : dueRows.length === 0 ? (
              <div className="py-16 text-center text-sm font-bold text-slate-400">
                কোনো বকেয়া ইনভয়েস পাওয়া যায়নি
              </div>
            ) : (
              <table className="w-full text-left border-collapse min-w-[820px]">
                <thead className="bg-[#f4f8f6] text-[11px] font-extrabold text-slate-600 uppercase">
                  <tr>
                    <th className="px-5 py-3">শিক্ষার্থী</th>
                    <th className="px-4 py-3">শ্রেণি</th>
                    <th className="px-4 py-3">ফি খাত</th>
                    <th className="px-4 py-3">মাস / সাল</th>
                    <th className="px-4 py-3 text-right">মোট বিল</th>
                    <th className="px-4 py-3 text-right">পরিশোধ</th>
                    <th className="px-4 py-3 text-right">বকেয়া</th>
                    <th className="px-5 py-3 text-right">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {dueRows.map((row) => (
                    <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3">
                        <p className="font-bold text-slate-800">{row.student_name}</p>
                        <p className="text-[11px] text-slate-500">
                          {row.student_code || ""}
                          {row.roll_number ? ` • রোল ${toBnNumber(row.roll_number)}` : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-slate-600">
                        {row.class_name}
                      </td>
                      <td className="px-4 py-3 text-xs font-bold text-slate-700">
                        {row.head_name}
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold text-slate-600">
                        {getMonthLabelBn(row.billing_month || row.month)} {toBnNumber(row.year)}
                      </td>
                      <td className="px-4 py-3 text-right text-xs font-semibold text-slate-600">
                        {formatBdt(row.amount)}
                      </td>
                      <td className="px-4 py-3 text-right text-xs font-semibold text-emerald-700">
                        {formatBdt(row.paid_amount)}
                      </td>
                      <td className="px-4 py-3 text-right font-black text-rose-600">
                        {formatBdt(row.due_amount)}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => jumpToCollectForDue(row)}
                          className="px-3 py-1.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          ফি নিন <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <ServerPagination
            page={duePagination.page}
            limit={dueLimit}
            total={duePagination.total}
            totalPages={duePagination.totalPages}
            onPageChange={setDuePage}
            onLimitChange={(val) => {
              setDueLimit(val);
              setDuePage(1);
            }}
            limitOptions={[15, 30, 50]}
            itemLabel="টি ইনভয়েস"
          />
        </div>
      )}

      {activeTab === "setup" && (
        <FeeSetupTab
          classes={classes}
          onGenerated={() => {
            fetchOverview();
            switchTab("dues");
          }}
        />
      )}

      {voucherData && <Voucher data={voucherData} onClose={() => setVoucherData(null)} />}

      {colFilterOpen && (
        <div
          className="fixed inset-0 z-[130] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setColFilterOpen(false)}
        >
          <form
            onSubmit={applyColFilters}
            onClick={(e) => e.stopPropagation()}
            className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-slate-100 overflow-hidden animate-in fade-in zoom-in-95 duration-150"
          >
            <div className="px-6 py-4 bg-[#f8faf9] border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center">
                  <SlidersHorizontal className="w-4 h-4" />
                </span>
                <div>
                  <h3 className="text-base font-extrabold text-slate-900">আদায়ের তালিকা ফিল্টার</h3>
                  <p className="text-[11px] font-medium text-slate-500">শ্রেণি, পেমেন্ট মাধ্যম ও তারিখ অনুযায়ী ফিল্টার করুন</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setColFilterOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">শ্রেণি</label>
                <select
                  value={draftColClass}
                  onChange={(e) => setDraftColClass(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-xs sm:text-sm font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white"
                >
                  <option value="all">সকল শ্রেণি</option>
                  {classes.map((c) => (
                    <option key={c.id || c._id} value={c.id || c._id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-slate-700">পেমেন্ট মাধ্যম</label>
                <select
                  value={draftColMethod}
                  onChange={(e) => setDraftColMethod(e.target.value)}
                  className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-xs sm:text-sm font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white"
                >
                  <option value="all">সকল মাধ্যম</option>
                  {PAYMENT_MODES.map((m) => (
                    <option key={m} value={m}>
                      {PAYMENT_MODE_LABELS[m] || m}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700">শুরুর তারিখ</label>
                  <input
                    type="date"
                    value={draftColStartDate}
                    onChange={(e) => setDraftColStartDate(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-bold text-slate-700">শেষ তারিখ</label>
                  <input
                    type="date"
                    value={draftColEndDate}
                    onChange={(e) => setDraftColEndDate(e.target.value)}
                    className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>
              </div>
            </div>

            <div className="px-6 py-4 bg-[#f8faf9] border-t border-slate-100 flex items-center justify-between gap-2.5">
              <button
                type="button"
                onClick={() => {
                  setDraftColClass("all");
                  setDraftColMethod("all");
                  setDraftColStartDate("");
                  setDraftColEndDate("");
                }}
                className="px-3.5 py-2 rounded-[8px] bg-white border border-slate-200 hover:bg-slate-100 text-slate-600 text-xs font-bold cursor-pointer"
              >
                রিসেট
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setColFilterOpen(false)}
                  className="px-4 py-2 rounded-[8px] bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold cursor-pointer shadow-xs"
                >
                  ফিল্টার প্রয়োগ করুন
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {voidTarget && (
        <div className="fixed inset-0 z-[130] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl p-6 space-y-4">
            <div className="flex items-start justify-between">
              <div className="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                <AlertTriangle className="w-6 h-6" />
              </div>
              <button
                type="button"
                onClick={() => setVoidTarget(null)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">রসিদটি বাতিল করবেন?</h3>
              <p className="text-xs font-medium text-slate-500 mt-1">
                রসিদ <strong className="text-slate-800">{voidTarget.receipt_no}</strong> ({formatBdt(voidTarget.amount)}) বাতিল করলে বকেয়া ও অ্যাকাউন্ট ব্যালেন্স পুনরুদ্ধার হবে।
              </p>
            </div>
            <div className="flex gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setVoidTarget(null)}
                className="flex-1 py-2.5 rounded-[8px] bg-slate-100 text-slate-700 text-sm font-bold cursor-pointer"
              >
                না, ফিরে যান
              </button>
              <button
                type="button"
                disabled={voiding}
                onClick={handleConfirmVoid}
                className="flex-1 py-2.5 rounded-[8px] bg-rose-600 hover:bg-rose-700 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {voiding && <Loader2 className="w-4 h-4 animate-spin" />}
                বাতিল নিশ্চিত
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default FeesManagementPage;
