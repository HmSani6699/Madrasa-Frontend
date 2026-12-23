import { useState, useEffect, useCallback, useRef } from "react";
import {
  TrendingUp,
  TrendingDown,
  Activity,
  Search,
  Printer,
  Download,
  FilterX,
  Loader2,
  ArrowUpRight,
  ArrowDownRight,
  List,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { toast } from "react-hot-toast";
import accountantService from "../../services/accountantService";
import { useAuth } from "../../context/AuthContext";
import Voucher from "../../components/Voucher";
import ServerPagination from "../../components/ServerPagination";
import { useDebouncedValue } from "../../utils/admissionHelpers";
import {
  exportToCSV,
  printHtmlReport,
  formatBDT,
  MONTH_OPTIONS,
} from "../../utils/reportExport";

const DEFAULT_LIMIT = 15;
const isCanceled = (err) =>
  err?.name === "CanceledError" || err?.code === "ERR_CANCELED" || err?.name === "AbortError";

const IncomeExpenseReport = () => {
  const { t } = useTranslation();
  const { currentMadrasa } = useAuth();
  const [rows, setRows] = useState([]);
  const [categories, setCategories] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [summary, setSummary] = useState({
    income: 0,
    expense: 0,
    balance: 0,
    count: 0,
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
  const [selectedType, setSelectedType] = useState("all");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [selectedAccount, setSelectedAccount] = useState("all");
  const [selectedMonth, setSelectedMonth] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [limit, setLimit] = useState(DEFAULT_LIMIT);
  const [selectedVoucher, setSelectedVoucher] = useState(null);
  const abortRef = useRef(null);

  const getCategoryLabel = useCallback(
    (cat) => {
      if (!cat) return "-";
      const bnMap = {
        Fee: "শিক্ষার্থী ফি",
        "Boarding Fee": "বোর্ডিং ফি",
        "Transport Fee": "ট্রান্সপোর্ট ফি",
        Donation: "অনুদান",
        Salary: "কর্মচারী বেতন",
        "Salary Advance": "অগ্রিম বেতন",
        "Boarding Bazar": "বোর্ডিং বাজার খরচ",
        Fuel: "জ্বালানি খরচ",
        Maintenance: "মেরামত ও রক্ষণাবেক্ষণ",
        "Driver Allowance": "ড্রাইভার ভাতা",
        "Toll & Parking": "টোল ও পার্কিং",
        "Insurance & Tax": "বীমা ও ট্যাক্স",
      };
      if (bnMap[cat]) return bnMap[cat];
      const incKey = `income_page.categories.${cat}`;
      const tInc = t(incKey);
      if (tInc !== incKey) return tInc;
      const expKey = `expense_page.categories.${cat}`;
      const tExp = t(expKey);
      if (tExp !== expKey) return tExp;
      return cat;
    },
    [t]
  );

  const buildFilterParams = useCallback(
    (overrides = {}) => ({
      type: selectedType,
      category: selectedCategory,
      account_id: selectedAccount,
      month: selectedMonth,
      start_date: startDate,
      end_date: endDate,
      ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
      ...overrides,
    }),
    [selectedType, selectedCategory, selectedAccount, selectedMonth, startDate, endDate, debouncedSearch]
  );

  const fetchReport = useCallback(async () => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    try {
      const res = await accountantService.getIncomeExpenseReport(
        buildFilterParams({ page: currentPage, limit }),
        { signal: controller.signal }
      );
      if (controller.signal.aborted) return;

      if (res?.success) {
        setRows(Array.isArray(res.data) ? res.data : []);
        setSummary(res.summary || { income: 0, expense: 0, balance: 0, count: 0 });
        setCategories(Array.isArray(res.categories) ? res.categories : []);
        setAccounts(Array.isArray(res.accounts) ? res.accounts : []);
        setPagination(
          res.pagination || { page: currentPage, limit, total: 0, totalPages: 1 }
        );
      } else {
        toast.error(res?.message || "আয়-ব্যয় রিপোর্ট লোড করা যায়নি");
      }
    } catch (err) {
      if (isCanceled(err) || controller.signal.aborted) return;
      console.error("Income Expense Report Error:", err);
      toast.error(err?.response?.data?.message || "আয়-ব্যয় রিপোর্ট লোড করতে সমস্যা হয়েছে");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }, [buildFilterParams, currentPage, limit]);

  useEffect(() => {
    fetchReport();
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [fetchReport]);

  const handleFilterChange = (setter) => (value) => {
    setter(value);
    setCurrentPage(1);
  };

  const hasActiveFilters =
    searchTerm ||
    selectedType !== "all" ||
    selectedCategory !== "all" ||
    selectedAccount !== "all" ||
    selectedMonth !== "all" ||
    startDate ||
    endDate;

  const resetFilters = () => {
    setSearchTerm("");
    setSelectedType("all");
    setSelectedCategory("all");
    setSelectedAccount("all");
    setSelectedMonth("all");
    setStartDate("");
    setEndDate("");
    setCurrentPage(1);
  };

  const openVoucher = (row) => {
    const isExp = row.type === "Expense";
    setSelectedVoucher({
      receiptNo: row.receipt_no,
      date: row.date,
      amount: row.amount,
      subtotal: row.amount,
      paidAmount: row.amount,
      remainingDue: 0,
      purpose: row.description || row.title,
      badgeTitle: isExp ? "Payment\nVoucher" : "Income\nReceipt",
      modalTitle: isExp ? "অফিসিয়াল ব্যয় ভাউচার" : "অফিসিয়াল আয় রসিদ",
      partyTitle: isExp ? "ব্যয়ের বিবরণ" : "আয়ের উৎস",
      partyName: row.title,
      partySubtitle: `${getCategoryLabel(row.category)} • ${row.payment_method}`,
      partyIdText: `নং: ${row.receipt_no}`,
      paymentMethod: row.payment_method,
      feeDetails: [
        {
          head: row.title,
          period: getCategoryLabel(row.category),
          amount: row.amount,
        },
      ],
    });
  };

  const fetchAllForExport = async () => {
    setExporting(true);
    try {
      const res = await accountantService.getIncomeExpenseReport(
        buildFilterParams({ export: "all" })
      );
      if (res?.success && Array.isArray(res.data)) {
        return { rows: res.data, summary: res.summary || summary };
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
    if (!result || result.rows.length === 0) {
      if (result) toast.error("ডাউনলোড করার মতো কোনো তথ্য নেই");
      return;
    }
    const headers = [
      "ক্রম",
      "তারিখ",
      "ভাউচার/রসিদ নং",
      "ধরন",
      "বিভাগ",
      "শিরোনাম ও বিবরণ",
      "অ্যাকাউন্ট / মাধ্যম",
      "পরিমাণ (৳)",
    ];
    const dataRows = result.rows.map((r, i) => [
      i + 1,
      r.date,
      r.receipt_no,
      r.type === "Income" ? "আয়" : "ব্যয়",
      getCategoryLabel(r.category),
      r.description || r.title,
      `${r.account_name} (${r.payment_method})`,
      r.type === "Income" ? r.amount : -r.amount,
    ]);
    const totalRow = [
      "",
      "",
      "",
      `আয়: ${result.summary.income} | ব্যয়: ${result.summary.expense}`,
      "",
      "",
      "নিট ব্যালেন্স:",
      result.summary.balance,
    ];
    exportToCSV({ filename: "income-expense-report", headers, rows: dataRows, totalRow });
  };

  const handlePrint = async () => {
    const result = await fetchAllForExport();
    if (!result || result.rows.length === 0) {
      if (result) toast.error("প্রিন্ট করার মতো কোনো তথ্য নেই");
      return;
    }
    printHtmlReport({
      title: "আয় ও ব্যয় রিপোর্ট (Income & Expense Report)",
      subtitle: `মোট লেনদেন: ${result.summary.count} টি`,
      madrasaName: currentMadrasa?.name || "মাদ্রাসা ব্যবস্থাপনা",
      madrasaAddress: currentMadrasa?.address || "",
      summaryItems: [
        { label: "মোট আয়", value: formatBDT(result.summary.income) },
        { label: "মোট ব্যয়", value: formatBDT(result.summary.expense) },
        {
          label: result.summary.balance >= 0 ? "নিট উদ্বৃত্ত" : "নিট ঘাটতি",
          value: formatBDT(Math.abs(result.summary.balance)),
        },
        { label: "মোট লেনদেন", value: `${result.summary.count} টি` },
      ],
      columns: [
        { label: "ক্রম", align: "center" },
        { label: "তারিখ" },
        { label: "ভাউচার নং" },
        { label: "ধরন", align: "center" },
        { label: "বিভাগ" },
        { label: "বিবরণ" },
        { label: "অ্যাকাউন্ট" },
        { label: "পরিমাণ", align: "right" },
      ],
      rows: result.rows.map((r, i) => [
        i + 1,
        r.date,
        r.receipt_no,
        r.type === "Income" ? "আয়" : "ব্যয়",
        getCategoryLabel(r.category),
        r.description || r.title,
        `${r.account_name} (${r.payment_method})`,
        `${r.type === "Income" ? "+" : "-"} ${formatBDT(r.amount)}`,
      ]),
    });
  };

  return (
    <div className="space-y-6 pb-10 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-xl md:text-2xl font-black text-slate-800 flex items-center gap-3">
            <Activity className="w-7 h-7 text-[#1C7D5A]" />
            আয় ও ব্যয় রিপোর্ট (Income & Expense Report)
          </h1>
          <p className="text-sm text-slate-500 font-semibold mt-1">
            খাত ও তারিখভিত্তিক সকল আয়-ব্যয় লেনদেন ও নিট ব্যালেন্স বিবরণী
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={exporting || summary.count === 0}
            onClick={handlePrint}
            className="px-4 py-2 bg-white border border-slate-200 hover:border-[#1C7D5A] text-slate-700 rounded-[8px] font-bold text-xs flex items-center gap-2 shadow-sm cursor-pointer transition-colors disabled:opacity-50"
          >
            <Printer className="w-4 h-4 text-[#1C7D5A]" />
            রিপোর্ট প্রিন্ট
          </button>
          <button
            type="button"
            disabled={exporting || summary.count === 0}
            onClick={handleExportCSV}
            className="px-4 py-2 bg-[#1C7D5A] hover:bg-[#123628] text-white rounded-[8px] font-bold text-xs flex items-center gap-2 shadow-sm cursor-pointer transition-colors disabled:opacity-50"
          >
            {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            CSV ডাউনলোড
          </button>
        </div>
      </div>

      {/* KPI Cards (Server-Aggregated) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-400">মোট আয়</p>
            <p className="text-2xl font-black text-[#1C7D5A] mt-1">{formatBDT(summary.income)}</p>
          </div>
          <div className="w-11 h-11 bg-[#e8f5f0] text-[#1C7D5A] rounded-xl flex items-center justify-center">
            <TrendingUp className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-400">মোট ব্যয়</p>
            <p className="text-2xl font-black text-rose-600 mt-1">{formatBDT(summary.expense)}</p>
          </div>
          <div className="w-11 h-11 bg-rose-50 text-rose-600 rounded-xl flex items-center justify-center">
            <TrendingDown className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-[#123628] text-white rounded-2xl p-5 shadow-sm border border-[#1C7D5A] flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-white/75">
              {summary.balance >= 0 ? "নিট উদ্বৃত্ত" : "নিট ঘাটতি"}
            </p>
            <p className="text-2xl font-black text-[#F2B83B] mt-1">
              {summary.balance < 0 ? "-" : ""}
              {formatBDT(Math.abs(summary.balance))}
            </p>
          </div>
          <div className="w-11 h-11 bg-white/10 text-[#F2B83B] rounded-xl flex items-center justify-center">
            <Activity className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-100 flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-400">মোট লেনদেন</p>
            <p className="text-2xl font-black text-slate-800 mt-1">{summary.count} টি</p>
          </div>
          <div className="w-11 h-11 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center">
            <List className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filters (100% Server-Side) */}
      <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-sm grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-7 gap-3 items-center">
        <div className="relative lg:col-span-2">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => handleFilterChange(setSearchTerm)(e.target.value)}
            placeholder="শিরোনাম, বিবরণ, রসিদ বা খাত..."
            className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-medium text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
          />
        </div>

        <select
          value={selectedType}
          onChange={(e) => handleFilterChange(setSelectedType)(e.target.value)}
          className="px-3 py-2 bg-white border border-slate-200 rounded-[8px] text-sm font-semibold text-slate-700 outline-none focus:border-[#1C7D5A]"
        >
          <option value="all">সকল ধরন</option>
          <option value="Income">আয় (Income)</option>
          <option value="Expense">ব্যয় (Expense)</option>
        </select>

        <select
          value={selectedCategory}
          onChange={(e) => handleFilterChange(setSelectedCategory)(e.target.value)}
          className="px-3 py-2 bg-white border border-slate-200 rounded-[8px] text-sm font-semibold text-slate-700 outline-none focus:border-[#1C7D5A]"
        >
          <option value="all">সকল খাত</option>
          {categories.map((cat) => (
            <option key={cat} value={cat}>
              {getCategoryLabel(cat)}
            </option>
          ))}
        </select>

        <select
          value={selectedAccount}
          onChange={(e) => handleFilterChange(setSelectedAccount)(e.target.value)}
          className="px-3 py-2 bg-white border border-slate-200 rounded-[8px] text-sm font-semibold text-slate-700 outline-none focus:border-[#1C7D5A]"
        >
          <option value="all">সকল অ্যাকাউন্ট</option>
          {accounts.map((acc) => (
            <option key={acc._id || acc.id} value={acc._id || acc.id}>
              {acc.name}
            </option>
          ))}
        </select>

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

        <div className="flex items-center gap-2">
          <input
            type="date"
            value={startDate}
            onChange={(e) => handleFilterChange(setStartDate)(e.target.value)}
            className="w-full px-2.5 py-2 bg-white border border-slate-200 rounded-[8px] text-xs font-semibold text-slate-700 outline-none focus:border-[#1C7D5A]"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => handleFilterChange(setEndDate)(e.target.value)}
            className="w-full px-2.5 py-2 bg-white border border-slate-200 rounded-[8px] text-xs font-semibold text-slate-700 outline-none focus:border-[#1C7D5A]"
          />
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
        ) : rows.length === 0 ? (
          <div className="py-20 text-center space-y-2">
            <List className="w-10 h-10 text-slate-300 mx-auto" />
            <p className="text-sm font-bold text-slate-500">
              বর্তমান ফিল্টারে কোনো লেনদেন পাওয়া যায়নি
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[980px]">
                <thead className="bg-[#f4f8f6] text-slate-700 text-[11px] uppercase font-black tracking-wider whitespace-nowrap">
                  <tr>
                    <th className="px-4 py-3.5"># / ভাউচার নং</th>
                    <th className="px-4 py-3.5">তারিখ</th>
                    <th className="px-4 py-3.5">বিভাগ</th>
                    <th className="px-4 py-3.5">বিবরণ</th>
                    <th className="px-4 py-3.5">অ্যাকাউন্ট / মাধ্যম</th>
                    <th className="px-4 py-3.5 text-center">ধরন</th>
                    <th className="px-4 py-3.5 text-right">পরিমাণ (৳)</th>
                    <th className="px-4 py-3.5 text-right">ভাউচার</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {rows.map((row, idx) => {
                    const serial = (pagination.page - 1) * pagination.limit + idx + 1;
                    const isInc = row.type === "Income";
                    return (
                      <tr key={row._id || row.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="text-[11px] font-bold text-slate-400">#{serial}</div>
                          <div className="text-xs font-mono font-bold text-slate-800">
                            {row.receipt_no}
                          </div>
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap text-xs font-semibold text-slate-600">
                          {row.date}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700">
                            {getCategoryLabel(row.category)}
                          </span>
                        </td>
                        <td className="px-4 py-3">
                          <div className="font-bold text-slate-800 max-w-xs truncate">
                            {row.title}
                          </div>
                          {row.description && row.description !== row.title && (
                            <div className="text-xs text-slate-400 max-w-xs truncate">
                              {row.description}
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <div className="text-xs font-bold text-slate-700">{row.account_name}</div>
                          <div className="text-[11px] text-slate-400">{row.payment_method}</div>
                        </td>
                        <td className="px-4 py-3 text-center whitespace-nowrap">
                          <span
                            className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border ${
                              isInc
                                ? "bg-emerald-50 text-[#1C7D5A] border-emerald-200"
                                : "bg-rose-50 text-rose-600 border-rose-200"
                            }`}
                          >
                            {isInc ? (
                              <ArrowUpRight className="w-3 h-3" />
                            ) : (
                              <ArrowDownRight className="w-3 h-3" />
                            )}
                            {isInc ? "আয়" : "ব্যয়"}
                          </span>
                        </td>
                        <td
                          className={`px-4 py-3 text-right whitespace-nowrap font-black ${
                            isInc ? "text-[#1C7D5A]" : "text-rose-600"
                          }`}
                        >
                          {isInc ? "+" : "-"} {formatBDT(row.amount)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openVoucher(row)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-100 hover:bg-[#1C7D5A] text-slate-700 hover:text-white rounded-[8px] text-xs font-bold transition-colors cursor-pointer"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            প্রিন্ট
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="bg-[#f8faf9] border-t-2 border-slate-200 text-sm font-black">
                  <tr>
                    <td colSpan="6" className="px-4 py-3 text-right text-slate-700">
                      মোট আয়: {formatBDT(summary.income)} | মোট ব্যয়: {formatBDT(summary.expense)} | নিট ব্যালেন্স:
                    </td>
                    <td
                      className={`px-4 py-3 text-right whitespace-nowrap ${
                        summary.balance >= 0 ? "text-[#1C7D5A]" : "text-rose-600"
                      }`}
                    >
                      {summary.balance < 0 ? "-" : ""}
                      {formatBDT(Math.abs(summary.balance))}
                    </td>
                    <td></td>
                  </tr>
                </tfoot>
              </table>
            </div>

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
              itemLabel="টি লেনদেন"
            />
          </>
        )}
      </div>

      {selectedVoucher && (
        <Voucher
          data={selectedVoucher}
          onClose={() => setSelectedVoucher(null)}
          madrasaName={currentMadrasa?.name}
          address={currentMadrasa?.address}
        />
      )}
    </div>
  );
};

export default IncomeExpenseReport;
