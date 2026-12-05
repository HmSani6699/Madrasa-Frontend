import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Building2,
  Users,
  Wallet,
  MessageSquare,
  Plus,
  RefreshCw,
  CalendarDays,
  Sparkles,
  Package,
  CreditCard,
  Mail,
  Video,
  Layers,
  Settings,
  AlertCircle,
  AlertTriangle,
  Clock,
  ChevronRight,
  BarChart3,
  PieChart as PieChartIcon,
  ShieldCheck,
  TrendingUp,
  PhoneCall,
} from "lucide-react";
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import adminService from "../../services/adminService";
import { useAuth } from "../../context/AuthContext";
import RecentTenants from "../../components/RecentTenants";
import AddMadrasaModal from "../../components/AddMadrasaModal";
import ViewMadrasaModal from "../../components/ViewMadrasaModal";
import { SectionHeading, KpiCard } from "../../components/mohtamimDashboard/DashboardHelpers";
import { formatBDT, formatBnNumber, formatBnDate } from "../../components/mohtamimDashboard/formatters";

const QUICK_SHORTCUTS = [
  {
    label: "মাদ্রাসা তালিকা",
    hint: "সকল প্রতিষ্ঠান পরিচালনা",
    to: "/super-admin/madrasas",
    icon: Building2,
    iconWrap:
      "bg-[#e8f5f0] text-[#1C7D5A] group-hover:bg-[#1C7D5A] group-hover:text-white dark:bg-[#1C7D5A]/20 dark:text-[#6ee7b7]",
  },
  {
    label: "সাবস্ক্রিপশন প্ল্যান",
    hint: "প্যাকেজ ও মূল্য নির্ধারণ",
    to: "/super-admin/plans",
    icon: Package,
    iconWrap:
      "bg-[#fef8eb] text-[#c99327] group-hover:bg-[#EAB33C] group-hover:text-[#123628] dark:bg-[#EAB33C]/15 dark:text-[#EAB33C]",
  },
  {
    label: "বিলিং ও পেমেন্ট",
    hint: "নবায়ন ও মেয়াদ নিয়ন্ত্রণ",
    to: "/super-admin/billing",
    icon: CreditCard,
    iconWrap:
      "bg-[#e8f5f0] text-[#1C7D5A] group-hover:bg-[#1C7D5A] group-hover:text-white dark:bg-[#1C7D5A]/20 dark:text-[#6ee7b7]",
  },
  {
    label: "ডেমো আবেদন",
    hint: "নতুন লিড ও ফলোআপ",
    to: "/super-admin/demo-requests",
    icon: Sparkles,
    iconWrap:
      "bg-[#123628]/8 text-[#123628] group-hover:bg-[#123628] group-hover:text-[#EAB33C] dark:bg-[#1C7D5A]/25 dark:text-[#e8f5f0]",
  },
  {
    label: "এসএমএস ওয়ালেট",
    hint: "রিচার্জ ও রেট সেটআপ",
    to: "/super-admin/sms",
    icon: MessageSquare,
    iconWrap:
      "bg-[#fef8eb] text-[#c99327] group-hover:bg-[#EAB33C] group-hover:text-[#123628] dark:bg-[#EAB33C]/15 dark:text-[#EAB33C]",
  },
  {
    label: "যোগাযোগ বার্তা",
    hint: "গ্রাহক ইনবক্স",
    to: "/super-admin/contact-messages",
    icon: Mail,
    iconWrap:
      "bg-[#123628]/8 text-[#123628] group-hover:bg-[#123628] group-hover:text-[#EAB33C] dark:bg-[#1C7D5A]/25 dark:text-[#e8f5f0]",
  },
];

const PLAN_COLORS = ["#1C7D5A", "#EAB33C", "#123628", "#0EA5E9", "#8B5CF6"];

