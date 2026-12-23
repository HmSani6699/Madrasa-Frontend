import { useState, useEffect, useCallback, useMemo } from "react";
import {
  ShieldCheck,
  Sparkles,
  Cpu,
  Activity,
  Calendar,
  CreditCard,
  Users,
  GraduationCap,
  UserCheck,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  FileText,
  ArrowUpRight,
  Clock,
  Check,
  XCircle,
  Plus,
  Minus,
  Package,
  History,
  Layers,
  Receipt,
  RefreshCw,
} from "lucide-react";
import { toast } from "react-hot-toast";
import portalService from "../../../services/portalService";
import PaginationBar from "../../../components/PaginationBar";
import UpgradePaymentModal from "./UpgradePaymentModal";
import {
  formatLimitLabel,
  getPlanIcon,
  orderPlansWithPopularMiddle,
} from "../../../utils/planUtils";
import { toBnNumber } from "../../../utils/admissionHelpers";

const ICON_BY_KEY = {
  students: Users,
  teachers: GraduationCap,
  staff: UserCheck,
};

const INVOICE_BADGE = {
  paid: { label: "পরিশোধিত", cls: "bg-emerald-50 text-emerald-700 border-emerald-200/70" },
  unpaid: { label: "অপরিশোধিত", cls: "bg-sky-50 text-sky-700 border-sky-200/70" },
  overdue: { label: "মেয়াদোত্তীর্ণ", cls: "bg-rose-50 text-rose-700 border-rose-200/70" },
  waived: { label: "মওকুফ", cls: "bg-slate-100 text-slate-600 border-slate-200" },
  void: { label: "বাতিল", cls: "bg-slate-100 text-slate-500 border-slate-200" },
};

