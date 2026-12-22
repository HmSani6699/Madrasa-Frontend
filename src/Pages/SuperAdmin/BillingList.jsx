import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import {
  Search,
  Loader2,
  Wallet,
  DollarSign,
  Clock,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  FileText,
  Bell,
  RefreshCw,
  MoreHorizontal,
  Play,
  X,
} from "lucide-react";
import adminService from "../../services/adminService";
import CopyableMadrasaId from "../../components/CopyableMadrasaId";
import PaginationBar from "../../components/PaginationBar";
import toast from "react-hot-toast";

/**
 * Super Admin Billing & Payments (100% Backend-Driven!)
 * - ZERO client-side filtering, searching, KPI calculation, date math, or pagination.
 * - Every table uses server-side pagination (10 or 15 rows per page).
 */
const STAGE_BADGE = {
  paid_active: { cls: "bg-emerald-100 text-emerald-800", Icon: CheckCircle2 },
  trial: { cls: "bg-indigo-100 text-indigo-800", Icon: Clock },
  payment_window: { cls: "bg-sky-100 text-sky-800", Icon: Clock },
  warning: { cls: "bg-amber-100 text-amber-800", Icon: AlertTriangle },
  lock_eligible: { cls: "bg-rose-100 text-rose-800", Icon: AlertTriangle },
  suspended: { cls: "bg-slate-200 text-slate-700", Icon: ShieldAlert },
  blocked: { cls: "bg-red-100 text-red-800", Icon: ShieldAlert },
  no_cycle: { cls: "bg-gray-100 text-gray-600", Icon: Clock },
};

const INVOICE_STATUS_CLS = {
  paid: "bg-emerald-100 text-emerald-800",
  unpaid: "bg-sky-100 text-sky-800",
  overdue: "bg-rose-100 text-rose-800",
  waived: "bg-slate-100 text-slate-700",
  void: "bg-gray-100 text-gray-500",
};

