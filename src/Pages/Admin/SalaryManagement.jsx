import { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import {
  Banknote,
  Search,
  CheckCircle2,
  Clock,
  AlertCircle,
  Play,
  Printer,
  CreditCard,
  Sliders,
  SlidersHorizontal,
  ChevronDown,
  Trash2,
  Plus,
  Users,
  Wallet,
  DollarSign,
  X,
  Pencil,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import { toast } from "react-hot-toast";
import axiosInstance from "../../api/axiosInstance";
import { useAuth } from "../../context/AuthContext";
import ExportMenu from "../../components/ExportMenu";
import ServerPagination from "../../components/ServerPagination";
import PayslipPrintModal from "../../components/PayslipPrintModal";
import {
  PaySalaryModal,
  AdjustSalaryModal,
  SalarySetupFormModal,
  AdvanceFormModal,
} from "../../components/Salary/SalaryModals";
import {
  toBnNumber,
  getStudentInitials,
  getAvatarTone,
  downloadBackendCsv,
  downloadBackendExcel,
  downloadBackendPdf,
  useDebouncedValue,
} from "../../utils/admissionHelpers";

const MONTHS = [
  { value: 1, label: "জানুয়ারি" },
  { value: 2, label: "ফেব্রুয়ারি" },
  { value: 3, label: "মার্চ" },
  { value: 4, label: "এপ্রিল" },
  { value: 5, label: "মে" },
  { value: 6, label: "জুন" },
  { value: 7, label: "জুলাই" },
  { value: 8, label: "আগস্ট" },
  { value: 9, label: "সেপ্টেম্বর" },
  { value: 10, label: "অক্টোবর" },
  { value: 11, label: "নভেম্বর" },
  { value: 12, label: "ডিসেম্বর" },
];

const YEARS = [2024, 2025, 2026, 2027, 2028];

const fmtTk = (val) => `৳ ${toBnNumber(Math.round(Number(val || 0)).toLocaleString("en-US"))}`;

const STATUS_BADGE = {
  paid: { label: "পরিশোধিত", cls: "bg-emerald-50 text-emerald-700 border border-emerald-200/70" },
  partial: { label: "আংশিক", cls: "bg-amber-50 text-amber-700 border border-amber-200/70" },
  unpaid: { label: "বকেয়া", cls: "bg-rose-50 text-rose-700 border border-rose-200/70" },
};

const ADV_STATUS_BADGE = {
  open: { label: "চলমান", cls: "bg-amber-50 text-amber-700 border border-amber-200/70" },
  adjusted: { label: "সমন্বিত", cls: "bg-emerald-50 text-emerald-700 border border-emerald-200/70" },
  cancelled: { label: "বাতিল", cls: "bg-slate-100 text-slate-500 border border-slate-200/70" },
};

const SalaryManagement = () => {
  const { currentMadrasa } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const now = new Date();

  const initialTab = ["payroll", "setup", "advance"].includes(searchParams.get("tab"))
    ? searchParams.get("tab")
    : "payroll";
  const [activeTab, setActiveTab] = useState(initialTab);

  // Shared reference lists (lazy loaded when modal opens or once)
  const [staffOptions, setStaffOptions] = useState([]);
  const [accounts, setAccounts] = useState([]);

  // Tab 1: Monthly Payroll state
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [payrollSearchInput, setPayrollSearchInput] = useState(searchParams.get("search") || "");
  const payrollSearch = useDebouncedValue(payrollSearchInput, 350);
  const [payrollStatus, setPayrollStatus] = useState("all");
  const [payrollPage, setPayrollPage] = useState(1);
  const [payrollLimit, setPayrollLimit] = useState(10);
  const [payrollRows, setPayrollRows] = useState([]);
  const [payrollTotal, setPayrollTotal] = useState(0);
  const [payrollTotalPages, setPayrollTotalPages] = useState(1);
  const [payrollStats, setPayrollStats] = useState({
    totalStaff: 0,
    totalPayable: 0,
    totalPaid: 0,
    totalDue: 0,
    paidCount: 0,
    partialCount: 0,
    unpaidCount: 0,
  });
  const [payrollLoading, setPayrollLoading] = useState(true);
  const [generating, setGenerating] = useState(false);

  // Tab 2: Salary Setup state
  const [setupSearchInput, setSetupSearchInput] = useState(
    initialTab === "setup" ? searchParams.get("search") || "" : ""
  );
  const setupSearch = useDebouncedValue(setupSearchInput, 350);
  const [setupFilter, setSetupFilter] = useState("all");
  const [setupPage, setSetupPage] = useState(1);
  const [setupLimit, setSetupLimit] = useState(10);
  const [setupRows, setSetupRows] = useState([]);
  const [setupTotal, setSetupTotal] = useState(0);
  const [setupTotalPages, setSetupTotalPages] = useState(1);
  const [setupStats, setSetupStats] = useState({
    totalStaff: 0,
    configured: 0,
    pending: 0,
    totalMonthlyGross: 0,
  });
  const [setupLoading, setSetupLoading] = useState(false);

  // Tab 3: Advances state
  const [advSearchInput, setAdvSearchInput] = useState("");
  const advSearch = useDebouncedValue(advSearchInput, 350);
  const [advStatus, setAdvStatus] = useState("all");
  const [advPage, setAdvPage] = useState(1);
  const [advLimit, setAdvLimit] = useState(10);
  const [advRows, setAdvRows] = useState([]);
  const [advTotal, setAdvTotal] = useState(0);
  const [advTotalPages, setAdvTotalPages] = useState(1);
  const [advStats, setAdvStats] = useState({
    totalCount: 0,
    totalGiven: 0,
    totalBalance: 0,
    totalRecovered: 0,
    openCount: 0,
  });
  const [advLoading, setAdvLoading] = useState(false);

  // Modals & busy flags
  const [payRecord, setPayRecord] = useState(null);
  const [adjustRecord, setAdjustRecord] = useState(null);
  const [setupModal, setSetupModal] = useState(null); // { staff, setup }
  const [advModalOpen, setAdvModalOpen] = useState(false);
  const [payslipData, setPayslipData] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [busy, setBusy] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [payrollFilterOpen, setPayrollFilterOpen] = useState(false);

  const payrollSeq = useRef(0);
  const setupSeq = useRef(0);
  const advSeq = useRef(0);
  const payrollFilterRef = useRef(null);

  const defaultMonth = now.getMonth() + 1;
  const defaultYear = now.getFullYear();
  const payrollFilterCount =
    (month !== defaultMonth ? 1 : 0) +
    (year !== defaultYear ? 1 : 0) +
    (payrollStatus !== "all" ? 1 : 0);

  useEffect(() => {
    if (!payrollFilterOpen) return;
    const handleOutside = (event) => {
      if (payrollFilterRef.current && !payrollFilterRef.current.contains(event.target)) {
        setPayrollFilterOpen(false);
      }
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") setPayrollFilterOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [payrollFilterOpen]);

  const switchTab = (tab) => {
    setActiveTab(tab);
    setPayrollFilterOpen(false);
    const next = new URLSearchParams(searchParams);
    if (tab === "payroll") next.delete("tab");
    else next.set("tab", tab);
    setSearchParams(next, { replace: true });
  };

  // Load small staff & account dropdowns lazily once
  const ensureDropdownsLoaded = useCallback(async () => {
    const tasks = [];
    if (staffOptions.length === 0) {
      tasks.push(
        axiosInstance
          .get("/v1/staff", { params: { status: "active", limit: 200 } })
          .then((res) => {
            if (res.data?.success) setStaffOptions(res.data.data || []);
          })
          .catch(() => { })
      );
    }
    if (accounts.length === 0) {
      tasks.push(
        axiosInstance
          .get("/accounts")
          .then((res) => {
            if (res.data?.success) setAccounts(res.data.data || []);
          })
          .catch(() => { })
      );
    }
    await Promise.all(tasks);
  }, [staffOptions.length, accounts.length]);

  // Fetch Tab 1: Monthly Payroll
  const fetchPayroll = useCallback(async () => {
    const seq = ++payrollSeq.current;
    setPayrollLoading(true);
    try {
      const params = {
        month,
        year,
        page: payrollPage,
        limit: payrollLimit,
        ...(payrollStatus !== "all" ? { status: payrollStatus } : {}),
        ...(payrollSearch.trim() ? { search: payrollSearch.trim() } : {}),
      };
      const res = await axiosInstance.get("/payroll/v1/monthly", { params });
      if (seq !== payrollSeq.current) return;
      if (res.data?.success) {
        setPayrollRows(res.data.data || []);
        setPayrollTotal(Number(res.data.total || 0));
        setPayrollTotalPages(Math.max(1, Number(res.data.totalPages || 1)));
        if (res.data.stats) setPayrollStats(res.data.stats);
      }
    } catch (err) {
      if (seq !== payrollSeq.current) return;
      toast.error(err.response?.data?.message || "মাসিক বেতন তালিকা লোড করা যায়নি");
    } finally {
      if (seq === payrollSeq.current) setPayrollLoading(false);
    }
  }, [month, year, payrollPage, payrollLimit, payrollStatus, payrollSearch]);

  useEffect(() => {
    if (activeTab === "payroll") fetchPayroll();
  }, [activeTab, fetchPayroll]);

  useEffect(() => {
    setPayrollPage(1);
  }, [month, year, payrollStatus, payrollSearch]);

  // Fetch Tab 2: Salary Setup (paginated staff-merged view)
  const fetchSetups = useCallback(async () => {
    const seq = ++setupSeq.current;
    setSetupLoading(true);
    try {
      const params = {
        mode: "staff",
        tab: setupFilter,
        page: setupPage,
        limit: setupLimit,
        ...(setupSearch.trim() ? { search: setupSearch.trim() } : {}),
      };
      const res = await axiosInstance.get("/v1/salary-setup", { params });
      if (seq !== setupSeq.current) return;
      if (res.data?.success) {
        setSetupRows(res.data.data || []);
        setSetupTotal(Number(res.data.total || 0));
        setSetupTotalPages(Math.max(1, Number(res.data.totalPages || 1)));
        if (res.data.stats) setSetupStats(res.data.stats);
      }
    } catch (err) {
      if (seq !== setupSeq.current) return;
      toast.error(err.response?.data?.message || "বেতন কাঠামো লোড করা যায়নি");
    } finally {
      if (seq === setupSeq.current) setSetupLoading(false);
    }
  }, [setupFilter, setupPage, setupLimit, setupSearch]);

  useEffect(() => {
    if (activeTab === "setup") fetchSetups();
  }, [activeTab, fetchSetups]);

  useEffect(() => {
    setSetupPage(1);
  }, [setupFilter, setupSearch]);

  // Fetch Tab 3: Advances
  const fetchAdvances = useCallback(async () => {
    const seq = ++advSeq.current;
    setAdvLoading(true);
    try {
      const params = {
        page: advPage,
        limit: advLimit,
        ...(advStatus !== "all" ? { status: advStatus } : {}),
        ...(advSearch.trim() ? { search: advSearch.trim() } : {}),
      };
      const res = await axiosInstance.get("/payroll/v1/advance", { params });
      if (seq !== advSeq.current) return;
      if (res.data?.success) {
        setAdvRows(res.data.data || []);
        setAdvTotal(Number(res.data.total || 0));
        setAdvTotalPages(Math.max(1, Number(res.data.totalPages || 1)));
        if (res.data.stats) setAdvStats(res.data.stats);
      }
    } catch (err) {
      if (seq !== advSeq.current) return;
      toast.error(err.response?.data?.message || "অগ্রিম বেতনের তালিকা লোড করা যায়নি");
    } finally {
      if (seq === advSeq.current) setAdvLoading(false);
    }
  }, [advPage, advLimit, advStatus, advSearch]);

  useEffect(() => {
    if (activeTab === "advance") fetchAdvances();
  }, [activeTab, fetchAdvances]);

  useEffect(() => {
    setAdvPage(1);
  }, [advStatus, advSearch]);

  // Actions
  const handleGeneratePayroll = async () => {
    setGenerating(true);
    try {
      const res = await axiosInstance.post("/payroll/v1/generate", {
        month: Number(month),
        year: Number(year),
      });
      if (res.data?.success) {
        toast.success(res.data.message);
        fetchPayroll();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "বেতন শিট তৈরি করা যায়নি");
    } finally {
      setGenerating(false);
    }
  };

  const handlePaySubmit = async (payload) => {
    setBusy(true);
    try {
      const res = await axiosInstance.post("/payroll/v1/pay", payload);
      if (res.data?.success) {
        toast.success(res.data.message || "বেতন পরিশোধ সম্পন্ন!");
        const salaryId = payload.monthly_salary_id;
        setPayRecord(null);
        fetchPayroll();
        if (salaryId) openPayslip(salaryId);
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "বেতন পরিশোধ ব্যর্থ হয়েছে");
    } finally {
      setBusy(false);
    }
  };

  const handleAdjustSubmit = async (id, payload) => {
    setBusy(true);
    try {
      const res = await axiosInstance.put(`/payroll/v1/adjust/${id}`, payload);
      if (res.data?.success) {
        toast.success(res.data.message || "বেতন সমন্বয় হয়েছে!");
        setAdjustRecord(null);
        fetchPayroll();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "সমন্বয় সংরক্ষণ ব্যর্থ হয়েছে");
    } finally {
      setBusy(false);
    }
  };

  const openPayslip = async (salaryId) => {
    try {
      const res = await axiosInstance.get(`/payroll/v1/payslip/${salaryId}`);
      if (res.data?.success) setPayslipData(res.data.data);
    } catch {
      toast.error("পে-স্লিপ লোড করা যায়নি");
    }
  };

  const handleSetupSubmit = async (setupId, payload) => {
    setBusy(true);
    try {
      const res = setupId
        ? await axiosInstance.put(`/v1/salary-setup/${setupId}`, payload)
        : await axiosInstance.post("/v1/salary-setup", payload);
      if (res.data?.success) {
        toast.success(res.data.message || "বেতন কাঠামো সংরক্ষিত হয়েছে!");
        setSetupModal(null);
        fetchSetups();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "সংরক্ষণ ব্যর্থ হয়েছে");
    } finally {
      setBusy(false);
    }
  };

  const handleAdvanceSubmit = async (payload) => {
    setBusy(true);
    try {
      const res = await axiosInstance.post("/payroll/v1/advance", payload);
      if (res.data?.success) {
        toast.success(res.data.message || "অগ্রিম প্রদান সম্পন্ন!");
        setAdvModalOpen(false);
        fetchAdvances();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "অগ্রিম প্রদান ব্যর্থ হয়েছে");
    } finally {
      setBusy(false);
    }
  };

  const executeConfirm = async () => {
    if (!confirmAction) return;
    setBusy(true);
    try {
      if (confirmAction.type === "delete-monthly") {
        const res = await axiosInstance.delete(`/payroll/v1/monthly/${confirmAction.id}`);
        toast.success(res.data?.message || "মুছে ফেলা হয়েছে");
        fetchPayroll();
      } else if (confirmAction.type === "delete-setup") {
        const res = await axiosInstance.delete(`/v1/salary-setup/${confirmAction.id}`);
        toast.success(res.data?.message || "বেতন কাঠামো মুছে ফেলা হয়েছে");
        fetchSetups();
      }
      setConfirmAction(null);
    } catch (err) {
      toast.error(err.response?.data?.message || "অপারেশন সম্পন্ন হয়নি");
    } finally {
      setBusy(false);
    }
  };

  // Exports
  const monthLabel = MONTHS.find((m) => m.value === Number(month))?.label || month;
  const exportPayroll = async (kind) => {
    setExporting(true);
    try {
      const params = {
        month,
        year,
        ...(payrollStatus !== "all" ? { status: payrollStatus } : {}),
        ...(payrollSearch.trim() ? { search: payrollSearch.trim() } : {}),
      };
      if (kind === "csv") {
        await downloadBackendCsv("/payroll/v1/monthly/export", params, `payroll-${year}-${month}`);
        toast.success("CSV ডাউনলোড সম্পন্ন");
      } else if (kind === "excel") {
        await downloadBackendExcel("/payroll/v1/monthly/export", params, "Monthly Payroll", `payroll-${year}-${month}`);
        toast.success("Excel ডাউনলোড সম্পন্ন");
      } else {
        await downloadBackendPdf("/payroll/v1/monthly/export", params, {
          title: `মাসিক বেতন শিট — ${monthLabel} ${toBnNumber(year)}`,
          madrasa: currentMadrasa,
          summaryItems: [
            { label: "মোট স্টাফ", value: toBnNumber(payrollStats.totalStaff) },
            { label: "মোট প্রদেয়", value: fmtTk(payrollStats.totalPayable) },
            { label: "পরিশোধিত", value: fmtTk(payrollStats.totalPaid) },
            { label: "বকেয়া", value: fmtTk(payrollStats.totalDue) },
          ],
        });
      }
    } catch (err) {
      toast.error(err.message || "এক্সপোর্ট ব্যর্থ হয়েছে");
    } finally {
      setExporting(false);
    }
  };

  const exportSetups = async (kind) => {
    setExporting(true);
    try {
      const params = {
        tab: setupFilter,
        ...(setupSearch.trim() ? { search: setupSearch.trim() } : {}),
      };
      if (kind === "csv") {
        await downloadBackendCsv("/v1/salary-setup/export", params, "salary-setup");
        toast.success("CSV ডাউনলোড সম্পন্ন");
      } else if (kind === "excel") {
        await downloadBackendExcel("/v1/salary-setup/export", params, "Salary Setup", "salary-setup");
        toast.success("Excel ডাউনলোড সম্পন্ন");
      } else {
        await downloadBackendPdf("/v1/salary-setup/export", params, {
          title: "বেতন কাঠামো প্রতিবেদন",
          madrasa: currentMadrasa,
          summaryItems: [
            { label: "মোট স্টাফ", value: toBnNumber(setupStats.totalStaff) },
            { label: "নির্ধারিত", value: toBnNumber(setupStats.configured) },
            { label: "বাকি", value: toBnNumber(setupStats.pending) },
            { label: "মাসিক মোট বেতন", value: fmtTk(setupStats.totalMonthlyGross) },
          ],
        });
      }
    } catch (err) {
      toast.error(err.message || "এক্সপোর্ট ব্যর্থ হয়েছে");
    } finally {
      setExporting(false);
    }
  };

  // Context-aware 4 KPI Cards
  const kpiCards =
    activeTab === "setup"
      ? [
        { label: "মোট সক্রিয় স্টাফ", value: `${toBnNumber(setupStats.totalStaff)} জন`, icon: Users, topBorder: "border-t-[#123628]", iconBg: "bg-[#e7f3ee]", iconColor: "text-[#123628]" },
        { label: "কাঠামো নির্ধারিত", value: `${toBnNumber(setupStats.configured)} জন`, icon: CheckCircle2, topBorder: "border-t-[#1C7D5A]", iconBg: "bg-[#e7f8ef]", iconColor: "text-[#1C7D5A]" },
        { label: "নির্ধারণ বাকি", value: `${toBnNumber(setupStats.pending)} জন`, icon: AlertCircle, topBorder: "border-t-[#EAB33C]", iconBg: "bg-[#fef7e6]", iconColor: "text-[#1e293b]" },
        { label: "মাসিক মোট বেতন", value: fmtTk(setupStats.totalMonthlyGross), icon: DollarSign, topBorder: "border-t-[#F59E0B]", iconBg: "bg-[#fff6e0]", iconColor: "text-[#d97706]" },
      ]
      : activeTab === "advance"
        ? [
          { label: "মোট অগ্রিম প্রদান", value: fmtTk(advStats.totalGiven), icon: Wallet, topBorder: "border-t-[#123628]", iconBg: "bg-[#e7f3ee]", iconColor: "text-[#123628]" },
          { label: "চলমান বকেয়া", value: fmtTk(advStats.totalBalance), icon: Clock, topBorder: "border-t-[#EAB33C]", iconBg: "bg-[#fef7e6]", iconColor: "text-[#1e293b]" },
          { label: "সমন্বিত / আদায়", value: fmtTk(advStats.totalRecovered), icon: CheckCircle2, topBorder: "border-t-[#1C7D5A]", iconBg: "bg-[#e7f8ef]", iconColor: "text-[#1C7D5A]" },
          { label: "চলমান সংখ্যা", value: `${toBnNumber(advStats.openCount)} টি`, icon: AlertCircle, topBorder: "border-t-[#F59E0B]", iconBg: "bg-[#fff6e0]", iconColor: "text-[#d97706]" },
        ]
        : [
          { label: "মোট প্রদেয় বেতন", value: fmtTk(payrollStats.totalPayable), icon: Banknote, topBorder: "border-t-[#123628]", iconBg: "bg-[#e7f3ee]", iconColor: "text-[#123628]" },
          { label: "মোট পরিশোধিত", value: fmtTk(payrollStats.totalPaid), icon: CheckCircle2, topBorder: "border-t-[#1C7D5A]", iconBg: "bg-[#e7f8ef]", iconColor: "text-[#1C7D5A]" },
          { label: "মোট বকেয়া", value: fmtTk(payrollStats.totalDue), icon: Clock, topBorder: "border-t-[#EAB33C]", iconBg: "bg-[#fef7e6]", iconColor: "text-[#1e293b]" },
          { label: "পরিশোধ সম্পন্ন", value: `${toBnNumber(payrollStats.paidCount)} / ${toBnNumber(payrollStats.totalStaff)}`, icon: Users, topBorder: "border-t-[#F59E0B]", iconBg: "bg-[#fff6e0]", iconColor: "text-[#d97706]" },
        ];

  return (
    <div className="space-y-5 animate-in fade-in duration-300 pb-6">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-[8px] bg-gradient-to-br from-[#0f3829] via-[#175c43] to-[#1C7D5A] px-6 py-7 sm:px-8 sm:py-8 shadow-[0_14px_30px_-14px_rgba(18,54,40,0.45)]">
        <div className="pointer-events-none absolute -top-20 -right-12 h-64 w-64 rounded-full bg-white/8 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-[#EAB33C]/15 blur-3xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/15 text-[11px] font-bold text-white/90 backdrop-blur-xs">
              <Banknote className="w-3.5 h-3.5 text-[#EAB33C]" />
              বেতন ও ভাতা মডিউল
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              বেতন প্রদান ব্যবস্থাপনা
            </h1>
            <p className="text-xs sm:text-sm text-emerald-50/85 max-w-xl leading-relaxed">
              মাসিক বেতন তৈরি, পরিশোধ — সবকিছু এক জায়গায়, নিরাপদ ও দ্রুত।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={async () => {
                await ensureDropdownsLoaded();
                setSetupModal({ staff: null, setup: null });
              }}
              className="px-5 py-2.5 rounded-lg bg-white text-[#123628] hover:bg-emerald-50 text-sm font-extrabold shadow-xs transition-all inline-flex items-center gap-2 cursor-pointer"
            >
              <DollarSign className="w-4 h-4 text-[#1C7D5A]" />
              বেতন নির্ধারণ
            </button>
            <button
              type="button"
              onClick={handleGeneratePayroll}
              disabled={generating}
              className="px-5 py-2.5 rounded-lg bg-[#EAB33C] hover:bg-[#dca229] text-white text-sm font-extrabold transition-all inline-flex items-center gap-2 cursor-pointer disabled:opacity-70"
            >
              {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              {monthLabel} বেতন তৈরি
            </button>
          </div>
        </div>
      </section>

      {/* 4 KPI Summary Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card, i) => {
          const Icon = card.icon;
          return (
            <div
              key={i}
              className={`bg-white rounded-xl border border-slate-100 border-t-[3px] ${card.topBorder} px-5 py-4 shadow-[0_6px_18px_-10px_rgba(15,23,42,0.12)]`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-slate-500">{card.label}</p>
                  <p className="text-xl sm:text-2xl font-black text-[#0f172a] mt-2 leading-none">
                    {card.value}
                  </p>
                </div>
                <div className={`w-9 h-9 rounded-lg ${card.iconBg} flex items-center justify-center shrink-0`}>
                  <Icon className={`w-4.5 h-4.5 ${card.iconColor}`} />
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {/* Tab Bar */}
      <section className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 bg-white rounded-full border border-slate-200/80 shadow-xs self-start overflow-x-auto max-w-full">
          {[
            { id: "payroll", label: "মাসিক বেতন", icon: Banknote },
            { id: "setup", label: "বেতন কাঠামো", icon: DollarSign },
            { id: "advance", label: "অগ্রিম ও ঋণ", icon: Wallet },
          ].map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => switchTab(t.id)}
                className={`px-4 py-2 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${active ? "bg-[#1C7D5A] text-white shadow-xs" : "text-slate-600 hover:text-[#123628]"
                  }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Context-aware Toolbar */}
        {activeTab === "payroll" && (
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative" ref={payrollFilterRef}>
              <button
                type="button"
                onClick={() => setPayrollFilterOpen((prev) => !prev)}
                aria-haspopup="dialog"
                aria-expanded={payrollFilterOpen}
                className={`px-3.5 py-2 rounded-[8px] border text-xs font-bold inline-flex items-center gap-2 transition-all cursor-pointer shadow-xs ${payrollFilterOpen || payrollFilterCount > 0
                  ? "bg-[#1C7D5A]/10 border-[#1C7D5A] text-[#1C7D5A]"
                  : "bg-white border-slate-200 text-slate-700 hover:border-[#1C7D5A] hover:text-[#1C7D5A]"
                  }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-[#1C7D5A]" />
                <span>ফিল্টার</span>
                {payrollFilterCount > 0 && (
                  <span className="px-1.5 py-0.5 text-[10px] leading-none font-black rounded-full bg-[#1C7D5A] text-white">
                    {toBnNumber(payrollFilterCount)}
                  </span>
                )}
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform duration-200 ${payrollFilterOpen ? "rotate-180" : ""
                    }`}
                />
              </button>

              {payrollFilterOpen && (
                <div
                  role="dialog"
                  aria-label="বেতন ফিল্টার"
                  className="absolute left-0 sm:left-auto sm:right-0 mt-2 w-[300px] bg-white border border-slate-200 rounded-[8px] shadow-xl z-50 overflow-hidden animate-in fade-in zoom-in-95 duration-150"
                >
                  <div className="px-4 py-3 bg-[#f4f7f5] border-b border-slate-100 flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <SlidersHorizontal className="w-3.5 h-3.5 text-[#1C7D5A]" />
                      <span className="text-xs font-extrabold text-[#123628]">ফিল্টার</span>
                    </div>
                    {payrollFilterCount > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setMonth(defaultMonth);
                          setYear(defaultYear);
                          setPayrollStatus("all");
                        }}
                        className="text-[11px] font-bold text-rose-600 hover:text-rose-700 cursor-pointer"
                      >
                        রিসেট
                      </button>
                    )}
                  </div>

                  <div className="p-4 space-y-3">
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          মাস
                        </label>
                        <select
                          value={month}
                          onChange={(e) => setMonth(Number(e.target.value))}
                          className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
                        >
                          {MONTHS.map((m) => (
                            <option key={m.value} value={m.value}>{m.label}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 mb-1">
                          বছর
                        </label>
                        <select
                          value={year}
                          onChange={(e) => setYear(Number(e.target.value))}
                          className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
                        >
                          {YEARS.map((y) => (
                            <option key={y} value={y}>{toBnNumber(y)}</option>
                          ))}
                        </select>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 mb-1">
                        স্ট্যাটাস
                      </label>
                      <select
                        value={payrollStatus}
                        onChange={(e) => setPayrollStatus(e.target.value)}
                        className="w-full px-2.5 py-2 bg-slate-50 border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
                      >
                        <option value="all">সকল স্ট্যাটাস</option>
                        <option value="unpaid">বকেয়া</option>
                        <option value="partial">আংশিক</option>
                        <option value="paid">পরিশোধিত</option>
                      </select>
                    </div>
                  </div>

                  <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-100 flex justify-end">
                    <button
                      type="button"
                      onClick={() => setPayrollFilterOpen(false)}
                      className="px-3.5 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#166649] text-white text-xs font-bold cursor-pointer transition-colors"
                    >
                      সম্পন্ন
                    </button>
                  </div>
                </div>
              )}
            </div>
            <div className="relative w-full sm:w-56">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                value={payrollSearchInput}
                onChange={(e) => setPayrollSearchInput(e.target.value)}
                placeholder="নাম বা আইডি খুঁজুন..."
                className="w-full pl-9 pr-7 py-2 bg-white border border-slate-200 rounded-full text-xs font-medium focus:outline-none focus:border-[#1C7D5A]"
              />
              {payrollSearchInput && (
                <button type="button" onClick={() => setPayrollSearchInput("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
            <ExportMenu
              label="ডাউনলোড"
              pdfLabel="PDF ডাউনলোড"
              excelLabel="Excel ডাউনলোড"
              csvLabel="CSV ডাউনলোড"
              disabled={payrollLoading || exporting}
              pdfLoading={exporting}
              onExportPDF={() => exportPayroll("pdf")}
              onExportExcel={() => exportPayroll("excel")}
              onExportCSV={() => exportPayroll("csv")}
            />
          </div>
        )}

        {activeTab === "setup" && (
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={setupFilter}
              onChange={(e) => setSetupFilter(e.target.value)}
              aria-label="বেতন কাঠামো ফিল্টার"
              className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:outline-none focus:border-[#1C7D5A] cursor-pointer"
            >
              <option value="all">সকল</option>
              <option value="configured">নির্ধারিত</option>
              <option value="pending">বাকি</option>
            </select>
            <div className="relative w-full sm:w-56">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                value={setupSearchInput}
                onChange={(e) => setSetupSearchInput(e.target.value)}
                placeholder="নাম বা আইডি খুঁজুন..."
                className="w-full pl-9 pr-7 py-2 bg-white border border-slate-200 rounded-full text-xs font-medium focus:outline-none focus:border-[#1C7D5A]"
              />
              {setupSearchInput && (
                <button type="button" onClick={() => setSetupSearchInput("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
            <ExportMenu
              label="ডাউনলোড"
              pdfLabel="PDF ডাউনলোড"
              excelLabel="Excel ডাউনলোড"
              csvLabel="CSV ডাউনলোড"
              disabled={setupLoading || exporting}
              pdfLoading={exporting}
              onExportPDF={() => exportSetups("pdf")}
              onExportExcel={() => exportSetups("excel")}
              onExportCSV={() => exportSetups("csv")}
            />
          </div>
        )}

        {activeTab === "advance" && (
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={advStatus}
              onChange={(e) => setAdvStatus(e.target.value)}
              className="px-3 py-2 bg-white border border-slate-200 rounded-lg text-xs font-bold text-slate-700 focus:outline-none focus:border-[#1C7D5A] cursor-pointer"
            >
              <option value="all">সকল স্ট্যাটাস</option>
              <option value="open">চলমান</option>
              <option value="adjusted">সমন্বিত</option>
              <option value="cancelled">বাতিল</option>
            </select>
            <div className="relative w-full sm:w-56">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-slate-400" />
              <input
                type="text"
                value={advSearchInput}
                onChange={(e) => setAdvSearchInput(e.target.value)}
                placeholder="নাম, আইডি বা কারণ..."
                className="w-full pl-9 pr-7 py-2 bg-white border border-slate-200 rounded-full text-xs font-medium focus:outline-none focus:border-[#1C7D5A]"
              />
              {advSearchInput && (
                <button type="button" onClick={() => setAdvSearchInput("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 cursor-pointer">
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={async () => {
                await ensureDropdownsLoaded();
                setAdvModalOpen(true);
              }}
              className="px-4 py-2 rounded-lg bg-[#1C7D5A] hover:bg-[#166649] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" /> অগ্রিম প্রদান
            </button>
          </div>
        )}
      </section>

      {/* TAB 1 TABLE: Monthly Payroll */}
      {activeTab === "payroll" && (
        <section className="bg-white rounded-[8px] border border-slate-100 shadow-[0_8px_24px_-14px_rgba(15,23,42,0.12)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px]">
              <thead>
                <tr className="bg-[#f4f7f5] whitespace-nowrap border-b border-slate-100 text-[#475569] text-xs font-extrabold">
                  <th className="px-4 py-3.5 text-left">শিক্ষক / স্টাফ</th>
                  <th className="px-4 py-3.5 text-right">মূল + ভাতা</th>
                  <th className="px-4 py-3.5 text-right">বোনাস</th>
                  <th className="px-4 py-3.5 text-right">কর্তন</th>
                  <th className="px-4 py-3.5 text-right">নেট প্রদেয়</th>
                  <th className="px-4 py-3.5 text-right">পরিশোধিত</th>
                  <th className="px-4 py-3.5 text-right">বকেয়া</th>
                  <th className="px-4 py-3.5 text-center">স্ট্যাটাস</th>
                  <th className="px-4 py-3.5 text-center">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {payrollLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td className="px-4 py-4"><div className="h-4 w-36 bg-slate-200 rounded" /></td>
                      <td className="px-4 py-4"><div className="h-3 w-16 bg-slate-200 rounded ml-auto" /></td>
                      <td className="px-4 py-4"><div className="h-3 w-14 bg-slate-100 rounded ml-auto" /></td>
                      <td className="px-4 py-4"><div className="h-3 w-14 bg-slate-100 rounded ml-auto" /></td>
                      <td className="px-4 py-4"><div className="h-3 w-16 bg-slate-200 rounded ml-auto" /></td>
                      <td className="px-4 py-4"><div className="h-3 w-16 bg-slate-200 rounded ml-auto" /></td>
                      <td className="px-4 py-4"><div className="h-3 w-16 bg-slate-200 rounded ml-auto" /></td>
                      <td className="px-4 py-4"><div className="h-6 w-16 bg-slate-200 rounded-full mx-auto" /></td>
                      <td className="px-4 py-4"><div className="h-7 w-24 bg-slate-100 rounded mx-auto" /></td>
                    </tr>
                  ))
                ) : payrollRows.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-16 text-center">
                      <div className="w-14 h-14 mx-auto rounded-full bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center mb-3">
                        <Banknote className="w-7 h-7" />
                      </div>
                      <p className="text-sm font-bold text-slate-700">
                        {monthLabel} {toBnNumber(year)}-এর কোনো বেতন শিট পাওয়া যায়নি
                      </p>
                      <p className="text-xs text-slate-400 mt-1">
                        উপরের "{monthLabel} বেতন তৈরি" বাটনে ক্লিক করে একসাথে সবার বেতন শিট তৈরি করুন।
                      </p>
                    </td>
                  </tr>
                ) : (
                  payrollRows.map((rec) => {
                    const staff = rec.staff_info || {};
                    const deductions = Number(rec.absent_deduction || 0) + Number(rec.advance_deduction || 0);
                    const badge = STATUS_BADGE[rec.status] || STATUS_BADGE.unpaid;
                    const rid = rec.id || rec._id;
                    return (
                      <tr key={rid} className="hover:bg-[#f7faf8] transition-colors">
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="flex items-center gap-3">
                            {staff.photo ? (
                              <img src={staff.photo} alt={staff.name} loading="lazy" className="w-9 h-9 rounded-full object-cover border border-amber-200 shrink-0" />
                            ) : (
                              <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${getAvatarTone(rec.staff_id)}`}>
                                {getStudentInitials(staff.name || rec.staff_name)}
                              </div>
                            )}
                            <div>
                              <p className="text-sm font-bold text-slate-800">{staff.name || rec.staff_name}</p>
                              <p className="text-[11px] font-semibold text-slate-400">
                                {staff.employeeID || rec.employee_code} · {staff.designation || rec.designation_name || "—"}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-right text-xs font-bold text-slate-700 whitespace-nowrap">{fmtTk(rec.gross_salary)}</td>
                        <td className="px-4 py-3.5 text-right text-xs font-bold text-emerald-700 whitespace-nowrap">{rec.bonus > 0 ? `+${fmtTk(rec.bonus)}` : "—"}</td>
                        <td className="px-4 py-3.5 text-right text-xs font-bold text-rose-600 whitespace-nowrap">{deductions > 0 ? `-${fmtTk(deductions)}` : "—"}</td>
                        <td className="px-4 py-3.5 text-right text-xs sm:text-sm font-black text-slate-900 whitespace-nowrap">{fmtTk(rec.net_payable)}</td>
                        <td className="px-4 py-3.5 text-right text-xs font-extrabold text-emerald-700 whitespace-nowrap">{fmtTk(rec.paid_amount)}</td>
                        <td className="px-4 py-3.5 text-right text-xs font-extrabold text-rose-600 whitespace-nowrap">{fmtTk(rec.due_amount)}</td>
                        <td className="px-4 py-3.5 text-center whitespace-nowrap">
                          <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${badge.cls}`}>
                            {badge.label}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="flex items-center justify-center gap-1.5">
                            {rec.status !== "paid" && (
                              <button
                                type="button"
                                onClick={async () => {
                                  await ensureDropdownsLoaded();
                                  setPayRecord(rec);
                                }}
                                title="বেতন পরিশোধ"
                                className="px-2.5 py-1.5 rounded-lg bg-[#1C7D5A] hover:bg-[#166649] text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <CreditCard className="w-3 h-3" /> প্রদান
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setAdjustRecord(rec)}
                              title="বোনাস/কর্তন সমন্বয়"
                              className="p-1.5 rounded-lg text-slate-600 hover:bg-slate-100 cursor-pointer"
                            >
                              <Sliders className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openPayslip(rid)}
                              title="পে-স্লিপ প্রিন্ট"
                              className="p-1.5 rounded-lg text-[#1C7D5A] hover:bg-[#e8f5f0] cursor-pointer"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>
                            {Number(rec.paid_amount || 0) === 0 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setConfirmAction({
                                    type: "delete-monthly",
                                    id: rid,
                                    title: "বেতন শিট মুছে ফেলুন",
                                    description: `${staff.name || rec.staff_name}-এর এই মাসের বেতন শিট মুছে ফেলতে চান?`,
                                  })
                                }
                                title="মুছুন"
                                className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <ServerPagination
            page={payrollPage}
            limit={payrollLimit}
            total={payrollTotal}
            totalPages={payrollTotalPages}
            onPageChange={setPayrollPage}
            onLimitChange={(n) => {
              setPayrollLimit(n);
              setPayrollPage(1);
            }}
            itemLabel="টি রেকর্ড"
          />
        </section>
      )}

      {/* TAB 2 TABLE: Salary Setup */}
      {activeTab === "setup" && (
        <section className="bg-white rounded-[8px] border border-slate-100 shadow-[0_8px_24px_-14px_rgba(15,23,42,0.12)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px]">
              <thead>
                <tr className="bg-[#f4f7f5] border-b border-slate-100 text-[#475569] text-xs font-extrabold">
                  <th className="px-4 py-3.5 text-left">শিক্ষক / স্টাফ</th>
                  <th className="px-4 py-3.5 text-right">মূল বেতন</th>
                  <th className="px-4 py-3.5 text-right">বাড়ি ভাড়া</th>
                  <th className="px-4 py-3.5 text-right">চিকিৎসা</th>
                  <th className="px-4 py-3.5 text-right">যাতায়াত</th>
                  <th className="px-4 py-3.5 text-right">অন্যান্য</th>
                  <th className="px-4 py-3.5 text-right">মোট বেতন</th>
                  <th className="px-4 py-3.5 text-center">স্ট্যাটাস</th>
                  <th className="px-4 py-3.5 text-center">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {setupLoading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td className="px-4 py-4"><div className="h-4 w-36 bg-slate-200 rounded" /></td>
                      <td className="px-4 py-4"><div className="h-3 w-16 bg-slate-200 rounded ml-auto" /></td>
                      <td className="px-4 py-4"><div className="h-3 w-14 bg-slate-100 rounded ml-auto" /></td>
                      <td className="px-4 py-4"><div className="h-3 w-14 bg-slate-100 rounded ml-auto" /></td>
                      <td className="px-4 py-4"><div className="h-3 w-14 bg-slate-100 rounded ml-auto" /></td>
                      <td className="px-4 py-4"><div className="h-3 w-14 bg-slate-100 rounded ml-auto" /></td>
                      <td className="px-4 py-4"><div className="h-3 w-16 bg-slate-200 rounded ml-auto" /></td>
                      <td className="px-4 py-4"><div className="h-6 w-16 bg-slate-200 rounded-full mx-auto" /></td>
                      <td className="px-4 py-4"><div className="h-7 w-20 bg-slate-100 rounded mx-auto" /></td>
                    </tr>
                  ))
                ) : setupRows.length === 0 ? (
                  <tr>
                    <td colSpan={9} className="py-16 text-center text-sm font-bold text-slate-500">
                      কোনো স্টাফ পাওয়া যায়নি
                    </td>
                  </tr>
                ) : (
                  setupRows.map(({ staff, setup, hasSetup }) => (
                    <tr key={staff.id || staff._id} className="hover:bg-[#f7faf8] transition-colors">
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          {staff.photo ? (
                            <img src={staff.photo} alt={staff.name} loading="lazy" className="w-9 h-9 rounded-full object-cover border border-amber-200 shrink-0" />
                          ) : (
                            <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${getAvatarTone(staff.id)}`}>
                              {getStudentInitials(staff.name)}
                            </div>
                          )}
                          <div>
                            <p className="text-sm font-bold text-slate-800">{staff.name}</p>
                            <p className="text-[11px] font-semibold text-slate-400">
                              {staff.employeeID} · {staff.designation || staff.role}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-right text-xs font-bold text-slate-700">{hasSetup ? fmtTk(setup.basic_salary) : "—"}</td>
                      <td className="px-4 py-3.5 text-right text-xs font-medium text-slate-600">{hasSetup ? fmtTk(setup.house_rent) : "—"}</td>
                      <td className="px-4 py-3.5 text-right text-xs font-medium text-slate-600">{hasSetup ? fmtTk(setup.medical_allowance) : "—"}</td>
                      <td className="px-4 py-3.5 text-right text-xs font-medium text-slate-600">{hasSetup ? fmtTk(setup.transport_allowance) : "—"}</td>
                      <td className="px-4 py-3.5 text-right text-xs font-medium text-slate-600">{hasSetup ? fmtTk(setup.other_allowance) : "—"}</td>
                      <td className="px-4 py-3.5 text-right text-xs sm:text-sm font-black text-[#123628]">{hasSetup ? fmtTk(setup.gross_salary) : "—"}</td>
                      <td className="px-4 py-3.5 text-center">
                        <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${hasSetup ? "bg-emerald-50 text-emerald-700 border border-emerald-200/70" : "bg-amber-50 text-amber-700 border border-amber-200/70"}`}>
                          {hasSetup ? "নির্ধারিত" : "বাকি"}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center whitespace-nowrap">
                        {hasSetup ? (
                          <div className="flex items-center justify-center gap-1.5">
                            <button type="button" onClick={() => setSetupModal({ staff, setup })} className="p-1.5 rounded-lg text-[#1C7D5A] hover:bg-[#e8f5f0] cursor-pointer" title="এডিট">
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmAction({
                                  type: "delete-setup",
                                  id: setup.id || setup._id,
                                  title: "বেতন কাঠামো মুছে ফেলুন",
                                  description: `${staff.name}-এর বর্তমান বেতন কাঠামো মুছে ফেলতে চান?`,
                                })
                              }
                              className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                              title="মুছুন"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setSetupModal({ staff, setup: null })}
                            className="px-3 py-1.5 rounded-lg bg-[#1C7D5A] hover:bg-[#166649] text-white text-[11px] font-extrabold cursor-pointer"
                          >
                            নির্ধারণ করুন
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <ServerPagination
            page={setupPage}
            limit={setupLimit}
            total={setupTotal}
            totalPages={setupTotalPages}
            onPageChange={setSetupPage}
            onLimitChange={(n) => {
              setSetupLimit(n);
              setSetupPage(1);
            }}
            itemLabel="জন স্টাফ"
          />
        </section>
      )}

      {/* TAB 3 TABLE: Advance & Loans */}
      {activeTab === "advance" && (
        <section className="bg-white rounded-[8px] border border-slate-100 shadow-[0_8px_24px_-14px_rgba(15,23,42,0.12)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead>
                <tr className="bg-[#f4f7f5] border-b border-slate-100 text-[#475569] text-xs font-extrabold">
                  <th className="px-4 py-3.5 text-left">শিক্ষক / স্টাফ</th>
                  <th className="px-4 py-3.5 text-left">তারিখ</th>
                  <th className="px-4 py-3.5 text-right">পরিমাণ</th>
                  <th className="px-4 py-3.5 text-center">মাধ্যম</th>
                  <th className="px-4 py-3.5 text-left">কারণ</th>
                  <th className="px-4 py-3.5 text-center">স্ট্যাটাস</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {advLoading ? (
                  Array.from({ length: 4 }).map((_, i) => (
                    <tr key={i} className="animate-pulse">
                      <td className="px-4 py-4"><div className="h-4 w-36 bg-slate-200 rounded" /></td>
                      <td className="px-4 py-4"><div className="h-3 w-20 bg-slate-200 rounded" /></td>
                      <td className="px-4 py-4"><div className="h-3 w-16 bg-slate-200 rounded ml-auto" /></td>
                      <td className="px-4 py-4"><div className="h-5 w-16 bg-slate-100 rounded mx-auto" /></td>
                      <td className="px-4 py-4"><div className="h-3 w-32 bg-slate-100 rounded" /></td>
                      <td className="px-4 py-4"><div className="h-6 w-16 bg-slate-200 rounded-full mx-auto" /></td>
                    </tr>
                  ))
                ) : advRows.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-16 text-center text-sm font-bold text-slate-500">
                      কোনো অগ্রিম বেতনের রেকর্ড পাওয়া যায়নি
                    </td>
                  </tr>
                ) : (
                  advRows.map((adv) => {
                    const staff = adv.staff_info || {};
                    const badge = ADV_STATUS_BADGE[adv.status] || ADV_STATUS_BADGE.open;
                    return (
                      <tr key={adv.id || adv._id} className="hover:bg-[#f7faf8] transition-colors">
                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <p className="text-sm font-bold text-slate-800">{staff.name || adv.staff_name}</p>
                          <p className="text-[11px] font-semibold text-slate-400">
                            {staff.employeeID || adv.employee_code} · {staff.designation || adv.designation_name || "—"}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-xs font-semibold text-slate-600 whitespace-nowrap">
                          {adv.advance_date ? new Date(adv.advance_date).toLocaleDateString("bn-BD") : "—"}
                        </td>
                        <td className="px-4 py-3.5 text-right text-sm font-black text-[#123628] whitespace-nowrap">
                          {fmtTk(adv.amount)}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-600 text-xs font-bold">
                            {adv.payment_method}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-xs font-medium text-slate-600 max-w-[240px] truncate">
                          {adv.reason || "—"}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${badge.cls}`}>
                            {badge.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          <ServerPagination
            page={advPage}
            limit={advLimit}
            total={advTotal}
            totalPages={advTotalPages}
            onPageChange={setAdvPage}
            onLimitChange={(n) => {
              setAdvLimit(n);
              setAdvPage(1);
            }}
            itemLabel="টি রেকর্ড"
          />
        </section>
      )}

      {/* Modals */}
      {payRecord && (
        <PaySalaryModal
          record={payRecord}
          accounts={accounts}
          busy={busy}
          onClose={() => setPayRecord(null)}
          onSubmit={handlePaySubmit}
        />
      )}

      {adjustRecord && (
        <AdjustSalaryModal
          record={adjustRecord}
          busy={busy}
          onClose={() => setAdjustRecord(null)}
          onSubmit={handleAdjustSubmit}
        />
      )}

      {setupModal && (
        <SalarySetupFormModal
          initialStaff={setupModal.staff}
          initialSetup={setupModal.setup}
          staffOptions={staffOptions}
          busy={busy}
          onClose={() => setSetupModal(null)}
          onSubmit={handleSetupSubmit}
        />
      )}

      {advModalOpen && (
        <AdvanceFormModal
          staffOptions={staffOptions}
          accounts={accounts}
          busy={busy}
          onClose={() => setAdvModalOpen(false)}
          onSubmit={handleAdvanceSubmit}
        />
      )}

      {payslipData && (
        <PayslipPrintModal data={payslipData} onClose={() => setPayslipData(null)} />
      )}

      {confirmAction && (
        <div
          className="fixed inset-0 z-[140] bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => !busy && setConfirmAction(null)}
        >
          <div onClick={(e) => e.stopPropagation()} className="w-full max-w-sm bg-white rounded-2xl p-6 text-center shadow-2xl border border-slate-100">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 text-rose-500 flex items-center justify-center mb-4">
              <AlertTriangle className="w-7 h-7" />
            </div>
            <h3 className="text-base font-extrabold text-slate-900">{confirmAction.title}</h3>
            <p className="text-xs sm:text-sm text-slate-500 mt-2">{confirmAction.description}</p>
            <div className="flex gap-3 mt-6">
              <button type="button" disabled={busy} onClick={() => setConfirmAction(null)} className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-extrabold cursor-pointer">
                বাতিল
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={executeConfirm}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {busy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                মুছে ফেলুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default SalaryManagement;