const RevenueTooltip = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="rounded-xl border border-[#1C7D5A]/25 bg-surface/95 backdrop-blur-md px-3.5 py-2.5 shadow-xl text-xs min-w-44">
      <p className="font-bold text-[#123628] dark:text-fg-main mb-1.5 pb-1 border-b border-border">
        {label} মাস
      </p>
      <div className="space-y-1">
        {payload.map((entry, idx) => {
          const isCount = entry.dataKey === "newMadrasas";
          return (
            <div key={idx} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-fg-muted font-medium">
                <span
                  className="w-2 h-2 rounded-full shrink-0"
                  style={{ backgroundColor: entry.color }}
                />
                {entry.name}
              </span>
              <span className="font-bold text-[#123628] dark:text-fg-main">
                {isCount ? `${formatBnNumber(entry.value)}টি` : formatBDT(entry.value)}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const PlanTooltip = ({ active, payload }) => {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0]?.payload;
  if (!item) return null;
  return (
    <div className="rounded-xl border border-[#1C7D5A]/25 bg-surface/95 backdrop-blur-md px-3 py-2 shadow-xl text-xs">
      <p className="font-bold text-[#123628] dark:text-fg-main">{item.name} প্ল্যান</p>
      <p className="text-fg-muted mt-0.5">
        মাদ্রাসা: <span className="font-bold text-fg-main">{formatBnNumber(item.count)}টি</span>
      </p>
      <p className="text-fg-muted">
        মাসিক MRR: <span className="font-bold text-[#1C7D5A] dark:text-[#6ee7b7]">{formatBDT(item.mrr)}</span>
      </p>
    </div>
  );
};

const SuperAdminDashboard = () => {
  const { user } = useAuth();
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());
  const [dashboardData, setDashboardData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [activeFeedTab, setActiveFeedTab] = useState("billing"); // "billing" | "demos" | "inbox"

  // Modals
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [selectedMadrasa, setSelectedMadrasa] = useState(null);
  const [isViewModalOpen, setIsViewModalOpen] = useState(false);

  const fetchDashboard = useCallback(
    async (isManual = false) => {
      try {
        if (isManual) setRefreshing(true);
        else setLoading(true);
        setErrorMsg("");

        const res = await adminService.getDashboard({ year: selectedYear });
        if (res?.success) {
          setDashboardData(res.data);
        } else {
          setErrorMsg(res?.message || "ড্যাশবোর্ডের তথ্য লোড করা যায়নি।");
        }
      } catch (err) {
        console.error("SuperAdmin dashboard fetch failed:", err);
        setErrorMsg(
          err?.response?.data?.message || "সার্ভার থেকে ড্যাশবোর্ড তথ্য আনতে সমস্যা হয়েছে।"
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedYear]
  );

  useEffect(() => {
    fetchDashboard(false);
  }, [fetchDashboard]);

  const kpis = dashboardData?.kpis || {};
  const inbox = dashboardData?.inbox || {};
  const charts = dashboardData?.charts || {};
  const recentMadrasas = dashboardData?.recentMadrasas || [];
  const billingWatchlist = dashboardData?.billingWatchlist || [];
  const recentActivity = dashboardData?.recentActivity || {};
  const platformContent = dashboardData?.platformContent || {};

  const monthlyAnalytics = charts.monthlyAnalytics || [];
  const yearlySummary = charts.yearlySummary || {};
  const planDistribution = charts.planDistribution || [];
  const availableYears = charts.availableYears?.length ? charts.availableYears : [selectedYear];

  const displayName = user?.name || user?.username || "সুপার অ্যাডমিন";
  const todayLabel = new Date().toLocaleDateString("bn-BD", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const formatAxisTick = (val) => {
    if (val >= 100000) return `${formatBnNumber((val / 100000).toFixed(1))}L`;
    if (val >= 1000) return `${formatBnNumber(Math.round(val / 1000))}k`;
    return formatBnNumber(val);
  };

  const totalPlanMadrasas = planDistribution.reduce((sum, p) => sum + Number(p.count || 0), 0);

  return (
    <div className="space-y-6 pb-10 animate-fade-in">
      {/* 1. Executive SaaS Hero Command Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#123628] via-[#164b37] to-[#1C7D5A] text-white p-5 sm:p-6 lg:p-7 shadow-lg shadow-[#123628]/15 border border-[#1C7D5A]/30">
        {/* Subtle Islamic Geometric Star Pattern */}
        <svg
          className="absolute inset-0 w-full h-full opacity-[0.06] pointer-events-none select-none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern
              id="super-admin-hero-stars"
              width="64"
              height="64"
              patternUnits="userSpaceOnUse"
            >
              <path
                d="M32 6 L38 22 L54 16 L48 32 L58 48 L42 42 L32 58 L22 42 L6 48 L16 32 L10 16 L26 22 Z"
                fill="none"
                stroke="#EAB33C"
                strokeWidth="1.1"
              />
              <circle cx="32" cy="32" r="4.5" fill="none" stroke="#ffffff" strokeWidth="0.8" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#super-admin-hero-stars)" />
        </svg>

        <div className="absolute -right-12 -top-12 w-60 h-60 rounded-full bg-[#EAB33C]/18 blur-3xl pointer-events-none" />
        <div className="absolute -left-12 -bottom-12 w-52 h-52 rounded-full bg-[#1C7D5A]/35 blur-3xl pointer-events-none" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          {/* Left Command Header */}
          <div className="lg:col-span-7 space-y-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/10 border border-[#EAB33C]/35 text-xs font-semibold text-[#fef8eb]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#EAB33C] shrink-0" />
              <span>মাদ্রাসা সেবা • কেন্দ্রীয় SaaS কমান্ড সেন্টার</span>
            </div>

            <div>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                স্বাগতম, {displayName}
              </h1>
              <p className="text-xs sm:text-sm text-[#e8f5f0]/85 mt-1">
                সকল নিবন্ধিত মাদ্রাসা, সাবস্ক্রিপশন রাজস্ব, এসএমএস ওয়ালেট এবং গ্রাহক আবেদনের তাৎক্ষণিক চিত্র।
              </p>
            </div>

            <div className="flex items-center gap-2 text-xs text-[#e8f5f0]/90">
              <CalendarDays className="w-4 h-4 text-[#EAB33C] shrink-0" />
              <span>{todayLabel}</span>
              <span className="text-white/40">•</span>
              <span className="inline-flex items-center gap-1.5 font-bold text-[#EAB33C]">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                {formatBnNumber(kpis.activeMadrasas ?? 0)}টি সক্রিয় মাদ্রাসা
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1.5">
              <button
                type="button"
                onClick={() => setIsAddModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#EAB33C] hover:bg-[#f2c256] text-[#123628] text-xs font-extrabold transition-all shadow-md active:scale-95 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                নতুন মাদ্রাসা যোগ করুন
              </button>

              <Link
                to="/super-admin/billing"
                className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-white text-[#123628] text-xs font-extrabold hover:bg-[#fef8eb] transition-colors shadow-xs"
              >
                বিলিং ও নবায়ন <ChevronRight className="w-3.5 h-3.5 text-[#1C7D5A]" />
              </Link>

              <button
                type="button"
                onClick={() => fetchDashboard(true)}
                disabled={refreshing}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-[#e8f5f0] transition-colors cursor-pointer disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 text-[#EAB33C] ${refreshing ? "animate-spin" : ""}`}
                />
                রিফ্রেশ
              </button>
            </div>
          </div>

          {/* Right Translucent Glass Operational Inbox */}
          <div className="lg:col-span-5 rounded-2xl bg-[#0d291e]/55 backdrop-blur-md border border-white/15 p-4 space-y-3 shadow-inner">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#fef8eb] flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#EAB33C] animate-pulse" />
                অপেক্ষমাণ অ্যাকশন ইনবক্স
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#EAB33C]/20 border border-[#EAB33C]/30 text-[10px] font-bold text-[#EAB33C]">
                লাইভ স্ট্যাটাস
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <Link
                to="/super-admin/demo-requests"
                className="rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 p-3 transition-colors group"
              >
                <p className="text-[11px] text-[#e8f5f0]/80 font-medium">অপেক্ষমাণ ডেমো</p>
                {loading ? (
                  <div className="h-6 w-12 bg-white/20 rounded animate-pulse mt-1" />
                ) : (
                  <div className="flex items-baseline justify-between mt-1">
                    <span className="text-xl font-extrabold text-white">
                      {formatBnNumber(inbox.pendingDemos ?? 0)}
                    </span>
                    <span className="text-[10px] text-[#EAB33C] group-hover:underline">
                      দেখুন →
                    </span>
                  </div>
                )}
              </Link>

              <Link
                to="/super-admin/contact-messages"
                className="rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 p-3 transition-colors group"
              >
                <p className="text-[11px] text-[#e8f5f0]/80 font-medium">অপঠিত বার্তা</p>
                {loading ? (
                  <div className="h-6 w-12 bg-white/20 rounded animate-pulse mt-1" />
                ) : (
                  <div className="flex items-baseline justify-between mt-1">
                    <span className="text-xl font-extrabold text-white">
                      {formatBnNumber(inbox.unreadMessages ?? 0)}
                    </span>
                    <span className="text-[10px] text-[#EAB33C] group-hover:underline">
                      দেখুন →
                    </span>
                  </div>
                )}
              </Link>

              <Link
                to="/super-admin/sms"
                className="rounded-xl bg-white/8 hover:bg-white/14 border border-white/10 p-3 transition-colors group"
              >
                <p className="text-[11px] text-[#e8f5f0]/80 font-medium">পেন্ডিং SMS রিচার্জ</p>
                {loading ? (
                  <div className="h-6 w-12 bg-white/20 rounded animate-pulse mt-1" />
                ) : (
                  <div className="flex items-baseline justify-between mt-1">
                    <span className="text-xl font-extrabold text-white">
                      {formatBnNumber(inbox.pendingSmsRecharges ?? 0)}
                    </span>
                    <span className="text-[10px] text-[#EAB33C] group-hover:underline">
                      অনুমোদন →
                    </span>
                  </div>
                )}
              </Link>

              <Link
                to="/super-admin/billing"
                className="rounded-xl bg-[#EAB33C]/12 hover:bg-[#EAB33C]/20 border border-[#EAB33C]/25 p-3 transition-colors group"
              >
                <p className="text-[11px] text-[#fef8eb]/90 font-medium">বকেয়া / আসন্ন বিল</p>
                {loading ? (
                  <div className="h-6 w-12 bg-white/20 rounded animate-pulse mt-1" />
                ) : (
                  <div className="flex items-baseline justify-between mt-1">
                    <span className="text-xl font-extrabold text-[#EAB33C]">
                      {formatBnNumber(inbox.billingAlerts ?? 0)}
                    </span>
                    <span className="text-[10px] text-[#fef8eb] group-hover:underline">
                      তালিকা →
                    </span>
                  </div>
                )}
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* 2. Quick Shortcuts 6-Card Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {QUICK_SHORTCUTS.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.to}
              to={action.to}
              className="bg-surface border border-border rounded-2xl p-3.5 shadow-xs hover:shadow-md hover:border-[#1C7D5A]/45 hover:-translate-y-0.5 transition-all duration-200 flex flex-col items-center justify-center gap-2 text-center group"
            >
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-xs transition-all duration-200 group-hover:scale-105 ${action.iconWrap}`}
              >
                <Icon className="w-5 h-5" />
              </div>
              <div>
                <span className="block text-xs font-bold text-[#123628] dark:text-fg-main group-hover:text-[#1C7D5A] dark:group-hover:text-[#EAB33C] transition-colors">
                  {action.label}
                </span>
                <span className="block text-[10px] text-fg-muted mt-0.5">{action.hint}</span>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Error Banner */}
      {errorMsg && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-900/50 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-rose-700 dark:text-rose-300 text-xs font-semibold">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => fetchDashboard(false)}
            className="px-3.5 py-1.5 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 transition-colors cursor-pointer self-start sm:self-center"
          >
            আবার চেষ্টা করুন
          </button>
        </div>
      )}

      {/* 3. Primary KPI Grid */}
      <section className="space-y-4">
        <SectionHeading
          icon={TrendingUp}
          title="প্ল্যাটফর্মের মূল পরিসংখ্যান"
          subtitle="সমগ্র SaaS প্ল্যাটফর্মের মাদ্রাসা, শিক্ষার্থী, সাবস্ক্রিপশন ও এসএমএস ব্যবহার"
          accent="emerald"
        />

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <KpiCard
            title="মোট নিবন্ধিত মাদ্রাসা"
            value={formatBnNumber(kpis.totalMadrasas ?? 0)}
            subtitle={`সক্রিয়: ${formatBnNumber(kpis.activeMadrasas ?? 0)} • স্থগিত/ব্লক: ${formatBnNumber(
              (kpis.suspendedMadrasas ?? 0) + (kpis.blockedMadrasas ?? 0)
            )}`}
            badgeText={`চলতি মাসে +${formatBnNumber(kpis.newThisMonth ?? 0)}`}
            icon={Building2}
            tone="emerald"
            trendPercent={kpis.growthRatePercent ?? 0}
            trendLabel="গত মাসের তুলনায় নিবন্ধন"
            loading={loading}
          />

          <KpiCard
            title="মোট শিক্ষার্থী ও ইউজার"
            value={formatBnNumber(kpis.totalStudents ?? 0)}
            subtitle={`প্ল্যাটফর্ম ইউজার: ${formatBnNumber(kpis.totalUsers ?? 0)} জন`}
            badgeText={`সর্বোচ্চ সীমা ${formatBnNumber(kpis.totalStudentCapacity ?? 0)}`}
            icon={Users}
            tone="teal"
            progressPercent={kpis.capacityUtilization ?? 0}
            progressLabel={`ক্যাপাসিটি ব্যবহার: ${formatBnNumber(kpis.capacityUtilization ?? 0)}%`}
            loading={loading}
          />

          <KpiCard
            title="মাসিক পুনরাবৃত্ত আয় (MRR)"
            value={formatBDT(kpis.estimatedMRR ?? 0)}
            subtitle={`সক্রিয় প্যাকেজ মূল্য: ${formatBDT(kpis.totalActiveSubscriptionValue ?? 0)}`}
            badgeText="সাবস্ক্রিপশন"
            icon={Wallet}
            tone="amber"
            footerPill={{
              label: "মেয়াদোত্তীর্ণ / আসন্ন বিল",
              value: `${formatBnNumber((kpis.overdueCount ?? 0) + (kpis.dueSoonCount ?? 0))}টি`,
            }}
            loading={loading}
          />

          <KpiCard
            title="এসএমএস রিচার্জ ও প্রেরণ"
            value={formatBDT(kpis.approvedRechargesAmount ?? 0)}
            subtitle={`মোট প্রেরিত SMS: ${formatBnNumber(kpis.totalSmsSent ?? 0)}টি`}
            badgeText={
              (kpis.pendingRechargesCount ?? 0) > 0
                ? `${formatBnNumber(kpis.pendingRechargesCount)}টি পেন্ডিং`
                : "সকল অনুমোদিত"
            }
            icon={MessageSquare}
            tone={kpis.pendingRechargesCount > 0 ? "rose" : "emerald"}
            footerPill={{
              label: "মাদ্রাসা ওয়ালেট ব্যালেন্স",
              value: formatBDT(kpis.totalSmsWalletBalance ?? 0),
            }}
            loading={loading}
          />
        </div>
      </section>

      {/* 4. Analytics Row: Monthly SaaS Revenue & Plan Breakdown */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: 8 cols Revenue & Onboarding Chart */}
        <div className="xl:col-span-8 bg-surface border border-border rounded-2xl shadow-xs p-5 flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A] dark:text-[#6ee7b7] flex items-center justify-center shrink-0">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#123628] dark:text-fg-main">
                    মাসিক রাজস্ব ও নতুন মাদ্রাসা বৃদ্ধি
                  </h3>
                  <p className="text-xs text-fg-muted">
                    {formatBnNumber(selectedYear)} সালের মাসভিত্তিক সাবস্ক্রিপশন, SMS রিচার্জ ও অনবোর্ডিং
                  </p>
                </div>
              </div>

              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="px-3 py-1.5 rounded-xl bg-[#f8faf9] dark:bg-background border border-[#1C7D5A]/25 text-xs font-bold text-[#123628] dark:text-fg-main outline-none focus:border-[#1C7D5A] cursor-pointer self-start sm:self-center"
              >
                {availableYears.map((yr) => (
                  <option key={yr} value={yr}>
                    {formatBnNumber(yr)} সাল
                  </option>
                ))}
              </select>
            </div>

            {/* Summary Pills */}
            <div className="flex flex-wrap items-center gap-2 mb-5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 border border-[#1C7D5A]/25 text-xs font-bold text-[#123628] dark:text-[#6ee7b7]">
                <span className="w-2 h-2 rounded-full bg-[#1C7D5A]" />
                বার্ষিক মোট আয়: {formatBDT(yearlySummary.totalRevenue ?? 0)}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#fef8eb] dark:bg-[#EAB33C]/15 border border-[#EAB33C]/35 text-xs font-bold text-[#9a6e14] dark:text-[#EAB33C]">
                <span className="w-2 h-2 rounded-full bg-[#EAB33C]" />
                SMS রিচার্জ: {formatBDT(yearlySummary.smsRevenue ?? 0)}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#123628]/8 dark:bg-slate-800 border border-border text-xs font-bold text-fg-main">
                <span className="w-2 h-2 rounded-full bg-[#123628] dark:bg-emerald-400" />
                নতুন মাদ্রাসা: {formatBnNumber(yearlySummary.newMadrasas ?? 0)}টি
              </span>
            </div>
          </div>

          <div className="h-72 w-full">
            {loading ? (
              <div className="w-full h-full rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart
                  data={monthlyAnalytics}
                  margin={{ top: 10, right: 12, left: 0, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                  <XAxis
                    dataKey="month"
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    yAxisId="left"
                    tickFormatter={formatAxisTick}
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                    width={46}
                  />
                  <YAxis
                    yAxisId="right"
                    orientation="right"
                    allowDecimals={false}
                    tickFormatter={(v) => formatBnNumber(v)}
                    tick={{ fontSize: 11, fill: "#64748b" }}
                    axisLine={false}
                    tickLine={false}
                    width={28}
                  />
                  <Tooltip content={<RevenueTooltip />} />
                  <Bar
                    yAxisId="left"
                    dataKey="subscriptionRevenue"
                    name="সাবস্ক্রিপশন"
                    stackId="rev"
                    fill="#1C7D5A"
                    radius={[0, 0, 0, 0]}
                    maxBarSize={26}
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="smsRevenue"
                    name="SMS রিচার্জ"
                    stackId="rev"
                    fill="#EAB33C"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={26}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="newMadrasas"
                    name="নতুন মাদ্রাসা"
                    stroke="#123628"
                    strokeWidth={2.5}
                    dot={{ r: 3.5, fill: "#EAB33C", stroke: "#123628", strokeWidth: 1.5 }}
                    activeDot={{ r: 5 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* Right: 4 cols Plan Distribution Donut */}
        <div className="xl:col-span-4 bg-surface border border-border rounded-2xl shadow-xs p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#fef8eb] dark:bg-[#EAB33C]/15 text-[#c99327] dark:text-[#EAB33C] flex items-center justify-center shrink-0">
                  <PieChartIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-extrabold text-[#123628] dark:text-fg-main">
                    প্ল্যান অনুযায়ী মাদ্রাসা
                  </h3>
                  <p className="text-xs text-fg-muted">সক্রিয় প্যাকেজ বণ্টন ও MRR</p>
                </div>
              </div>
              <Link
                to="/super-admin/plans"
                className="text-[11px] font-bold text-[#1C7D5A] dark:text-[#EAB33C] hover:underline"
              >
                প্ল্যানসমূহ
              </Link>
            </div>

            {loading ? (
              <div className="h-48 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse" />
            ) : planDistribution.length === 0 ? (
              <div className="h-48 flex items-center justify-center text-xs text-fg-muted">
                এখনো কোনো প্ল্যান ডেটা নেই
              </div>
            ) : (
              <div className="h-48 w-full relative">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={planDistribution}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={76}
                      paddingAngle={3}
                    >
                      {planDistribution.map((_, idx) => (
                        <Cell
                          key={idx}
                          fill={PLAN_COLORS[idx % PLAN_COLORS.length]}
                          stroke="transparent"
                        />
                      ))}
                    </Pie>
                    <Tooltip content={<PlanTooltip />} />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-xl font-extrabold text-[#123628] dark:text-fg-main">
                    {formatBnNumber(totalPlanMadrasas)}
                  </span>
                  <span className="text-[10px] font-semibold text-fg-muted">মোট মাদ্রাসা</span>
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2 mt-3 pt-3 border-t border-border">
            {planDistribution.map((plan, idx) => {
              const pct =
                totalPlanMadrasas > 0 ? Math.round((plan.count / totalPlanMadrasas) * 100) : 0;
              return (
                <div
                  key={plan.name}
                  className="flex items-center justify-between text-xs py-1 px-2 rounded-lg hover:bg-slate-50 dark:hover:bg-background/60 transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: PLAN_COLORS[idx % PLAN_COLORS.length] }}
                    />
                    <span className="font-bold text-fg-main truncate">{plan.name}</span>
                    <span className="text-[11px] text-fg-muted">({formatBnNumber(pct)}%)</span>
                  </div>
                  <div className="text-right shrink-0">
                    <span className="font-extrabold text-[#123628] dark:text-fg-main">
                      {formatBnNumber(plan.count)}টি
                    </span>
                    <span className="text-[11px] text-fg-muted ml-2">
                      • {formatBDT(plan.mrr)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 5. Recent Tenants Table + Urgent Operational Feed */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8">
          <RecentTenants
            tenants={recentMadrasas}
            loading={loading}
            onViewMadrasa={(madrasa) => {
              setSelectedMadrasa(madrasa);
              setIsViewModalOpen(true);
            }}
          />
        </div>

        {/* Right: 4 cols Live Watchlist & Activity Feed */}
        <div className="xl:col-span-4 bg-surface border border-border rounded-2xl shadow-xs overflow-hidden flex flex-col">
          <div className="p-4 border-b border-border space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-extrabold text-[#123628] dark:text-fg-main flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-[#EAB33C]" />
                জরুরি তদারকি ও আপডেট
              </h3>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#fef8eb] text-[#9a6e14] dark:bg-[#EAB33C]/15 dark:text-[#EAB33C]">
                লাইভ
              </span>
            </div>

            {/* Feed Tabs */}
            <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100/80 dark:bg-background border border-border">
              <button
                type="button"
                onClick={() => setActiveFeedTab("billing")}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  activeFeedTab === "billing"
                    ? "bg-[#123628] text-white shadow-xs dark:bg-[#1C7D5A]"
                    : "text-fg-muted hover:text-fg-main"
                }`}
              >
                বিলিং ({formatBnNumber(billingWatchlist.length)})
              </button>
              <button
                type="button"
                onClick={() => setActiveFeedTab("demos")}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  activeFeedTab === "demos"
                    ? "bg-[#123628] text-white shadow-xs dark:bg-[#1C7D5A]"
                    : "text-fg-muted hover:text-fg-main"
                }`}
              >
                ডেমো ({formatBnNumber(inbox.pendingDemos ?? 0)})
              </button>
              <button
                type="button"
                onClick={() => setActiveFeedTab("inbox")}
                className={`py-1.5 px-2 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                  activeFeedTab === "inbox"
                    ? "bg-[#123628] text-white shadow-xs dark:bg-[#1C7D5A]"
                    : "text-fg-muted hover:text-fg-main"
                }`}
              >
                SMS/বার্তা
              </button>
            </div>
          </div>

          <div className="p-4 space-y-2.5 max-h-[420px] overflow-y-auto">
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <div
                  key={i}
                  className="h-16 rounded-xl bg-slate-100 dark:bg-slate-800/70 animate-pulse"
                />
              ))
            ) : activeFeedTab === "billing" ? (
              billingWatchlist.length === 0 ? (
                <div className="py-10 text-center text-xs text-fg-muted">
                  এই মুহূর্তে কোনো বকেয়া বা আসন্ন বিল সতর্কতা নেই।
                </div>
              ) : (
                <>
                  {billingWatchlist.map((item) => {
                    const isOverdue = item.category === "overdue";
                    return (
                      <Link
                        key={item._id}
                        to="/super-admin/billing"
                        className="block p-3 rounded-xl border border-border hover:border-[#1C7D5A]/40 bg-background/50 hover:bg-[#e8f5f0]/35 dark:hover:bg-[#1C7D5A]/10 transition-all"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-fg-main truncate">{item.name}</p>
                            <p className="text-[11px] text-fg-muted mt-0.5">
                              {item.madrasa_code} • {item.plan} ({formatBDT(item.price)})
                            </p>
                          </div>
                          <span
                            className={`shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                              isOverdue
                                ? "bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300 dark:border-rose-800/50"
                                : "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/50"
                            }`}
                          >
                            {isOverdue
                              ? `${formatBnNumber(Math.abs(item.daysRemaining))} দিন বকেয়া`
                              : item.daysRemaining === 0
                                ? "আজ শেষ তারিখ"
                                : `${formatBnNumber(item.daysRemaining)} দিন বাকি`}
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                  <Link
                    to="/super-admin/billing"
                    className="block text-center text-xs font-bold text-[#1C7D5A] dark:text-[#EAB33C] pt-2 hover:underline"
                  >
                    বিলিং ম্যানেজমেন্টে যান →
                  </Link>
                </>
              )
            ) : activeFeedTab === "demos" ? (
              (recentActivity.demos || []).length === 0 ? (
                <div className="py-10 text-center text-xs text-fg-muted">
                  কোনো ডেমো আবেদন পাওয়া যায়নি।
                </div>
              ) : (
                <>
                  {(recentActivity.demos || []).map((demo) => (
                    <Link
                      key={demo._id}
                      to="/super-admin/demo-requests"
                      className="block p-3 rounded-xl border border-border hover:border-[#1C7D5A]/40 bg-background/50 hover:bg-[#e8f5f0]/35 dark:hover:bg-[#1C7D5A]/10 transition-all"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-fg-main truncate">
                            {demo.madrasaName}
                          </p>
                          <p className="text-[11px] text-fg-muted flex items-center gap-1 mt-0.5">
                            <PhoneCall className="w-3 h-3 shrink-0 text-[#1C7D5A]" />
                            {demo.applicantName} • {demo.whatsapp}
                          </p>
                        </div>
                        <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800/50">
                          {demo.status === "pending"
                            ? "অপেক্ষমাণ"
                            : demo.status === "contacted"
                              ? "যোগাযোগ সম্পন্ন"
                              : demo.status === "portal_created"
                                ? "পোর্টাল চালু"
                                : "বাতিল"}
                        </span>
                      </div>
                    </Link>
                  ))}
                  <Link
                    to="/super-admin/demo-requests"
                    className="block text-center text-xs font-bold text-[#1C7D5A] dark:text-[#EAB33C] pt-2 hover:underline"
                  >
                    সকল ডেমো আবেদন দেখুন →
                  </Link>
                </>
              )
            ) : (
              <div className="space-y-3">
                {(recentActivity.pendingRecharges || []).map((rec) => (
                  <Link
                    key={rec._id}
                    to="/super-admin/sms"
                    className="block p-3 rounded-xl border border-amber-200/80 dark:border-amber-800/40 bg-amber-50/50 dark:bg-amber-950/20 hover:bg-amber-50 dark:hover:bg-amber-950/30 transition-all"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-fg-main truncate">
                          SMS রিচার্জ: {rec.madrasaName}
                        </p>
                        <p className="text-[11px] text-fg-muted mt-0.5">
                          {rec.paymentMethod} {rec.transactionId ? `• ${rec.transactionId}` : ""}
                        </p>
                      </div>
                      <span className="font-extrabold text-xs text-[#123628] dark:text-[#EAB33C] shrink-0">
                        {formatBDT(rec.amount)}
                      </span>
                    </div>
                  </Link>
                ))}

                {(recentActivity.contacts || []).slice(0, 3).map((msg) => (
                  <Link
                    key={msg._id}
                    to="/super-admin/contact-messages"
                    className="block p-3 rounded-xl border border-border hover:border-[#1C7D5A]/40 bg-background/50 transition-all"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-fg-main truncate">{msg.name}</p>
                        <p className="text-[11px] text-fg-muted truncate mt-0.5">{msg.message}</p>
                      </div>
                      <span className="text-[10px] text-fg-muted shrink-0 flex items-center gap-1">
                        <Clock className="w-3 h-3" />
                        {formatBnDate(msg.createdAt)}
                      </span>
                    </div>
                  </Link>
                ))}

                {(recentActivity.pendingRecharges || []).length === 0 &&
                  (recentActivity.contacts || []).length === 0 && (
                    <div className="py-10 text-center text-xs text-fg-muted">
                      কোনো নতুন বার্তা বা রিচার্জ অনুরোধ নেই।
                    </div>
                  )}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* 6. Platform CMS & Configuration Summary Strip */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          to="/super-admin/plans"
          className="bg-surface border border-border hover:border-[#1C7D5A]/40 rounded-2xl p-4 flex items-center justify-between transition-all group"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A] dark:text-[#6ee7b7] flex items-center justify-center">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-fg-muted font-medium">সক্রিয় প্ল্যানসমূহ</p>
              <p className="text-base font-extrabold text-fg-main">
                {formatBnNumber(platformContent.activePlans ?? 0)} /{" "}
                {formatBnNumber(platformContent.totalPlans ?? 0)}
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-fg-muted group-hover:text-[#1C7D5A] transition-colors" />
        </Link>

        <Link
          to="/super-admin/additional-services"
          className="bg-surface border border-border hover:border-[#1C7D5A]/40 rounded-2xl p-4 flex items-center justify-between transition-all group"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#fef8eb] dark:bg-[#EAB33C]/15 text-[#c99327] dark:text-[#EAB33C] flex items-center justify-center">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-fg-muted font-medium">অ্যাডিশনাল সার্ভিসেস</p>
              <p className="text-base font-extrabold text-fg-main">
                {formatBnNumber(platformContent.activeServices ?? 0)} /{" "}
                {formatBnNumber(platformContent.totalServices ?? 0)}
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-fg-muted group-hover:text-[#1C7D5A] transition-colors" />
        </Link>

        <Link
          to="/super-admin/reviews"
          className="bg-surface border border-border hover:border-[#1C7D5A]/40 rounded-2xl p-4 flex items-center justify-between transition-all group"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A] dark:text-[#6ee7b7] flex items-center justify-center">
              <Video className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-fg-muted font-medium">প্রকাশিত ভিডিও রিভিউ</p>
              <p className="text-base font-extrabold text-fg-main">
                {formatBnNumber(platformContent.activeReviews ?? 0)} /{" "}
                {formatBnNumber(platformContent.totalReviews ?? 0)}
              </p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-fg-muted group-hover:text-[#1C7D5A] transition-colors" />
        </Link>

        <Link
          to="/super-admin/settings"
          className="bg-surface border border-border hover:border-[#1C7D5A]/40 rounded-2xl p-4 flex items-center justify-between transition-all group"
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-fg-main flex items-center justify-center">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs text-fg-muted font-medium">সিস্টেম কনফিগারেশন</p>
              <p className="text-sm font-extrabold text-fg-main">সেটিংস পরিচালনা</p>
            </div>
          </div>
          <ChevronRight className="w-4 h-4 text-fg-muted group-hover:text-[#1C7D5A] transition-colors" />
        </Link>
      </section>

      {/* Modals */}
      <AddMadrasaModal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          fetchDashboard(true);
        }}
      />

      <ViewMadrasaModal
        isOpen={isViewModalOpen}
        onClose={() => setIsViewModalOpen(false)}
        madrasa={selectedMadrasa}
      />
    </div>
  );
};

export default SuperAdminDashboard;
