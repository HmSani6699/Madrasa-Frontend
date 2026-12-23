import { useState, useEffect, useCallback } from "react";
import {
  HeartHandshake,
  TrendingUp,
  Calendar,
  Receipt,
  Users,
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
  Phone,
  MapPin,
  Layers,
} from "lucide-react";
import { toast } from "react-hot-toast";
import accountantService from "../../services/accountantService";
import ServerPagination from "../../components/ServerPagination";
import Voucher from "../../components/Voucher";
import { toBnNumber, getAvatarTone, getStudentInitials } from "../../utils/admissionHelpers";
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

const DonationEntry = () => {
  // Server-side data
  const [donations, setDonations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [summary, setSummary] = useState({
    totalAmount: 0,
    totalCount: 0,
    uniqueDonors: 0,
    avgDonation: 0,
    thisMonthAmount: 0,
  });
  const [fundBreakdown, setFundBreakdown] = useState([]);
  const [categories, setCategories] = useState([]);
  const [accounts, setAccounts] = useState([]);

  // Filters (sent directly to backend SQL)
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("all");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [sortBy, setSortBy] = useState("newest");

  // Modals
  const [modalOpen, setModalOpen] = useState(false);
  const [editingDonation, setEditingDonation] = useState(null);
  const [formData, setFormData] = useState({
    donorName: "",
    phone: "",
    address: "",
    amount: "",
    type: "general",
    paymentMode: "Cash",
    account_id: "",
    date: getTodayDate(),
    remarks: "",
  });
  const [saving, setSaving] = useState(false);

  const [fundModalOpen, setFundModalOpen] = useState(false);
  const [newFundName, setNewFundName] = useState("");
  const [savingFund, setSavingFund] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [voucherData, setVoucherData] = useState(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    accountantService
      .getAccounts()
      .then((res) => setAccounts(Array.isArray(res?.data) ? res.data : []))
      .catch(() => {});
  }, []);

  const fetchDonations = useCallback(async () => {
    setLoading(true);
    try {
      const res = await accountantService.getDonations({
        page,
        limit,
        search: search || undefined,
        type: typeFilter !== "all" ? typeFilter : undefined,
        paymentMode: paymentFilter !== "all" ? paymentFilter : undefined,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        sortBy,
      });
      setDonations(Array.isArray(res?.data) ? res.data : []);
      if (res?.pagination) setPagination(res.pagination);
      if (res?.summary) setSummary(res.summary);
      if (Array.isArray(res?.fundBreakdown)) setFundBreakdown(res.fundBreakdown);
      if (Array.isArray(res?.categories)) setCategories(res.categories);
    } catch (err) {
      toast.error(err?.response?.data?.message || "অনুদানের তালিকা লোড করা যায়নি");
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, typeFilter, paymentFilter, startDate, endDate, sortBy]);

  useEffect(() => {
    fetchDonations();
  }, [fetchDonations]);

  const buildVoucher = (donation) => ({
    receiptNo: donation.receiptNo,
    date: donation.date,
    donorName: donation.donorName || "সম্মানিত দাতা",
    amount: donation.amount,
    subtotal: donation.amount,
    paidAmount: donation.amount,
    remainingDue: 0,
    purpose: `${getCategoryDisplayName(donation.type, categories)}${donation.remarks ? ` — ${donation.remarks}` : ""}`,
    badgeTitle: "Donation\nReceipt",
    modalTitle: "অফিসিয়াল অনুদান রসিদ",
    partyTitle: "দাতার তথ্য",
    partyName: donation.donorName,
    partySubtitle: `${donation.phone || ""}${donation.address ? ` • ${donation.address}` : ""}`,
    partyIdText: `রসিদ নং: ${donation.receiptNo}`,
    summaryTitle: "অনুদান সারসংক্ষেপ",
    summaryYearLabel: "তারিখ",
    year: donation.date,
    summaryRightValue: PAYMENT_MODE_LABELS[donation.paymentMode] || donation.paymentMode,
    summaryRightLabel: "পেমেন্ট মাধ্যম",
    feeDetails: [
      {
        head: getCategoryDisplayName(donation.type, categories),
        period: donation.remarks || "মাদ্রাসা ও এতিমখানা অনুদান",
        amount: donation.amount,
      },
    ],
  });

  const openAddModal = () => {
    setEditingDonation(null);
    setFormData({
      donorName: "",
      phone: "",
      address: "",
      amount: "",
      type: "general",
      paymentMode: "Cash",
      account_id: accounts[0] ? String(accounts[0].id || accounts[0]._id) : "",
      date: getTodayDate(),
      remarks: "",
    });
    setModalOpen(true);
  };

  const openEditModal = (donation) => {
    setEditingDonation(donation);
    setFormData({
      donorName: donation.donorName || "",
      phone: donation.phone || "",
      address: donation.address || "",
      amount: String(donation.amount || ""),
      type: donation.type || "general",
      paymentMode: donation.paymentMode || "Cash",
      account_id: donation.account_id ? String(donation.account_id) : "",
      date: donation.date || getTodayDate(),
      remarks: donation.remarks || "",
    });
    setModalOpen(true);
  };

  const handleSave = async (e, printAfter = false) => {
    if (e) e.preventDefault();
    if (!formData.donorName.trim() || !formData.amount || Number(formData.amount) <= 0) {
      return toast.error("দাতার নাম ও সঠিক টাকার পরিমাণ লিখুন");
    }
    setSaving(true);
    try {
      const payload = {
        ...formData,
        donorName: formData.donorName.trim(),
        phone: formData.phone.trim(),
        address: formData.address.trim(),
        remarks: formData.remarks.trim(),
        amount: Number(formData.amount),
        account_id: formData.account_id || null,
      };
      let res;
      if (editingDonation) {
        res = await accountantService.updateDonation(editingDonation.id, payload);
        toast.success(res?.message || "অনুদানের তথ্য আপডেট হয়েছে");
      } else {
        res = await accountantService.addDonation(payload);
        toast.success(res?.message || "অনুদান সফলভাবে সংরক্ষিত হয়েছে");
      }
      setModalOpen(false);
      if (printAfter && res?.data) {
        setVoucherData(buildVoucher(res.data));
      }
      await fetchDonations();
    } catch (err) {
      toast.error(err?.response?.data?.message || "সংরক্ষণ করতে সমস্যা হয়েছে");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await accountantService.deleteDonation(deleteTarget.id);
      toast.success(res?.message || "অনুদানের রেকর্ড মুছে ফেলা হয়েছে");
      setDeleteTarget(null);
      await fetchDonations();
    } catch (err) {
      toast.error(err?.response?.data?.message || "মুছে ফেলা যায়নি");
    } finally {
      setDeleting(false);
    }
  };

  const handleAddFund = async (e) => {
    e.preventDefault();
    if (!newFundName.trim()) return toast.error("ফান্ডের নাম লিখুন");
    setSavingFund(true);
    try {
      const res = await accountantService.addDonationCategory({ name: newFundName.trim() });
      toast.success("নতুন অনুদান ফান্ড যোগ হয়েছে");
      if (res?.data?.slug) {
        setFormData((prev) => ({ ...prev, type: res.data.slug }));
      }
      setNewFundName("");
      setFundModalOpen(false);
      await fetchDonations();
    } catch (err) {
      toast.error(err?.response?.data?.message || "ফান্ড যোগ করা যায়নি");
    } finally {
      setSavingFund(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      const blob = await accountantService.exportDonationsCsv({
        search: search || undefined,
        type: typeFilter !== "all" ? typeFilter : undefined,
        paymentMode: paymentFilter !== "all" ? paymentFilter : undefined,
        start_date: startDate || undefined,
        end_date: endDate || undefined,
        sortBy,
      });
      downloadBlobFile(blob, `donations-${getTodayDate()}.csv`);
    } catch {
      toast.error("CSV এক্সপোর্ট করা যায়নি");
    } finally {
      setExporting(false);
    }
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
              <HeartHandshake className="w-3.5 h-3.5 text-[#F2B83B]" />
              যাকাত, সাদাকাহ, লিল্লাহ ও সাধারণ অনুদান
            </span>
            <h1 className="text-2xl sm:text-[32px] font-extrabold text-white tracking-tight leading-tight">
              অনুদান ও দান
            </h1>
            <p className="text-xs sm:text-sm font-medium text-white/80 max-w-xl">
              দাতাদের অনুদান গ্রহণ, ফান্ডভিত্তিক হিসাব, রসিদ প্রিন্ট ও দাতার তালিকা সংরক্ষণ করুন নির্ভুল ও দ্রুতগতিতে।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={fetchDonations}
              className="px-4 py-2.5 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-bold inline-flex items-center gap-2 backdrop-blur-xs cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" /> রিফ্রেশ
            </button>
            <button
              type="button"
              onClick={() => setFundModalOpen(true)}
              className="px-4 py-2.5 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-bold inline-flex items-center gap-1.5 backdrop-blur-xs cursor-pointer"
            >
              <Layers className="w-4 h-4" /> + ফান্ডের ধরন
            </button>
            <button
              type="button"
              onClick={openAddModal}
              className="px-5 py-2.5 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-sm font-extrabold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <Plus className="w-4 h-4" /> নতুন অনুদান
            </button>
          </div>
        </div>
      </div>

      {/* ================= KPI STAT CARDS ================= */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">মোট অনুদান</span>
            <span className="w-9 h-9 rounded-xl bg-[#e7f8ef] text-[#16a34a] flex items-center justify-center">
              <TrendingUp className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xl sm:text-[26px] font-black text-[#1C7D5A] leading-none">
              {formatBdt(summary.totalAmount)}
            </p>
            <span className="text-[11px] font-semibold text-slate-400">
              গড় {formatBdt(summary.avgDonation)}
            </span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">চলতি মাসের অনুদান</span>
            <span className="w-9 h-9 rounded-xl bg-[#eaf4f0] text-[#1C7D5A] flex items-center justify-center">
              <Calendar className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xl sm:text-[26px] font-black text-slate-900 leading-none">
              {formatBdt(summary.thisMonthAmount)}
            </p>
            <span className="text-[11px] font-semibold text-slate-400">চলতি মাস</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">মোট রসিদ</span>
            <span className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Receipt className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xl sm:text-[26px] font-black text-slate-900 leading-none">
              {toBnNumber(summary.totalCount)}
            </p>
            <span className="text-[11px] font-semibold text-slate-400">টি রসিদ</span>
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">মোট দাতা</span>
            <span className="w-9 h-9 rounded-xl bg-[#fef6e4] text-[#d97706] flex items-center justify-center">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-xl sm:text-[26px] font-black text-slate-900 leading-none">
              {toBnNumber(summary.uniqueDonors)}
            </p>
            <span className="text-[11px] font-semibold text-slate-400">জন দাতা</span>
          </div>
        </div>
      </div>

      {/* ================= DONATIONS TABLE CARD ================= */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        <div className="p-4 bg-[#f8faf9] border-b border-slate-100 space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 items-center">
            <div className="relative lg:col-span-2">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="দাতার নাম, ফোন, রসিদ নং বা মন্তব্য..."
                className="w-full pl-9 pr-3 py-2 bg-white border border-slate-200 rounded-[8px] text-xs sm:text-sm font-medium outline-none focus:border-[#1C7D5A]"
              />
            </div>

            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value);
                setPage(1);
              }}
              className="px-3 py-2 bg-white border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A]"
            >
              <option value="all">সকল ফান্ড</option>
              {categories.map((c) => (
                <option key={c.slug} value={c.slug}>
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
              {(searchInput || typeFilter !== "all" || paymentFilter !== "all" || startDate || endDate) && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    setTypeFilter("all");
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

            {/* Interactive Fund Breakdown Chips */}
            {fundBreakdown.length > 0 && (
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setTypeFilter("all");
                    setPage(1);
                  }}
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                    typeFilter === "all"
                      ? "bg-[#123628] text-white border-[#123628]"
                      : "bg-white text-slate-600 border-slate-200 hover:border-[#1C7D5A]"
                  }`}
                >
                  সকল ফান্ড
                </button>
                {fundBreakdown.map((b) => {
                  const active = typeFilter === b.type;
                  return (
                    <button
                      key={b.type}
                      type="button"
                      onClick={() => {
                        setTypeFilter(active ? "all" : b.type);
                        setPage(1);
                      }}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-colors cursor-pointer ${
                        active
                          ? "bg-[#1C7D5A] text-white border-[#1C7D5A]"
                          : "bg-white text-slate-700 border-slate-200 hover:border-[#1C7D5A]"
                      }`}
                    >
                      {getCategoryDisplayName(b.type, categories)}: {formatBdt(b.totalAmount)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div className="overflow-x-auto">
          {loading ? (
            <div className="py-16 flex flex-col items-center gap-2 text-slate-400">
              <Loader2 className="w-7 h-7 animate-spin text-[#1C7D5A]" />
              <span className="text-xs font-bold">অনুদানের তথ্য লোড হচ্ছে...</span>
            </div>
          ) : donations.length === 0 ? (
            <div className="py-16 text-center space-y-2.5">
              <div className="w-14 h-14 rounded-2xl bg-[#eaf4f0] text-[#1C7D5A] flex items-center justify-center mx-auto">
                <HeartHandshake className="w-7 h-7" />
              </div>
              <p className="text-sm font-bold text-slate-600">কোনো অনুদানের রেকর্ড পাওয়া যায়নি</p>
              <button
                type="button"
                onClick={openAddModal}
                className="px-4 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> নতুন অনুদান যোগ করুন
              </button>
            </div>
          ) : (
            <table className="w-full text-left border-collapse min-w-[840px]">
              <thead className="bg-[#f4f8f6] text-[11px] font-extrabold text-slate-600 uppercase">
                <tr>
                  <th className="px-5 py-3">রসিদ নং</th>
                  <th className="px-4 py-3">দাতার তথ্য</th>
                  <th className="px-4 py-3 text-center">ফান্ডের ধরন</th>
                  <th className="px-4 py-3 text-center">মাধ্যম / অ্যাকাউন্ট</th>
                  <th className="px-4 py-3 text-right">পরিমাণ</th>
                  <th className="px-4 py-3 text-center">তারিখ</th>
                  <th className="px-5 py-3 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {donations.map((donation) => (
                  <tr key={donation.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-5 py-3 font-mono text-xs font-bold text-slate-700 whitespace-nowrap">
                      {donation.receiptNo}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div
                          className={`w-9 h-9 rounded-full flex items-center justify-center font-black text-xs shrink-0 ${getAvatarTone(
                            donation.id
                          )}`}
                        >
                          {getStudentInitials(donation.donorName)}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-800 truncate">{donation.donorName}</p>
                          <div className="flex flex-wrap items-center gap-x-3 text-[11px] text-slate-500">
                            {donation.phone && (
                              <span className="inline-flex items-center gap-1">
                                <Phone className="w-3 h-3 text-slate-400" />
                                {donation.phone}
                              </span>
                            )}
                            {donation.address && (
                              <span className="inline-flex items-center gap-1 truncate max-w-[180px]">
                                <MapPin className="w-3 h-3 text-slate-400" />
                                {donation.address}
                              </span>
                            )}
                          </div>
                          {donation.remarks && (
                            <p className="text-[11px] text-slate-400 truncate max-w-xs">
                              {donation.remarks}
                            </p>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-center whitespace-nowrap">
                      <span
                        className={`inline-flex px-2.5 py-1 rounded-full text-xs font-bold border ${getCategoryBadgeClass(
                          donation.type,
                          categories,
                          "emerald"
                        )}`}
                      >
                        {getCategoryDisplayName(donation.type, categories)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center whitespace-nowrap">
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-bold">
                        {PAYMENT_MODE_LABELS[donation.paymentMode] || donation.paymentMode}
                      </span>
                      {donation.accountName && (
                        <p className="text-[10px] font-semibold text-slate-400 mt-0.5">
                          {donation.accountName}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <span className="font-black text-base text-[#1C7D5A]">
                        {formatBdt(donation.amount)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center text-xs font-semibold text-slate-600 whitespace-nowrap">
                      {formatBnDate(donation.date)}
                    </td>
                    <td className="px-5 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setVoucherData(buildVoucher(donation))}
                          className="px-2.5 py-1.5 rounded-[8px] bg-slate-100 hover:bg-[#1C7D5A] text-slate-700 hover:text-white text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          <Printer className="w-3.5 h-3.5" /> রসিদ
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditModal(donation)}
                          className="p-1.5 rounded-[8px] text-[#1C7D5A] hover:bg-emerald-50 cursor-pointer"
                        >
                          <SquarePen className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(donation)}
                          className="p-1.5 rounded-[8px] text-rose-500 hover:bg-rose-50 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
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
          itemLabel="টি অনুদান"
        />
      </div>

      {/* ================= ADD / EDIT DONATION MODAL ================= */}
      {modalOpen && (
        <div className="fixed inset-0 z-[130] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-5 py-4 bg-[#f4f8f6] border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#123628]">
                {editingDonation ? "অনুদানের তথ্য সম্পাদনা" : "নতুন অনুদান গ্রহণ করুন"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={(e) => handleSave(e, false)} className="p-5 space-y-3.5 overflow-y-auto">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">দাতার নাম *</label>
                  <input
                    type="text"
                    required
                    autoFocus
                    value={formData.donorName}
                    onChange={(e) => setFormData({ ...formData, donorName: e.target.value })}
                    placeholder="যেমন: হাজী আব্দুল্লাহ"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">মোবাইল নম্বর</label>
                  <input
                    type="text"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    placeholder="01XXXXXXXXX"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-medium outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">ঠিকানা</label>
                <input
                  type="text"
                  value={formData.address}
                  onChange={(e) => setFormData({ ...formData, address: e.target.value })}
                  placeholder="গ্রাম / এলাকা / শহর"
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-medium outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">পরিমাণ (৳) *</label>
                  <input
                    type="number"
                    required
                    min="0.01"
                    step="any"
                    value={formData.amount}
                    onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                    placeholder="0"
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-black text-[#1C7D5A] outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">তারিখ</label>
                  <input
                    type="date"
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">ফান্ডের ধরন</label>
                  <select
                    value={formData.type}
                    onChange={(e) => setFormData({ ...formData, type: e.target.value })}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-700">পেমেন্ট মাধ্যম</label>
                  <select
                    value={formData.paymentMode}
                    onChange={(e) => setFormData({ ...formData, paymentMode: e.target.value })}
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

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">জমার অ্যাকাউন্ট</label>
                <select
                  value={formData.account_id}
                  onChange={(e) => setFormData({ ...formData, account_id: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                >
                  <option value="">নির্বাচন করুন (ঐচ্ছিক)</option>
                  {accounts.map((acc) => (
                    <option key={acc.id || acc._id} value={acc.id || acc._id}>
                      {acc.name} ({acc.type})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-700">মন্তব্য / উদ্দেশ্য</label>
                <textarea
                  rows="2"
                  value={formData.remarks}
                  onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                  placeholder="যেমন: মসজিদ নির্মাণের জন্য..."
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-medium outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
              </div>

              <div className="flex flex-wrap gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={(e) => handleSave(e, true)}
                  className="flex-1 py-2.5 rounded-[8px] bg-[#eaf4f0] hover:bg-[#d8ede4] text-[#1C7D5A] text-sm font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Printer className="w-4 h-4" /> সংরক্ষণ ও রসিদ
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="flex-1 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-sm font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                  সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ================= ADD FUND TYPE MODAL ================= */}
      {fundModalOpen && (
        <div className="fixed inset-0 z-[130] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-[#f4f8f6] border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#123628]">নতুন ফান্ডের ধরন যোগ করুন</h3>
              <button
                type="button"
                onClick={() => setFundModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddFund} className="p-5 space-y-4">
              <input
                type="text"
                required
                autoFocus
                value={newFundName}
                onChange={(e) => setNewFundName(e.target.value)}
                placeholder="যেমন: কুতুবখানা ফান্ড, এতিম খাবার"
                className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold outline-none focus:border-[#1C7D5A] focus:bg-white"
              />
              <button
                type="submit"
                disabled={savingFund}
                className="w-full py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-sm font-extrabold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {savingFund && <Loader2 className="w-4 h-4 animate-spin" />}
                সংরক্ষণ করুন
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ================= DELETE CONFIRMATION ================= */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[130] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl p-6 space-y-4">
            <div className="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">অনুদানের রেকর্ড মুছবেন?</h3>
              <p className="text-xs font-medium text-slate-500 mt-1">
                <strong className="text-slate-800">{deleteTarget.donorName}</strong> ({formatBdt(deleteTarget.amount)}) এর রেকর্ডটি মুছে ফেললে অ্যাকাউন্ট ব্যালেন্স থেকেও সমন্বয় হবে।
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
                onClick={handleDelete}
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

export default DonationEntry;
