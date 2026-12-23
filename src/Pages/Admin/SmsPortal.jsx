import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  MessageSquare,
  Send,
  Wallet,
  History,
  Settings,
  RefreshCw,
  CheckCircle2,
  Clock,
  Activity,
  FlaskConical,
} from "lucide-react";
import { toast } from "react-hot-toast";
import smsService from "../../services/smsService";
import { toBnNumber } from "../../utils/admissionHelpers";
import SmsComposeTab from "./Sms/SmsComposeTab";
import SmsWalletTab from "./Sms/SmsWalletTab";
import SmsLogsTab from "./Sms/SmsLogsTab";

const EMPTY_OVERVIEW = {
  balance: 0,
  rates: { single: 0.45, bulk: 0.35, masking: 0.55 },
  gatewayConfigured: false,
  stats: {
    totalLogs: 0,
    totalParts: 0,
    totalCost: 0,
    totalSent: 0,
    totalFailed: 0,
    todaySent: 0,
    todayCost: 0,
    attendanceCount: 0,
    broadcastCount: 0,
    pendingRecharges: 0,
    pendingAmount: 0,
    approvedRechargeTotal: 0,
    totalRechargeRequests: 0,
  },
  counts: {
    students: 0,
    parents: 0,
    teachers: 0,
    staff: 0,
    classes: 0,
  },
};

const TABS = [
  { id: "send", label: "এসএমএস পাঠান", icon: Send },
  { id: "recharge", label: "ওয়ালেট ও রিচার্জ", icon: Wallet },
  { id: "logs", label: "এসএমএস লগ", icon: History },
];

