import { useState, useEffect, useCallback } from "react";
import { useSearchParams } from "react-router-dom";
import {
  ArrowLeftRight,
  TrendingUp,
  TrendingDown,
  Wallet,
  Receipt,
  Plus,
  Search,
  FilterX,
  Download,
  Printer,
  SquarePen,
  Trash2,
  Loader2,
  RefreshCw,
  X,
  AlertTriangle,
  Building2,
  Layers,
} from "lucide-react";
import { toast } from "react-hot-toast";
import accountantService from "../../services/accountantService";
import ServerPagination from "../../components/ServerPagination";
import Voucher from "../../components/Voucher";
import { toBnNumber } from "../../utils/admissionHelpers";
import {
  PAYMENT_MODES,
  PAYMENT_MODE_LABELS,
  getTodayDate,
  formatBdt,
  formatBnDate,
  downloadBlobFile,
  getCategoryBadgeClass,
  getCategoryDisplayName,
} from "../../components/Finance/financeHelpers";

const TABS = [
  { key: "expense", label: "ব্যয় (Expense)", icon: TrendingDown },
  { key: "income", label: "আয় (Income)", icon: TrendingUp },
  { key: "all", label: "সকল লেনদেন", icon: ArrowLeftRight },
  { key: "accounts", label: "অ্যাকাউন্টসমূহ", icon: Building2 },
];

