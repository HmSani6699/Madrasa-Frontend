import { useState, useEffect, useRef, useCallback } from "react";
import { createPortal } from "react-dom";
import { Link, useNavigate } from "react-router-dom";
import {
  Search,
  MoreHorizontal,
  Eye,
  Edit,
  Trash2,
  ShieldCheck,
  ShieldAlert,
  Ban,
  Plus,
  Building2,
  MapPin,
  Phone,
  Mail,
  Users,
  GraduationCap,
  UserCheck,
  RefreshCw,
  X,
  Calendar,
  Sparkles,
  BarChart3,
  TrendingUp,
  CreditCard,
  Package,
  ChevronDown,
  ChevronUp,
  RotateCcw,
  KeyRound,
  LogIn,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  ComposedChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from "recharts";
import AddMadrasaModal from "../../components/AddMadrasaModal";
import ViewMadrasaModal from "../../components/ViewMadrasaModal";
import EditMadrasaModal from "../../components/EditMadrasaModal";
import ChangeStatusModal from "../../components/ChangeStatusModal";
import DeleteConfirmationModal from "../../components/DeleteConfirmationModal";
import ResetMadrasaPasswordModal from "../../components/ResetMadrasaPasswordModal";
import CopyableMadrasaId from "../../components/CopyableMadrasaId";
import PaginationBar from "../../components/PaginationBar";
import adminService from "../../services/adminService";
import { useAuth } from "../../context/AuthContext";
import toast from "react-hot-toast";
import { formatLimitLabel, isUnlimitedLimit } from "../../utils/planUtils";
import { toBnNumber } from "../../utils/admissionHelpers";
import { formatBDT, formatBnDate } from "../../components/mohtamimDashboard/formatters";

const STATUS_META = {
  active: {
    label: "সক্রিয়",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    dot: "bg-emerald-500",
    Icon: ShieldCheck,
  },
  trial: {
    label: "ট্রায়াল",
    badge: "bg-blue-50 text-blue-700 border-blue-200/80",
    dot: "bg-blue-500",
    Icon: Sparkles,
  },
  suspended: {
    label: "স্থগিত",
    badge: "bg-amber-50 text-amber-700 border-amber-200/80",
    dot: "bg-amber-500",
    Icon: ShieldAlert,
  },
  blocked: {
    label: "ব্লকড",
    badge: "bg-rose-50 text-rose-700 border-rose-200/80",
    dot: "bg-rose-500",
    Icon: Ban,
  },
  pending: {
    label: "অপেক্ষমাণ",
    badge: "bg-slate-100 text-slate-700 border-slate-200",
    dot: "bg-slate-400",
    Icon: ShieldAlert,
  },
};

const PLAN_COLORS = ["#1C7D5A", "#EAB33C", "#123628", "#0EA5E9", "#8B5CF6"];

const getPlanBadgeClass = (planName) => {
  const norm = String(planName || "").toLowerCase();
  if (norm.includes("premium") || norm.includes("প্রিমি")) {
    return "bg-amber-50 text-amber-800 border-amber-200/90";
  }
  if (norm.includes("standard") || norm.includes("স্ট্যান্ড")) {
    return "bg-emerald-50 text-emerald-800 border-emerald-200/80";
  }
  if (norm.includes("enterprise") || norm.includes("এন্টার")) {
    return "bg-purple-50 text-purple-700 border-purple-200/80";
  }
  return "bg-slate-100 text-slate-700 border-slate-200";
};

const getCycleLabel = (cycle) => {
  const c = String(cycle || "monthly").toLowerCase();
  if (c === "yearly" || c === "annual") return "বাৎসরিক";
  if (c === "quarterly") return "ত্রৈমাসিক";
  return "মাসিক";
};

const PlanChartTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const item = payload[0]?.payload;
  if (!item) return null;
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-lg px-3.5 py-2.5 text-xs space-y-1">
      <p className="font-extrabold text-slate-800">{item.name} প্ল্যান</p>
      <div className="flex items-center justify-between gap-4 font-bold">
        <span className="text-slate-500">মাদ্রাসা:</span>
        <span className="text-slate-900">{toBnNumber(item.count)} টি</span>
      </div>
      {item.mrr !== undefined && (
        <div className="flex items-center justify-between gap-4 font-bold">
          <span className="text-slate-500">মাসিক MRR:</span>
          <span className="text-[#1C7D5A]">{formatBDT(item.mrr)}</span>
        </div>
      )}
    </div>
  );
};

const GrowthChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-lg px-3.5 py-2.5 text-xs space-y-1">
      <p className="font-extrabold text-slate-800">{label} মাস</p>
      {payload.map((entry, idx) => {
        const isCount = entry.dataKey === "newMadrasas";
        return (
          <div key={idx} className="flex items-center justify-between gap-4 font-bold">
            <span className="flex items-center gap-1.5 text-slate-600">
              <span
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="text-slate-900">
              {isCount ? `${toBnNumber(entry.value)} টি` : formatBDT(entry.value)}
            </span>
          </div>
        );
      })}
    </div>
  );
};

