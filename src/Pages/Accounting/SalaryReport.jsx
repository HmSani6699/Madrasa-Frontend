import { useState, useEffect, useCallback, useRef } from "react";
import {
  Banknote,
  Search,
  Printer,
  Download,
  FilterX,
  Loader2,
  Wallet,
  CheckCircle2,
  Clock,
  AlertCircle,
  Users,
} from "lucide-react";
import { toast } from "react-hot-toast";
import axiosInstance from "../../api/axiosInstance";
import accountantService from "../../services/accountantService";
import { useAuth } from "../../context/AuthContext";
import PayslipPrintModal from "../../components/PayslipPrintModal";
import ServerPagination from "../../components/ServerPagination";
import { useDebouncedValue } from "../../utils/admissionHelpers";
import {
  exportToCSV,
  printHtmlReport,
  formatBDT,
  MONTH_OPTIONS,
  getMonthLabelBn,
} from "../../utils/reportExport";

const DEFAULT_LIMIT = 15;
const isCanceled = (err) =>
  err?.name === "CanceledError" || err?.code === "ERR_CANCELED" || err?.name === "AbortError";

const SalaryReport = () => {
  const { currentMadrasa } = useAuth();
  const [activeTab, setActiveTab] = useState("salary"); // "salary" | "advance"
  const [salaryRows, setSalaryRows] = useState([]);
  const [advanceRows, setAdvanceRows] = useState([]);
  const [availableYears, setAvailableYears] = useState([]);
  const [summary, setSummary] = useState({
    gross: 0,
    bonus: 0,
    deductions: 0,
    net: 0,
    paid: 0,
    due: 0,
    salaryCount: 0,
    advGiven: 0,
    advBalance: 0,
    advanceCount: 0,
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: DEFAULT_LIMIT,
    total: 0,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebouncedValue(searchTerm, 300);
  const [selectedMonth, setSelectedMonth] = useState("all");
  const [selectedYear, setSelectedYear] = useState("all");
  const [selectedStatus, setSelectedStatus] = useState("all");
  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(DEFAULT_LIMIT);

  const [payslipData, setPayslipData] = useState(null);
  const [loadingPayslip, setLoadingPayslip] = useState(false);
  const abortRef = useRef(null);

  const buildFilterParams = useCallback(
    (overrides = {}) => ({
      tab: activeTab,
      month: selectedMonth,
      year: selectedYear,
      status: selectedStatus,
      ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
      ...overrides,
    }),
    [activeTab, selectedMonth, selectedYear, selectedStatus, debouncedSearch]
  );

  const fetchSalaryReport = useCallback(async () => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    try {
      const res = await accountantService.getSalaryReport(
        buildFilterParams({ page: currentPage, limit }),
        { signal: controller.signal }
      );
      if (controller.signal.aborted) return;

      if (res?.success) {
        setSalaryRows(Array.isArray(res.data) ? res.data : []);
        setAdvanceRows(Array.isArray(res.advances) ? res.advances : []);
        if (res.summary) setSummary(res.summary);
        if (Array.isArray(res.availableYears)) setAvailableYears(res.availableYears);
        setPagination(
          res.pagination || { page: currentPage, limit, total: 0, totalPages: 1 }
        );
      } else {
        toast.error(res?.message || "বেতন রিপোর্ট লোড করা যায়নি");
      }
    } catch (err) {
      if (isCanceled(err) || controller.signal.aborted) return;
      console.error("Salary Report Error:", err);
      toast.error(err?.response?.data?.message || "বেতন রিপোর্ট লোড করতে সমস্যা হয়েছে");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [buildFilterParams, currentPage, limit]);

  useEffect(() => {
    fetchSalaryReport();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [fetchSalaryReport]);

  const handleFilterChange = (setter) => (value) => {
    setter(value);
    setCurrentPage(1);
  };

  const hasActiveFilters =
    searchTerm || selectedMonth !== "all" || selectedYear !== "all" || selectedStatus !== "all";

  const resetFilters = () => {
    setSearchTerm("");
    setSelectedMonth("all");
    setSelectedYear("all");
    setSelectedStatus("all");
    setCurrentPage(1);
  };

  const handleViewPayslip = async (salaryId) => {
    setLoadingPayslip(true);
    try {
      const res = await axiosInstance.get(`/payroll/v1/payslip/${salaryId}`);
      if (res.data?.success) {
        setPayslipData(res.data.data);
      }
    } catch {
      toast.error("পে-স্লিপ লোড করতে ব্যর্থ হয়েছে");
    } finally {
      setLoadingPayslip(false);
    }
  };

  const getStatusBadge = (status) => {
    switch (status?.toLowerCase()) {
      case "paid":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-[#1C7D5A] border border-emerald-200">
            <CheckCircle2 className="w-3 h-3" /> পরিশোধিত
          </span>
        );
      case "partial":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
            <Clock className="w-3 h-3" /> আংশিক
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-rose-50 text-rose-600 border border-rose-200">
            <AlertCircle className="w-3 h-3" /> বকেয়া
          </span>
        );
    }
  };

  const fetchAllForExport = async () => {
    setExporting(true);
    try {
      const res = await accountantService.getSalaryReport(
        buildFilterParams({ export: "all" })
      );
      if (res?.success) {
        return {
          salaryRows: Array.isArray(res.data) ? res.data : [],
          advanceRows: Array.isArray(res.advances) ? res.advances : [],
          summary: res.summary || summary,
        };
      }
      toast.error("এক্সপোর্ট ডাটা লোড করা যায়নি");
      return null;
    } catch {
      toast.error("এক্সপোর্ট করতে সমস্যা হয়েছে");
      return null;
    } finally {
      setExporting(false);
    }
  };

  const handleExportCSV = async () => {
    const result = await fetchAllForExport();
    if (!result) return;

    if (activeTab === "salary") {
      if (result.salaryRows.length === 0) return toast.error("ডাউনলোড করার মতো কোনো তথ্য নেই");
      const headers = [
        "ক্রম",
        "আইডি",
        "কর্মীর নাম",
        "পদবী",
        "মাস",
        "বছর",
        "মূল + ভাতা (৳)",
        "বোনাস (৳)",
        "কর্তন (৳)",
        "নিট প্রদেয় (৳)",
        "পরিশোধিত (৳)",
        "বকেয়া (৳)",
        "অবস্থা",
      ];
      const rows = result.salaryRows.map((r, i) => [
        i + 1,
        r.employee_id,
        r.staff_name,
        r.designation,
        getMonthLabelBn(r.month),
        r.year,
        r.gross_salary,
        r.bonus,
        r.total_deductions,
        r.net_payable,
        r.paid_amount,
        r.remaining_due,
        r.status,
      ]);
      const totalRow = [
        "",
        "",
        `মোট (${result.summary.salaryCount} টি)`,
        "",
        "",
        "",
        result.summary.gross,
        result.summary.bonus,
        result.summary.deductions,
        result.summary.net,
        result.summary.paid,
        result.summary.due,
        "",
      ];
      exportToCSV({ filename: "salary-report", headers, rows, totalRow });
    } else {
      if (result.advanceRows.length === 0) return toast.error("ডাউনলোড করার মতো কোনো তথ্য নেই");
      const headers = ["ক্রম", "তারিখ", "আইডি", "কর্মীর নাম", "পদবী", "কারণ", "মাধ্যম", "অগ্রিম (৳)", "ব্যালেন্স (৳)", "অবস্থা"];
      const rows = result.advanceRows.map((r, i) => [
        i + 1,
        r.date,
        r.employee_id,
        r.staff_name,
        r.designation,
        r.reason,
        r.payment_method,
        r.amount,
        r.balance,
        r.status,
      ]);
      exportToCSV({ filename: "salary-advance-report", headers, rows });
    }
  };

  const handlePrint = async () => {
    const result = await fetchAllForExport();
    if (!result) return;

    if (activeTab === "salary") {
      if (result.salaryRows.length === 0) return toast.error("প্রিন্ট করার মতো কোনো তথ্য নেই");
      printHtmlReport({
        title: "বেতন ও পেরোল রিপোর্ট (Salary Report)",
        subtitle: `মোট বেতন শিট: ${result.summary.salaryCount} টি`,
        madrasaName: currentMadrasa?.name || "মাদ্রাসা ব্যবস্থাপনা",
        madrasaAddress: currentMadrasa?.address || "",
        summaryItems: [
          { label: "মোট নিট প্রদেয়", value: formatBDT(result.summary.net) },
          { label: "মোট পরিশোধিত", value: formatBDT(result.summary.paid) },
          { label: "মোট বকেয়া", value: formatBDT(result.summary.due) },
        ],
        columns: [
          { label: "ক্রম", align: "center" },
          { label: "কর্মীর নাম" },
          { label: "মাস / বছর" },
          { label: "মূল + ভাতা", align: "right" },
          { label: "বোনাস", align: "right" },
          { label: "কর্তন", align: "right" },
          { label: "নিট প্রদেয়", align: "right" },
          { label: "পরিশোধিত", align: "right" },
          { label: "বকেয়া", align: "right" },
        ],
        rows: result.salaryRows.map((r, i) => [
          i + 1,
          `${r.staff_name} (${r.employee_id})`,
          `${getMonthLabelBn(r.month)} ${r.year}`,
          formatBDT(r.gross_salary),
          formatBDT(r.bonus),
          formatBDT(r.total_deductions),
          formatBDT(r.net_payable),
          formatBDT(r.paid_amount),
          formatBDT(r.remaining_due),
        ]),
      });
    } else {
      if (result.advanceRows.length === 0) return toast.error("প্রিন্ট করার মতো কোনো তথ্য নেই");
      printHtmlReport({
        title: "বেতন অগ্রিম ও ঋণ রিপোর্ট (Salary Advance Report)",
        subtitle: `মোট এন্ট্রি: ${result.summary.advanceCount} টি`,
        madrasaName: currentMadrasa?.name || "মাদ্রাসা ব্যবস্থাপনা",
        madrasaAddress: currentMadrasa?.address || "",
        summaryItems: [
          { label: "মোট প্রদত্ত অগ্রিম", value: formatBDT(result.summary.advGiven) },
          { label: "অবশিষ্ট ব্যালেন্স", value: formatBDT(result.summary.advBalance) },
        ],
        columns: [
          { label: "ক্রম", align: "center" },
          { label: "তারিখ" },
          { label: "কর্মীর নাম" },
          { label: "কারণ" },
          { label: "মাধ্যম", align: "center" },
          { label: "প্রদত্ত", align: "right" },
          { label: "ব্যালেন্স", align: "right" },
        ],
        rows: result.advanceRows.map((r, i) => [
          i + 1,
          r.date,
          `${r.staff_name} (${r.employee_id})`,
          r.reason,
          r.payment_method,
          formatBDT(r.amount),
          formatBDT(r.balance),
        ]),
      });
    }
  };

  const activeRows = activeTab === "salary" ? salaryRows : advanceRows;

  return (
    <div className="space-y-6 pb-10 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-black text-slate-800 flex items-center gap-3">
            <Banknote className="w-7 h-7 text-[#1C7D5A]" />
            বেতন ও পেরোল রিপোর্ট (Salary Report)
          </h1>
          <p className="text-sm text-slate-500 font-semibold mt-1">
            শিক্ষক ও স্টাফদের মাসিক বেতন শিট, বকেয়া ও অগ্রিম ঋণের বিস্তারিত বিবরণী
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={exporting || pagination.total === 0}
            onClick={handlePrint}
            className="px-4 py-2 bg-white border border-slate-200 hover:border-[#1C7D5A] text-slate-700 rounded-[8px] font-bold text-xs flex items-center gap-2 shadow-sm cursor-pointer transition-colors disabled:opacity-50"
          >
            <Printer className="w-4 h-4 text-[#1C7D5A]" />
            রিপোর্ট প্রিন্ট
          </button>
          <button
            type="button"
            disabled={exporting || pagination.total === 0}
            onClick={handleExportCSV}
            className="px-4 py-2 bg-[#1C7D5A] hover:bg-[#123628] text-white rounded-[8px] font-bold text-xs flex items-center gap-2 shadow-sm cursor-pointer transition-colors disabled:opacity-50"
          >
            {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            CSV ডাউনলোড
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="inline-flex p-1 rounded-full bg-[#f1f4f2] border border-slate-200/70 gap-1">
        <button
          type="button"
          onClick={() => {
            setActiveTab("salary");
            setSelectedStatus("all");
            setCurrentPage(1);
          }}
          className={`px-4 py-2 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
            activeTab === "salary"
              ? "bg-white text-[#123628] shadow-xs"
              : "text-slate-600 hover:text-[#123628]"
          }`}
        >
          মাসিক বেতন ({summary.salaryCount})
        </button>
        <button
          type="button"
          onClick={() => {
            setActiveTab("advance");
            setSelectedStatus("all");
            setCurrentPage(1);
          }}
          className={`px-4 py-2 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
            activeTab === "advance"
              ? "bg-white text-[#123628] shadow-xs"
              : "text-slate-600 hover:text-[#123628]"
          }`}
        >
          অগ্রিম ও ঋণ ({summary.advanceCount})
        </button>
      </div>

      {/* KPI Cards (Server-Aggregated) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {activeTab === "salary" ? (
          <>
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-400">মোট নিট প্রদেয়</p>
                <p className="text-2xl font-black text-slate-800 mt-1">{formatBDT(summary.net)}</p>
              </div>
              <div className="w-11 h-11 bg-slate-100 text-slate-700 rounded-xl flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
            </div>
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-400">মোট পরিশোধিত</p>
                <p className="text-2xl font-black text-[#1C7D5A] mt-1">{formatBDT(summary.paid)}</p>
              </div>
              <div className="w-11 h-11 bg-[#e8f5f0] text-[#1C7D5A] rounded-xl flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5" />
              </div>
            </div>
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-400">মোট বকেয়া বেতন</p>
                <p className="text-2xl font-black text-rose-600 mt-1">{formatBDT(summary.due)}</p>
              </div>
              <div className="w-11 h-11 bg-rose-50 text-rose-600 rounded-xl flex items-center justify-center">
                <AlertCircle className="w-5 h-5" />
              </div>
            </div>
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-400">মোট কর্তন</p>
                <p className="text-2xl font-black text-amber-600 mt-1">{formatBDT(summary.deductions)}</p>
              </div>
              <div className="w-11 h-11 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center">
                <Wallet className="w-5 h-5" />
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-400">মোট অগ্রিম প্রদান</p>
                <p className="text-2xl font-black text-slate-800 mt-1">{formatBDT(summary.advGiven)}</p>
              </div>
              <div className="w-11 h-11 bg-slate-100 text-slate-700 rounded-xl flex items-center justify-center">
                <Banknote className="w-5 h-5" />
              </div>
            </div>
            <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-xs font-bold text-slate-400">অবশিষ্ট অগ্রিম ব্যালেন্স</p>
                <p className="text-2xl font-black text-amber-600 mt-1">{formatBDT(summary.advBalance)}</p>
              </div>
              <div className="w-11 h-11 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center">
                <Clock className="w-5 h-5" />
              </div>
            </div>
          </>
        )}
      </div>

      {/* Filters (100% Server-Side) */}
      <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 items-center">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => handleFilterChange(setSearchTerm)(e.target.value)}
            placeholder="কর্মীর নাম, আইডি, পদবী বা কারণ..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-medium text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
          />
        </div>

        <select
          value={selectedMonth}
          onChange={(e) => handleFilterChange(setSelectedMonth)(e.target.value)}
          className="px-3 py-2 bg-white border border-slate-200 rounded-[8px] text-sm font-semibold text-slate-700 outline-none focus:border-[#1C7D5A]"
        >
          {MONTH_OPTIONS.map((m) => (
            <option key={m.value} value={m.value === "all" ? "all" : m.num}>
              {m.label}
            </option>
          ))}
        </select>

        <select
          value={selectedYear}
          onChange={(e) => handleFilterChange(setSelectedYear)(e.target.value)}
          className="px-3 py-2 bg-white border border-slate-200 rounded-[8px] text-sm font-semibold text-slate-700 outline-none focus:border-[#1C7D5A]"
        >
          <option value="all">সকল বছর</option>
          {availableYears.map((y) => (
            <option key={y} value={String(y)}>
              {y}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-2">
          <select
            value={selectedStatus}
            onChange={(e) => handleFilterChange(setSelectedStatus)(e.target.value)}
            className="w-full px-3 py-2 bg-white border border-slate-200 rounded-[8px] text-sm font-semibold text-slate-700 outline-none focus:border-[#1C7D5A]"
          >
            <option value="all">সকল অবস্থা</option>
            {activeTab === "salary" ? (
              <>
                <option value="paid">পরিশোধিত</option>
                <option value="partial">আংশিক</option>
                <option value="unpaid">বকেয়া</option>
              </>
            ) : (
              <>
                <option value="open">সক্রিয় (Open)</option>
                <option value="adjusted">সমন্বিত (Adjusted)</option>
              </>
            )}
          </select>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              title="রিসেট"
              className="p-2 bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 rounded-[8px] border border-slate-200 cursor-pointer shrink-0"
            >
              <FilterX className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        {loading ? (
          <div className="py-20 flex flex-col items-center justify-center">
            <Loader2 className="w-8 h-8 animate-spin text-[#1C7D5A] mb-3" />
            <p className="text-sm font-bold text-slate-500">তথ্য লোড হচ্ছে...</p>
          </div>
        ) : activeRows.length === 0 ? (
          <div className="py-20 text-center space-y-2">
            <Banknote className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-500">
              বর্তমান ফিল্টারে কোনো তথ্য পাওয়া যায়নি
            </p>
          </div>
        ) : activeTab === "salary" ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[1050px]">
              <thead className="bg-[#f4f8f6] text-slate-700 text-[11px] uppercase font-black tracking-wider whitespace-nowrap">
                <tr>
                  <th className="px-4 py-3.5">#</th>
                  <th className="px-4 py-3.5">কর্মচারীর তথ্য</th>
                  <th className="px-4 py-3.5">মাস / বছর</th>
                  <th className="px-4 py-3.5 text-right">মূল + ভাতা</th>
                  <th className="px-4 py-3.5 text-right">বোনাস</th>
                  <th className="px-4 py-3.5 text-right">কর্তন</th>
                  <th className="px-4 py-3.5 text-right">নিট প্রদেয়</th>
                  <th className="px-4 py-3.5 text-right">পরিশোধিত</th>
                  <th className="px-4 py-3.5 text-right">বকেয়া</th>
                  <th className="px-4 py-3.5 text-center">অবস্থা</th>
                  <th className="px-4 py-3.5 text-right">পে-স্লিপ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {salaryRows.map((row, idx) => {
                  const serial = (pagination.page - 1) * pagination.limit + idx + 1;
                  return (
                    <tr key={row._id || row.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3 text-xs font-bold text-slate-400">#{serial}</td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-800">{row.staff_name}</div>
                        <div className="text-xs text-slate-400 font-semibold">
                          {row.employee_id} • {row.designation}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs font-bold text-slate-700">
                        {getMonthLabelBn(row.month)}
                        <div className="text-[11px] text-slate-400">{row.year}</div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap text-xs font-bold text-slate-700">
                        {formatBDT(row.gross_salary)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap text-xs font-bold text-emerald-600">
                        {row.bonus > 0 ? `+${formatBDT(row.bonus)}` : "-"}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap text-xs font-bold text-rose-500">
                        {row.total_deductions > 0 ? `-${formatBDT(row.total_deductions)}` : "-"}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap font-black text-slate-800">
                        {formatBDT(row.net_payable)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap font-black text-[#1C7D5A]">
                        {formatBDT(row.paid_amount)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap font-bold text-rose-600">
                        {formatBDT(row.remaining_due)}
                      </td>
                      <td className="px-4 py-3 text-center whitespace-nowrap">
                        {getStatusBadge(row.status)}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          disabled={loadingPayslip}
                          onClick={() => handleViewPayslip(row._id || row.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-[#1C7D5A] text-slate-700 hover:text-white rounded-[8px] text-xs font-bold transition-colors cursor-pointer"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          পে-স্লিপ
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-[#f8faf9] border-t-2 border-slate-200 text-sm font-black">
                <tr>
                  <td colSpan="3" className="px-4 py-3 text-right text-slate-700">
                    মোট ({summary.salaryCount} টি):
                  </td>
                  <td className="px-4 py-3 text-right text-slate-700 whitespace-nowrap">
                    {formatBDT(summary.gross)}
                  </td>
                  <td className="px-4 py-3 text-right text-emerald-600 whitespace-nowrap">
                    {formatBDT(summary.bonus)}
                  </td>
                  <td className="px-4 py-3 text-right text-rose-500 whitespace-nowrap">
                    {formatBDT(summary.deductions)}
                  </td>
                  <td className="px-4 py-3 text-right text-slate-900 whitespace-nowrap">
                    {formatBDT(summary.net)}
                  </td>
                  <td className="px-4 py-3 text-right text-[#1C7D5A] whitespace-nowrap">
                    {formatBDT(summary.paid)}
                  </td>
                  <td className="px-4 py-3 text-right text-rose-600 whitespace-nowrap">
                    {formatBDT(summary.due)}
                  </td>
                  <td colSpan="2"></td>
                </tr>
              </tfoot>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[850px]">
              <thead className="bg-[#f4f8f6] text-slate-700 text-[11px] uppercase font-black tracking-wider whitespace-nowrap">
                <tr>
                  <th className="px-4 py-3.5">#</th>
                  <th className="px-4 py-3.5">তারিখ</th>
                  <th className="px-4 py-3.5">কর্মচারীর তথ্য</th>
                  <th className="px-4 py-3.5">কারণ / বিবরণ</th>
                  <th className="px-4 py-3.5 text-center">মাধ্যম</th>
                  <th className="px-4 py-3.5 text-right">প্রদত্ত অগ্রিম</th>
                  <th className="px-4 py-3.5 text-right">সমন্বিত</th>
                  <th className="px-4 py-3.5 text-right">অবশিষ্ট ব্যালেন্স</th>
                  <th className="px-4 py-3.5 text-center">অবস্থা</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {advanceRows.map((row, idx) => {
                  const serial = (pagination.page - 1) * pagination.limit + idx + 1;
                  return (
                    <tr key={row._id || row.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-4 py-3 text-xs font-bold text-slate-400">#{serial}</td>
                      <td className="px-4 py-3 whitespace-nowrap text-xs font-semibold text-slate-600">
                        {row.date}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-slate-800">{row.staff_name}</div>
                        <div className="text-xs text-slate-400">
                          {row.employee_id} • {row.designation}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium text-slate-600">{row.reason}</td>
                      <td className="px-4 py-3 text-center">
                        <span className="px-2 py-1 bg-slate-100 text-slate-700 rounded text-xs font-bold">
                          {row.payment_method}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-black text-slate-800 whitespace-nowrap">
                        {formatBDT(row.amount)}
                      </td>
                      <td className="px-4 py-3 text-right font-bold text-[#1C7D5A] whitespace-nowrap">
                        {formatBDT(row.recovered_amount)}
                      </td>
                      <td className="px-4 py-3 text-right font-black text-amber-600 whitespace-nowrap">
                        {formatBDT(row.balance)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <span
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                            row.status === "active"
                              ? "bg-amber-50 text-amber-700 border-amber-200"
                              : "bg-emerald-50 text-[#1C7D5A] border-emerald-200"
                          }`}
                        >
                          {row.status === "active" ? "সক্রিয়" : "সমন্বিত"}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {!loading && activeRows.length > 0 && (
          <ServerPagination
            page={pagination.page}
            limit={pagination.limit}
            total={pagination.total}
            totalPages={pagination.totalPages}
            onPageChange={(nextPage) => setCurrentPage(nextPage)}
            onLimitChange={(nextLimit) => {
              setLimit(nextLimit);
              setCurrentPage(1);
            }}
            limitOptions={[15, 30, 50]}
            itemLabel={activeTab === "salary" ? "টি বেতন শিট" : "টি অগ্রিম রেকর্ড"}
          />
        )}
      </div>

      {payslipData && (
        <PayslipPrintModal data={payslipData} onClose={() => setPayslipData(null)} />
      )}
    </div>
  );
};

export default SalaryReport;
