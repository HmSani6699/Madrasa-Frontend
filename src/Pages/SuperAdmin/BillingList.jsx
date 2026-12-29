import { useState, useEffect, useCallback } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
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
  Building2,
  CreditCard,
  RotateCcw,
  Sparkles,
  Ban,
  Calendar,
  SlidersHorizontal,
  Check,
  Download,
} from "lucide-react";
import adminService from "../../services/adminService";
import CopyableMadrasaId from "../../components/CopyableMadrasaId";
import ServerPagination from "../../components/ServerPagination";
import { toBnNumber } from "../../utils/admissionHelpers";
import { escapeHtml } from "../../utils/reportExport";
import toast from "react-hot-toast";

const formatBDT = (amount) => `৳${toBnNumber(Number(amount || 0).toLocaleString("en-US"))}`;

const STAGE_META = {
  paid_active: {
    label: "সক্রিয় ও পরিশোধিত",
    cls: "bg-emerald-50 text-emerald-800 border-emerald-200",
    dot: "bg-emerald-600",
  },
  trial: {
    label: "ফ্রি ট্রায়াল",
    cls: "bg-blue-50 text-blue-800 border-blue-200",
    dot: "bg-blue-600",
  },
  payment_window: {
    label: "পেমেন্ট উইন্ডো (১–১০)",
    cls: "bg-sky-50 text-sky-800 border-sky-200",
    dot: "bg-sky-600",
  },
  warning: {
    label: "সতর্কতা (১১–১৫)",
    cls: "bg-amber-50 text-amber-800 border-amber-200",
    dot: "bg-amber-500",
  },
  lock_eligible: {
    label: "লক যোগ্য (১৬+)",
    cls: "bg-rose-50 text-rose-800 border-rose-200",
    dot: "bg-rose-600",
  },
  suspended: {
    label: "স্থগিত (Suspended)",
    cls: "bg-slate-100 text-slate-700 border-slate-300",
    dot: "bg-slate-500",
  },
  blocked: {
    label: "ব্লকড",
    cls: "bg-red-50 text-red-800 border-red-200",
    dot: "bg-red-600",
  },
  no_cycle: {
    label: "সাইকেল নেই",
    cls: "bg-slate-50 text-slate-600 border-slate-200",
    dot: "bg-slate-400",
  },
};

const INVOICE_STATUS_META = {
  paid: { label: "Paid", cls: "bg-emerald-50 text-emerald-800 border-emerald-200" },
  unpaid: { label: "Unpaid", cls: "bg-sky-50 text-sky-800 border-sky-200" },
  overdue: { label: "Overdue", cls: "bg-rose-50 text-rose-800 border-rose-200" },
  waived: { label: "Waived", cls: "bg-slate-100 text-slate-700 border-slate-200" },
  void: { label: "Void", cls: "bg-slate-100 text-slate-500 border-slate-200" },
};

const getPlanBadgeClass = (planName) => {
  const norm = String(planName || "").toLowerCase();
  if (norm.includes("premium") || norm.includes("প্রিমি")) {
    return "bg-amber-50 text-amber-800 border-amber-200";
  }
  if (norm.includes("standard") || norm.includes("স্ট্যান্ড")) {
    return "bg-emerald-50 text-emerald-800 border-emerald-200";
  }
  if (norm.includes("enterprise") || norm.includes("এন্টার")) {
    return "bg-purple-50 text-purple-800 border-purple-200";
  }
  return "bg-slate-100 text-slate-700 border-slate-200";
};