const IncomeExpensePage = ({ defaultTab = "expense" }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") || defaultTab;
  const [activeTab, setActiveTab] = useState(
    TABS.some((t) => t.key === initialTab) ? initialTab : "expense"
  );

  // Server-backed ledger data
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [summary, setSummary] = useState({
    totalAmount: 0,
    totalCount: 0,
    totalIncomeAll: 0,
    totalExpenseAll: 0,
    netBalance: 0,
    incomeCount: 0,
    expenseCount: 0,
    activeCategories: 0,
  });
  const [incomeCats, setIncomeCats] = useState([]);
  const [expenseCats, setExpenseCats] = useState([]);
  const [breakdown, setBreakdown] = useState([]);

  // Accounts
  const [accounts, setAccounts] = useState([]);
  const [loadingAccounts, setLoadingAccounts] = useState(false);

  // Filters (all sent directly to backend SQL!)
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sortBy, setSortBy] = useState("newest");

  // Entry Modal
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState(null);
  const [entryForm, setEntryForm] = useState({
    mode: "expense",
    title: "",
    amount: "",
    category: "general",
    paymentMode: "Cash",
    account_id: "",
    date: getTodayDate(),
    remarks: "",
  });
  const [savingEntry, setSavingEntry] = useState(false);

  // Category Modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catMode, setCatMode] = useState("expense");
  const [newCatName, setNewCatName] = useState("");
  const [savingCat, setSavingCat] = useState(false);

  // Account Modal
  const [accModalOpen, setAccModalOpen] = useState(false);
  const [editingAcc, setEditingAcc] = useState(null);
  const [accForm, setAccForm] = useState({
    name: "",
    type: "Cash",
    account_number: "",
    bank_name: "",
    balance: "0",
    status: "Active",
  });
  const [savingAcc, setSavingAcc] = useState(false);

  // Delete / Voucher / Export
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [voucherData, setVoucherData] = useState(null);
  const [exporting, setExporting] = useState(false);

  const switchTab = (key) => {
    setActiveTab(key);
    setCategoryFilter("all");
    setPage(1);
    const next = new URLSearchParams(searchParams);
    next.set("tab", key);
    setSearchParams(next, { replace: true });
  };

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  const fetchAccounts = useCallback(async () => {
    setLoadingAccounts(true);
    try {
      const res = await accountantService.getAccounts();
      setAccounts(Array.isArray(res?.data) ? res.data : []);
    } catch {
      // silent
    } finally {
      setLoadingAccounts(false);
    }
  }, []);

  const fetchEntries = useCallback(async () => {
    if (activeTab === "accounts") return;
    setLoading(true);
    try {
      const res = await accountantService.getLedgerEntries({
        mode: activeTab === "all" ? undefined : activeTab,
        page,
        limit,
        search: search || undefined,
        category: categoryFilter !== "all" ? categoryFilter : undefined,
        paymentMode: paymentFilter !== "all" ? paymentFilter : undefined,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        sortBy,
      });
      setRecords(Array.isArray(res?.data) ? res.data : []);
      if (res?.pagination) setPagination(res.pagination);
      if (res?.summary) setSummary(res.summary);
      if (Array.isArray(res?.incomeCategories)) setIncomeCats(res.incomeCategories);
      if (Array.isArray(res?.expenseCategories)) setExpenseCats(res.expenseCategories);
      if (Array.isArray(res?.categoryBreakdown)) setBreakdown(res.categoryBreakdown);
    } catch (err) {
      toast.error(err?.response?.data?.message || "আয়-ব্যয় তালিকা লোড করা যায়নি");
    } finally {
      setLoading(false);
    }
  }, [activeTab, page, limit, search, categoryFilter, paymentFilter, startDate, endDate, sortBy]);

  useEffect(() => {
    fetchAccounts();
  }, [fetchAccounts]);

  useEffect(() => {
    fetchEntries();
  }, [fetchEntries]);

  const currentCats =
    activeTab === "income"
      ? incomeCats
      : activeTab === "expense"
        ? expenseCats
        : [...incomeCats, ...expenseCats];

  const getCatsForMode = (m) => (m === "income" ? incomeCats : expenseCats);

  const openAddEntry = (mode) => {
    const targetMode = mode || (activeTab === "income" ? "income" : "expense");
    setEditingEntry(null);
    setEntryForm({
      mode: targetMode,
      title: "",
      amount: "",
      category: "general",
      paymentMode: "Cash",
      account_id: accounts[0] ? String(accounts[0].id || accounts[0]._id) : "",
      date: getTodayDate(),
      remarks: "",
    });
    setEntryModalOpen(true);
  };

  const openEditEntry = (record) => {
    setEditingEntry(record);
    setEntryForm({
      mode: record.mode,
      title: record.title,
      amount: String(record.amount),
      category: record.category,
      paymentMode: record.paymentMode || "Cash",
      account_id: record.account_id ? String(record.account_id) : "",
      date: record.date || getTodayDate(),
      remarks: record.remarks || "",
    });
    setEntryModalOpen(true);
  };

  const buildVoucher = (record) => {
    const isExp = record.mode === "expense";
    const catName = getCategoryDisplayName(record.category, getCatsForMode(record.mode));
    return {
      receiptNo: record.voucherNo,
      date: record.date,
      amount: record.amount,
      subtotal: record.amount,
      paidAmount: record.amount,
      remainingDue: 0,
      purpose: record.remarks ? `${record.title} (${record.remarks})` : record.title,
      badgeTitle: isExp ? "Payment\nVoucher" : "Income\nReceipt",
      modalTitle: isExp ? "অফিসিয়াল পেমেন্ট ভাউচার" : "অফিসিয়াল আয় রসিদ",
      partyTitle: isExp ? "ব্যয়ের বিবরণ" : "আয়ের উৎস",
      partyName: record.title,
      partySubtitle: `${catName} • ${PAYMENT_MODE_LABELS[record.paymentMode] || record.paymentMode}`,
      partyIdText: `${isExp ? "ভাউচার নং" : "রসিদ নং"}: ${record.voucherNo}`,
      summaryTitle: isExp ? "পেমেন্ট সারসংক্ষেপ" : "প্রাপ্তি সারসংক্ষেপ",
      summaryYearLabel: "তারিখ",
      year: record.date,
      summaryRightValue: PAYMENT_MODE_LABELS[record.paymentMode] || record.paymentMode,
      summaryRightLabel: "পেমেন্ট মাধ্যম",
      feeDetails: [{ head: record.title, period: catName, amount: record.amount }],
    };
  };

  const handleSaveEntry = async (e, printAfter = false) => {
    if (e) e.preventDefault();
    if (!entryForm.title.trim() || !entryForm.amount || Number(entryForm.amount) <= 0) {
      return toast.error("বিবরণ ও সঠিক টাকার পরিমাণ লিখুন");
    }
    setSavingEntry(true);
    try {
      const payload = {
        mode: entryForm.mode,
        title: entryForm.title.trim(),
        amount: Number(entryForm.amount),
        category: entryForm.category || "general",
        paymentMode: entryForm.paymentMode,
        account_id: entryForm.account_id || null,
        date: entryForm.date || getTodayDate(),
        remarks: entryForm.remarks.trim(),
      };
      let res;
      if (editingEntry) {
        res = await accountantService.updateLedgerEntry(editingEntry.id, payload);
        toast.success(res?.message || "তথ্য আপডেট হয়েছে");
      } else {
        res = await accountantService.createLedgerEntry(payload);
        toast.success(res?.message || "সফলভাবে সংরক্ষিত হয়েছে");
      }
      setEntryModalOpen(false);
      if (printAfter && res?.data) {
        setVoucherData(buildVoucher(res.data));
      }
      await Promise.all([fetchEntries(), fetchAccounts()]);
    } catch (err) {
      toast.error(err?.response?.data?.message || "সংরক্ষণ করতে সমস্যা হয়েছে");
    } finally {
      setSavingEntry(false);
    }
  };

  const handleDeleteEntry = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await accountantService.deleteLedgerEntry(deleteTarget.id);
      toast.success(res?.message || "রেকর্ড মুছে ফেলা হয়েছে");
      setDeleteTarget(null);
      await Promise.all([fetchEntries(), fetchAccounts()]);
    } catch (err) {
      toast.error(err?.response?.data?.message || "মুছে ফেলা যায়নি");
    } finally {
      setDeleting(false);
    }
  };

  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!newCatName.trim()) return toast.error("বিভাগের নাম লিখুন");
    setSavingCat(true);
    try {
      const res = await accountantService.addLedgerCategory({
        mode: catMode,
        name: newCatName.trim(),
      });
      toast.success("নতুন বিভাগ যোগ হয়েছে");
      if (res?.data?.slug) {
        setEntryForm((prev) => ({ ...prev, category: res.data.slug }));
      }
      setNewCatName("");
      setCatModalOpen(false);
      await fetchEntries();
    } catch (err) {
      toast.error(err?.response?.data?.message || "বিভাগ যোগ করা যায়নি");
    } finally {
      setSavingCat(false);
    }
  };

  const handleSaveAccount = async (e) => {
    e.preventDefault();
    if (!accForm.name.trim()) return toast.error("অ্যাকাউন্টের নাম লিখুন");
    setSavingAcc(true);
    try {
      if (editingAcc) {
        await accountantService.updateAccount(editingAcc.id || editingAcc._id, {
          ...accForm,
          balance: Number(accForm.balance || 0),
        });
        toast.success("অ্যাকাউন্ট আপডেট হয়েছে");
      } else {
        await accountantService.createAccount({
          ...accForm,
          balance: Number(accForm.balance || 0),
        });
        toast.success("নতুন অ্যাকাউন্ট তৈরি হয়েছে");
      }
      setAccModalOpen(false);
      await fetchAccounts();
    } catch (err) {
      toast.error(err?.response?.data?.message || "অ্যাকাউন্ট সংরক্ষণ করা যায়নি");
    } finally {
      setSavingAcc(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const blob = await accountantService.exportLedgerCsv({
        mode: activeTab === "all" ? undefined : activeTab,
        search: search || undefined,
        category: categoryFilter !== "all" ? categoryFilter : undefined,
        paymentMode: paymentFilter !== "all" ? paymentFilter : undefined,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        sortBy,
      });
      downloadBlobFile(blob, `income-expense-${activeTab}-${getTodayDate()}.csv`);
    } catch {
      toast.error("CSV এক্সপোর্ট করা যায়নি");
    } finally {
      setExporting(false);
    }
  };

  const totalAccountBalance = accounts.reduce((s, a) => s + Number(a.balance || 0), 0);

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
              <ArrowLeftRight className="w-3.5 h-3.5 text-[#F2B83B]" />
              প্রাতিষ্ঠানিক আয় ও ব্যয় লেজার
            </span>
            <h1 className="text-2xl sm:text-[32px] font-extrabold text-white tracking-tight leading-tight">
              আয় ও ব্যয়
            </h1>
            <p className="text-xs sm:text-sm font-medium text-white/80 max-w-xl">
              মাদ্রাসার অন্যান্য আয়, দৈনন্দিন খরচ, ভাউচার প্রিন্ট এবং ক্যাশ/ব্যাংক অ্যাকাউন্ট ব্যালেন্স সহজেই পরিচালনা করুন।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                fetchEntries();
                fetchAccounts();
              }}
              className="px-4 py-2.5 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-bold inline-flex items-center gap-2 backdrop-blur-xs cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" /> রিফ্রেশ
            </button>
            <button
              type="button"
              onClick={() => openAddEntry("income")}
              className="px-4 py-2.5 rounded-[8px] bg-white/15 hover:bg-white/25 border border-white/25 text-white text-sm font-bold inline-flex items-center gap-1.5 backdrop-blur-xs cursor-pointer"
            >
              <Plus className="w-4 h-4" /> আয় যোগ করুন
            </button>
            <button
              type="button"
              onClick={() => openAddEntry("expense")}
              className="px-5 py-2.5 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-sm font-extrabold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" /> খরচ যোগ করুন
            </button>
          </div>
        </div>
      </div>

      {/* ================= KPI STAT CARDS ================= */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">মোট আয়</span>
            <span className="w-9 h-9 rounded-xl bg-[#e7f8ef] text-[#16a34a] flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xl sm:text-[26px] font-black text-[#1C7D5A] leading-none">
              {formatBdt(summary.totalIncomeAll)}
            </p>
            <span className="text-[11px] font-semibold text-slate-400">
              {toBnNumber(summary.incomeCount)} টি
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">মোট ব্যয়</span>
            <span className="w-9 h-9 rounded-xl bg-[#feecec] text-[#e11d48] flex items-center justify-center">
              <TrendingDown className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xl sm:text-[26px] font-black text-rose-600 leading-none">
              {formatBdt(summary.totalExpenseAll)}
            </p>
            <span className="text-[11px] font-semibold text-slate-400">
              {toBnNumber(summary.expenseCount)} টি
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">নিট ব্যালেন্স</span>
            <span className="w-9 h-9 rounded-xl bg-[#eaf4f0] text-[#1C7D5A] flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <p
              className={`text-xl sm:text-[26px] font-black leading-none ${summary.netBalance >= 0 ? "text-[#123628]" : "text-rose-600"
                }`}
            >
              {formatBdt(summary.netBalance)}
            </p>
            <span className="text-[11px] font-semibold text-slate-400">আয় - ব্যয়</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">মোট অ্যাকাউন্ট স্থিতি</span>
            <span className="w-9 h-9 rounded-xl bg-[#fef6e4] text-[#d97706] flex items-center justify-center">
              <Building2 className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xl sm:text-[26px] font-black text-slate-900 leading-none">
              {formatBdt(totalAccountBalance)}
            </p>
            <span className="text-[11px] font-semibold text-slate-400">
              {toBnNumber(accounts.length)} টি
            </span>
          </div>
        </div>
      </div>

      {/* ================= SEGMENTED TABS ================= */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5 bg-[#f1f4f2] p-1.5 rounded-full border border-slate-200/70">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.key;
            return (
              <button
                key={tab.key}
                type="button"
                onClick={() => switchTab(tab.key)}
                className={`px-4 py-2 rounded-full text-xs sm:text-sm font-extrabold inline-flex items-center gap-1.5 transition-all cursor-pointer ${active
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

        {activeTab !== "accounts" ? (
          <button
            type="button"
            onClick={() => {
              setCatMode(activeTab === "income" ? "income" : "expense");
              setCatModalOpen(true);
            }}
            className="px-4 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >

            + নতুন বিভাগ
          </button>
        ) : (
          <button
            type="button"
            onClick={() => {
              setEditingAcc(null);
              setAccForm({
                name: "",
                type: "Cash",
                account_number: "",
                bank_name: "",
                balance: "0",
                status: "Active",
              });
              setAccModalOpen(true);
            }}
            className="px-4 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            নতুন অ্যাকাউন্ট
          </button>
        )}
      </div>

      {/* ================= ACCOUNTS TAB ================= */}
      {activeTab === "accounts" ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {loadingAccounts ? (
            <div className="col-span-full py-16 flex justify-center">
              <Loader2 className="w-7 h-7 animate-spin text-[#1C7D5A]" />
            </div>
          ) : accounts.length === 0 ? (
            <div className="col-span-full bg-white rounded-2xl border border-slate-100 py-16 text-center space-y-2">
              <Building2 className="w-10 h-10 text-slate-300 mx-auto" />
              <p className="text-sm font-bold text-slate-500">কোনো অ্যাকাউন্ট তৈরি করা হয়নি</p>
              <p className="text-xs text-slate-400">
                ক্যাশ বক্স, ব্যাংক বা বিকাশ/নগদ অ্যাকাউন্ট যোগ করলে প্রতিটি আয়-ব্যয় স্বয়ংক্রিয়ভাবে ব্যালেন্সে যোগ/বিয়োগ হবে।
              </p>
            </div>
          ) : (
            accounts.map((acc) => (
              <div
                key={acc.id || acc._id}
                className="bg-white rounded-2xl border border-slate-100 p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between gap-4 hover:border-[#1C7D5A]/40 transition-colors"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#eaf4f0] text-[#1C7D5A] text-[10px] font-extrabold">
                      {acc.type}
                    </span>
                    <h3 className="text-base font-extrabold text-[#123628] mt-1.5">{acc.name}</h3>
                    {acc.account_number && (
                      <p className="text-xs font-mono text-slate-500">{acc.account_number}</p>
                    )}
                    {acc.bank_name && (
                      <p className="text-[11px] font-semibold text-slate-400">{acc.bank_name}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingAcc(acc);
                      setAccForm({
                        name: acc.name || "",
                        type: acc.type || "Cash",
                        account_number: acc.account_number || "",
                        bank_name: acc.bank_name || "",
                        balance: String(acc.balance ?? 0),
                        status: acc.status || "Active",
                      });
                      setAccModalOpen(true);
                    }}
                    className="p-1.5 rounded-[8px] text-[#1C7D5A] hover:bg-[#eaf4f0] cursor-pointer"
                  >
                    <SquarePen className="w-4 h-4" />
                  </button>
                </div>
                <div className="pt-3 border-t border-slate-100 flex items-baseline justify-between">
                  <span className="text-xs font-bold text-slate-400">বর্তমান ব্যালেন্স</span>
                  <span className="text-xl font-black text-[#1C7D5A]">
                    {formatBdt(acc.balance)}
                  </span>
                </div>
              </div>
            ))
          )}
        </div>
      ) : (
        /* ================= LEDGER TABLE (SERVER-SIDE) ================= */
        <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
          <div className="p-4 bg-[#f8faf9] border-b border-slate-100 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-center">
              <div className="relative lg:col-span-2">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchInput}
                  onChange={(e) => setSearchInput(e.target.value)}
                  placeholder="বিবরণ, ভাউচার নং বা মন্তব্য..."
                  className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-[8px] text-xs sm:text-sm font-medium outline-none focus:border-[#1C7D5A]"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-2 bg-white border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A]"
              >
                <option value="all">সকল বিভাগ</option>
                {currentCats.map((c) => (
                  <option key={`${c.scope}-${c.slug}`} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>

              <select
                value={paymentFilter}
                onChange={(e) => {
                  setPaymentFilter(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-2 bg-white border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A]"
              >
                <option value="all">সকল মাধ্যম</option>
                {PAYMENT_MODES.map((m) => (
                  <option key={m} value={m}>
                    {PAYMENT_MODE_LABELS[m] || m}
                  </option>
                ))}
              </select>

              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-2 bg-white border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A]"
              >
                <option value="newest">নতুন আগে</option>
                <option value="oldest">পুরাতন আগে</option>
                <option value="amount_desc">বেশি টাকা আগে</option>
                <option value="amount_asc">কম টাকা আগে</option>
              </select>

              <div className="flex items-center gap-2 justify-end">
                {(searchInput || categoryFilter !== "all" || paymentFilter !== "all" || startDate || endDate) && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInput("");
                      setCategoryFilter("all");
                      setPaymentFilter("all");
                      setStartDate("");
                      setEndDate("");
                      setPage(1);
                    }}
                    className="p-2 rounded-[8px] bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 cursor-pointer"
                  >
                    <FilterX className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  disabled={exporting}
                  onClick={handleExport}
                  className="px-3.5 py-2 rounded-[8px] bg-white border border-slate-200 hover:border-[#1C7D5A] text-slate-700 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-[#1C7D5A]" /> CSV
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => {
                    setStartDate(e.target.value);
                    setPage(1);
                  }}
                  className="px-2.5 py-1 bg-white border border-slate-200 rounded-[8px] text-xs font-semibold text-slate-700 outline-none focus:border-[#1C7D5A]"
                />
                <span className="text-slate-400">থেকে</span>
                <input
                  type="date"
                  value={endDate}
                  onChange={(e) => {
                    setEndDate(e.target.value);
                    setPage(1);
                  }}
                  className="px-2.5 py-1 bg-white border border-slate-200 rounded-[8px] text-xs font-semibold text-slate-700 outline-none focus:border-[#1C7D5A]"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <span className="px-2.5 py-1 rounded-full bg-[#eaf4f0] text-[#1C7D5A]">
                  ফিল্টারকৃত মোট: {formatBdt(summary.totalAmount)} ({toBnNumber(summary.totalCount)} টি)
                </span>
              </div>
            </div>

            {/* Interactive Category Breakdown Chips */}
            {breakdown.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setCategoryFilter("all");
                    setPage(1);
                  }}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${categoryFilter === "all"
                    ? "bg-[#123628] text-white border-[#123628]"
                    : "bg-white text-slate-600 border-slate-200 hover:border-[#1C7D5A]"
                    }`}
                >
                  সকল বিভাগ
                </button>
                {breakdown.slice(0, 8).map((b) => {
                  const active = categoryFilter === b.category;
                  const label = getCategoryDisplayName(b.category, getCatsForMode(b.mode));
                  return (
                    <button
                      key={`${b.mode}-${b.category}`}
                      type="button"
                      onClick={() => {
                        setCategoryFilter(active ? "all" : b.category);
                        setPage(1);
                      }}
                      className={`px-3 py-1 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${active
                        ? "bg-[#1C7D5A] text-white border-[#1C7D5A]"
                        : "bg-white text-slate-700 border-slate-200 hover:border-[#1C7D5A]"
                        }`}
                    >
                      {label}: {formatBdt(b.totalAmount)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            {loading ? (
              <div className="py-16 flex flex-col items-center gap-2 text-slate-400">
                <Loader2 className="w-7 h-7 animate-spin text-[#1C7D5A]" />
                <span className="text-xs font-bold">লেনদেন লোড হচ্ছে...</span>
              </div>
            ) : records.length === 0 ? (
              <div className="py-16 text-center space-y-2">
                <Receipt className="w-10 h-10 text-slate-300 mx-auto" />
                <p className="text-sm font-bold text-slate-500">কোনো রেকর্ড পাওয়া যায়নি</p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse min-w-[820px]">
                <thead className="bg-[#f4f8f6] text-[11px] font-extrabold text-slate-600 uppercase">
                  <tr>
                    <th className="px-5 py-3">ভাউচার নং</th>
                    <th className="px-4 py-3">বিবরণ / উৎস</th>
                    <th className="px-4 py-3 text-center">বিভাগ</th>
                    <th className="px-4 py-3 text-center">মাধ্যম / অ্যাকাউন্ট</th>
                    <th className="px-4 py-3 text-right">পরিমাণ</th>
                    <th className="px-4 py-3 text-center">তারিখ</th>
                    <th className="px-5 py-3 text-right">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {records.map((rec) => {
                    const isExp = rec.mode === "expense";
                    const cats = getCatsForMode(rec.mode);
                    return (
                      <tr key={rec.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-5 py-3 font-mono text-xs font-bold text-slate-700">
                          {rec.voucherNo}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${isExp ? "bg-rose-50 text-rose-600" : "bg-emerald-50 text-[#1C7D5A]"
                                }`}
                            >
                              {isExp ? (
                                <TrendingDown className="w-4 h-4" />
                              ) : (
                                <TrendingUp className="w-4 h-4" />
                              )}
                            </span>
                            <div className="min-w-0">
                              <p className="font-bold text-slate-800 truncate">{rec.title}</p>
                              {rec.remarks && (
                                <p className="text-[11px] text-slate-400 truncate max-w-xs">
                                  {rec.remarks}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span
                            className={`inline-flex px-2.5 py-1 rounded-full text-xs font-bold border ${getCategoryBadgeClass(
                              rec.category,
                              cats,
                              isExp ? "rose" : "emerald"
                            )}`}
                          >
                            {getCategoryDisplayName(rec.category, cats)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center">
                          <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
                            {PAYMENT_MODE_LABELS[rec.paymentMode] || rec.paymentMode}
                          </span>
                          {rec.accountName && (
                            <p className="text-[10px] font-semibold text-slate-400 mt-0.5">
                              {rec.accountName}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <span
                            className={`font-black text-base ${isExp ? "text-rose-600" : "text-[#1C7D5A]"
                              }`}
                          >
                            {isExp ? "- " : "+ "}
                            {formatBdt(rec.amount)}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-center text-xs font-semibold text-slate-600 whitespace-nowrap">
                          {formatBnDate(rec.date)}
                        </td>
                        <td className="px-5 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setVoucherData(buildVoucher(rec))}
                              className="px-2.5 py-1.5 rounded-[8px] bg-slate-100 hover:bg-[#1C7D5A] text-slate-700 hover:text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <Printer className="w-3.5 h-3.5" /> ভাউচার
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditEntry(rec)}
                              className="p-1.5 rounded-[8px] text-[#1C7D5A] hover:bg-emerald-50 cursor-pointer"
                            >
                              <SquarePen className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(rec)}
                              className="p-1.5 rounded-[8px] text-rose-500 hover:bg-rose-50 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          <ServerPagination
            page={pagination.page}
            limit={limit}
            total={pagination.total}
            totalPages={pagination.totalPages}
            onPageChange={setPage}
            onLimitChange={(val) => {
              setLimit(val);
              setPage(1);
            }}
            limitOptions={[15, 30, 50]}
            itemLabel="টি লেনদেন"
          />
        </div>
      )}

      {/* ================= ADD / EDIT ENTRY MODAL ================= */}
      {entryModalOpen && (
        <div className="fixed inset-0 z-[130] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-5 py-4 bg-[#f4f8f6] border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#123628]">
                {editingEntry
                  ? "লেনদেন সম্পাদনা"
                  : entryForm.mode === "income"
                    ? "নতুন আয় যোগ করুন"
                    : "নতুন খরচ যোগ করুন"}
              </h3>
              <button
                type="button"
                onClick={() => setEntryModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={(e) => handleSaveEntry(e, false)} className="p-5 space-y-4 overflow-y-auto">
              {/* Toggle Income / Expense */}
              <div className="grid grid-cols-2 gap-2 bg-[#f1f4f2] p-1 rounded-[10px]">
                <button
                  type="button"
                  onClick={() => setEntryForm({ ...entryForm, mode: "expense", category: "general" })}
                  className={`py-2 rounded-[8px] text-xs font-extrabold cursor-pointer transition-all ${entryForm.mode === "expense"
                    ? "bg-rose-600 text-white shadow-xs"
                    : "text-slate-600"
                    }`}
                >
                  ব্যয় (Expense)
                </button>
                <button
                  type="button"
                  onClick={() => setEntryForm({ ...entryForm, mode: "income", category: "general" })}
                  className={`py-2 rounded-[8px] text-xs font-extrabold cursor-pointer transition-all ${entryForm.mode === "income"
                    ? "bg-[#1C7D5A] text-white shadow-xs"
                    : "text-slate-600"
                    }`}
                >
                  আয় (Income)
                </button>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">
                  {entryForm.mode === "income" ? "আয়ের উৎস / বিবরণ *" : "খরচের বিবরণ *"}
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={entryForm.title}
                  onChange={(e) => setEntryForm({ ...entryForm, title: e.target.value })}
                  placeholder={
                    entryForm.mode === "income"
                      ? "যেমন: পুরাতন আসবাবপত্র বিক্রয়"
                      : "যেমন: বিদ্যুৎ বিল - ডিসেম্বর"
                  }
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">পরিমাণ (৳) *</label>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="any"
                    value={entryForm.amount}
                    onChange={(e) => setEntryForm({ ...entryForm, amount: e.target.value })}
                    placeholder="0"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-black outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">তারিখ</label>
                  <input
                    type="date"
                    value={entryForm.date}
                    onChange={(e) => setEntryForm({ ...entryForm, date: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">বিভাগ</label>
                  <select
                    value={entryForm.category}
                    onChange={(e) => setEntryForm({ ...entryForm, category: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                  >
                    {getCatsForMode(entryForm.mode).map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700">পেমেন্ট মাধ্যম</label>
                  <select
                    value={entryForm.paymentMode}
                    onChange={(e) => setEntryForm({ ...entryForm, paymentMode: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                  >
                    {PAYMENT_MODES.map((m) => (
                      <option key={m} value={m}>
                        {PAYMENT_MODE_LABELS[m] || m}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">অ্যাকাউন্ট / ওয়ালেট</label>
                <select
                  value={entryForm.account_id}
                  onChange={(e) => setEntryForm({ ...entryForm, account_id: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                >
                  <option value="">নির্বাচন করুন (ঐচ্ছিক)</option>
                  {accounts.map((acc) => (
                    <option key={acc.id || acc._id} value={acc.id || acc._id}>
                      {acc.name} ({acc.type}) — {formatBdt(acc.balance)}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700">মন্তব্য (ঐচ্ছিক)</label>
                <textarea
                  rows="2"
                  value={entryForm.remarks}
                  onChange={(e) => setEntryForm({ ...entryForm, remarks: e.target.value })}
                  placeholder="অতিরিক্ত তথ্য বা রেফারেন্স..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-medium outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
              </div>

              <div className="flex flex-wrap gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={savingEntry}
                  onClick={(e) => handleSaveEntry(e, true)}
                  className="flex-1 py-2.5 rounded-[8px] bg-[#eaf4f0] hover:bg-[#d8ede4] text-[#1C7D5A] text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Printer className="w-4 h-4" /> সংরক্ষণ ও প্রিন্ট
                </button>
                <button
                  type="submit"
                  disabled={savingEntry}
                  className="flex-1 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {savingEntry && <Loader2 className="w-4 h-4 animate-spin" />}
                  সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= ADD CATEGORY MODAL ================= */}
      {catModalOpen && (
        <div className="fixed inset-0 z-[130] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-[#f4f8f6] border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#123628]">নতুন বিভাগ যোগ করুন</h3>
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddCategory} className="p-5 space-y-4">
              <div className="grid grid-cols-2 gap-2 bg-[#f1f4f2] p-1 rounded-[10px]">
                <button
                  type="button"
                  onClick={() => setCatMode("expense")}
                  className={`py-1.5 rounded-[8px] text-xs font-extrabold cursor-pointer ${catMode === "expense" ? "bg-rose-600 text-white" : "text-slate-600"
                    }`}
                >
                  ব্যয়ের বিভাগ
                </button>
                <button
                  type="button"
                  onClick={() => setCatMode("income")}
                  className={`py-1.5 rounded-[8px] text-xs font-extrabold cursor-pointer ${catMode === "income" ? "bg-[#1C7D5A] text-white" : "text-slate-600"
                    }`}
                >
                  আয়ের বিভাগ
                </button>
              </div>
              <input
                type="text"
                required
                autoFocus
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="বিভাগের নাম লিখুন..."
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold outline-none focus:border-[#1C7D5A] focus:bg-white"
              />
              <button
                type="submit"
                disabled={savingCat}
                className="w-full py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {savingCat && <Loader2 className="w-4 h-4 animate-spin" />}
                সংরক্ষণ করুন
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ================= ADD / EDIT ACCOUNT MODAL ================= */}
      {accModalOpen && (
        <div className="fixed inset-0 z-[130] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-[#f4f8f6] border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#123628]">
                {editingAcc ? "অ্যাকাউন্ট সম্পাদনা" : "নতুন অ্যাকাউন্ট যোগ করুন"}
              </h3>
              <button
                type="button"
                onClick={() => setAccModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveAccount} className="p-5 space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">অ্যাকাউন্টের নাম *</label>
                <input
                  type="text"
                  required
                  value={accForm.name}
                  onChange={(e) => setAccForm({ ...accForm, name: e.target.value })}
                  placeholder="যেমন: প্রধান ক্যাশ বক্স, ইসলামী ব্যাংক"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">ধরন</label>
                  <select
                    value={accForm.type}
                    onChange={(e) => setAccForm({ ...accForm, type: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                  >
                    <option value="Cash">Cash</option>
                    <option value="Bank">Bank</option>
                    <option value="Mobile Banking">Mobile Banking</option>
                  </select>
                </div>
                {!editingAcc && (
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-700">প্রারম্ভিক ব্যালেন্স (৳)</label>
                    <input
                      type="number"
                      step="any"
                      value={accForm.balance}
                      onChange={(e) => setAccForm({ ...accForm, balance: e.target.value })}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                    />
                  </div>
                )}
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">অ্যাকাউন্ট / মোবাইল নম্বর</label>
                <input
                  type="text"
                  value={accForm.account_number}
                  onChange={(e) => setAccForm({ ...accForm, account_number: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-medium outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">ব্যাংকের নাম (ঐচ্ছিক)</label>
                <input
                  type="text"
                  value={accForm.bank_name}
                  onChange={(e) => setAccForm({ ...accForm, bank_name: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-medium outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
              </div>
              <button
                type="submit"
                disabled={savingAcc}
                className="w-full py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {savingAcc && <Loader2 className="w-4 h-4 animate-spin" />}
                সংরক্ষণ করুন
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ================= DELETE CONFIRMATION MODAL ================= */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[130] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl p-6 space-y-4">
            <div className="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">রেকর্ডটি মুছে ফেলবেন?</h3>
              <p className="text-xs font-medium text-slate-500 mt-1">
                <strong className="text-slate-800">{deleteTarget.title}</strong> ({formatBdt(deleteTarget.amount)}) মুছে ফেললে অ্যাকাউন্ট ব্যালেন্স স্বয়ংক্রিয়ভাবে সমন্বয় হবে।
              </p>
            </div>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="flex-1 py-2.5 rounded-[8px] bg-slate-100 text-slate-700 text-sm font-bold cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteEntry}
                className="flex-1 py-2.5 rounded-[8px] bg-rose-600 hover:bg-rose-700 text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
                মুছে ফেলুন
              </button>
            </div>
          </div>
        </div>
      )}

      {voucherData && <Voucher data={voucherData} onClose={() => setVoucherData(null)} />}
    </div>
  );
};

export default IncomeExpensePage;