const MadrasaList = () => {
  const [madrasas, setMadrasas] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [summary, setSummary] = useState({ all: 0, active: 0, trial: 0, suspended: 0, blocked: 0 });
  const [availablePlans, setAvailablePlans] = useState([]);
  const [analytics, setAnalytics] = useState({ planDistribution: [], monthlyAnalytics: [] });
  const [showCharts, setShowCharts] = useState(true);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchInput, setSearchInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [planFilter, setPlanFilter] = useState("all");
  const [isModalOpen, setIsModalOpen] = useState(false);

  // Debounce search -> backend API
  useEffect(() => {
    const t = setTimeout(() => {
      setSearchTerm(searchInput.trim());
    }, 350);
    return () => clearTimeout(t);
  }, [searchInput]);

  // CRUD States
  const navigate = useNavigate();
  const { startImpersonation } = useAuth();
  const [selectedMadrasa, setSelectedMadrasa] = useState(null);
  const [isViewOpen, setIsViewOpen] = useState(false);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isChangeStatusOpen, setIsChangeStatusOpen] = useState(false);
  const [isResetPasswordOpen, setIsResetPasswordOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [impersonatingId, setImpersonatingId] = useState(null);

  const handleImpersonateMadrasa = async (item) => {
    const id = item?._id || item?.id;
    if (!id || impersonatingId) return;
    setImpersonatingId(id);
    setDropdownMenu(null);
    try {
      const res = await adminService.impersonateMadrasa(id);
      if (res?.success && res?.data?.accessToken) {
        toast.success(`${item.name} প্যানেলে প্রবেশ করা হচ্ছে...`);
        startImpersonation(res.data);
      } else {
        toast.error(res?.message || "প্যানেলে প্রবেশ করা যায়নি।");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "প্যানেলে প্রবেশ করতে সমস্যা হয়েছে।");
    } finally {
      setImpersonatingId(null);
    }
  };

  // Portal Dropdown State
  const [dropdownMenu, setDropdownMenu] = useState(null);
  const menuRef = useRef(null);

  const fetchAnalytics = useCallback(async () => {
    try {
      const res = await adminService.getDashboard({ year: new Date().getFullYear() });
      if (res?.success && res?.data?.charts) {
        setAnalytics({
          planDistribution: res.data.charts.planDistribution || [],
          monthlyAnalytics: res.data.charts.monthlyAnalytics || [],
        });
      }
    } catch {
      // Non-blocking: table works independently even if analytics summary fails
    }
  }, []);

  const fetchMadrasas = useCallback(
    async (isManualRefresh = false, targetPage = 1) => {
      try {
        if (isManualRefresh) {
          setRefreshing(true);
        } else {
          setLoading(true);
        }
        const res = await adminService.getMadrasas({
          page: targetPage,
          limit: 10,
          search: searchTerm || undefined,
          status: statusFilter !== "all" ? statusFilter : undefined,
          plan: planFilter !== "all" ? planFilter : undefined,
        });
        setMadrasas(res?.data || []);
        setPagination(res?.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 });
        if (res?.summary) setSummary(res.summary);
        if (Array.isArray(res?.availablePlans)) setAvailablePlans(res.availablePlans);
      } catch (err) {
        console.error("Failed to fetch madrasas", err);
        toast.error("মাদ্রাসার তালিকা লোড করা যায়নি।");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [searchTerm, statusFilter, planFilter]
  );

  useEffect(() => {
    fetchMadrasas(false, 1);
  }, [fetchMadrasas]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics]);

  // Close portal dropdown on outside click, escape, resize, or scroll
  useEffect(() => {
    if (!dropdownMenu) return;

    const handlePointerDown = (e) => {
      if (menuRef.current && menuRef.current.contains(e.target)) return;
      if (e.target.closest?.('[data-action-trigger="true"]')) return;
      setDropdownMenu(null);
    };

    const handleKeyDown = (e) => {
      if (e.key === "Escape") setDropdownMenu(null);
    };

    const handleScroll = (e) => {
      if (menuRef.current && menuRef.current.contains(e.target)) return;
      setDropdownMenu(null);
    };

    const handleResize = () => setDropdownMenu(null);

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    window.addEventListener("scroll", handleScroll, true);
    window.addEventListener("resize", handleResize);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("scroll", handleScroll, true);
      window.removeEventListener("resize", handleResize);
    };
  }, [dropdownMenu]);

  const hasActiveFilters =
    searchInput.trim() !== "" || statusFilter !== "all" || planFilter !== "all";

  const resetFilters = () => {
    setSearchInput("");
    setSearchTerm("");
    setStatusFilter("all");
    setPlanFilter("all");
  };

  const handleRefreshAll = () => {
    fetchMadrasas(true, pagination.page || 1);
    fetchAnalytics();
  };

  const handleToggleDropdown = (e, item) => {
    e.stopPropagation();
    const rowId = item._id || item.id;

    if (dropdownMenu?.id === rowId) {
      setDropdownMenu(null);
      return;
    }

    const rect = e.currentTarget.getBoundingClientRect();
    const menuWidth = 184;
    const estimatedMenuHeight = 200;
    const viewportHeight = window.innerHeight;
    const viewportWidth = window.innerWidth;

    const spaceBelow = viewportHeight - rect.bottom;
    const openUpward = spaceBelow < estimatedMenuHeight && rect.top > spaceBelow;

    const left = Math.max(
      12,
      Math.min(rect.right - menuWidth, viewportWidth - menuWidth - 12)
    );

    setDropdownMenu({
      id: rowId,
      item,
      left,
      openUpward,
      top: openUpward ? undefined : rect.bottom + 6,
      bottom: openUpward ? viewportHeight - rect.top + 6 : undefined,
    });
  };

  const counts = {
    All: summary.all || 0,
    Active: summary.active || 0,
    Trial: summary.trial || 0,
    Suspended: summary.suspended || 0,
    Blocked: summary.blocked || 0,
  };

  const inactiveCount = counts.Suspended + counts.Blocked;
  const activeRate =
    counts.All > 0 ? `${((counts.Active / counts.All) * 100).toFixed(1)}%` : "0%";

  const kpiCards = [
    {
      key: "All",
      label: "মোট মাদ্রাসা",
      value: toBnNumber(counts.All),
      sub: "নিবন্ধিত প্রতিষ্ঠান",
      icon: Building2,
      iconBg: "bg-[#eaf3ef]",
      iconColor: "text-[#1C7D5A]",
    },
    {
      key: "Active",
      label: "সক্রিয় প্রতিষ্ঠান",
      value: toBnNumber(counts.Active),
      sub: `${toBnNumber(activeRate)} সক্রিয় হার`,
      icon: ShieldCheck,
      iconBg: "bg-[#e7f8ef]",
      iconColor: "text-[#16a34a]",
    },
    {
      key: "Trial",
      label: "ট্রায়াল পিরিয়ড",
      value: toBnNumber(counts.Trial),
      sub: "পরীক্ষামূলক চালু",
      icon: Sparkles,
      iconBg: "bg-blue-50",
      iconColor: "text-blue-600",
    },
    {
      key: "Inactive",
      label: "স্থগিত ও ব্লকড",
      value: toBnNumber(inactiveCount),
      sub: `স্থগিত ${toBnNumber(counts.Suspended)} • ব্লকড ${toBnNumber(counts.Blocked)}`,
      icon: ShieldAlert,
      iconBg: "bg-[#fef6e4]",
      iconColor: "text-[#d97706]",
    },
  ];

  // Fallback status distribution chart data if monthlyAnalytics is empty
  const statusChartData = [
    { name: "সক্রিয়", count: counts.Active, fill: "#1C7D5A" },
    { name: "ট্রায়াল", count: counts.Trial, fill: "#2563EB" },
    { name: "স্থগিত", count: counts.Suspended, fill: "#EAB33C" },
    { name: "ব্লকড", count: counts.Blocked, fill: "#E11D48" },
  ];

  const hasPlanChart = analytics.planDistribution.some((p) => Number(p.count || 0) > 0);
  const hasMonthlyChart = analytics.monthlyAnalytics.some(
    (m) => Number(m.revenue || 0) > 0 || Number(m.newMadrasas || 0) > 0
  );

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      {/* ================= HERO BANNER ================= */}
      <section className="relative rounded-2xl bg-gradient-to-br from-[#0e3f2d] via-[#176448] to-[#3a8d6b] px-6 py-7 sm:px-8 sm:py-8 shadow-[0_14px_30px_-14px_rgba(18,54,40,0.42)]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <div className="absolute -top-16 -right-10 h-60 w-60 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-24 left-1/3 h-52 w-52 rounded-full bg-[#F2B83B]/15 blur-3xl" />
        </div>

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/15 text-[11px] font-bold text-white/95 backdrop-blur-xs">
              <Building2 className="w-3.5 h-3.5 text-[#F2B83B]" />
              সুপার অ্যাডমিন • টেন্যান্ট ও সাবস্ক্রিপশন নিয়ন্ত্রণ
            </span>
            <h1 className="text-2xl sm:text-[32px] font-extrabold text-white tracking-tight leading-tight">
              মাদ্রাসা ব্যবস্থাপনা
            </h1>
            <p className="text-xs sm:text-sm font-medium text-emerald-50/90">
              সকল নিবন্ধিত মাদ্রাসার ব্যবহার, সাবস্ক্রিপশন প্ল্যান, বিলিং অবস্থা এবং অ্যাক্সেস এক স্থান থেকে পরিচালনা করুন।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            <button
              type="button"
              onClick={() => setShowCharts((prev) => !prev)}
              className="px-4 py-2.5 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-bold inline-flex items-center gap-2 backdrop-blur-xs transition-all cursor-pointer"
            >
              <BarChart3 className="w-4 h-4 text-[#F2B83B]" />
              <span>{showCharts ? "চার্ট লুকান" : "চার্ট দেখুন"}</span>
              {showCharts ? (
                <ChevronUp className="w-4 h-4 text-white/80" />
              ) : (
                <ChevronDown className="w-4 h-4 text-white/80" />
              )}
            </button>

            <Link
              to="/super-admin/billing"
              className="px-4 py-2.5 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-bold inline-flex items-center gap-2 backdrop-blur-xs transition-all"
            >
              <CreditCard className="w-4 h-4" />
              বিলিং
            </Link>

            <button
              type="button"
              onClick={handleRefreshAll}
              disabled={refreshing || loading}
              title="তালিকা রিফ্রেশ করুন"
              className="p-2.5 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-white backdrop-blur-xs transition-all cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>

            <button
              type="button"
              onClick={() => setIsModalOpen(true)}
              className="px-5 py-2.5 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-sm font-extrabold inline-flex items-center gap-2 shadow-sm transition-all active:scale-95 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              নতুন মাদ্রাসা যোগ করুন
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
                <p className="text-xs sm:text-[13px] font-bold text-slate-600">
                  {card.label}
                </p>
                <div
                  className={`w-9 h-9 rounded-xl ${card.iconBg} flex items-center justify-center shrink-0`}
                >
                  <Icon className={`w-4.5 h-4.5 ${card.iconColor}`} />
                </div>
              </div>
              <div className="flex items-baseline justify-between gap-2">
                <p className="text-2xl sm:text-[28px] font-black text-slate-900 tracking-tight leading-none">
                  {card.value}
                </p>
                <span className="text-[11px] font-semibold text-slate-400 text-right">
                  {card.sub}
                </span>
              </div>
            </div>
          );
        })}
      </section>

      {/* ================= ANALYTICS & CHART BAR ================= */}
      {showCharts && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left Chart: Plan Distribution (Bar Chart) */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-100 p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#eaf3ef] text-[#1C7D5A] flex items-center justify-center shrink-0">
                  <Package className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-slate-800">
                    প্ল্যান অনুযায়ী মাদ্রাসা
                  </h2>
                  <p className="text-[11px] font-semibold text-slate-400">
                    সাবস্ক্রিপশন প্যাকেজ বণ্টন
                  </p>
                </div>
              </div>
              <Link
                to="/super-admin/plans"
                className="text-xs font-bold text-[#1C7D5A] hover:text-[#123628] transition-colors"
              >
                প্ল্যান দেখুন
              </Link>
            </div>

            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={hasPlanChart ? analytics.planDistribution : statusChartData}
                  margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                  barSize={32}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 11, fill: "#64748b", fontWeight: 700 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tickFormatter={(v) => toBnNumber(v)}
                    tick={{ fontSize: 11, fill: "#94a3b8", fontWeight: 600 }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip content={<PlanChartTooltip />} cursor={{ fill: "#f4f8f6" }} />
                  <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                    {(hasPlanChart ? analytics.planDistribution : statusChartData).map(
                      (entry, idx) => (
                        <Cell
                          key={`cell-${idx}`}
                          fill={entry.fill || PLAN_COLORS[idx % PLAN_COLORS.length]}
                        />
                      )
                    )}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Right Chart: Monthly Onboarding & Revenue Trend (Composed Bar + Line) */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-100 p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between">
            <div className="flex items-center justify-between gap-3 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#fef6e4] text-[#d97706] flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h2 className="text-sm font-extrabold text-slate-800">
                    {hasMonthlyChart
                      ? "মাসিক রাজস্ব ও নতুন মাদ্রাসা প্রবৃদ্ধি"
                      : "টেন্যান্ট স্ট্যাটাস বিশ্লেষণ"}
                  </h2>
                  <p className="text-[11px] font-semibold text-slate-400">
                    {hasMonthlyChart
                      ? `${toBnNumber(new Date().getFullYear())} সালের মাসভিত্তিক চিত্র`
                      : "বর্তমান প্রতিষ্ঠানগুলোর সক্রিয়তা ও অবস্থা"}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3 text-[11px] font-bold text-slate-500">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#1C7D5A]" />
                  {hasMonthlyChart ? "রাজস্ব (৳)" : "মাদ্রাসা সংখ্যা"}
                </span>
                {hasMonthlyChart && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#EAB33C]" />
                    নতুন মাদ্রাসা
                  </span>
                )}
              </div>
            </div>

            <div className="h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                {hasMonthlyChart ? (
                  <ComposedChart
                    data={analytics.monthlyAnalytics}
                    margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis
                      dataKey="month"
                      tick={{ fontSize: 11, fill: "#64748b", fontWeight: 700 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      yAxisId="left"
                      tickFormatter={(v) =>
                        v >= 1000 ? `${toBnNumber(Math.round(v / 1000))}k` : toBnNumber(v)
                      }
                      tick={{ fontSize: 11, fill: "#94a3b8", fontWeight: 600 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      yAxisId="right"
                      orientation="right"
                      allowDecimals={false}
                      tickFormatter={(v) => toBnNumber(v)}
                      tick={{ fontSize: 11, fill: "#94a3b8", fontWeight: 600 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<GrowthChartTooltip />} cursor={{ fill: "#f4f8f6" }} />
                    <Bar
                      yAxisId="left"
                      dataKey="revenue"
                      name="রাজস্ব"
                      fill="#1C7D5A"
                      radius={[6, 6, 0, 0]}
                      barSize={22}
                    />
                    <Line
                      yAxisId="right"
                      type="monotone"
                      dataKey="newMadrasas"
                      name="নতুন মাদ্রাসা"
                      stroke="#EAB33C"
                      strokeWidth={2.5}
                      dot={{ r: 3.5, fill: "#EAB33C", strokeWidth: 0 }}
                      activeDot={{ r: 5 }}
                    />
                  </ComposedChart>
                ) : (
                  <BarChart
                    data={statusChartData}
                    margin={{ top: 8, right: 8, left: -18, bottom: 0 }}
                    barSize={40}
                  >
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 11, fill: "#64748b", fontWeight: 700 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      allowDecimals={false}
                      tickFormatter={(v) => toBnNumber(v)}
                      tick={{ fontSize: 11, fill: "#94a3b8", fontWeight: 600 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<PlanChartTooltip />} cursor={{ fill: "#f4f8f6" }} />
                    <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                      {statusChartData.map((entry, idx) => (
                        <Cell key={`status-cell-${idx}`} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                )}
              </ResponsiveContainer>
            </div>
          </div>
        </section>
      )}

      {/* ================= FILTER TOOLBAR & TENANT TABLE ================= */}
      <section className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col xl:flex-row xl:items-center justify-between gap-3.5">
          {/* Segmented Status Tabs */}
          <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-full bg-[#f1f4f2] border border-slate-200/70 w-fit">
            {[
              { key: "all", label: "সকল", count: counts.All },
              { key: "active", label: "সক্রিয়", count: counts.Active },
              { key: "trial", label: "ট্রায়াল", count: counts.Trial },
              { key: "suspended", label: "স্থগিত", count: counts.Suspended },
              { key: "blocked", label: "ব্লকড", count: counts.Blocked },
            ].map((tab) => {
              const active = statusFilter === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setStatusFilter(tab.key)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-extrabold transition-all flex items-center gap-2 cursor-pointer ${
                    active
                      ? "bg-white text-[#123628] shadow-xs"
                      : "text-slate-600 hover:text-[#123628]"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold leading-none ${
                      active
                        ? "bg-[#e8f5f0] text-[#1C7D5A]"
                        : "bg-slate-200/70 text-slate-600"
                    }`}
                  >
                    {toBnNumber(tab.count)}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search & Plan Filter */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 sm:flex-initial">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
              <input
                type="text"
                placeholder="নাম, কোড, ফোন বা ইমেইল খুঁজুন..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="pl-9 pr-8 py-2 rounded-[8px] border border-slate-200 bg-slate-50 text-sm font-medium text-slate-800 placeholder:text-slate-400 outline-none focus:border-[#1C7D5A] focus:bg-white w-full sm:w-64 transition-all"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchInput("");
                    setSearchTerm("");
                  }}
                  aria-label="খোঁজা মুছুন"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <select
              value={planFilter}
              onChange={(e) => setPlanFilter(e.target.value)}
              className="px-3.5 py-2 rounded-[8px] border border-slate-200 bg-slate-50 text-sm font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
            >
              <option value="all">সকল প্ল্যান</option>
              {availablePlans.map((plan) => (
                <option key={plan} value={plan}>
                  {plan}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-3 py-2 rounded-[8px] bg-[#e8f5f0] hover:bg-[#d8ede4] text-[#123628] text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                রিসেট
              </button>
            )}
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[920px] text-left border-collapse">
            <thead>
              <tr className="bg-[#f4f7f5] border-b border-slate-100 text-[#475569] text-xs font-extrabold">
                <th className="whitespace-nowrap py-3.5 pl-6 pr-4 text-left">
                  মাদ্রাসা ও কোড
                </th>
                <th className="whitespace-nowrap py-3.5 px-4 text-left">
                  অ্যাডমিন ও যোগাযোগ
                </th>
                <th className="whitespace-nowrap py-3.5 px-4 text-left">
                  ধারণক্ষমতা ব্যবহার
                </th>
                <th className="whitespace-nowrap py-3.5 px-4 text-left">
                  সাবস্ক্রিপশন ও বিলিং
                </th>
                <th className="whitespace-nowrap py-3.5 px-4 text-center">
                  অবস্থা
                </th>
                <th className="whitespace-nowrap w-20 py-3.5 px-4 text-center">
                  অ্যাকশন
                </th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 text-sm">
              {loading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={`skeleton-${idx}`} className="animate-pulse">
                    <td className="py-3.5 pl-6 pr-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-slate-200 shrink-0" />
                        <div className="space-y-1.5">
                          <div className="h-3.5 w-36 bg-slate-200 rounded" />
                          <div className="h-2.5 w-28 bg-slate-100 rounded" />
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="space-y-1.5">
                        <div className="h-3.5 w-28 bg-slate-200 rounded" />
                        <div className="h-2.5 w-24 bg-slate-100 rounded" />
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="w-40 space-y-2">
                        <div className="h-2.5 w-full bg-slate-200 rounded" />
                        <div className="h-1.5 w-full bg-slate-100 rounded-full" />
                        <div className="h-2.5 w-28 bg-slate-100 rounded" />
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="space-y-1.5">
                        <div className="h-5 w-20 bg-slate-200 rounded-md" />
                        <div className="h-2.5 w-24 bg-slate-100 rounded" />
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-6 w-16 bg-slate-200 rounded-full mx-auto" />
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="h-6 w-6 bg-slate-100 rounded-lg mx-auto" />
                    </td>
                  </tr>
                ))
              ) : madrasas.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-16 px-6 text-center">
                    <div className="max-w-sm mx-auto flex flex-col items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-[#eaf3ef] text-[#1C7D5A] flex items-center justify-center">
                        <Building2 className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-slate-800">
                          কোনো মাদ্রাসা পাওয়া যায়নি
                        </p>
                        <p className="text-xs font-medium text-slate-500 mt-1">
                          {hasActiveFilters
                            ? "আপনার বর্তমান ফিল্টার বা অনুসন্ধানের সাথে কোনো মাদ্রাসা মেলেনি।"
                            : "শুরু করতে উপরের বাটন থেকে প্রথম মাদ্রাসা যোগ করুন।"}
                        </p>
                      </div>
                      {hasActiveFilters && (
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="px-4 py-1.5 rounded-[8px] bg-[#e8f5f0] hover:bg-[#d8ede4] text-[#123628] text-xs font-extrabold transition-colors cursor-pointer"
                        >
                          ফিল্টার মুছুন
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ) : (
                madrasas.map((item) => {
                  const rowId = item._id || item.id;
                  const sub = item.subscription || {};
                  const planName = sub.plan || item.plan || "Basic";
                  const billingCycle = sub.billingCycle || "monthly";
                  const studentLimit = sub.studentLimit !== undefined ? sub.studentLimit : 150;
                  const teacherLimit = sub.teacherLimit !== undefined ? sub.teacherLimit : 15;
                  const staffLimit = sub.staffLimit !== undefined ? sub.staffLimit : 10;
                  const studentCount = Number(item.students || 0);
                  const unlimitedStudents = isUnlimitedLimit(studentLimit);
                  const studentPercent = unlimitedStudents
                    ? 0
                    : Math.min(
                        100,
                        Math.round((studentCount / Math.max(1, Number(studentLimit))) * 100)
                      );

                  const addons = sub.addons || {};
                  const hasAddons =
                    Number(addons.students || 0) > 0 ||
                    Number(addons.teachers || 0) > 0 ||
                    Number(addons.staff || 0) > 0;

                  const statusMeta =
                    STATUS_META[String(item.status || "active").toLowerCase()] || STATUS_META.active;
                  const isMenuOpen = dropdownMenu?.id === rowId;

                  return (
                    <tr
                      key={rowId}
                      className={`transition-colors group ${
                        isMenuOpen ? "bg-[#f0f9f5]" : "hover:bg-[#f7faf8]"
                      }`}
                    >
                      {/* Madrasa & Code */}
                      <td className="py-3.5 pl-6 pr-4 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#123628] to-[#1C7D5A] text-white flex items-center justify-center font-extrabold text-sm shadow-xs shrink-0">
                            {String(item.name || "M").charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedMadrasa(item);
                                setIsViewOpen(true);
                                setDropdownMenu(null);
                              }}
                              className="text-sm font-bold text-slate-800 hover:text-[#1C7D5A] transition-colors text-left cursor-pointer truncate block max-w-[220px]"
                            >
                              {item.name}
                            </button>
                            <div className="flex items-center gap-1.5 mt-0.5 text-[11px] font-semibold text-slate-400">
                              <CopyableMadrasaId code={item.madrasa_code} />
                              <span>·</span>
                              <span className="inline-flex items-center gap-1 truncate max-w-[160px]">
                                <MapPin className="w-3 h-3 shrink-0 text-slate-400" />
                                <span className="truncate">
                                  {item.location || item.address || "ঠিকানা নেই"}
                                </span>
                              </span>
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Admin & Contact */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="space-y-0.5">
                          <p className="text-sm font-semibold text-slate-700">
                            {item.admin || "নির্ধারিত নয়"}
                          </p>
                          <div className="flex items-center gap-2 text-xs text-slate-500">
                            <span className="inline-flex items-center gap-1 font-medium font-outfit">
                              <Phone className="w-3 h-3 text-slate-400" />
                              {item.phone || "নেই"}
                            </span>
                          </div>
                          {item.email && (
                            <p className="inline-flex items-center gap-1 text-[11px] text-slate-400">
                              <Mail className="w-3 h-3 shrink-0" />
                              <span className="truncate max-w-[170px]">{item.email}</span>
                            </p>
                          )}
                        </div>
                      </td>

                      {/* Capacity Usage */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="w-40 space-y-1.5">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-500 font-semibold inline-flex items-center gap-1">
                              <Users className="w-3 h-3 text-[#1C7D5A]" />
                              শিক্ষার্থী
                            </span>
                            <span className="font-extrabold text-slate-800">
                              {toBnNumber(studentCount)}
                              <span className="text-slate-400 font-semibold">
                                /{formatLimitLabel(studentLimit)}
                              </span>
                            </span>
                          </div>
                          <div className="w-full h-1.5 bg-slate-100 rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-500 ${
                                unlimitedStudents
                                  ? "bg-emerald-500/40 w-full"
                                  : studentPercent > 90
                                    ? "bg-rose-500"
                                    : studentPercent > 75
                                      ? "bg-amber-500"
                                      : "bg-[#1C7D5A]"
                              }`}
                              style={
                                unlimitedStudents ? undefined : { width: `${studentPercent}%` }
                              }
                            />
                          </div>
                          <div className="flex items-center gap-2.5 text-[11px] font-semibold text-slate-500">
                            <span className="inline-flex items-center gap-1" title="শিক্ষক">
                              <GraduationCap className="w-3 h-3 text-slate-400" />
                              <strong className="text-slate-700">
                                {toBnNumber(item.teachers || 0)}
                              </strong>
                              /{formatLimitLabel(teacherLimit)}
                            </span>
                            <span className="text-slate-300">·</span>
                            <span className="inline-flex items-center gap-1" title="স্টাফ">
                              <UserCheck className="w-3 h-3 text-slate-400" />
                              <strong className="text-slate-700">
                                {toBnNumber(item.staff || 0)}
                              </strong>
                              /{formatLimitLabel(staffLimit)}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Subscription Plan */}
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <div className="space-y-1">
                          <div className="flex items-center gap-1.5">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-extrabold border ${getPlanBadgeClass(
                                planName
                              )}`}
                            >
                              {planName}
                            </span>
                            {hasAddons && (
                              <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                                <Sparkles className="w-2.5 h-2.5" /> অ্যাড-অন
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-500 font-medium">
                            {sub.price !== undefined ? (
                              <span>
                                <strong className="text-slate-800">{formatBDT(sub.price)}</strong>
                                <span>/{getCycleLabel(billingCycle)}</span>
                              </span>
                            ) : (
                              <span>{getCycleLabel(billingCycle)}</span>
                            )}
                          </div>
                          {sub.nextBillingDate && (
                            <p className="text-[11px] font-medium text-slate-400 inline-flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              বিল: {formatBnDate(sub.nextBillingDate)}
                            </p>
                          )}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-extrabold border ${statusMeta.badge}`}
                        >
                          <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
                          {statusMeta.label}
                        </span>
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-center whitespace-nowrap">
                        <button
                          type="button"
                          data-action-trigger="true"
                          aria-haspopup="menu"
                          aria-expanded={isMenuOpen}
                          aria-label="Actions"
                          onClick={(e) => handleToggleDropdown(e, item)}
                          className={`w-8 h-8 inline-flex items-center justify-center rounded-lg transition-colors cursor-pointer ${
                            isMenuOpen
                              ? "bg-[#e8f5f0] text-[#123628]"
                              : "text-slate-500 hover:text-[#123628] hover:bg-slate-100"
                          }`}
                          title="অপশন"
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>

          <PaginationBar
            pagination={pagination}
            onPageChange={(p) => fetchMadrasas(false, p)}
            loading={loading || refreshing}
          />
        </div>
      </section>

      {/* Portal Action Dropdown Menu */}
      {dropdownMenu &&
        createPortal(
          <div
            ref={menuRef}
            role="menu"
            style={{
              position: "fixed",
              left: `${dropdownMenu.left}px`,
              ...(dropdownMenu.top !== undefined ? { top: `${dropdownMenu.top}px` } : {}),
              ...(dropdownMenu.bottom !== undefined ? { bottom: `${dropdownMenu.bottom}px` } : {}),
              maxHeight: "calc(100vh - 24px)",
            }}
            onClick={(e) => e.stopPropagation()}
            className="w-46 rounded-xl bg-white border border-slate-100 shadow-[0_14px_34px_-10px_rgba(15,23,42,0.22)] z-[9990] py-1.5 overflow-y-auto text-left animate-in fade-in zoom-in-95 duration-150"
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setSelectedMadrasa(dropdownMenu.item);
                setIsViewOpen(true);
                setDropdownMenu(null);
              }}
              className="w-full px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-[#f4f7f5] flex items-center gap-2.5 cursor-pointer"
            >
              <Eye className="w-3.5 h-3.5 text-slate-500" />
              বিস্তারিত দেখুন
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setSelectedMadrasa(dropdownMenu.item);
                setIsEditOpen(true);
                setDropdownMenu(null);
              }}
              className="w-full px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-[#f4f7f5] flex items-center gap-2.5 cursor-pointer"
            >
              <Edit className="w-3.5 h-3.5 text-slate-500" />
              তথ্য সম্পাদনা
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setSelectedMadrasa(dropdownMenu.item);
                setIsChangeStatusOpen(true);
                setDropdownMenu(null);
              }}
              className="w-full px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-[#f4f7f5] flex items-center gap-2.5 cursor-pointer"
            >
              <ShieldAlert className="w-3.5 h-3.5 text-[#1C7D5A]" />
              অবস্থা পরিবর্তন
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setSelectedMadrasa(dropdownMenu.item);
                setIsResetPasswordOpen(true);
                setDropdownMenu(null);
              }}
              className="w-full px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-[#f4f7f5] flex items-center gap-2.5 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5 text-amber-600" />
              পাসওয়ার্ড রিসেট
            </button>

            <button
              type="button"
              role="menuitem"
              onClick={() => handleImpersonateMadrasa(dropdownMenu.item)}
              className="w-full px-3.5 py-2 text-xs font-bold text-[#1C7D5A] hover:bg-emerald-50 flex items-center gap-2.5 cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5 text-[#1C7D5A]" />
              প্যানেলে প্রবেশ করুন
            </button>

            <div className="my-1 border-t border-slate-100" />

            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setSelectedMadrasa(dropdownMenu.item);
                setIsDeleteOpen(true);
                setDropdownMenu(null);
              }}
              className="w-full px-3.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              মাদ্রাসা মুছুন
            </button>
          </div>,
          document.body
        )}

      {/* Modals */}
      <AddMadrasaModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          handleRefreshAll();
        }}
      />

      <ViewMadrasaModal
        isOpen={isViewOpen}
        onClose={() => setIsViewOpen(false)}
        madrasa={selectedMadrasa}
      />

      <EditMadrasaModal
        isOpen={isEditOpen}
        onClose={() => {
          setIsEditOpen(false);
          handleRefreshAll();
        }}
        madrasa={selectedMadrasa}
      />

      <ChangeStatusModal
        isOpen={isChangeStatusOpen}
        onClose={() => {
          setIsChangeStatusOpen(false);
          handleRefreshAll();
        }}
        madrasa={selectedMadrasa}
      />

      <ResetMadrasaPasswordModal
        isOpen={isResetPasswordOpen}
        onClose={() => setIsResetPasswordOpen(false)}
        madrasa={selectedMadrasa}
      />

      <DeleteConfirmationModal
        isOpen={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onDelete={async () => {
          if (!selectedMadrasa) return;
          try {
            await adminService.deleteMadrasa(selectedMadrasa._id || selectedMadrasa.id);
            toast.success("মাদ্রাসা সফলভাবে মুছে ফেলা হয়েছে!");
            handleRefreshAll();
          } catch (err) {
            toast.error(err.response?.data?.message || "মাদ্রাসা মুছতে সমস্যা হয়েছে।");
          }
        }}
        itemName={selectedMadrasa?.name}
      />
    </div>
  );
};

export default MadrasaList;