const getInitials = (name) => {
  const parts = String(name || "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "M";
  if (parts.length === 1) return parts[0].slice(0, 2);
  return `${parts[0][0]}${parts[1][0]}`;
};

const TableSkeletonRows = ({ cols = 5, rows = 5 }) =>
  Array.from({ length: rows }).map((_, rIdx) => (
    <tr key={`sk-${rIdx}`} className="animate-pulse">
      {Array.from({ length: cols }).map((__, cIdx) => (
        <td key={`sk-${rIdx}-${cIdx}`} className="py-4 px-5">
          <div className="h-3.5 bg-slate-200 rounded w-28" />
          {cIdx < 2 && <div className="h-2.5 bg-slate-100 rounded w-20 mt-1.5" />}
        </td>
      ))}
    </tr>
  ));

const BillingList = () => {
  const [activeTab, setActiveTab] = useState("madrasas"); // madrasas | invoices | reminders

  // Overview KPIs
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
    unpaidInvoiceCount: 0,
    collectedThisMonth: 0,
    paidInvoicesThisMonth: 0,
  });
  const [availablePlans, setAvailablePlans] = useState([]);

  // Madrasa Billing tab state
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [madrasaLimit, setMadrasaLimit] = useState(10);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [stageFilter, setStageFilter] = useState("all");
  const [cycleFilter, setCycleFilter] = useState("all");
  const [planFilter, setPlanFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  // Invoices tab state
  const [invoices, setInvoices] = useState([]);
  const [invPagination, setInvPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [invLimit, setInvLimit] = useState(15);
  const [invStatusFilter, setInvStatusFilter] = useState("all");
  const [invLoading, setInvLoading] = useState(false);

  // Reminders tab state
  const [reminders, setReminders] = useState([]);
  const [remPagination, setRemPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [remLimit, setRemLimit] = useState(15);
  const [remChannelFilter, setRemChannelFilter] = useState("all");
  const [remLoading, setRemLoading] = useState(false);

  // Filter Modal state (drafts applied on confirm)
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const [draftStage, setDraftStage] = useState("all");
  const [draftCycle, setDraftCycle] = useState("all");
  const [draftPlan, setDraftPlan] = useState("all");
  const [draftInvStatus, setDraftInvStatus] = useState("all");
  const [draftRemChannel, setDraftRemChannel] = useState("all");

  // Action Modals state
  const [selectedMadrasa, setSelectedMadrasa] = useState(null);
  const [isRecordOpen, setIsRecordOpen] = useState(false);
  const [isGraceOpen, setIsGraceOpen] = useState(false);
  const [isToggleOpen, setIsToggleOpen] = useState(false);
  const [isHistoryOpen, setIsHistoryOpen] = useState(false);
  const [historyInvoices, setHistoryInvoices] = useState([]);
  const [historyPagination, setHistoryPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [historyLoading, setHistoryLoading] = useState(false);

  // Form inputs
  const [recordCycle, setRecordCycle] = useState("monthly");
  const [paymentMethod, setPaymentMethod] = useState("bkash");
  const [paymentReference, setPaymentReference] = useState("");
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentNotes, setPaymentNotes] = useState("");
  const [graceDays, setGraceDays] = useState(7);
  const [graceNotes, setGraceNotes] = useState("");
  const [actionBusy, setActionBusy] = useState(false);
  const [jobRunning, setJobRunning] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [openDropdownId, setOpenDropdownId] = useState(null);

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

  const fetchBillingMadrasas = useCallback(
    async (page = 1, limit = madrasaLimit) => {
      try {
        setLoading(true);
        const res = await adminService.getBillingMadrasas({
          page,
          limit,
          search: search || undefined,
          stage: stageFilter !== "all" ? stageFilter : undefined,
          cycle: cycleFilter !== "all" ? cycleFilter : undefined,
          plan: planFilter !== "all" ? planFilter : undefined,
        });
        setRows(res?.data || []);
        setPagination(res?.pagination || { page, limit, total: 0, totalPages: 1 });
      } catch (err) {
        console.error("Failed to fetch billing list", err);
        toast.error(err.response?.data?.message || "বিলিং তালিকা লোড করা যায়নি।");
      } finally {
        setLoading(false);
      }
    },
    [madrasaLimit, search, stageFilter, cycleFilter, planFilter]
  );

  const fetchInvoices = useCallback(
    async (page = 1, limit = invLimit) => {
      try {
        setInvLoading(true);
        const res = await adminService.getBillingInvoices({
          page,
          limit,
          search: search || undefined,
          status: invStatusFilter !== "all" ? invStatusFilter : undefined,
        });
        setInvoices(res?.data || []);
        setInvPagination(res?.pagination || { page, limit, total: 0, totalPages: 1 });
      } catch {
        toast.error("ইনভয়েস তালিকা লোড করা যায়নি।");
      } finally {
        setInvLoading(false);
      }
    },
    [invLimit, search, invStatusFilter]
  );

  const fetchReminders = useCallback(
    async (page = 1, limit = remLimit) => {
      try {
        setRemLoading(true);
        const res = await adminService.getBillingReminders({
          page,
          limit,
          search: search || undefined,
          channel: remChannelFilter !== "all" ? remChannelFilter : undefined,
        });
        setReminders(res?.data || []);
        setRemPagination(res?.pagination || { page, limit, total: 0, totalPages: 1 });
      } catch {
        toast.error("রিমাইন্ডার লগ লোড করা যায়নি।");
      } finally {
        setRemLoading(false);
      }
    },
    [remLimit, search, remChannelFilter]
  );

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  useEffect(() => {
    if (activeTab === "madrasas") fetchBillingMadrasas(1, madrasaLimit);
    else if (activeTab === "invoices") fetchInvoices(1, invLimit);
    else if (activeTab === "reminders") fetchReminders(1, remLimit);
  }, [activeTab, madrasaLimit, invLimit, remLimit, fetchBillingMadrasas, fetchInvoices, fetchReminders]);

  const refreshCurrentView = async () => {
    setRefreshing(true);
    try {
      await fetchOverview();
      if (activeTab === "madrasas") await fetchBillingMadrasas(pagination.page, madrasaLimit);
      else if (activeTab === "invoices") await fetchInvoices(invPagination.page, invLimit);
      else await fetchReminders(remPagination.page, remLimit);
    } finally {
      setRefreshing(false);
    }
  };

  const openFilterModal = () => {
    setDraftStage(stageFilter);
    setDraftCycle(cycleFilter);
    setDraftPlan(planFilter);
    setDraftInvStatus(invStatusFilter);
    setDraftRemChannel(remChannelFilter);
    setIsFilterOpen(true);
  };

  const applyFilterModal = () => {
    if (activeTab === "madrasas") {
      setStageFilter(draftStage);
      setCycleFilter(draftCycle);
      setPlanFilter(draftPlan);
    } else if (activeTab === "invoices") {
      setInvStatusFilter(draftInvStatus);
    } else {
      setRemChannelFilter(draftRemChannel);
    }
    setIsFilterOpen(false);
  };

  const activeModalFilterCount =
    activeTab === "madrasas"
      ? [stageFilter !== "all", cycleFilter !== "all", planFilter !== "all"].filter(Boolean).length
      : activeTab === "invoices"
        ? invStatusFilter !== "all"
          ? 1
          : 0
        : remChannelFilter !== "all"
          ? 1
          : 0;

  const hasAnyFilter = Boolean(searchInput.trim()) || activeModalFilterCount > 0;

  const resetAllFilters = () => {
    setSearchInput("");
    setSearch("");
    setStageFilter("all");
    setCycleFilter("all");
    setPlanFilter("all");
    setInvStatusFilter("all");
    setRemChannelFilter("all");
    setDraftStage("all");
    setDraftCycle("all");
    setDraftPlan("all");
    setDraftInvStatus("all");
    setDraftRemChannel("all");
  };

  const handleDownloadInvoice = (inv, fallbackMadrasa = null) => {
    if (!inv) return;
    const win = window.open("", "_blank", "width=820,height=900");
    if (!win) {
      toast.error("পপ-আপ ব্লক করা হয়েছে। অনুগ্রহ করে পপ-আপ অনুমতি দিন।");
      return;
    }

    const madrasaName = inv.madrasa_name || fallbackMadrasa?.name || "—";
    const madrasaCode = inv.madrasa_code || fallbackMadrasa?.madrasa_code || "—";
    const isPaid = inv.status === "paid";
    const statusLabel = isPaid ? "PAID" : String(inv.status || "UNPAID").toUpperCase();
    const statusBg = isPaid ? "#dcfce7" : "#fee2e2";
    const statusColor = isPaid ? "#166534" : "#991b1b";
    const paidDate = inv.paid_at ? String(inv.paid_at).slice(0, 10) : "—";

    const html = `<!doctype html>
<html lang="bn">
<head>
  <meta charset="utf-8" />
  <title>Invoice ${escapeHtml(inv.invoice_no)}</title>
  <style>
    * { box-sizing: border-box; }
    body { font-family: 'Segoe UI', Tahoma, Arial, sans-serif; background: #f8fafc; color: #0f172a; margin: 0; padding: 32px; }
    .sheet { max-width: 720px; margin: 0 auto; background: #fff; border: 1px solid #e2e8f0; border-radius: 16px; overflow: hidden; }
    .header { background: linear-gradient(135deg, #0e3f2d, #1C7D5A); color: #fff; padding: 28px 32px; display: flex; justify-content: space-between; align-items: center; }
    .brand h1 { margin: 0; font-size: 22px; font-weight: 800; }
    .brand p { margin: 4px 0 0; font-size: 12px; opacity: 0.85; }
    .badge { padding: 6px 14px; border-radius: 999px; font-size: 12px; font-weight: 800; background: ${statusBg}; color: ${statusColor}; letter-spacing: 0.5px; }
    .body { padding: 28px 32px; }
    .meta { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 24px; padding-bottom: 20px; border-bottom: 1px solid #e2e8f0; }
    .label { font-size: 11px; text-transform: uppercase; color: #64748b; font-weight: 700; margin-bottom: 4px; }
    .val { font-size: 14px; font-weight: 700; color: #0f172a; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; }
    th { text-align: left; font-size: 12px; color: #123628; background: #f4f8f6; padding: 10px 14px; border-bottom: 1px solid #e2e8f0; }
    td { padding: 12px 14px; font-size: 13px; border-bottom: 1px solid #f1f5f9; }
    .right { text-align: right; }
    .total-row td { font-weight: 800; font-size: 15px; background: #f8fafc; border-top: 2px solid #cbd5e1; }
    .footer { padding: 18px 32px; background: #f8fafc; border-top: 1px solid #e2e8f0; font-size: 12px; color: #64748b; display: flex; justify-content: space-between; }
    @media print { body { background: #fff; padding: 0; } .sheet { border: none; } }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="header">
      <div class="brand">
        <h1>MadrasaSheba</h1>
        <p>সাবস্ক্রিপশন বিলিং ইনভয়েস (Subscription Invoice)</p>
      </div>
      <span class="badge">${escapeHtml(statusLabel)}</span>
    </div>
    <div class="body">
      <div class="meta">
        <div>
          <div class="label">প্রতিষ্ঠান (Billed To)</div>
          <div class="val">${escapeHtml(madrasaName)}</div>
          <div style="font-size:12px;color:#475569;margin-top:2px;">কোড: ${escapeHtml(madrasaCode)}</div>
        </div>
        <div style="text-align:right;">
          <div class="label">Invoice নম্বর</div>
          <div class="val" style="font-family:monospace;">${escapeHtml(inv.invoice_no)}</div>
          <div style="font-size:12px;color:#475569;margin-top:2px;">ইস্যু: ${escapeHtml(inv.issued_date || "—")} • Due: ${escapeHtml(inv.grace_extended_until || inv.due_date || "—")}</div>
        </div>
      </div>
      <table>
        <thead>
          <tr>
            <th>বিবরণ (Description)</th>
            <th>সময়কাল (Period)</th>
            <th class="right">পরিমাণ (BDT)</th>
          </tr>
        </thead>
        <tbody>
          <tr>
            <td>
              <strong>${escapeHtml(inv.plan_name || "Subscription")} Plan</strong>
              <div style="font-size:11px;color:#64748b;text-transform:capitalize;">Cycle: ${escapeHtml(inv.billing_cycle || "monthly")}</div>
            </td>
            <td>
              <div>${escapeHtml(inv.period_label || "—")}</div>
              <div style="font-size:11px;color:#64748b;">${escapeHtml(inv.billing_period_start || "")} → ${escapeHtml(inv.billing_period_end || "")}</div>
            </td>
            <td class="right">৳${Number(inv.base_amount ?? inv.total_amount ?? 0).toLocaleString("en-US")}</td>
          </tr>
          ${Number(inv.addon_amount || 0) > 0 ? `<tr><td>Add-on চার্জ</td><td>—</td><td class="right">৳${Number(inv.addon_amount).toLocaleString("en-US")}</td></tr>` : ""}
          ${Number(inv.discount_amount || 0) > 0 ? `<tr><td>ডিসকাউন্ট</td><td>—</td><td class="right">-৳${Number(inv.discount_amount).toLocaleString("en-US")}</td></tr>` : ""}
          <tr class="total-row">
            <td colspan="2">মোট বিল (Total Amount)</td>
            <td class="right">৳${Number(inv.total_amount || 0).toLocaleString("en-US")}</td>
          </tr>
          ${isPaid ? `<tr><td colspan="2" style="color:#166534;font-weight:700;">পরিশোধিত (${escapeHtml(String(inv.payment_method || "").toUpperCase())}${inv.payment_reference ? ` • TrxID: ${escapeHtml(inv.payment_reference)}` : ""} • ${escapeHtml(paidDate)})</td><td class="right" style="color:#166534;font-weight:800;">৳${Number(inv.paid_amount ?? inv.total_amount ?? 0).toLocaleString("en-US")}</td></tr>` : ""}
        </tbody>
      </table>
    </div>
    <div class="footer">
      <span>MadrasaSheba SaaS Billing</span>
      <span>স্বয়ংক্রিয়ভাবে তৈরি রসিদ</span>
    </div>
  </div>
  <script>window.onload = function() { window.print(); };</script>
</body>
</html>`;

    win.document.open();
    win.document.write(html);
    win.document.close();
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
      toast.success(res?.message || "পেমেন্ট সফলভাবে রেকর্ড হয়েছে।");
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
      toast.success(res?.message || "গ্রেস পিরিয়ড দেওয়া হয়েছে।");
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
      toast.success(res?.message || "স্ট্যাটাস আপডেট হয়েছে।");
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
        `চেক সম্পন্ন: নতুন ইনভয়েস ${toBnNumber(d.invoicesCreated || 0)}টি, ওভারডিউ ${toBnNumber(d.invoicesMarkedOverdue || 0)}টি, রিমাইন্ডার ${toBnNumber(d.remindersCreated || 0)}টি`
      );
      refreshCurrentView();
    } catch (err) {
      toast.error(err.response?.data?.message || "ডেইলি বিলিং চেক চালানো যায়নি।");
    } finally {
      setJobRunning(false);
    }
  };

  const pendingActionCount =
    (stats.paymentWindow || 0) + (stats.warning || 0) + (stats.lockEligible || 0);

  const kpiCards = [
    {
      key: "total",
      label: "মোট প্রতিষ্ঠান",
      value: toBnNumber(stats.total || 0),
      sub: `${toBnNumber(stats.trial || 0)}টি ফ্রি ট্রায়ালে`,
      icon: Building2,
      iconBg: "bg-[#e8f5f0]",
      iconColor: "text-[#1C7D5A]",
    },
    {
      key: "active",
      label: "সক্রিয় ও পরিশোধিত",
      value: toBnNumber(stats.paidActive || 0),
      sub: `${toBnNumber(stats.suspended || 0)}টি স্থগিত`,
      icon: CheckCircle2,
      iconBg: "bg-[#e7f8ef]",
      iconColor: "text-[#16a34a]",
    },
    {
      key: "due",
      label: "মোট বকেয়া (Due)",
      value: formatBDT(stats.totalDueAmount || 0),
      sub: `${toBnNumber(pendingActionCount)}টি প্রতিষ্ঠান পেমেন্ট ধাপে`,
      icon: AlertTriangle,
      iconBg: "bg-[#fef6e4]",
      iconColor: "text-[#d97706]",
    },
    {
      key: "collected",
      label: "চলতি মাসে আদায়",
      value: formatBDT(stats.collectedThisMonth || 0),
      sub: `${toBnNumber(stats.paidInvoicesThisMonth || 0)}টি Invoice পরিশোধিত`,
      icon: Wallet,
      iconBg: "bg-sky-50",
      iconColor: "text-sky-600",
    },
  ];

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      {/* ================= HERO BANNER ================= */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0e3f2d] via-[#176448] to-[#3a8d6b] px-6 py-7 sm:px-8 sm:py-8 shadow-[0_14px_30px_-14px_rgba(18,54,40,0.42)]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <div className="absolute -top-20 -right-16 w-72 h-72 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-24 left-1/3 w-64 h-64 rounded-full bg-[#F2B83B]/15 blur-3xl" />
        </div>

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/15 text-[11px] font-bold text-white/95 backdrop-blur-xs">
              <CreditCard className="w-3.5 h-3.5 text-[#F2B83B]" />
              সুপার অ্যাডমিন • অটো বিলিং ও পেমেন্ট লেজার
            </span>
            <h1 className="text-2xl sm:text-[32px] font-extrabold text-white tracking-tight leading-tight">
              বিলিং ও সাবস্ক্রিপশন
            </h1>
            <p className="text-xs sm:text-sm font-medium text-emerald-50/90">
              প্রতি মাসের ১–১০ তারিখ পেমেন্ট উইন্ডো • ১১–১৫ সতর্কতা • ১৬+ লক যোগ্য (Yearly প্ল্যানে মেয়াদ শেষের ৩০ দিন আগে অটো Invoice)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <Link
              to="/super-admin/madrasas"
              className="px-4 py-2.5 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-bold inline-flex items-center gap-2 backdrop-blur-xs transition-all"
            >
              <Building2 className="w-4 h-4" />
              মাদ্রাসা তালিকা
            </Link>

            <button
              type="button"
              onClick={refreshCurrentView}
              disabled={refreshing || loading}
              title="তথ্য রিফ্রেশ করুন"
              className="p-2.5 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-white backdrop-blur-xs transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>

            <button
              type="button"
              onClick={handleRunDailyJob}
              disabled={jobRunning}
              className="px-5 py-2.5 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-sm font-extrabold inline-flex items-center gap-2 shadow-sm transition-all active:scale-95 cursor-pointer disabled:opacity-60"
            >
              {jobRunning ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
              বিলিং চেক চালান
            </button>
          </div>
        </div>
      </section>

      {/* ================= 4 KPI STAT CARDS ================= */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.key}
              className="bg-white rounded-2xl border border-slate-100 px-5 py-4 sm:py-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between gap-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs sm:text-[13px] font-bold text-slate-600">{card.label}</p>
                <div className={`w-9 h-9 rounded-xl ${card.iconBg} flex items-center justify-center shrink-0`}>
                  <Icon className={`w-4.5 h-4.5 ${card.iconColor}`} />
                </div>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-2xl sm:text-[28px] font-black text-slate-900 tracking-tight leading-none">
                  {card.value}
                </p>
                <span className="text-[11px] font-semibold text-slate-500 text-right">{card.sub}</span>
              </div>
            </div>
          );
        })}
      </section>

      {/* ================= MAIN TABLE CARD ================= */}
      <section className="bg-white rounded-2xl border border-slate-200/80 shadow-[0_8px_24px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        {/* Clean Toolbar: Tabs on Left, Search + Filter Modal Button on Right */}
        <div className="px-5 py-4 bg-white border-b border-slate-200/70 flex flex-col lg:flex-row lg:items-center justify-between gap-3.5">
          {/* High-Contrast Segmented Tabs */}
          <div className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-slate-100 border border-slate-200/80 w-fit">
            {[
              { id: "madrasas", label: "প্রতিষ্ঠানের বিল", Icon: Wallet },
              { id: "invoices", label: "Invoices", Icon: FileText },
              { id: "reminders", label: "Reminders", Icon: Bell },
            ].map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className={`px-4 py-2 rounded-lg text-xs font-extrabold transition-all flex items-center gap-2 cursor-pointer ${active
                    ? "bg-[#1C7D5A] text-white shadow-sm"
                    : "text-slate-700 hover:bg-white hover:text-[#123628]"
                    }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* Search + Filter Modal Trigger */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              <input
                type="text"
                placeholder="নাম, কোড বা Invoice খুঁজুন..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="pl-9 pr-8 py-2 rounded-[8px] border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-800 placeholder:text-slate-400 outline-none focus:border-[#1C7D5A] focus:bg-white w-full sm:w-64 transition-all"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    setSearch("");
                  }}
                  aria-label="খোঁজা মুছুন"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={openFilterModal}
              className={`px-3.5 py-2 rounded-[8px] border text-xs font-extrabold inline-flex items-center gap-2 transition-all cursor-pointer ${activeModalFilterCount > 0
                ? "bg-[#e8f5f0] border-[#1C7D5A]/40 text-[#123628]"
                : "bg-white border-slate-200 text-slate-700 hover:border-[#1C7D5A] hover:text-[#123628]"
                }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#1C7D5A]" />
              <span>ফিল্টার</span>
              {activeModalFilterCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#1C7D5A] text-white text-[10px] font-black leading-none">
                  {toBnNumber(activeModalFilterCount)}
                </span>
              )}
            </button>

            {hasAnyFilter && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-3 py-2 rounded-[8px] bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                রিসেট
              </button>
            )}
          </div>
        </div>

        {/* ================= TAB 1: MADRASA BILLING TABLE ================= */}
        {activeTab === "madrasas" && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[940px] text-left border-collapse">
                <thead>
                  <tr className="bg-[#f4f8f6] border-b border-slate-200/80 text-[#123628] text-xs font-extrabold whitespace-nowrap">
                    <th className="whitespace-nowrap py-3.5 pl-6 pr-4">প্রতিষ্ঠান ও যোগাযোগ</th>
                    <th className="whitespace-nowrap py-3.5 px-4">Plan ও Cycle</th>
                    <th className="whitespace-nowrap py-3.5 px-4">বকেয়া ও Invoice তথ্য</th>
                    <th className="whitespace-nowrap py-3.5 px-4 text-center">বিলিং স্টেজ</th>
                    <th className="whitespace-nowrap py-3.5 pr-6 pl-4 text-right">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {loading ? (
                    <TableSkeletonRows cols={5} rows={6} />
                  ) : rows.length === 0 ? (
                    <tr className="whitespace-nowrap">
                      <td colSpan={5} className="py-16 px-6 text-center">
                        <div className="max-w-sm mx-auto flex flex-col items-center gap-3">
                          <div className="w-12 h-12 rounded-2xl bg-[#eaf3ef] text-[#1C7D5A] flex items-center justify-center">
                            <Wallet className="w-6 h-6" />
                          </div>
                          <div>
                            <p className="text-sm font-extrabold text-slate-800">কোনো বিলিং তথ্য পাওয়া যায়নি</p>
                            <p className="text-xs font-medium text-slate-500 mt-1">
                              {hasAnyFilter
                                ? "আপনার বর্তমান ফিল্টার বা অনুসন্ধানের সাথে কোনো তথ্য মেলেনি।"
                                : "নতুন মাদ্রাসা যুক্ত হলে এখানে বিলিং তালিকা দেখা যাবে।"}
                            </p>
                          </div>
                          {hasAnyFilter && (
                            <button
                              type="button"
                              onClick={resetAllFilters}
                              className="px-4 py-1.5 rounded-[8px] bg-[#e8f5f0] hover:bg-[#d8ede4] text-[#123628] text-xs font-extrabold transition-colors cursor-pointer"
                            >
                              ফিল্টার মুছুন
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ) : (
                    rows.map((item) => {
                      const bs = item.billingState || {};
                      const meta = STAGE_META[bs.stage] || STAGE_META.no_cycle;
                      const inv = item.openInvoice;

                      return (
                        <tr key={item.id} className="hover:bg-[#f4f8f6]/60 transition-colors whitespace-nowrap">
                          <td className="py-4 pl-6 pr-4">
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-xl bg-[#eaf3ef] border border-[#1C7D5A]/15 text-[#123628] font-extrabold text-xs flex items-center justify-center shrink-0">
                                {getInitials(item.name)}
                              </div>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <p className="font-extrabold text-slate-900 truncate">{item.name}</p>
                                  <CopyableMadrasaId code={item.madrasa_code} />
                                </div>
                                <p className="text-xs font-semibold text-slate-600 mt-0.5 truncate">
                                  {item.admin || "অ্যাডমিন"} • {item.phone || "—"}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="py-4 px-4">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${getPlanBadgeClass(
                                item.plan
                              )}`}
                            >
                              {item.plan}
                            </span>
                            <p className="text-xs font-extrabold text-slate-800 mt-1.5">
                              {formatBDT(item.price)}
                              <span className="text-slate-500 font-semibold">
                                {" "}/ {item.billingCycle === "yearly" ? "Yearly" : "Monthly"}
                              </span>
                            </p>
                          </td>

                          <td className="py-4 px-4">
                            {inv ? (
                              <div className="space-y-1">
                                <div className="flex items-center gap-2">
                                  <span className="text-sm font-black text-rose-700">
                                    {formatBDT(bs.dueAmount)}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-[11px] font-bold">
                                    {inv.period_label}
                                  </span>
                                </div>
                                <p className="text-[11px] font-mono font-bold text-slate-600">
                                  {inv.invoice_no} • Due: {bs.effectiveDueDate}
                                </p>
                              </div>
                            ) : (
                              <div className="space-y-1">
                                <p className="text-xs font-extrabold text-[#123628] inline-flex items-center gap-1.5">
                                  <Calendar className="w-3.5 h-3.5 text-[#1C7D5A]" />
                                  {item.currentPeriodEnd
                                    ? `মেয়াদ: ${item.currentPeriodEnd}`
                                    : bs.effectiveDueDate || "চলমান"}
                                </p>
                                <p className="text-[11px] font-semibold text-slate-600">{bs.statusLineEn}</p>
                              </div>
                            )}
                          </td>

                          <td className="py-4 px-4 text-center">
                            <span
                              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold border ${meta.cls}`}
                            >
                              <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                              {meta.label}
                            </span>
                          </td>

                          <td className="py-4 pr-6 pl-4 text-right relative">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {inv || Number(bs.dueAmount || 0) > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedMadrasa(item);
                                    setRecordCycle(inv?.billing_cycle || item.billingCycle || "monthly");
                                    setPaymentAmount(bs.dueAmount || item.price || "");
                                    setIsRecordOpen(true);
                                  }}
                                  className="px-3 py-1.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1 shadow-xs transition-colors cursor-pointer"
                                >
                                  <DollarSign className="w-3.5 h-3.5" />
                                  পেমেন্ট নিন
                                </button>
                              ) : bs.stage === "paid_active" ? (
                                <span className="px-3 py-1.5 rounded-[8px] bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-extrabold inline-flex items-center gap-1">
                                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                                  পরিশোধিত
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => openMadrasaHistory(item, 1)}
                                  className="px-3 py-1.5 rounded-[8px] bg-slate-100 hover:bg-[#e8f5f0] text-slate-700 hover:text-[#123628] text-xs font-bold inline-flex items-center gap-1 transition-colors cursor-pointer"
                                >
                                  <FileText className="w-3.5 h-3.5" />
                                  ইতিহাস
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setOpenDropdownId(openDropdownId === item.id ? null : item.id);
                                }}
                                className="p-2 text-slate-600 hover:text-[#123628] bg-slate-100 hover:bg-[#e8f5f0] rounded-[8px] transition-colors cursor-pointer"
                                title="আরও অপশন"
                              >
                                <MoreHorizontal className="w-4 h-4" />
                              </button>
                            </div>

                            {openDropdownId === item.id && (
                              <div
                                onClick={(e) => e.stopPropagation()}
                                className="absolute right-6 top-14 w-52 bg-white rounded-xl shadow-xl border border-slate-200 z-50 py-1.5 text-left"
                              >
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedMadrasa(item);
                                    setGraceDays(7);
                                    setIsGraceOpen(true);
                                    setOpenDropdownId(null);
                                  }}
                                  className="w-full text-left px-4 py-2 text-xs font-bold text-slate-700 hover:bg-blue-50 hover:text-blue-700 flex items-center gap-2 cursor-pointer"
                                >
                                  <Clock className="w-4 h-4 text-blue-600" /> গ্রেস পিরিয়ড দিন
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    openMadrasaHistory(item, 1);
                                    setOpenDropdownId(null);
                                  }}
                                  className="w-full text-left px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-2 cursor-pointer"
                                >
                                  <FileText className="w-4 h-4 text-slate-500" /> Invoice ইতিহাস
                                </button>
                                <div className="border-t border-slate-100 my-1" />
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedMadrasa(item);
                                    setIsToggleOpen(true);
                                    setOpenDropdownId(null);
                                  }}
                                  className={`w-full text-left px-4 py-2 text-xs font-bold flex items-center gap-2 cursor-pointer ${bs.canSuspend
                                    ? "text-rose-600 hover:bg-rose-50"
                                    : "text-emerald-700 hover:bg-emerald-50"
                                    }`}
                                >
                                  <ShieldAlert className="w-4 h-4" />
                                  {bs.canSuspend ? "অ্যাক্সেস স্থগিত করুন" : "পুনরায় সক্রিয় করুন"}
                                </button>
                              </div>
                            )}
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
              limit={madrasaLimit}
              total={pagination.total}
              totalPages={pagination.totalPages}
              onPageChange={(p) => fetchBillingMadrasas(p, madrasaLimit)}
              onLimitChange={(newLimit) => setMadrasaLimit(newLimit)}
              itemLabel="টি প্রতিষ্ঠান"
            />
          </>
        )}

        {/* ================= TAB 2: INVOICES TABLE ================= */}
        {activeTab === "invoices" && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] text-left border-collapse">
                <thead>
                  <tr className="bg-[#f4f8f6] border-b border-slate-200/80 text-[#123628] text-xs font-extrabold">
                    <th className="whitespace-nowrap py-3.5 pl-6 pr-4">Invoice #</th>
                    <th className="whitespace-nowrap py-3.5 px-4">প্রতিষ্ঠান</th>
                    <th className="whitespace-nowrap py-3.5 px-4">সময়কাল (Period)</th>
                    <th className="whitespace-nowrap py-3.5 px-4">Due / Lock তারিখ</th>
                    <th className="whitespace-nowrap py-3.5 px-4">পরিমাণ ও মাধ্যম</th>
                    <th className="whitespace-nowrap py-3.5 pr-6 pl-4 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {invLoading ? (
                    <TableSkeletonRows cols={6} rows={6} />
                  ) : invoices.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-16 px-6 text-center">
                        <div className="max-w-sm mx-auto flex flex-col items-center gap-3">
                          <div className="w-12 h-12 rounded-2xl bg-[#eaf3ef] text-[#1C7D5A] flex items-center justify-center">
                            <FileText className="w-6 h-6" />
                          </div>
                          <p className="text-sm font-extrabold text-slate-800">কোনো Invoice পাওয়া যায়নি</p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    invoices.map((inv) => {
                      const st = INVOICE_STATUS_META[inv.status] || INVOICE_STATUS_META.unpaid;
                      return (
                        <tr key={inv.id} className="hover:bg-[#f4f8f6]/60 transition-colors">
                          <td className="py-4 pl-6 pr-4 font-mono text-xs font-extrabold text-[#123628]">
                            {inv.invoice_no}
                          </td>
                          <td className="py-4 px-4">
                            <p className="font-extrabold text-slate-900 text-xs">{inv.madrasa_name}</p>
                            <p className="text-[11px] font-semibold text-slate-500">{inv.madrasa_code}</p>
                          </td>
                          <td className="py-4 px-4 text-xs">
                            <p className="font-bold text-slate-800">{inv.period_label}</p>
                            <p className="text-[11px] font-medium text-slate-500">
                              {inv.billing_period_start} → {inv.billing_period_end}
                            </p>
                          </td>
                          <td className="py-4 px-4 text-xs text-slate-700">
                            <p className="font-bold">Due: {inv.grace_extended_until || inv.due_date}</p>
                            <p className="text-[11px] font-medium text-slate-500">Lock: {inv.lock_eligible_date}</p>
                          </td>
                          <td className="py-4 px-4 text-xs">
                            <p className="font-black text-slate-900">{formatBDT(inv.total_amount)}</p>
                            {inv.status === "paid" && inv.payment_method && (
                              <p className="text-[11px] font-bold text-[#1C7D5A] capitalize">
                                {inv.payment_method} {inv.payment_reference ? `• ${inv.payment_reference}` : ""}
                              </p>
                            )}
                          </td>
                          <td className="py-4 pr-6 pl-4 text-center">
                            <div className="inline-flex items-center justify-center gap-2">
                              <span
                                className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border uppercase ${st.cls}`}
                              >
                                {st.label}
                              </span>
                              {inv.status === "paid" && (
                                <button
                                  type="button"
                                  onClick={() => handleDownloadInvoice(inv)}
                                  title="Invoice ডাউনলোড / প্রিন্ট করুন"
                                  className="px-2.5 py-1 rounded-[8px] bg-[#e8f5f0] hover:bg-[#1C7D5A] text-[#123628] hover:text-white text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors cursor-pointer"
                                >
                                  <Download className="w-3 h-3" />
                                  ডাউনলোড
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
              page={invPagination.page}
              limit={invLimit}
              total={invPagination.total}
              totalPages={invPagination.totalPages}
              onPageChange={(p) => fetchInvoices(p, invLimit)}
              onLimitChange={(newLimit) => setInvLimit(newLimit)}
              limitOptions={[15, 30, 50]}
              itemLabel="টি Invoice"
            />
          </>
        )}

        {/* ================= TAB 3: REMINDERS LOG TABLE ================= */}
        {activeTab === "reminders" && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-left border-collapse">
                <thead>
                  <tr className="bg-[#f4f8f6] border-b border-slate-200/80 text-[#123628] text-xs font-extrabold">
                    <th className="whitespace-nowrap py-3.5 pl-6 pr-4">তারিখ</th>
                    <th className="whitespace-nowrap py-3.5 px-4">প্রতিষ্ঠান ও Invoice</th>
                    <th className="whitespace-nowrap py-3.5 px-4">ধরন ও Channel</th>
                    <th className="whitespace-nowrap py-3.5 px-4">বার্তা</th>
                    <th className="whitespace-nowrap py-3.5 pr-6 pl-4 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {remLoading ? (
                    <TableSkeletonRows cols={5} rows={6} />
                  ) : reminders.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-16 px-6 text-center">
                        <div className="max-w-sm mx-auto flex flex-col items-center gap-3">
                          <div className="w-12 h-12 rounded-2xl bg-[#eaf3ef] text-[#1C7D5A] flex items-center justify-center">
                            <Bell className="w-6 h-6" />
                          </div>
                          <p className="text-sm font-extrabold text-slate-800">এখনো কোনো রিমাইন্ডার লগ নেই</p>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    reminders.map((r) => (
                      <tr key={r.id} className="hover:bg-[#f4f8f6]/60 transition-colors">
                        <td className="py-4 pl-6 pr-4 whitespace-nowrap font-extrabold text-slate-800">
                          {r.reminder_date}
                        </td>
                        <td className="py-4 px-4">
                          <p className="font-extrabold text-slate-900">{r.madrasa_name}</p>
                          <p className="text-[11px] font-semibold text-slate-500 font-mono">{r.invoice_no}</p>
                        </td>
                        <td className="py-4 px-4">
                          <span className="font-bold text-slate-800">{r.reminder_type}</span>
                          <span className="block text-[11px] font-bold text-slate-500 uppercase">{r.channel}</span>
                        </td>
                        <td className="py-4 px-4 text-slate-700 max-w-md font-medium">{r.message}</td>
                        <td className="py-4 pr-6 pl-4 text-center">
                          <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 font-extrabold uppercase text-[10px]">
                            {r.status}
                          </span>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
            <ServerPagination
              page={remPagination.page}
              limit={remLimit}
              total={remPagination.total}
              totalPages={remPagination.totalPages}
              onPageChange={(p) => fetchReminders(p, remLimit)}
              onLimitChange={(newLimit) => setRemLimit(newLimit)}
              limitOptions={[15, 30, 50]}
              itemLabel="টি লগ"
            />
          </>
        )}
      </section>

      {/* ================= FILTER MODAL ================= */}
      {isFilterOpen &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-slate-900/50 backdrop-blur-xs p-4 flex items-center justify-center">
            <div className="fixed inset-0" onClick={() => setIsFilterOpen(false)} />
            <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-100 max-w-md w-full overflow-hidden z-10">
              <div className="px-6 py-4 bg-[#f4f8f6] border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <SlidersHorizontal className="w-4 h-4 text-[#1C7D5A]" /> ফিল্টার অপশন
                  </h2>
                  <p className="text-xs font-medium text-slate-500 mt-0.5">
                    প্রয়োজনীয় ফিল্টার নির্বাচন করে তালিকা পরিমার্জন করুন
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsFilterOpen(false)}
                  className="p-1.5 rounded-[8px] text-slate-500 hover:bg-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 space-y-5">
                {activeTab === "madrasas" && (
                  <>
                    <div>
                      <label className="block text-xs font-extrabold text-slate-700 mb-2">বিলিং স্টেজ</label>
                      <div className="flex flex-wrap gap-2">
                        {[
                          { v: "all", l: "সব স্টেজ" },
                          { v: "paid_active", l: "সক্রিয় ও পরিশোধিত" },
                          { v: "trial", l: "ফ্রি ট্রায়াল" },
                          { v: "payment_window", l: "পেমেন্ট উইন্ডো" },
                          { v: "warning", l: "সতর্কতা" },
                          { v: "lock_eligible", l: "লক যোগ্য" },
                          { v: "suspended", l: "স্থগিত" },
                          { v: "blocked", l: "ব্লকড" },
                        ].map((opt) => {
                          const active = draftStage === opt.v;
                          return (
                            <button
                              key={opt.v}
                              type="button"
                              onClick={() => setDraftStage(opt.v)}
                              className={`px-3 py-1.5 rounded-[8px] text-xs font-bold border transition-all inline-flex items-center gap-1.5 cursor-pointer ${active
                                ? "bg-[#1C7D5A] border-[#1C7D5A] text-white shadow-xs"
                                : "bg-slate-50 border-slate-200 text-slate-700 hover:border-[#1C7D5A]"
                                }`}
                            >
                              {active && <Check className="w-3 h-3" />}
                              {opt.l}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-extrabold text-slate-700 mb-1.5">Billing Cycle</label>
                        <select
                          value={draftCycle}
                          onChange={(e) => setDraftCycle(e.target.value)}
                          className="w-full px-3 py-2 rounded-[8px] border border-slate-200 bg-slate-50 text-sm font-bold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                        >
                          <option value="all">সব Cycle</option>
                          <option value="monthly">Monthly</option>
                          <option value="yearly">Yearly</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-xs font-extrabold text-slate-700 mb-1.5">Plan</label>
                        <select
                          value={draftPlan}
                          onChange={(e) => setDraftPlan(e.target.value)}
                          className="w-full px-3 py-2 rounded-[8px] border border-slate-200 bg-slate-50 text-sm font-bold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                        >
                          <option value="all">সব Plan</option>
                          {availablePlans.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </>
                )}

                {activeTab === "invoices" && (
                  <div>
                    <label className="block text-xs font-extrabold text-slate-700 mb-2">Invoice Status</label>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { v: "all", l: "সব Status" },
                        { v: "unpaid", l: "Unpaid" },
                        { v: "overdue", l: "Overdue" },
                        { v: "paid", l: "Paid" },
                        { v: "waived", l: "Waived" },
                      ].map((opt) => {
                        const active = draftInvStatus === opt.v;
                        return (
                          <button
                            key={opt.v}
                            type="button"
                            onClick={() => setDraftInvStatus(opt.v)}
                            className={`px-3 py-1.5 rounded-[8px] text-xs font-bold border transition-all inline-flex items-center gap-1.5 cursor-pointer ${active
                              ? "bg-[#1C7D5A] border-[#1C7D5A] text-white shadow-xs"
                              : "bg-slate-50 border-slate-200 text-slate-700 hover:border-[#1C7D5A]"
                              }`}
                          >
                            {active && <Check className="w-3 h-3" />}
                            {opt.l}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {activeTab === "reminders" && (
                  <div>
                    <label className="block text-xs font-extrabold text-slate-700 mb-2">Reminder Channel</label>
                    <div className="flex flex-wrap gap-2">
                      {[
                        { v: "all", l: "সব Channel" },
                        { v: "in_app", l: "In-App" },
                        { v: "sms", l: "SMS" },
                        { v: "email", l: "Email" },
                      ].map((opt) => {
                        const active = draftRemChannel === opt.v;
                        return (
                          <button
                            key={opt.v}
                            type="button"
                            onClick={() => setDraftRemChannel(opt.v)}
                            className={`px-3 py-1.5 rounded-[8px] text-xs font-bold border transition-all inline-flex items-center gap-1.5 cursor-pointer ${active
                              ? "bg-[#1C7D5A] border-[#1C7D5A] text-white shadow-xs"
                              : "bg-slate-50 border-slate-200 text-slate-700 hover:border-[#1C7D5A]"
                              }`}
                          >
                            {active && <Check className="w-3 h-3" />}
                            {opt.l}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex gap-3 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => {
                      resetAllFilters();
                      setIsFilterOpen(false);
                    }}
                    className="flex-1 py-2.5 rounded-[8px] border border-slate-200 text-slate-700 font-bold text-sm hover:bg-slate-50 cursor-pointer"
                  >
                    সব মুছুন
                  </button>
                  <button
                    type="button"
                    onClick={applyFilterModal}
                    className="flex-1 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white font-extrabold text-sm cursor-pointer"
                  >
                    প্রয়োগ করুন
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* ================= RECORD PAYMENT MODAL ================= */}
      {isRecordOpen &&
        selectedMadrasa &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-slate-900/50 backdrop-blur-xs p-4 flex items-center justify-center">
            <div className="fixed inset-0" onClick={() => setIsRecordOpen(false)} />
            <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-100 max-w-md w-full overflow-hidden z-10">
              <div className="px-6 py-4 bg-[#f4f8f6] border-b border-slate-100 flex items-center justify-between">
                <div>
                  <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                    <DollarSign className="w-4.5 h-4.5 text-[#1C7D5A]" /> পেমেন্ট রেকর্ড করুন
                  </h2>
                  <p className="text-xs font-medium text-slate-500 mt-0.5">
                    {selectedMadrasa.name}{" "}
                    {selectedMadrasa.openInvoice
                      ? `• ${selectedMadrasa.openInvoice.invoice_no} (${selectedMadrasa.openInvoice.period_label})`
                      : "• পরবর্তী রিনিউয়াল Cycle"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsRecordOpen(false)}
                  className="p-1.5 rounded-[8px] text-slate-400 hover:bg-white hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">Cycle</label>
                    <select
                      value={recordCycle}
                      onChange={(e) => setRecordCycle(e.target.value)}
                      className="w-full px-3 py-2 rounded-[8px] border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                    >
                      <option value="monthly">Monthly</option>
                      <option value="yearly">Yearly</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">পেমেন্ট মেথড</label>
                    <select
                      value={paymentMethod}
                      onChange={(e) => setPaymentMethod(e.target.value)}
                      className="w-full px-3 py-2 rounded-[8px] border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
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
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">পরিমাণ (BDT)</label>
                    <input
                      type="number"
                      min={0}
                      value={paymentAmount}
                      onChange={(e) => setPaymentAmount(e.target.value)}
                      placeholder="Auto from invoice"
                      className="w-full px-3 py-2 rounded-[8px] border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1.5">TrxID / Reference</label>
                    <input
                      type="text"
                      value={paymentReference}
                      onChange={(e) => setPaymentReference(e.target.value)}
                      placeholder="যেমন: TXN12345"
                      className="w-full px-3 py-2 rounded-[8px] border border-slate-200 bg-slate-50 text-sm font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1.5">নোট (ঐচ্ছিক)</label>
                  <input
                    type="text"
                    value={paymentNotes}
                    onChange={(e) => setPaymentNotes(e.target.value)}
                    placeholder="কোনো মন্তব্য থাকলে লিখুন"
                    className="w-full px-3 py-2 rounded-[8px] border border-slate-200 bg-slate-50 text-sm font-medium text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsRecordOpen(false)}
                    className="flex-1 py-2.5 rounded-[8px] border border-slate-200 text-slate-600 font-bold text-sm hover:bg-slate-50 cursor-pointer"
                  >
                    বাতিল
                  </button>
                  <button
                    type="button"
                    onClick={handleRecordPayment}
                    disabled={actionBusy}
                    className="flex-1 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white font-extrabold text-sm cursor-pointer disabled:opacity-60"
                  >
                    {actionBusy ? "সংরক্ষণ হচ্ছে..." : "পেমেন্ট নিশ্চিত করুন"}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* ================= GRACE PERIOD MODAL ================= */}
      {isGraceOpen &&
        selectedMadrasa &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-slate-900/50 backdrop-blur-xs p-4 flex items-center justify-center">
            <div className="fixed inset-0" onClick={() => setIsGraceOpen(false)} />
            <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-100 max-w-sm w-full overflow-hidden z-10">
              <div className="px-6 py-4 bg-[#f4f8f6] border-b border-slate-100 flex items-center justify-between">
                <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                  <Clock className="w-4.5 h-4.5 text-[#1C7D5A]" /> গ্রেস পিরিয়ড দিন
                </h2>
                <button
                  type="button"
                  onClick={() => setIsGraceOpen(false)}
                  className="p-1.5 rounded-[8px] text-slate-400 hover:bg-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="p-6 space-y-4">
                <p className="text-xs font-medium text-slate-500">
                  <strong className="text-slate-800">{selectedMadrasa.name}</strong>-এর Due এবং Lock তারিখ বাড়ান।
                </p>
                <select
                  value={graceDays}
                  onChange={(e) => setGraceDays(Number(e.target.value))}
                  className="w-full px-3 py-2.5 rounded-[8px] border border-slate-200 bg-slate-50 text-sm font-bold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                >
                  <option value={5}>৫ দিন</option>
                  <option value={7}>৭ দিন</option>
                  <option value={10}>১০ দিন</option>
                  <option value={15}>১৫ দিন</option>
                  <option value={30}>৩০ দিন</option>
                </select>
                <input
                  type="text"
                  value={graceNotes}
                  onChange={(e) => setGraceNotes(e.target.value)}
                  placeholder="কারণ (ঐচ্ছিক)"
                  className="w-full px-3 py-2.5 rounded-[8px] border border-slate-200 bg-slate-50 text-sm font-medium text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
                <div className="flex gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setIsGraceOpen(false)}
                    className="flex-1 py-2.5 rounded-[8px] border border-slate-200 text-slate-600 text-sm font-bold hover:bg-slate-50 cursor-pointer"
                  >
                    বাতিল
                  </button>
                  <button
                    type="button"
                    onClick={handleGracePeriod}
                    disabled={actionBusy}
                    className="flex-1 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-sm font-extrabold cursor-pointer disabled:opacity-60"
                  >
                    {actionBusy ? "সংরক্ষণ হচ্ছে..." : "অনুমোদন করুন"}
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* ================= SUSPEND / REACTIVATE MODAL ================= */}
      {isToggleOpen &&
        selectedMadrasa &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-slate-900/50 backdrop-blur-xs p-4 flex items-center justify-center">
            <div className="fixed inset-0" onClick={() => setIsToggleOpen(false)} />
            <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-100 max-w-sm w-full p-6 space-y-4 text-center z-10">
              <div
                className={`w-12 h-12 rounded-2xl mx-auto flex items-center justify-center ${selectedMadrasa.billingState?.canSuspend
                  ? "bg-rose-50 text-rose-600"
                  : "bg-emerald-50 text-emerald-600"
                  }`}
              >
                <ShieldAlert className="w-6 h-6" />
              </div>
              <h3 className="text-lg font-extrabold text-slate-900">
                {selectedMadrasa.billingState?.canSuspend
                  ? "Portal অ্যাক্সেস স্থগিত করুন"
                  : "Portal অ্যাক্সেস পুনরায় চালু করুন"}
              </h3>
              <p className="text-xs font-medium text-slate-500">
                আপনি কি <strong className="text-slate-800">{selectedMadrasa.name}</strong>-এর অ্যাক্সেস{" "}
                {selectedMadrasa.billingState?.canSuspend ? "স্থগিত" : "পুনরায় চালু"} করতে চান?
              </p>
              <div className="flex gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setIsToggleOpen(false)}
                  className="flex-1 py-2.5 rounded-[8px] border border-slate-200 text-slate-600 text-sm font-bold hover:bg-slate-50 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="button"
                  onClick={handleToggleStatus}
                  disabled={actionBusy}
                  className={`flex-1 py-2.5 rounded-[8px] text-white text-sm font-extrabold cursor-pointer disabled:opacity-60 ${selectedMadrasa.billingState?.canSuspend
                    ? "bg-rose-600 hover:bg-rose-700"
                    : "bg-[#1C7D5A] hover:bg-[#16674a]"
                    }`}
                >
                  {actionBusy ? "আপডেট হচ্ছে..." : "নিশ্চিত করুন"}
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* ================= MADRASA INVOICE HISTORY MODAL ================= */}
      {isHistoryOpen &&
        selectedMadrasa &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-slate-900/50 backdrop-blur-xs p-4 flex items-center justify-center">
            <div className="fixed inset-0" onClick={() => setIsHistoryOpen(false)} />
            <div className="relative bg-white rounded-2xl shadow-2xl border border-slate-100 max-w-2xl w-full max-h-[85vh] overflow-hidden flex flex-col z-10">
              <div className="flex items-center justify-between px-6 py-4 bg-[#f4f8f6] border-b border-slate-100">
                <div>
                  <h3 className="font-extrabold text-slate-900">{selectedMadrasa.name} — Invoice ইতিহাস</h3>
                  <p className="text-xs font-medium text-slate-500">{selectedMadrasa.madrasa_code}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsHistoryOpen(false)}
                  className="p-1.5 rounded-[8px] text-slate-500 hover:bg-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead className="bg-[#f8faf9] border-b border-slate-100 text-[#123628] font-extrabold">
                    <tr>
                      <th className="py-3 px-4">Invoice</th>
                      <th className="py-3 px-4">Period</th>
                      <th className="py-3 px-4">Due</th>
                      <th className="py-3 px-4">পরিমাণ</th>
                      <th className="py-3 px-4 text-center">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {historyLoading ? (
                      <TableSkeletonRows cols={5} rows={4} />
                    ) : historyInvoices.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="py-12 text-center text-slate-400 font-semibold">
                          এখনো কোনো Invoice তৈরি হয়নি।
                        </td>
                      </tr>
                    ) : (
                      historyInvoices.map((inv) => {
                        const st = INVOICE_STATUS_META[inv.status] || INVOICE_STATUS_META.unpaid;
                        return (
                          <tr key={inv.id} className="hover:bg-[#f4f8f6]/60">
                            <td className="py-3 px-4 font-mono font-extrabold text-[#123628]">{inv.invoice_no}</td>
                            <td className="py-3 px-4 font-semibold text-slate-800">{inv.period_label}</td>
                            <td className="py-3 px-4 text-slate-600">{inv.grace_extended_until || inv.due_date}</td>
                            <td className="py-3 px-4 font-black text-slate-900">{formatBDT(inv.total_amount)}</td>
                            <td className="py-3 px-4 text-center">
                              <div className="inline-flex items-center justify-center gap-1.5">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border uppercase ${st.cls}`}
                                >
                                  {st.label}
                                </span>
                                {inv.status === "paid" && (
                                  <button
                                    type="button"
                                    onClick={() => handleDownloadInvoice(inv, selectedMadrasa)}
                                    title="Invoice ডাউনলোড / প্রিন্ট করুন"
                                    className="p-1 rounded-[6px] bg-[#e8f5f0] hover:bg-[#1C7D5A] text-[#123628] hover:text-white transition-colors cursor-pointer"
                                  >
                                    <Download className="w-3.5 h-3.5" />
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
                page={historyPagination.page}
                limit={10}
                total={historyPagination.total}
                totalPages={historyPagination.totalPages}
                onPageChange={(p) => openMadrasaHistory(selectedMadrasa, p)}
                itemLabel="টি Invoice"
              />
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};

export default BillingList;