const BillingList = () => {
  const [activeTab, setActiveTab] = useState("madrasas"); // madrasas | invoices | reminders

  // Overview KPIs (from GET /billing/overview)
  const [stats, setStats] = useState({
    total: 0,
    paidActive: 0,
    trial: 0,
    paymentWindow: 0,
    warning: 0,
    lockEligible: 0,
    suspended: 0,
    blocked: 0,
    totalDueAmount: 0,
    collectedThisMonth: 0,
  });
  const [availablePlans, setAvailablePlans] = useState([]);

  // Madrasa Billing tab state (limit=10)
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("all");
  const [cycleFilter, setCycleFilter] = useState("all");
  const [planFilter, setPlanFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  // Invoices tab state (limit=15)
  const [invoices, setInvoices] = useState([]);
  const [invPagination, setInvPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [invStatusFilter, setInvStatusFilter] = useState("all");
  const [invLoading, setInvLoading] = useState(false);

  // Reminders tab state (limit=15)
  const [reminders, setReminders] = useState([]);
  const [remPagination, setRemPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [remChannelFilter, setRemChannelFilter] = useState("all");
  const [remLoading, setRemLoading] = useState(false);

  // Modals state
  const [selectedMadrasa, setSelectedMadrasa] = useState(null);
  const [isRecordOpen, setIsRecordOpen] = useState(false);
  const [isGraceOpen, setIsGraceOpen] = useState(false);
  const [isToggleOpen, setIsToggleOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [historyInvoices, setHistoryInvoices] = useState([]);
  const [historyPagination, setHistoryPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [historyLoading, setHistoryLoading] = useState(false);

  // Form inputs (sent directly to API)
  const [recordCycle, setRecordCycle] = useState("monthly");
  const [paymentMethod, setPaymentMethod] = useState("bkash");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [graceDays, setGraceDays] = useState(7);
  const [graceNotes, setGraceNotes] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [jobRunning, setJobRunning] = useState(false);
  const [openDropdownId, setOpenDropdownId] = useState(null);

  // Debounce search query -> server API
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  useEffect(() => {
    const close = () => setOpenDropdownId(null);
    document.addEventListener("click", close);
    return () => document.removeEventListener("click", close);
  }, []);

  const fetchOverview = useCallback(async () => {
    try {
      const res = await adminService.getBillingOverview();
      if (res?.success) {
        setStats(res.data.stats || {});
        setAvailablePlans(res.data.availablePlans || []);
      }
    } catch (err) {
      console.error("Billing overview error", err);
    }
  }, []);

  const fetchBillingMadrasas = useCallback(async (page = 1) => {
    try {
      setLoading(true);
      const res = await adminService.getBillingMadrasas({
        page,
        limit: 10,
        search: search || undefined,
        stage: stageFilter !== "all" ? stageFilter : undefined,
        cycle: cycleFilter !== "all" ? cycleFilter : undefined,
        plan: planFilter !== "all" ? planFilter : undefined,
      });
      setRows(res?.data || []);
      setPagination(res?.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
    } catch (err) {
      console.error("Failed to fetch billing list", err);
      toast.error(err.response?.data?.message || "বিলিং তালিকা লোড করা যায়নি।");
    } finally {
      setLoading(false);
    }
  }, [search, stageFilter, cycleFilter, planFilter]);

  const fetchInvoices = useCallback(async (page = 1) => {
    try {
      setInvLoading(true);
      const res = await adminService.getBillingInvoices({
        page,
        limit: 15,
        search: search || undefined,
        status: invStatusFilter !== "all" ? invStatusFilter : undefined,
      });
      setInvoices(res?.data || []);
      setInvPagination(res?.pagination || { page: 1, limit: 15, total: 0, totalPages: 1 });
    } catch (err) {
      toast.error("ইনভয়েস তালিকা লোড করা যায়নি।");
    } finally {
      setInvLoading(false);
    }
  }, [search, invStatusFilter]);

  const fetchReminders = useCallback(async (page = 1) => {
    try {
      setRemLoading(true);
      const res = await adminService.getBillingReminders({
        page,
        limit: 15,
        search: search || undefined,
        channel: remChannelFilter !== "all" ? remChannelFilter : undefined,
      });
      setReminders(res?.data || []);
      setRemPagination(res?.pagination || { page: 1, limit: 15, total: 0, totalPages: 1 });
    } catch (err) {
      toast.error("রিমাইন্ডার লগ লোড করা যায়নি।");
    } finally {
      setRemLoading(false);
    }
  }, [search, remChannelFilter]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  useEffect(() => {
    if (activeTab === "madrasas") fetchBillingMadrasas(1);
    else if (activeTab === "invoices") fetchInvoices(1);
    else if (activeTab === "reminders") fetchReminders(1);
  }, [activeTab, fetchBillingMadrasas, fetchInvoices, fetchReminders]);

  const refreshCurrentView = () => {
    fetchOverview();
    if (activeTab === "madrasas") fetchBillingMadrasas(pagination.page);
    else if (activeTab === "invoices") fetchInvoices(invPagination.page);
    else fetchReminders(remPagination.page);
  };

  const openMadrasaHistory = async (item, page = 1) => {
    setSelectedMadrasa(item);
    setIsHistoryOpen(true);
    try {
      setHistoryLoading(true);
      const res = await adminService.getMadrasaInvoices(item.id || item._id, { page, limit: 10 });
      setHistoryInvoices(res?.data || []);
      setHistoryPagination(res?.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
    } catch {
      toast.error("ইনভয়েস ইতিহাস লোড করা যায়নি।");
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleRecordPayment = async () => {
    if (!selectedMadrasa) return;
    try {
      setActionBusy(true);
      const res = await adminService.recordBillingPayment(selectedMadrasa.id || selectedMadrasa._id, {
        invoiceId: selectedMadrasa.openInvoice?.id || undefined,
        billingCycle: recordCycle,
        paymentMethod,
        paymentReference,
        amount: paymentAmount ? Number(paymentAmount) : undefined,
        notes: paymentNotes,
      });
      toast.success(res?.message || "Payment recorded successfully.");
      setIsRecordOpen(false);
      setPaymentReference("");
      setPaymentNotes("");
      refreshCurrentView();
    } catch (err) {
      toast.error(err.response?.data?.message || "পেমেন্ট রেকর্ড করতে সমস্যা হয়েছে।");
    } finally {
      setActionBusy(false);
    }
  };

  const handleGracePeriod = async () => {
    if (!selectedMadrasa) return;
    try {
      setActionBusy(true);
      const res = await adminService.grantBillingGracePeriod(selectedMadrasa.id || selectedMadrasa._id, {
        days: graceDays,
        notes: graceNotes,
      });
      toast.success(res?.message || "Grace period granted.");
      setIsGraceOpen(false);
      setGraceNotes("");
      refreshCurrentView();
    } catch (err) {
      toast.error(err.response?.data?.message || "গ্রেস পিরিয়ড দিতে সমস্যা হয়েছে।");
    } finally {
      setActionBusy(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!selectedMadrasa) return;
    try {
      setActionBusy(true);
      const res = await adminService.toggleBillingStatus(selectedMadrasa.id || selectedMadrasa._id, {
        status: selectedMadrasa.billingState?.canSuspend ? "suspended" : "active",
      });
      toast.success(res?.message || "Status updated.");
      setIsToggleOpen(false);
      refreshCurrentView();
    } catch (err) {
      toast.error(err.response?.data?.message || "স্ট্যাটাস পরিবর্তন করা যায়নি।");
    } finally {
      setActionBusy(false);
    }
  };

  const handleRunDailyJob = async () => {
    try {
      setJobRunning(true);
      const res = await adminService.runDailyBillingJob({});
      const d = res?.data || {};
      toast.success(
        `চেক সম্পন্ন: নতুন ইনভয়েস ${d.invoicesCreated || 0}, ওভারডিউ ${d.invoicesMarkedOverdue || 0}, রিমাইন্ডার ${d.remindersCreated || 0}`
      );
      refreshCurrentView();
    } catch (err) {
      toast.error(err.response?.data?.message || "ডেইলি বিলিং চেক চালানো যায়নি।");
    } finally {
      setJobRunning(false);
    }
  };

  const kpiCards = [
    { key: "all", label: "Total Accounts", value: stats.total, cls: "bg-white text-gray-900 border-gray-200" },
    { key: "paid_active", label: "Paid & Active", value: stats.paidActive, cls: "bg-emerald-50 text-emerald-700 border-emerald-100" },
    { key: "trial", label: "Free Trial", value: stats.trial, cls: "bg-indigo-50 text-indigo-700 border-indigo-100" },
    { key: "payment_window", label: "Payment Window (1–10)", value: stats.paymentWindow, cls: "bg-sky-50 text-sky-700 border-sky-100" },
    { key: "warning", label: "Warning (11–15)", value: stats.warning, cls: "bg-amber-50 text-amber-700 border-amber-100" },
    { key: "lock_eligible", label: "Lock Eligible (16+)", value: stats.lockEligible, cls: "bg-rose-50 text-rose-700 border-rose-100" },
    { key: "suspended", label: "Suspended", value: stats.suspended, cls: "bg-slate-100 text-slate-700 border-slate-200" },
  ];

  return (
    <div className="space-y-6 animate-fade-in pb-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <Wallet className="w-6 h-6 text-primary" /> Billing & Subscriptions
          </h1>
          <p className="text-xs text-gray-500 mt-1">
            Calendar-Aligned Prepaid: ১–১০ পেমেন্ট উইন্ডো • ১১–১৫ সতর্কতা • ১৬+ লক যোগ্য | চলতি মাসে আদায়: ৳{stats.collectedThisMonth || 0} • মোট বকেয়া: ৳{stats.totalDueAmount || 0}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleRunDailyJob}
            disabled={jobRunning}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-white text-xs font-semibold hover:bg-primary-dark shadow-sm disabled:opacity-60 cursor-pointer"
          >
            {jobRunning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
            Run Billing Check
          </button>
          <button
            type="button"
            onClick={refreshCurrentView}
            className="p-2 rounded-xl border border-gray-200 bg-white text-gray-600 hover:text-primary cursor-pointer"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* KPI Strip (from backend aggregate) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-7 gap-3">
        {kpiCards.map((c) => (
          <button
            key={c.key}
            type="button"
            onClick={() => {
              setActiveTab("madrasas");
              setStageFilter(c.key);
            }}
            className={`p-3.5 rounded-2xl border text-center transition-all cursor-pointer hover:shadow-md ${c.cls} ${
              activeTab === "madrasas" && stageFilter === c.key ? "ring-2 ring-primary/40 shadow-sm" : "shadow-xs"
            }`}
          >
            <p className="text-[10px] font-bold uppercase tracking-wider opacity-80">{c.label}</p>
            <p className="text-2xl font-extrabold mt-1">{c.value || 0}</p>
          </button>
        ))}
      </div>

      {/* Tabs + Search Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-white border border-gray-200 w-fit">
          {[
            { id: "madrasas", label: "Madrasa Billing", Icon: Wallet },
            { id: "invoices", label: "Invoices Ledger", Icon: FileText },
            { id: "reminders", label: "Reminders Log", Icon: Bell },
          ].map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setActiveTab(id)}
              className={`px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                activeTab === id ? "bg-primary text-white shadow-sm" : "text-gray-600 hover:bg-gray-100"
              }`}
            >
              <Icon className="w-3.5 h-3.5" /> {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 sm:flex-initial">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              placeholder="Search name, code, invoice..."
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              className="pl-9 pr-4 py-2 rounded-xl border border-gray-200 bg-white text-sm outline-none focus:border-primary w-full sm:w-64"
            />
          </div>

          {activeTab === "madrasas" && (
            <>
              <select
                value={cycleFilter}
                onChange={(e) => setCycleFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 cursor-pointer"
              >
                <option value="all">All Cycles</option>
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
              </select>
              <select
                value={planFilter}
                onChange={(e) => setPlanFilter(e.target.value)}
                className="px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 cursor-pointer"
              >
                <option value="all">All Plans</option>
                {availablePlans.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
            </>
          )}

          {activeTab === "invoices" && (
            <select
              value={invStatusFilter}
              onChange={(e) => setInvStatusFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 cursor-pointer"
            >
              <option value="all">All Status</option>
              <option value="unpaid">Unpaid</option>
              <option value="overdue">Overdue</option>
              <option value="paid">Paid</option>
              <option value="waived">Waived</option>
            </select>
          )}

          {activeTab === "reminders" && (
            <select
              value={remChannelFilter}
              onChange={(e) => setRemChannelFilter(e.target.value)}
              className="px-3 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-700 cursor-pointer"
            >
              <option value="all">All Channels</option>
              <option value="in_app">In-App</option>
              <option value="sms">SMS</option>
              <option value="email">Email</option>
            </select>
          )}
        </div>
      </div>

      {/* ================= TAB 1: MADRASA BILLING ================= */}
      {activeTab === "madrasas" && (
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden">
          {loading ? (
            <div className="flex flex-col items-center justify-center p-16 space-y-3">
              <Loader2 className="w-8 h-8 text-primary animate-spin" />
              <p className="text-gray-500 text-sm">Loading billing records...</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                    <th className="py-3.5 px-5">Madrasa & Contact</th>
                    <th className="py-3.5 px-5">Plan & Cycle</th>
                    <th className="py-3.5 px-5">Active Invoice / Due</th>
                    <th className="py-3.5 px-5">Stage</th>
                    <th className="py-3.5 px-5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-sm">
                  {rows.map((item) => {
                    const bs = item.billingState || {};
                    const badge = STAGE_BADGE[bs.stage] || STAGE_BADGE.no_cycle;
                    const BadgeIcon = badge.Icon;
                    const inv = item.openInvoice;

                    return (
                      <tr key={item.id} className="hover:bg-gray-50/70 transition-colors">
                        <td className="py-4 px-5">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-bold text-gray-900">{item.name}</p>
                            <CopyableMadrasaId code={item.madrasa_code} />
                          </div>
                          <p className="text-xs text-gray-400 mt-0.5">{item.admin} | {item.phone}</p>
                        </td>

                        <td className="py-4 px-5">
                          <span className="inline-block bg-primary/10 text-primary text-xs font-bold px-2 py-0.5 rounded uppercase">
                            {item.plan}
                          </span>
                          <p className="text-xs text-gray-600 mt-1">
                            ৳{item.price} / <span className="capitalize">{item.billingCycle}</span>
                          </p>
                        </td>

                        <td className="py-4 px-5">
                          {inv ? (
                            <div className="space-y-0.5">
                              <p className="text-xs font-bold text-gray-800">{inv.period_label} • ৳{bs.dueAmount}</p>
                              <p className="text-[11px] text-gray-500">
                                {inv.invoice_no} | Due: {bs.effectiveDueDate}
                              </p>
                              <p className="text-[11px] font-medium text-gray-600">{bs.statusLineEn}</p>
                            </div>
                          ) : (
                            <div className="space-y-0.5">
                              <p className="text-xs font-semibold text-gray-700">
                                {item.currentPeriodEnd ? `Paid until ${item.currentPeriodEnd}` : bs.effectiveDueDate || "—"}
                              </p>
                              <p className="text-[11px] text-gray-500">{bs.statusLineEn}</p>
                            </div>
                          )}
                        </td>

                        <td className="py-4 px-5">
                          <span className={`text-[11px] font-bold px-2.5 py-1 rounded-full inline-flex items-center gap-1 ${badge.cls}`}>
                            <BadgeIcon className="w-3.5 h-3.5" /> {bs.stageLabel || item.status}
                          </span>
                        </td>

                        <td className="py-4 px-5 text-right relative">
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenDropdownId(openDropdownId === item.id ? null : item.id);
                            }}
                            className="p-2 text-gray-400 hover:text-gray-700 hover:bg-gray-100 rounded-lg cursor-pointer"
                          >
                            <MoreHorizontal className="w-5 h-5" />
                          </button>

                          {openDropdownId === item.id && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="absolute right-6 top-12 w-52 bg-white rounded-xl shadow-xl border border-gray-100 z-50 py-1.5 text-left"
                            >
                              <button
                                onClick={() => {
                                  setSelectedMadrasa(item);
                                  setRecordCycle(item.openInvoice?.billing_cycle || item.billingCycle || "monthly");
                                  setPaymentAmount(item.billingState?.dueAmount || item.price || "");
                                  setIsRecordOpen(true);
                                  setOpenDropdownId(null);
                                }}
                                className="w-full text-left px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-emerald-50 hover:text-emerald-700 flex items-center gap-2 cursor-pointer"
                              >
                                <DollarSign className="w-4 h-4" /> Record Payment
                              </button>
                              <button
                                onClick={() => {
                                  setSelectedMadrasa(item);
                                  setGraceDays(7);
                                  setIsGraceOpen(true);
                                  setOpenDropdownId(null);
                                }}
                                className="w-full text-left px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-indigo-50 hover:text-indigo-700 flex items-center gap-2 cursor-pointer"
                              >
                                <Clock className="w-4 h-4" /> Grant Grace Period
                              </button>
                              <button
                                onClick={() => {
                                  openMadrasaHistory(item, 1);
                                  setOpenDropdownId(null);
                                }}
                                className="w-full text-left px-4 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 flex items-center gap-2 cursor-pointer"
                              >
                                <FileText className="w-4 h-4" /> Invoice History
                              </button>
                              <div className="border-t border-gray-100 my-1" />
                              <button
                                onClick={() => {
                                  setSelectedMadrasa(item);
                                  setIsToggleOpen(true);
                                  setOpenDropdownId(null);
                                }}
                                className={`w-full text-left px-4 py-2 text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                                  bs.canSuspend ? "text-rose-600 hover:bg-rose-50" : "text-emerald-600 hover:bg-emerald-50"
                                }`}
                              >
                                <ShieldAlert className="w-4 h-4" />
                                {bs.canSuspend ? "Suspend Access" : "Reactivate Access"}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-gray-500 text-sm">
                        No matching billing profiles found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
          <PaginationBar pagination={pagination} onPageChange={(p) => fetchBillingMadrasas(p)} loading={loading} />
        </div>
      )}

      {/* ================= TAB 2: INVOICES LEDGER ================= */}
      {activeTab === "invoices" && (
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden">
          {invLoading ? (
            <div className="flex justify-center p-16"><Loader2 className="w-8 h-8 text-primary animate-spin" /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                    <th className="py-3.5 px-5">Invoice #</th>
                    <th className="py-3.5 px-5">Madrasa</th>
                    <th className="py-3.5 px-5">Period</th>
                    <th className="py-3.5 px-5">Due / Lock</th>
                    <th className="py-3.5 px-5">Amount</th>
                    <th className="py-3.5 px-5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {invoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-gray-50/70">
                      <td className="py-3.5 px-5 font-mono text-xs font-bold text-gray-800">{inv.invoice_no}</td>
                      <td className="py-3.5 px-5">
                        <p className="font-semibold text-gray-900 text-xs">{inv.madrasa_name}</p>
                        <p className="text-[11px] text-gray-400">{inv.madrasa_code}</p>
                      </td>
                      <td className="py-3.5 px-5 text-xs">
                        <p className="font-semibold text-gray-800">{inv.period_label}</p>
                        <p className="text-[11px] text-gray-400">{inv.billing_period_start} → {inv.billing_period_end}</p>
                      </td>
                      <td className="py-3.5 px-5 text-xs text-gray-600">
                        <p>Due: {inv.grace_extended_until || inv.due_date}</p>
                        <p className="text-[11px] text-gray-400">Lock: {inv.lock_eligible_date}</p>
                      </td>
                      <td className="py-3.5 px-5 text-xs">
                        <p className="font-bold text-gray-900">৳{inv.total_amount}</p>
                        {inv.status === "paid" && inv.payment_method && (
                          <p className="text-[11px] text-emerald-700 capitalize">{inv.payment_method} {inv.payment_reference ? `• ${inv.payment_reference}` : ""}</p>
                        )}
                      </td>
                      <td className="py-3.5 px-5">
                        <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${INVOICE_STATUS_CLS[inv.status] || "bg-gray-100 text-gray-700"}`}>
                          {inv.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {invoices.length === 0 && (
                    <tr><td colSpan={6} className="py-12 text-center text-gray-500">No invoices found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
          <PaginationBar pagination={invPagination} onPageChange={(p) => fetchInvoices(p)} loading={invLoading} />
        </div>
      )}

      {/* ================= TAB 3: REMINDERS LOG ================= */}
      {activeTab === "reminders" && (
        <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden">
          {remLoading ? (
            <div className="flex justify-center p-16"><Loader2 className="w-8 h-8 text-primary animate-spin" /></div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100 text-[11px] font-bold text-gray-500 uppercase tracking-wider">
                    <th className="py-3.5 px-5">Date</th>
                    <th className="py-3.5 px-5">Madrasa & Invoice</th>
                    <th className="py-3.5 px-5">Type & Channel</th>
                    <th className="py-3.5 px-5">Message</th>
                    <th className="py-3.5 px-5">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-xs">
                  {reminders.map((r) => (
                    <tr key={r.id} className="hover:bg-gray-50/70">
                      <td className="py-3.5 px-5 whitespace-nowrap font-semibold text-gray-700">{r.reminder_date}</td>
                      <td className="py-3.5 px-5">
                        <p className="font-bold text-gray-900">{r.madrasa_name}</p>
                        <p className="text-[11px] text-gray-400 font-mono">{r.invoice_no}</p>
                      </td>
                      <td className="py-3.5 px-5">
                        <span className="font-semibold text-gray-800">{r.reminder_type}</span>
                        <span className="block text-[11px] text-gray-400 uppercase">{r.channel}</span>
                      </td>
                      <td className="py-3.5 px-5 text-gray-700 max-w-md">{r.message}</td>
                      <td className="py-3.5 px-5">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-bold uppercase text-[10px]">
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                  {reminders.length === 0 && (
                    <tr><td colSpan={5} className="py-12 text-center text-gray-500">No reminders logged yet.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
          <PaginationBar pagination={remPagination} onPageChange={(p) => fetchReminders(p)} loading={remLoading} />
        </div>
      )}

      {/* ================= RECORD PAYMENT MODAL ================= */}
      {isRecordOpen && selectedMadrasa && createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/50 backdrop-blur-sm p-4 flex items-center justify-center">
          <div className="fixed inset-0" onClick={() => setIsRecordOpen(false)} />
          <div className="relative bg-white rounded-2xl shadow-xl max-w-md w-full p-6 space-y-4 z-10">
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <DollarSign className="w-5 h-5 text-primary" /> Record Prepaid Payment
            </h2>
            <p className="text-xs text-gray-500">
              {selectedMadrasa.name} {selectedMadrasa.openInvoice ? `• ${selectedMadrasa.openInvoice.invoice_no} (${selectedMadrasa.openInvoice.period_label})` : "• Next Renewal Cycle"}
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Cycle</label>
                <select
                  value={recordCycle}
                  onChange={(e) => setRecordCycle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm bg-white"
                >
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Method</label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm bg-white"
                >
                  <option value="bkash">bKash</option>
                  <option value="nagad">Nagad</option>
                  <option value="rocket">Rocket</option>
                  <option value="bank">Bank</option>
                  <option value="cash">Cash</option>
                  <option value="other">Other</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">Amount (BDT)</label>
                <input
                  type="number"
                  min={0}
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  placeholder="Auto from invoice"
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">TrxID / Reference</label>
                <input
                  type="text"
                  value={paymentReference}
                  onChange={(e) => setPaymentReference(e.target.value)}
                  placeholder="e.g. TXN12345"
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 mb-1">Notes</label>
              <input
                type="text"
                value={paymentNotes}
                onChange={(e) => setPaymentNotes(e.target.value)}
                placeholder="Optional note"
                className="w-full px-3 py-2 rounded-lg border border-gray-200 text-sm"
              />
            </div>

            <div className="flex gap-3 pt-2">
              <button onClick={() => setIsRecordOpen(false)} className="flex-1 py-2 rounded-xl border border-gray-200 text-gray-600 font-semibold text-sm cursor-pointer">
                Cancel
              </button>
              <button onClick={handleRecordPayment} disabled={actionBusy} className="flex-1 py-2 rounded-xl bg-primary text-white font-semibold text-sm cursor-pointer disabled:opacity-60">
                {actionBusy ? "Saving..." : "Confirm Payment"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ================= GRACE PERIOD MODAL ================= */}
      {isGraceOpen && selectedMadrasa && createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/50 backdrop-blur-sm p-4 flex items-center justify-center">
          <div className="fixed inset-0" onClick={() => setIsGraceOpen(false)} />
          <div className="relative bg-white rounded-2xl shadow-xl max-w-sm w-full p-6 space-y-4 z-10">
            <h2 className="text-lg font-bold text-gray-900 flex items-center gap-2">
              <Clock className="w-5 h-5 text-indigo-500" /> Grant Grace Period
            </h2>
            <p className="text-xs text-gray-500">Extend due & lock date for <strong>{selectedMadrasa.name}</strong>.</p>
            <select value={graceDays} onChange={(e) => setGraceDays(Number(e.target.value))} className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm bg-white">
              <option value={5}>5 Days</option>
              <option value={7}>7 Days</option>
              <option value={10}>10 Days</option>
              <option value={15}>15 Days</option>
              <option value={30}>30 Days</option>
            </select>
            <input
              type="text"
              value={graceNotes}
              onChange={(e) => setGraceNotes(e.target.value)}
              placeholder="Reason (optional)"
              className="w-full px-3 py-2 rounded-xl border border-gray-200 text-sm"
            />
            <div className="flex gap-3 pt-2">
              <button onClick={() => setIsGraceOpen(false)} className="flex-1 py-2 rounded-xl border border-gray-200 text-gray-600 text-sm font-semibold cursor-pointer">Cancel</button>
              <button onClick={handleGracePeriod} disabled={actionBusy} className="flex-1 py-2 rounded-xl bg-indigo-600 text-white text-sm font-semibold cursor-pointer disabled:opacity-60">
                {actionBusy ? "Saving..." : "Grant"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ================= SUSPEND / REACTIVATE MODAL ================= */}
      {isToggleOpen && selectedMadrasa && createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/50 backdrop-blur-sm p-4 flex items-center justify-center">
          <div className="fixed inset-0" onClick={() => setIsToggleOpen(false)} />
          <div className="relative bg-white rounded-2xl shadow-xl max-w-sm w-full p-6 space-y-4 text-center z-10">
            <ShieldAlert className="w-10 h-10 mx-auto text-rose-500" />
            <h3 className="text-lg font-bold text-gray-900">
              {selectedMadrasa.billingState?.canSuspend ? "Suspend Portal Access" : "Reactivate Portal Access"}
            </h3>
            <p className="text-xs text-gray-500">
              {selectedMadrasa.billingState?.canSuspend ? "Suspend" : "Reactivate"} access for <strong>{selectedMadrasa.name}</strong>?
            </p>
            <div className="flex gap-3">
              <button onClick={() => setIsToggleOpen(false)} className="flex-1 py-2 rounded-xl border border-gray-200 text-gray-600 text-sm font-semibold cursor-pointer">Cancel</button>
              <button
                onClick={handleToggleStatus}
                disabled={actionBusy}
                className={`flex-1 py-2 rounded-xl text-white text-sm font-semibold cursor-pointer disabled:opacity-60 ${
                  selectedMadrasa.billingState?.canSuspend ? "bg-rose-600 hover:bg-rose-700" : "bg-emerald-600 hover:bg-emerald-700"
                }`}
              >
                {actionBusy ? "Updating..." : "Confirm"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ================= MADRASA INVOICE HISTORY MODAL ================= */}
      {isHistoryOpen && selectedMadrasa && createPortal(
        <div className="fixed inset-0 z-[9999] bg-black/50 backdrop-blur-sm p-4 flex items-center justify-center">
          <div className="fixed inset-0" onClick={() => setIsHistoryOpen(false)} />
          <div className="relative bg-white rounded-2xl shadow-xl max-w-2xl w-full max-h-[85vh] overflow-hidden flex flex-col z-10">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <div>
                <h3 className="font-bold text-gray-900">{selectedMadrasa.name} — Invoices</h3>
                <p className="text-xs text-gray-400">{selectedMadrasa.madrasa_code}</p>
              </div>
              <button onClick={() => setIsHistoryOpen(false)} className="p-1.5 rounded-lg hover:bg-gray-100 cursor-pointer"><X className="w-5 h-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto">
              {historyLoading ? (
                <div className="flex justify-center p-12"><Loader2 className="w-7 h-7 text-primary animate-spin" /></div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 text-gray-500 uppercase">
                    <tr>
                      <th className="py-2.5 px-4">Invoice</th>
                      <th className="py-2.5 px-4">Period</th>
                      <th className="py-2.5 px-4">Due</th>
                      <th className="py-2.5 px-4">Amount</th>
                      <th className="py-2.5 px-4">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {historyInvoices.map((inv) => (
                      <tr key={inv.id}>
                        <td className="py-2.5 px-4 font-mono font-bold">{inv.invoice_no}</td>
                        <td className="py-2.5 px-4">{inv.period_label}</td>
                        <td className="py-2.5 px-4">{inv.grace_extended_until || inv.due_date}</td>
                        <td className="py-2.5 px-4 font-bold">৳{inv.total_amount}</td>
                        <td className="py-2.5 px-4">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${INVOICE_STATUS_CLS[inv.status] || "bg-gray-100"}`}>
                            {inv.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                    {historyInvoices.length === 0 && (
                      <tr><td colSpan={5} className="py-10 text-center text-gray-400">No invoices yet.</td></tr>
                    )}
                  </tbody>
                </table>
              )}
            </div>
            <PaginationBar
              pagination={historyPagination}
              onPageChange={(p) => openMadrasaHistory(selectedMadrasa, p)}
              loading={historyLoading}
            />
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};

export default BillingList;