const SmsPortal = () => {
  const [activeTab, setActiveTab] = useState("send");
  const [overview, setOverview] = useState(EMPTY_OVERVIEW);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [logsRefreshSignal, setLogsRefreshSignal] = useState(0);

  const loadOverview = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      const res = await smsService.getOverview();
      if (res?.success && res.data) {
        setOverview(res.data);
      }
    } catch {
      toast.error("এসএমএস তথ্য লোড করা যায়নি");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadOverview(false);
  }, [loadOverview]);

  const handleSentSuccess = () => {
    loadOverview(true);
    setLogsRefreshSignal((n) => n + 1);
  };

  const pendingCount = overview?.stats?.pendingRecharges || 0;

  const kpiCards = [
    {
      label: "বর্তমান ব্যালেন্স",
      value: `৳ ${Number(overview?.balance || 0).toFixed(2)}`,
      sub: `Bulk রেট ৳ ${Number(overview?.rates?.bulk || 0).toFixed(2)} / পার্ট`,
      icon: Wallet,
      iconBg: "#e7f8ef",
      iconColor: "#16a34a",
      action: () => setActiveTab("recharge"),
    },
    {
      label: "আজকের প্রেরিত এসএমএস",
      value: toBnNumber(overview?.stats?.todaySent || 0),
      sub: `খরচ ৳ ${Number(overview?.stats?.todayCost || 0).toFixed(2)}`,
      icon: Activity,
      iconBg: "#eaf4f0",
      iconColor: "#1C7D5A",
    },
    {
      label: "মোট সফল এসএমএস",
      value: toBnNumber(overview?.stats?.totalSent || 0),
      sub: `ব্যর্থ: ${toBnNumber(overview?.stats?.totalFailed || 0)} টি`,
      icon: CheckCircle2,
      iconBg: "#e7f8ef",
      iconColor: "#16a34a",
      action: () => setActiveTab("logs"),
    },
    {
      label: "অপেক্ষমান রিচার্জ",
      value: toBnNumber(pendingCount),
      sub: `৳ ${Number(overview?.stats?.pendingAmount || 0).toFixed(2)} অনুমোদনের অপেক্ষায়`,
      icon: Clock,
      iconBg: "#fef6e4",
      iconColor: "#d97706",
      action: () => setActiveTab("recharge"),
    },
  ];

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      {/* Hero Banner (madrasa-theme) */}
      <div className="relative rounded-2xl bg-gradient-to-br from-[#0e3f2d] via-[#176448] to-[#3a8d6b] px-6 py-7 sm:px-8 sm:py-8 shadow-[0_14px_30px_-14px_rgba(18,54,40,0.42)] overflow-hidden">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <div className="absolute -top-20 -right-14 w-64 h-64 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-24 left-1/3 w-72 h-72 rounded-full bg-[#F2B83B]/15 blur-3xl" />
        </div>

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/15 text-[11px] font-bold text-white/95 backdrop-blur-xs">
                <MessageSquare className="w-3.5 h-3.5 text-[#F2B83B]" />
                এসএমএস ম্যানেজমেন্ট পোর্টাল
              </span>
              {!loading && !overview.gatewayConfigured && (
                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F2B83B]/20 border border-[#F2B83B]/40 text-[11px] font-bold text-[#fef3c7]">
                  <FlaskConical className="w-3 h-3" />
                  সিমুলেশন মোড
                </span>
              )}
            </div>

            <h1 className="text-2xl sm:text-[32px] font-extrabold text-white tracking-tight leading-tight">
              এসএমএস
            </h1>
            <p className="text-sm font-medium text-white/80 max-w-2xl">
              শিক্ষার্থী, অভিভাবক, শিক্ষক ও শ্রেণিভিত্তিক দ্রুত এসএমএস পাঠান, ওয়ালেট রিচার্জ করুন এবং ডেলিভারি লগ পর্যবেক্ষণ করুন।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                loadOverview(true);
                setLogsRefreshSignal((n) => n + 1);
              }}
              className="h-10 px-4 bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-bold rounded-[8px] backdrop-blur-xs inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
              রিফ্রেশ
            </button>
            <Link
              to="/admin/settings/sms"
              className="h-10 px-4 bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-bold rounded-[8px] backdrop-blur-xs inline-flex items-center gap-2 transition-colors"
            >
              <Settings className="w-4 h-4" />
              অটো-এসএমএস সেটআপ
            </Link>
            <button
              type="button"
              onClick={() => setActiveTab("recharge")}
              className="h-10 px-4 bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-sm font-extrabold rounded-[8px] shadow-sm inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Wallet className="w-4 h-4" />
              রিচার্জ করুন
            </button>
          </div>
        </div>
      </div>

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              onClick={card.action}
              className={`bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] p-4 sm:p-5 flex flex-col justify-between gap-3 transition-all ${
                card.action
                  ? "cursor-pointer hover:border-[#1C7D5A]/40 hover:shadow-[0_12px_26px_-14px_rgba(28,125,90,0.28)]"
                  : ""
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-bold text-slate-500 leading-snug">{card.label}</p>
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: card.iconBg, color: card.iconColor }}
                >
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div>
                <p className="text-2xl sm:text-[28px] font-black text-slate-900 tracking-tight leading-none">
                  {loading ? "—" : card.value}
                </p>
                <p className="text-[11px] font-semibold text-slate-400 mt-1.5">{card.sub}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Segmented Tab Switcher */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="inline-flex p-1 rounded-full bg-[#f1f4f2] border border-slate-200/70">
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2 rounded-full text-xs sm:text-sm font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
                  active
                    ? "bg-white text-[#123628] shadow-xs"
                    : "text-slate-600 hover:text-[#123628]"
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${active ? "text-[#1C7D5A]" : ""}`} />
                {tab.label}
                {tab.id === "recharge" && pendingCount > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-black bg-[#F2B83B] text-[#123628] leading-none">
                    {toBnNumber(pendingCount)}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <p className="text-xs font-semibold text-slate-400">
          মোট খরচ: <strong className="text-slate-700">৳ {Number(overview?.stats?.totalCost || 0).toFixed(2)}</strong>
          {" • "}অটো-হাজিরা: <strong className="text-slate-700">{toBnNumber(overview?.stats?.attendanceCount || 0)}</strong>
        </p>
      </div>

      {/* Tab Content */}
      {activeTab === "send" && (
        <SmsComposeTab
          overview={overview}
          onSentSuccess={handleSentSuccess}
          onGoRecharge={() => setActiveTab("recharge")}
        />
      )}
      {activeTab === "recharge" && (
        <SmsWalletTab
          overview={overview}
          onRechargeCreated={() => loadOverview(true)}
        />
      )}
      {activeTab === "logs" && <SmsLogsTab refreshSignal={logsRefreshSignal} />}
    </div>
  );
};

export default SmsPortal;