const REQUEST_STATUS_BADGE = {
  pending: { label: "অপেক্ষমাণ", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  approved: { label: "অনুমোদিত", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  rejected: { label: "প্রত্যাখ্যাত", cls: "bg-rose-50 text-rose-700 border-rose-200" },
  cancelled: { label: "বাতিল", cls: "bg-slate-100 text-slate-600 border-slate-200" },
};

const REQUEST_TYPE_LABEL = {
  plan_upgrade: "প্ল্যান আপগ্রেড",
  invoice_payment: "বিল পরিশোধ",
  addon: "অ্যাড-অন",
};

const METHOD_LABEL = {
  bkash: "বিকাশ",
  nagad: "নগদ",
  rocket: "রকেট",
  bank: "ব্যাংক",
  cash: "অফিস / নগদ",
  other: "অন্যান্য",
};

const formatLimitBn = (value, unit = "জন") => {
  if (Number(value) === -1) return "আনলিমিটেড";
  return `${toBnNumber(value ?? 0)} ${unit}`;
};

const SubscriptionPage = () => {
  const [payload, setPayload] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState("overview");
  const [billingCycle, setBillingCycle] = useState("monthly");
  const [addonQtyMap, setAddonQtyMap] = useState({});
  const [cancellingId, setCancellingId] = useState(null);

  const [modalState, setModalState] = useState({
    open: false,
    mode: "plan_upgrade",
    targetPlan: null,
    invoice: null,
    selectedAddons: [],
  });

  const fetchSubscription = useCallback(async (targetPage = 1, isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      const res = await portalService.getMySubscription({ page: targetPage, limit: 10 });
      if (res?.success) {
        setPayload(res.data);
      }
    } catch (err) {
      console.error("Failed to load subscription details", err);
      toast.error("সাবস্ক্রিপশন তথ্য লোড করতে সমস্যা হয়েছে।");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchSubscription(1);
  }, [fetchSubscription]);

  const madrasa = payload?.madrasa || {};
  const ent = payload?.entitlements || {};
  const bs = payload?.billingState || {};
  const banner = payload?.billingBanner || {};
  const policy = payload?.policy || {};
  const capacityRows = payload?.capacityRows || [];
  const invoices = payload?.invoices || [];
  const openInvoice = payload?.openInvoice || null;
  const pagination = payload?.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 };
  const rawPlans = useMemo(() => payload?.plans || [], [payload?.plans]);
  const plans = useMemo(() => orderPlansWithPopularMiddle(rawPlans), [rawPlans]);
  const addons = useMemo(() => payload?.addons || [], [payload?.addons]);
  const upgradeRequests = payload?.upgradeRequests || [];
  const paymentChannels = payload?.paymentChannels || [];

  const pendingRequestsCount = upgradeRequests.filter((r) => r.status === "pending").length;
  const studentRow = capacityRows.find((r) => r.key === "students");

  const isCurrentPlan = (plan) => {
    if (!plan) return false;
    if (ent.planId && Number(ent.planId) === Number(plan.id || plan._id)) return true;
    const curName = String(ent.planName || "").trim().toLowerCase();
    return (
      curName === String(plan.name || "").trim().toLowerCase() ||
      curName === String(plan.slug || "").trim().toLowerCase()
    );
  };

  const hasPendingPlanRequest = (planId) =>
    upgradeRequests.some(
      (r) =>
        r.status === "pending" &&
        r.request_type === "plan_upgrade" &&
        Number(r.target_plan_id) === Number(planId) &&
        r.billing_cycle === billingCycle
    );

  const hasPendingInvoiceRequest = (invoiceId) =>
    upgradeRequests.some(
      (r) =>
        r.status === "pending" &&
        r.request_type === "invoice_payment" &&
        Number(r.invoice_id) === Number(invoiceId)
    );

  const selectedAddonsList = useMemo(() => {
    return addons
      .filter((a) => (addonQtyMap[a.id] || 0) > 0)
      .map((a) => ({ ...a, quantity: addonQtyMap[a.id] }));
  }, [addons, addonQtyMap]);

  const adjustAddonQty = (addonId, delta) => {
    setAddonQtyMap((prev) => {
      const next = Math.max(0, Math.min(20, (prev[addonId] || 0) + delta));
      return { ...prev, [addonId]: next };
    });
  };

  const openPlanUpgradeModal = (plan) => {
    setModalState({
      open: true,
      mode: "plan_upgrade",
      targetPlan: plan,
      invoice: null,
      selectedAddons: [],
    });
  };

  const openInvoicePayModal = (inv) => {
    setModalState({
      open: true,
      mode: "invoice_payment",
      targetPlan: null,
      invoice: inv,
      selectedAddons: [],
    });
  };

  const openAddonModal = () => {
    if (selectedAddonsList.length === 0) {
      toast.error("কমপক্ষে একটি অ্যাড-অন নির্বাচন করুন।");
      return;
    }
    setModalState({
      open: true,
      mode: "addon",
      targetPlan: null,
      invoice: null,
      selectedAddons: selectedAddonsList,
    });
  };

  const handleCancelRequest = async (reqId) => {
    setCancellingId(reqId);
    try {
      const res = await portalService.cancelSubscriptionRequest(reqId);
      if (res?.success) {
        toast.success(res.message || "আবেদন বাতিল করা হয়েছে।");
        fetchSubscription(pagination.page, true);
      } else {
        toast.error(res?.message || "আবেদন বাতিল করা যায়নি।");
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "বাতিল করতে সমস্যা হয়েছে।");
    } finally {
      setCancellingId(null);
    }
  };

  const calcSavingsPct = (plan) => {
    const monthly = Number(plan.priceMonthly || 0);
    const yearly = Number(plan.priceYearly || 0);
    if (monthly <= 0 || yearly <= 0) return 0;
    const full = monthly * 12;
    return yearly < full ? Math.round(((full - yearly) / full) * 100) : 0;
  };

  const maxSavingsPct = useMemo(() => {
    return plans.reduce((max, p) => Math.max(max, calcSavingsPct(p)), 0);
  }, [plans]);

  if (loading && !payload) {
    return (
      <div className="flex flex-col items-center justify-center p-20 space-y-3">
        <Loader2 className="w-8 h-8 text-[#1C7D5A] animate-spin" />
        <p className="text-sm font-medium text-slate-500">সাবস্ক্রিপশন তথ্য লোড হচ্ছে...</p>
      </div>
    );
  }

  const kpis = [
    {
      label: "সক্রিয় প্ল্যান",
      value: `${ent.planName || "Basic"}`,
      sub: bs.stageLabelBn || "সক্রিয়",
      icon: Sparkles,
      bg: "bg-[#e7f8ef]",
      text: "text-[#16a34a]",
    },
    {
      label: "সাবস্ক্রিপশন ফি",
      value: `৳ ${toBnNumber(Number(ent.price ?? 0).toLocaleString("en-US"))}`,
      sub: `প্রতি ${madrasa.cycleLabelBn || "মাস"}`,
      icon: CreditCard,
      bg: "bg-[#fef6e4]",
      text: "text-[#d97706]",
    },
    {
      label: "পরবর্তী পরিশোধ",
      value: madrasa.nextBillingDateBn || "নির্ধারিত নয়",
      sub: bs.statusLineBn || "",
      icon: Calendar,
      bg: "bg-blue-50",
      text: "text-blue-600",
    },
    {
      label: "শিক্ষার্থী ধারণক্ষমতা",
      value: studentRow
        ? `${toBnNumber(studentRow.current)} / ${
            studentRow.unlimited ? "আনলিমিটেড" : toBnNumber(studentRow.limit)
          }`
        : "—",
      sub: studentRow?.unlimited
        ? "আনলিমিটেড"
        : `${toBnNumber(studentRow?.pct || 0)}% ব্যবহৃত`,
      icon: Users,
      bg:
        studentRow && !studentRow.unlimited && studentRow.pct >= 90
          ? "bg-[#feecec]"
          : "bg-[#eaf4f0]",
      text:
        studentRow && !studentRow.unlimited && studentRow.pct >= 90
          ? "text-[#e11d48]"
          : "text-[#1C7D5A]",
    },
  ];

  const tabs = [
    { id: "overview", label: "ওভারভিউ", icon: ShieldCheck },
    { id: "plans", label: "প্ল্যান ও আপগ্রেড", icon: Sparkles },
    {
      id: "invoices",
      label: "বিল ও ইনভয়েস",
      icon: Receipt,
      badge: openInvoice ? "বকেয়া" : null,
      badgeTone: "bg-rose-100 text-rose-700",
    },
    {
      id: "requests",
      label: "রিকোয়েস্ট ইতিহাস",
      icon: History,
      badge: pendingRequestsCount > 0 ? toBnNumber(pendingRequestsCount) : null,
      badgeTone: "bg-amber-100 text-amber-800",
    },
  ];

  const includedFeatures = [
    "ছাত্র-ছাত্রী ভর্তি ও পূর্ণাঙ্গ প্রোফাইল ম্যানেজমেন্ট",
    "হাজিরা ও স্বয়ংক্রিয় SMS নোটিফিকেশন",
    "হিসাবরক্ষণ, ফি আদায় ও বেতন-ভাতা",
    "পরীক্ষা, ফলাফল, কার্ড ও অনলাইন ওয়েবসাইট পোর্টাল",
  ];

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      {/* ===== 1. Hero Banner (madrasa-theme) ===== */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0e3f2d] via-[#176448] to-[#3a8d6b] px-6 py-7 sm:px-8 sm:py-8 shadow-[0_14px_30px_-14px_rgba(18,54,40,0.42)]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <div className="absolute -top-24 -right-24 h-72 w-72 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-24 left-1/3 h-72 w-72 rounded-full bg-[#F2B83B]/15 blur-3xl" />
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/15 text-[11px] font-bold text-white/95 backdrop-blur-xs">
              <ShieldCheck className="w-3.5 h-3.5 text-[#F2B83B]" />
              বিলিং ও সাবস্ক্রিপশন ব্যবস্থাপনা
            </span>
            <h1 className="text-2xl sm:text-[32px] font-extrabold text-white tracking-tight leading-tight">
              প্ল্যান আপগ্রেড ও পেমেন্ট পোর্টাল
            </h1>
            <p className="text-sm text-white/85 font-medium leading-relaxed">
              বর্তমান প্ল্যানের ধারণক্ষমতা দেখুন, প্রয়োজন অনুযায়ী প্ল্যান আপগ্রেড বা অতিরিক্ত অ্যাড-অন নিন এবং বকেয়া বিল পরিশোধের আবেদন সরাসরি জমা দিন।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-center">
            <button
              type="button"
              onClick={() => fetchSubscription(pagination.page, true)}
              disabled={refreshing}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-bold backdrop-blur-xs cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
              রিফ্রেশ
            </button>

            {openInvoice && (
              <button
                type="button"
                onClick={() => openInvoicePayModal(openInvoice)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[8px] bg-rose-500 hover:bg-rose-600 text-white text-sm font-bold shadow-sm cursor-pointer"
              >
                <CreditCard className="w-4 h-4" />
                বকেয়া বিল দিন (৳{toBnNumber(Math.max(0, Number(openInvoice.total_amount || 0) - Number(openInvoice.paid_amount || 0)))})
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab("plans")}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-sm font-extrabold shadow-sm cursor-pointer"
            >
              <Sparkles className="w-4 h-4" />
              প্ল্যান আপগ্রেড করুন
            </button>
          </div>
        </div>
      </div>

      {/* Billing Alert Banner */}
      {banner?.visible && (
        <div
          className={`p-4 rounded-2xl border text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            banner.severity === "danger"
              ? "bg-rose-50 border-rose-200 text-rose-900"
              : banner.severity === "warning"
                ? "bg-amber-50 border-amber-200 text-amber-900"
                : "bg-sky-50 border-sky-200 text-sky-900"
          }`}
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold">{banner.title}</p>
              <p className="text-xs mt-0.5 opacity-90">{banner.message}</p>
            </div>
          </div>
          {openInvoice && !hasPendingInvoiceRequest(openInvoice.id) && (
            <button
              type="button"
              onClick={() => openInvoicePayModal(openInvoice)}
              className="px-4 py-2 rounded-[8px] bg-[#123628] hover:bg-[#1C7D5A] text-white text-xs font-bold shrink-0 self-start sm:self-auto cursor-pointer"
            >
              বিল পরিশোধ করুন
            </button>
          )}
        </div>
      )}

      {/* ===== 2. KPI Cards ===== */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((kpi) => {
          const IconComp = kpi.icon;
          return (
            <div
              key={kpi.label}
              className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-500">{kpi.label}</p>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${kpi.bg} ${kpi.text}`}>
                  <IconComp className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>
              </div>
              <div>
                <p className="text-lg sm:text-2xl font-black text-slate-900 leading-tight">
                  {kpi.value}
                </p>
                {kpi.sub && (
                  <p className="text-[11px] font-semibold text-slate-400 mt-0.5">
                    {kpi.sub}
                  </p>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* ===== 3. Segmented Tab Bar ===== */}
      <div className="bg-[#f1f4f2] p-1.5 rounded-2xl sm:rounded-full border border-slate-200/70 flex items-center gap-1 overflow-x-auto no-scrollbar">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-2 px-4 py-2 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                active
                  ? "bg-white text-[#123628] shadow-xs"
                  : "text-slate-600 hover:text-[#123628] hover:bg-white/50"
              }`}
            >
              <Icon className={`w-4 h-4 ${active ? "text-[#1C7D5A]" : "text-slate-400"}`} />
              {tab.label}
              {tab.badge && (
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${tab.badgeTone}`}>
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* ===== 4. Tab Content ===== */}
      {/* ---------- TAB 1: OVERVIEW ---------- */}
      {activeTab === "overview" && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
          <div className="xl:col-span-5 space-y-5">
            <div className="bg-white rounded-2xl border border-slate-100 p-5 sm:p-6 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-slate-800 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#EAB33C]" />
                  মেম্বারশিপ লাইসেন্স পাস
                </h2>
                <span className="text-[11px] font-mono text-slate-400">
                  {madrasa.madrasa_code}
                </span>
              </div>

              <div className="relative overflow-hidden bg-gradient-to-br from-[#0b1f17] via-[#123628] to-[#081510] rounded-2xl p-6 text-white shadow-lg border border-white/10 space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <Cpu className="w-5 h-5 text-[#EAB33C] shrink-0" />
                    <span className="text-xs font-semibold text-white/85 truncate">
                      {madrasa.name || "Madrasa Sheba"}
                    </span>
                  </div>
                  <span className="bg-emerald-400/15 border border-emerald-400/30 text-emerald-300 text-[11px] font-bold px-3 py-1 rounded-full shrink-0">
                    {bs.stageLabelBn || "সক্রিয়"}
                  </span>
                </div>

                <div>
                  <p className="text-[10px] font-semibold text-white/60 uppercase tracking-wider">
                    Current Subscription
                  </p>
                  <h3 className="text-3xl font-extrabold bg-clip-text text-transparent bg-gradient-to-r from-amber-200 via-[#EAB33C] to-amber-400 mt-1">
                    {ent.planName || "Basic"}
                  </h3>
                </div>

                <div className="flex items-end justify-between border-t border-white/10 pt-4">
                  <div>
                    <p className="text-[10px] font-semibold text-white/50 uppercase">
                      Billing Cycle
                    </p>
                    <p className="text-lg font-bold text-white mt-0.5">
                      ৳ {toBnNumber(Number(ent.price ?? 0).toLocaleString("en-US"))}{" "}
                      <span className="text-xs font-normal text-white/70">
                        / {madrasa.cycleLabelBn || "মাস"}
                      </span>
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-semibold text-white/50 uppercase">
                      Next Due Date
                    </p>
                    <p className="text-xs font-semibold text-[#EAB33C] mt-0.5">
                      {madrasa.nextBillingDateBn || "নির্ধারিত নয়"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="bg-[#f4f8f6] rounded-xl border border-[#1C7D5A]/15 p-4 space-y-1.5 text-xs text-slate-700">
                <p className="font-extrabold text-[#123628] mb-1">ক্যালেন্ডার বিলিং নিয়মাবলি:</p>
                <p>• {policy.paymentWindowBn}</p>
                <p>• {policy.warningWindowBn}</p>
                <p>• {policy.lockWindowBn}</p>
                <p className="text-[11px] text-[#1C7D5A] font-semibold pt-1">
                  {policy.firstMonthNoteBn}
                </p>
              </div>

              <div className="space-y-2 pt-1">
                <p className="text-xs font-bold text-slate-700">প্ল্যানে অন্তর্ভুক্ত সুবিধাসমূহ</p>
                {includedFeatures.map((feat) => (
                  <div
                    key={feat}
                    className="flex items-center gap-2 text-xs text-slate-600 bg-slate-50 px-3 py-2 rounded-xl border border-slate-100"
                  >
                    <CheckCircle2 className="w-4 h-4 text-[#1C7D5A] shrink-0" />
                    <span>{feat}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="xl:col-span-7 space-y-5">
            {/* Capacity Usage Card */}
            <div className="bg-white rounded-2xl border border-slate-100 p-5 sm:p-6 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center">
                    <Activity className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">
                      ব্যবহারের সীমা (Capacity Usage)
                    </h3>
                    <p className="text-xs text-slate-500">
                      বর্তমান প্যাকেজে অনুমোদিত সীমা ও ব্যবহৃত সংখ্যা
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab("plans")}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] bg-[#e8f5f0] hover:bg-[#d8ede4] text-[#1C7D5A] text-xs font-bold cursor-pointer"
                >
                  সীমা বাড়ান
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="space-y-4">
                {capacityRows.map((row) => {
                  const RowIcon = ICON_BY_KEY[row.key] || Users;
                  return (
                    <div
                      key={row.key}
                      className="space-y-2 p-4 rounded-xl bg-slate-50/70 border border-slate-100"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                        <span className="font-bold text-slate-700 flex items-center gap-1.5">
                          <RowIcon className="w-4 h-4 text-[#1C7D5A]" />
                          {row.label}
                          {Number(row.addon) > 0 && !row.unlimited && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-[#1C7D5A] text-[10px] font-bold">
                              +{toBnNumber(row.addon)} Add-on
                            </span>
                          )}
                        </span>
                        <span className="font-extrabold text-slate-900">
                          {toBnNumber(row.current)} /{" "}
                          {row.unlimited ? "আনলিমিটেড" : toBnNumber(row.limit)}
                        </span>
                      </div>
                      <div className="w-full bg-slate-200/70 h-2.5 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-700 ${
                            row.unlimited
                              ? "bg-emerald-500 w-full opacity-35"
                              : row.pct >= 90
                                ? "bg-gradient-to-r from-amber-500 to-rose-500"
                                : "bg-gradient-to-r from-[#1C7D5A] to-emerald-400"
                          }`}
                          style={row.unlimited ? undefined : { width: `${row.pct}%` }}
                        />
                      </div>
                      <div className="flex items-center justify-between text-[11px] font-medium text-slate-500">
                        <span>
                          {row.unlimited ? "সীমাহীন" : `ব্যবহৃত: ${toBnNumber(row.pct)}%`}
                        </span>
                        <span>অবশিষ্ট: {row.remainingLabel}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Quick Upgrade CTA Card */}
            <div className="bg-gradient-to-br from-[#123628] to-[#0b2219] rounded-2xl p-6 text-white shadow-sm border border-[#1C7D5A]/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <h3 className="text-base font-extrabold flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#F2B83B]" />
                  বেশি শিক্ষার্থী বা শিক্ষক যুক্ত করতে চান?
                </h3>
                <p className="text-xs text-white/75">
                  আমাদের সব প্ল্যান তুলনা করে এক ক্লিকে আপগ্রেড রিকোয়েস্ট পাঠান অথবা অতিরিক্ত অ্যাড-অন যোগ করুন।
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab("plans")}
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-sm font-extrabold shrink-0 cursor-pointer"
              >
                প্ল্যানসমূহ দেখুন
                <ArrowUpRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------- TAB 2: PLANS & UPGRADE ---------- */}
      {activeTab === "plans" && (
        <div className="space-y-6">
          {/* Billing Cycle Toggle */}
          <div className="bg-white rounded-2xl border border-slate-100 p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-lg font-extrabold text-slate-900">
                আপনার মাদ্রাসার জন্য সেরা প্ল্যান বেছে নিন
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
                মাসিক বা বার্ষিক বিলিং নির্বাচন করুন এবং সরাসরি পেমেন্ট তথ্যসহ আপগ্রেড আবেদন পাঠান
              </p>
            </div>

            <div className="inline-flex items-center p-1 rounded-full bg-[#f1f4f2] border border-slate-200/70 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setBillingCycle("monthly")}
                className={`px-4 py-2 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                  billingCycle === "monthly"
                    ? "bg-white text-[#123628] shadow-xs"
                    : "text-slate-600"
                }`}
              >
                মাসিক
              </button>
              <button
                type="button"
                onClick={() => setBillingCycle("yearly")}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-extrabold transition-all cursor-pointer ${
                  billingCycle === "yearly"
                    ? "bg-[#1C7D5A] text-white shadow-xs"
                    : "text-slate-600"
                }`}
              >
                বার্ষিক
                {maxSavingsPct > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                      billingCycle === "yearly"
                        ? "bg-[#F2B83B] text-[#123628]"
                        : "bg-emerald-100 text-[#1C7D5A]"
                    }`}
                  >
                    {toBnNumber(maxSavingsPct)}% সাশ্রয়
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Plan Cards Grid */}
          {plans.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {plans.map((plan, idx) => {
                const PlanIcon = getPlanIcon(plan.icon, idx);
                const current = isCurrentPlan(plan);
                const pending = hasPendingPlanRequest(plan.id || plan._id);
                const price =
                  billingCycle === "yearly"
                    ? Number(plan.priceYearly || 0)
                    : Number(plan.priceMonthly || 0);
                const savings = calcSavingsPct(plan);
                const isUpgrade = price > Number(ent.price || 0);

                return (
                  <div
                    key={plan.id || plan._id}
                    className={`relative flex flex-col justify-between rounded-2xl p-6 transition-all border ${
                      plan.isPopular
                        ? "bg-gradient-to-br from-[#0e3f2d] via-[#123628] to-[#0b2219] text-white border-[#F2B83B]/50 shadow-[0_14px_30px_-14px_rgba(18,54,40,0.5)]"
                        : "bg-white text-slate-900 border-slate-200/80 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] hover:border-[#1C7D5A]/40"
                    }`}
                  >
                    {plan.isPopular && (
                      <span className="absolute -top-3 left-1/2 -translate-x-1/2 px-3.5 py-1 rounded-full bg-[#F2B83B] text-[#123628] text-[11px] font-black shadow-sm whitespace-nowrap">
                        {plan.badgeText || "সবচেয়ে জনপ্রিয়"}
                      </span>
                    )}

                    <div className="space-y-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                              plan.isPopular
                                ? "bg-white/12 text-[#F2B83B]"
                                : "bg-[#e8f5f0] text-[#1C7D5A]"
                            }`}
                          >
                            <PlanIcon className="w-5 h-5" />
                          </div>
                          <div>
                            <h3 className="text-lg font-extrabold leading-tight">
                              {plan.name}
                            </h3>
                            <p
                              className={`text-xs mt-0.5 ${
                                plan.isPopular ? "text-white/75" : "text-slate-500"
                              }`}
                            >
                              {plan.description || "প্রতিষ্ঠানের জন্য উপযোগী প্যাকেজ"}
                            </p>
                          </div>
                        </div>

                        {current && (
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0 ${
                              plan.isPopular
                                ? "bg-emerald-400/20 text-emerald-200 border border-emerald-400/30"
                                : "bg-[#e8f5f0] text-[#1C7D5A]"
                            }`}
                          >
                            বর্তমান
                          </span>
                        )}
                      </div>

                      <div className="pt-2 border-t border-current/10">
                        <div className="flex items-baseline gap-1.5">
                          <span className="text-3xl font-black">
                            ৳ {toBnNumber(price.toLocaleString("en-US"))}
                          </span>
                          <span
                            className={`text-xs font-semibold ${
                              plan.isPopular ? "text-white/70" : "text-slate-500"
                            }`}
                          >
                            / {billingCycle === "yearly" ? "বছর" : "মাস"}
                          </span>
                        </div>
                        {billingCycle === "yearly" && savings > 0 && (
                          <p
                            className={`text-[11px] font-bold mt-1 ${
                              plan.isPopular ? "text-[#F2B83B]" : "text-[#1C7D5A]"
                            }`}
                          >
                            মাসিকের তুলনায় {toBnNumber(savings)}% কম!
                          </p>
                        )}
                      </div>

                      {/* Core Quotas */}
                      <div
                        className={`grid grid-cols-3 gap-2 p-3 rounded-xl text-center ${
                          plan.isPopular
                            ? "bg-white/10"
                            : "bg-[#f4f8f6] border border-slate-100"
                        }`}
                      >
                        <div>
                          <p className="text-sm font-black">
                            {Number(plan.studentLimit) === -1
                              ? "∞"
                              : toBnNumber(plan.studentLimit)}
                          </p>
                          <p
                            className={`text-[10px] font-semibold ${
                              plan.isPopular ? "text-white/70" : "text-slate-500"
                            }`}
                          >
                            শিক্ষার্থী
                          </p>
                        </div>
                        <div>
                          <p className="text-sm font-black">
                            {Number(plan.teacherLimit) === -1
                              ? "∞"
                              : toBnNumber(plan.teacherLimit)}
                          </p>
                          <p
                            className={`text-[10px] font-semibold ${
                              plan.isPopular ? "text-white/70" : "text-slate-500"
                            }`}
                          >
                            শিক্ষক
                          </p>
                        </div>
                        <div>
                          <p className="text-sm font-black">
                            {Number(plan.staffLimit) === -1
                              ? "∞"
                              : toBnNumber(plan.staffLimit)}
                          </p>
                          <p
                            className={`text-[10px] font-semibold ${
                              plan.isPopular ? "text-white/70" : "text-slate-500"
                            }`}
                          >
                            স্টাফ
                          </p>
                        </div>
                      </div>

                      {/* Features */}
                      <ul className="space-y-2 pt-1">
                        {(plan.features || []).map((feat, fIdx) => (
                          <li key={fIdx} className="flex items-start gap-2 text-xs">
                            <Check
                              className={`w-4 h-4 shrink-0 mt-0.5 ${
                                plan.isPopular ? "text-[#F2B83B]" : "text-[#1C7D5A]"
                              }`}
                            />
                            <span className={plan.isPopular ? "text-white/90" : "text-slate-700"}>
                              {feat}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="pt-6">
                      {pending ? (
                        <button
                          type="button"
                          onClick={() => setActiveTab("requests")}
                          className="w-full py-2.5 px-4 rounded-[8px] bg-amber-500/20 border border-amber-400/50 text-amber-800 dark:text-amber-200 text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Clock className="w-4 h-4" />
                          অনুরোধ প্রক্রিয়াধীন
                        </button>
                      ) : current && madrasa.billingCycle === billingCycle ? (
                        <button
                          type="button"
                          disabled
                          className={`w-full py-2.5 px-4 rounded-[8px] text-sm font-bold flex items-center justify-center gap-2 cursor-not-allowed ${
                            plan.isPopular
                              ? "bg-white/15 text-white/75"
                              : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          সক্রিয় বর্তমান প্ল্যান
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openPlanUpgradeModal(plan)}
                          className={`w-full py-2.5 px-4 rounded-[8px] text-sm font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                            plan.isPopular
                              ? "bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] shadow-sm"
                              : "bg-[#1C7D5A] hover:bg-[#16674a] text-white"
                          }`}
                        >
                          <Sparkles className="w-4 h-4" />
                          {current
                            ? billingCycle === "yearly"
                              ? "বার্ষিকে পরিবর্তন করুন"
                              : "মাসিকে পরিবর্তন করুন"
                            : isUpgrade
                              ? "আপগ্রেড রিকোয়েস্ট দিন"
                              : "এই প্ল্যান নির্বাচন করুন"}
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-100 p-10 text-center text-sm text-slate-500">
              বর্তমানে কোনো সক্রিয় প্ল্যান পাওয়া যায়নি।
            </div>
          )}

          {/* Plan Comparison Table */}
          {plans.length > 1 && (
            <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex items-center gap-2">
                <Layers className="w-4 h-4 text-[#1C7D5A]" />
                <h3 className="text-sm font-extrabold text-slate-900">
                  প্ল্যান তুলনা ছক (Comparison)
                </h3>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="bg-[#f4f8f6] text-slate-600 font-extrabold">
                    <tr>
                      <th className="py-3.5 px-5">সুবিধা / সীমা</th>
                      {plans.map((p) => (
                        <th key={p.id || p._id} className="py-3.5 px-4 text-center whitespace-nowrap">
                          {p.name}
                          {isCurrentPlan(p) && (
                            <span className="ml-1.5 px-2 py-0.5 rounded-full bg-[#e8f5f0] text-[#1C7D5A] text-[10px]">
                              বর্তমান
                            </span>
                          )}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr>
                      <td className="py-3 px-5 font-bold text-slate-700">মাসিক ফি</td>
                      {plans.map((p) => (
                        <td key={p.id} className="py-3 px-4 text-center font-bold text-slate-900">
                          ৳ {toBnNumber(Number(p.priceMonthly || 0).toLocaleString("en-US"))}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 px-5 font-bold text-slate-700">বার্ষিক ফি</td>
                      {plans.map((p) => (
                        <td key={p.id} className="py-3 px-4 text-center font-bold text-[#1C7D5A]">
                          ৳ {toBnNumber(Number(p.priceYearly || 0).toLocaleString("en-US"))}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 px-5 font-bold text-slate-700">শিক্ষার্থী সীমা</td>
                      {plans.map((p) => (
                        <td key={p.id} className="py-3 px-4 text-center text-slate-700">
                          {formatLimitBn(p.studentLimit, "জন")}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 px-5 font-bold text-slate-700">শিক্ষক সীমা</td>
                      {plans.map((p) => (
                        <td key={p.id} className="py-3 px-4 text-center text-slate-700">
                          {formatLimitBn(p.teacherLimit, "জন")}
                        </td>
                      ))}
                    </tr>
                    <tr>
                      <td className="py-3 px-5 font-bold text-slate-700">স্টাফ সীমা</td>
                      {plans.map((p) => (
                        <td key={p.id} className="py-3 px-4 text-center text-slate-700">
                          {formatLimitBn(p.staffLimit, "জন")}
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Optional Add-ons Section */}
          {addons.length > 0 && (
            <div className="bg-white rounded-2xl border border-slate-100 p-5 sm:p-6 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#fef6e4] text-[#d97706] flex items-center justify-center">
                    <Package className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base font-extrabold text-slate-900">
                      অতিরিক্ত অ্যাড-অন সার্ভিস
                    </h3>
                    <p className="text-xs text-slate-500">
                      প্ল্যান পরিবর্তন না করেই অতিরিক্ত শিক্ষার্থী, শিক্ষক বা স্টাফ কোটা যুক্ত করুন
                    </p>
                  </div>
                </div>
                {selectedAddonsList.length > 0 && (
                  <button
                    type="button"
                    onClick={openAddonModal}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs sm:text-sm font-extrabold cursor-pointer"
                  >
                    <CreditCard className="w-4 h-4" />
                    অ্যাড-অন অর্ডার করুন ({toBnNumber(selectedAddonsList.length)}টি)
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {addons.map((addon) => {
                  const qty = addonQtyMap[addon.id] || 0;
                  const unitPrice =
                    billingCycle === "yearly" ? addon.priceYearly : addon.priceMonthly;
                  return (
                    <div
                      key={addon.id}
                      className={`p-4 rounded-xl border transition-all flex flex-col justify-between gap-3 ${
                        qty > 0
                          ? "bg-[#f4f8f6] border-[#1C7D5A]/45"
                          : "bg-slate-50/70 border-slate-200/80"
                      }`}
                    >
                      <div>
                        <h4 className="text-sm font-extrabold text-slate-900">
                          {addon.name}
                        </h4>
                        {addon.description && (
                          <p className="text-xs text-slate-500 mt-1">{addon.description}</p>
                        )}
                        <div className="flex flex-wrap gap-1.5 mt-2">
                          {addon.studentQuota > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-white text-[#1C7D5A] text-[10px] font-bold border border-[#1C7D5A]/15">
                              +{toBnNumber(addon.studentQuota)} শিক্ষার্থী
                            </span>
                          )}
                          {addon.teacherQuota > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-white text-[#1C7D5A] text-[10px] font-bold border border-[#1C7D5A]/15">
                              +{toBnNumber(addon.teacherQuota)} শিক্ষক
                            </span>
                          )}
                          {addon.staffQuota > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-white text-[#1C7D5A] text-[10px] font-bold border border-[#1C7D5A]/15">
                              +{toBnNumber(addon.staffQuota)} স্টাফ
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-200/70">
                        <span className="text-sm font-black text-[#123628]">
                          ৳ {toBnNumber(unitPrice.toLocaleString("en-US"))}{" "}
                          <span className="text-[11px] font-medium text-slate-500">
                            / {billingCycle === "yearly" ? "বছর" : "মাস"}
                          </span>
                        </span>
                        <div className="inline-flex items-center gap-2 bg-white border border-slate-200 rounded-[8px] p-1">
                          <button
                            type="button"
                            onClick={() => adjustAddonQty(addon.id, -1)}
                            disabled={qty === 0}
                            className="p-1 rounded hover:bg-slate-100 disabled:opacity-35 cursor-pointer"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="text-xs font-extrabold w-5 text-center">
                            {toBnNumber(qty)}
                          </span>
                          <button
                            type="button"
                            onClick={() => adjustAddonQty(addon.id, 1)}
                            className="p-1 rounded hover:bg-slate-100 cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ---------- TAB 3: INVOICES & BILLING ---------- */}
      {activeTab === "invoices" && (
        <div className="space-y-5">
          {openInvoice && (
            <div className="bg-gradient-to-br from-rose-50 via-white to-amber-50 rounded-2xl border border-rose-200/80 p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
              <div className="space-y-1">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[11px] font-bold">
                  <AlertTriangle className="w-3.5 h-3.5" />
                  পরিশোধযোগ্য বকেয়া বিল
                </span>
                <h3 className="text-lg font-extrabold text-slate-900">
                  ইনভয়েস #{openInvoice.invoice_no} — {openInvoice.period_label}
                </h3>
                <p className="text-xs text-slate-600">
                  প্ল্যান: <strong>{openInvoice.plan_name}</strong> • শেষ তারিখ:{" "}
                  <strong>{openInvoice.grace_extended_until || openInvoice.due_date}</strong>
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <div className="text-left sm:text-right">
                  <p className="text-[11px] font-semibold text-slate-500">বকেয়া পরিমাণ</p>
                  <p className="text-2xl font-black text-rose-600">
                    ৳{" "}
                    {toBnNumber(
                      Math.max(
                        0,
                        Number(openInvoice.total_amount || 0) -
                          Number(openInvoice.paid_amount || 0)
                      ).toLocaleString("en-US")
                    )}
                  </p>
                </div>
                {hasPendingInvoiceRequest(openInvoice.id) ? (
                  <button
                    type="button"
                    onClick={() => setActiveTab("requests")}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[8px] bg-amber-100 text-amber-800 text-xs font-extrabold cursor-pointer"
                  >
                    <Clock className="w-4 h-4" />
                    পেমেন্ট যাচাই চলছে
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => openInvoicePayModal(openInvoice)}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-sm font-extrabold cursor-pointer"
                  >
                    <CreditCard className="w-4 h-4" />
                    এখনই পরিশোধ রিকোয়েস্ট দিন
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <FileText className="w-4 h-4 text-[#1C7D5A]" />
                <h3 className="text-sm font-extrabold text-slate-900">
                  সকল বিল ও ইনভয়েস ইতিহাস
                </h3>
              </div>
              <span className="text-xs font-semibold text-slate-400">
                মোট: {toBnNumber(pagination.total || invoices.length)}টি
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm">
                <thead className="bg-[#f4f8f6] text-slate-600 font-extrabold">
                  <tr>
                    <th className="py-3 px-4">ইনভয়েস নং</th>
                    <th className="py-3 px-4">সময়কাল</th>
                    <th className="py-3 px-4">প্ল্যান</th>
                    <th className="py-3 px-4">শেষ তারিখ</th>
                    <th className="py-3 px-4">টাকা</th>
                    <th className="py-3 px-4">অবস্থা</th>
                    <th className="py-3 px-4 text-right">অ্যাকশন</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {invoices.map((inv) => {
                    const badge = INVOICE_BADGE[inv.status] || INVOICE_BADGE.unpaid;
                    const canPay = ["unpaid", "overdue"].includes(inv.status);
                    const pendingPay = hasPendingInvoiceRequest(inv.id);
                    return (
                      <tr key={inv.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="py-3 px-4 font-mono font-bold text-slate-800 whitespace-nowrap">
                          {inv.invoice_no}
                        </td>
                        <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                          {inv.period_label}
                        </td>
                        <td className="py-3 px-4 text-slate-600">{inv.plan_name}</td>
                        <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                          {inv.grace_extended_until || inv.due_date}
                        </td>
                        <td className="py-3 px-4 font-extrabold text-slate-900 whitespace-nowrap">
                          ৳ {toBnNumber(Number(inv.total_amount || 0).toLocaleString("en-US"))}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badge.cls}`}
                          >
                            {badge.label}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          {canPay ? (
                            pendingPay ? (
                              <span className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700">
                                <Clock className="w-3.5 h-3.5" />
                                যাচাই চলছে
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => openInvoicePayModal(inv)}
                                className="px-3 py-1.5 rounded-[6px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-bold cursor-pointer"
                              >
                                পরিশোধ করুন
                              </button>
                            )
                          ) : (
                            <span className="text-xs text-slate-400">
                              {formatLimitLabel(inv.payment_method || "—")}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {invoices.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-10 text-center text-slate-400">
                        এখনও কোনো ইনভয়েস তৈরি হয়নি।
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <PaginationBar
              pagination={pagination}
              onPageChange={(p) => fetchSubscription(p)}
              loading={loading}
            />
          </div>
        </div>
      )}

      {/* ---------- TAB 4: REQUEST HISTORY ---------- */}
      {activeTab === "requests" && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <History className="w-4 h-4 text-[#1C7D5A]" />
              <h3 className="text-sm font-extrabold text-slate-900">
                আপগ্রেড ও পেমেন্ট রিকোয়েস্ট ইতিহাস
              </h3>
            </div>
            <span className="text-xs font-semibold text-slate-400">
              মোট: {toBnNumber(upgradeRequests.length)}টি
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-[#f4f8f6] text-slate-600 font-extrabold">
                <tr>
                  <th className="py-3 px-4">রিকোয়েস্ট নং</th>
                  <th className="py-3 px-4">ধরন</th>
                  <th className="py-3 px-4">বিবরণ</th>
                  <th className="py-3 px-4">টাকা</th>
                  <th className="py-3 px-4">পেমেন্ট তথ্য</th>
                  <th className="py-3 px-4">তারিখ</th>
                  <th className="py-3 px-4">অবস্থা</th>
                  <th className="py-3 px-4 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {upgradeRequests.map((req) => {
                  const st = REQUEST_STATUS_BADGE[req.status] || REQUEST_STATUS_BADGE.pending;
                  return (
                    <tr key={req.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-4 font-mono font-bold text-slate-800 whitespace-nowrap">
                        {req.request_no}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span className="px-2 py-0.5 rounded-full bg-[#e8f5f0] text-[#1C7D5A] text-[11px] font-bold">
                          {REQUEST_TYPE_LABEL[req.request_type] || req.request_type}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        {req.request_type === "invoice_payment" ? (
                          <span>ইনভয়েস #{req.invoice_no || req.invoice_id}</span>
                        ) : req.request_type === "addon" ? (
                          <span>
                            {(req.addons || []).map((a) => `${a.name} ×${toBnNumber(a.quantity)}`).join(", ") || "অ্যাড-অন"}
                          </span>
                        ) : (
                          <span>
                            {req.current_plan_name ? `${req.current_plan_name} → ` : ""}
                            <strong>{req.target_plan_name}</strong> (
                            {req.billing_cycle === "yearly" ? "বার্ষিক" : "মাসিক"})
                          </span>
                        )}
                        {req.admin_note && (
                          <p className="text-[11px] text-rose-600 mt-0.5">
                            মন্তব্য: {req.admin_note}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 font-extrabold text-slate-900 whitespace-nowrap">
                        ৳ {toBnNumber(Number(req.amount || 0).toLocaleString("en-US"))}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-600">
                        <p className="font-bold text-slate-800">
                          {METHOD_LABEL[req.payment_method] || req.payment_method}
                        </p>
                        {req.transaction_ref && (
                          <p className="font-mono text-[11px]">Trx: {req.transaction_ref}</p>
                        )}
                        {req.sender_number && (
                          <p className="text-[11px] text-slate-400">{req.sender_number}</p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-xs text-slate-500 whitespace-nowrap">
                        {req.created_at_bn || "—"}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${st.cls}`}
                        >
                          {st.label}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        {req.status === "pending" ? (
                          <button
                            type="button"
                            onClick={() => handleCancelRequest(req.id)}
                            disabled={cancellingId === req.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[6px] bg-rose-50 hover:bg-rose-100 text-rose-700 text-xs font-bold cursor-pointer disabled:opacity-60"
                          >
                            {cancellingId === req.id ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <XCircle className="w-3.5 h-3.5" />
                            )}
                            বাতিল
                          </button>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
                {upgradeRequests.length === 0 && (
                  <tr>
                    <td colSpan={8} className="py-12 text-center space-y-2">
                      <p className="text-sm font-medium text-slate-400">
                        এখনও কোনো আপগ্রেড বা পেমেন্ট আবেদন জমা দেওয়া হয়নি।
                      </p>
                      <button
                        type="button"
                        onClick={() => setActiveTab("plans")}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] bg-[#e8f5f0] hover:bg-[#d8ede4] text-[#1C7D5A] text-xs font-bold cursor-pointer"
                      >
                        প্ল্যানসমূহ দেখুন
                        <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Dynamic Upgrade / Payment Request Modal */}
      <UpgradePaymentModal
        open={modalState.open}
        onClose={() => setModalState((prev) => ({ ...prev, open: false }))}
        mode={modalState.mode}
        targetPlan={modalState.targetPlan}
        invoice={modalState.invoice}
        selectedAddons={modalState.selectedAddons}
        billingCycle={billingCycle}
        paymentChannels={paymentChannels}
        onSuccess={() => {
          setAddonQtyMap({});
          setActiveTab("requests");
          fetchSubscription(pagination.page, true);
        }}
      />
    </div>
  );
};

export default SubscriptionPage;
