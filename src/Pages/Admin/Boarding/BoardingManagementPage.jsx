import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  UtensilsCrossed,
  ClipboardList,
  Users,
  Clock,
  ShoppingBag,
  Package,
  Receipt,
  FileBarChart,
  RefreshCw,
  Wallet,
  Search,
  Download,
  MoreHorizontal,
  Edit2,
  Trash2,
  Loader2,
  AlertTriangle,
  UserPlus,
  ArrowUpRight,
} from "lucide-react";
import { toast } from "react-hot-toast";
import boardingService from "../../../services/boardingService";
import useDebouncedValue from "../../../hooks/useDebouncedValue";
import FilterDropdown from "../../../components/FilterDropdown";
import ServerPagination from "../../../components/ServerPagination";
import StudentAvatar from "../../../components/StudentAvatar";
import { toBnNumber } from "../../../utils/admissionHelpers";
import { RESIDENTIAL_BADGE, formatCurrency, getTodayDateStr } from "./boardingConstants";
import BoardingKpiCards from "./BoardingKpiCards";
import BoardingAnalyticsCharts from "./BoardingAnalyticsCharts";

const QUICK_MENUS = [
  {
    key: "roster",
    label: "বোর্ডিং হাজিরা",
    path: "/admin/boarding/roster",
    icon: ClipboardList,
    bg: "bg-[#e7f8ef]",
    color: "text-[#16a34a]",
  },
  {
    key: "schedule",
    label: "মেনু ও সময়",
    path: "/admin/boarding/schedule",
    icon: Clock,
    bg: "bg-[#fef6e4]",
    color: "text-[#d97706]",
  },
  {
    key: "bazar",
    label: "বাজার ও খরচ",
    path: "/admin/boarding/bazar",
    icon: ShoppingBag,
    bg: "bg-blue-50",
    color: "text-blue-600",
  },
  {
    key: "students",
    label: "ছাত্র তালিকা",
    path: "/admin/boarding/students",
    icon: Users,
    bg: "bg-purple-50",
    color: "text-purple-600",
  },
  {
    key: "billing",
    label: "বোর্ডিং ফি",
    path: "/admin/boarding/billing",
    icon: Receipt,
    bg: "bg-[#eaf4f0]",
    color: "text-[#1C7D5A]",
  },
];

const BoardingManagementPage = () => {
  const navigate = useNavigate();
  const today = getTodayDateStr();

  const [dashboard, setDashboard] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [loadingCharts, setLoadingCharts] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Overview student table (100% server-filtered & paginated)
  const [students, setStudents] = useState([]);
  const [classes, setClasses] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [tableLoading, setTableLoading] = useState(true);
  const [tableFetching, setTableFetching] = useState(false);
  const [exporting, setExporting] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebouncedValue(searchTerm, 300);
  const [classFilter, setClassFilter] = useState("all");
  const [residentialFilter, setResidentialFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");

  // Row action dropdown
  const [openMenuId, setOpenMenuId] = useState(null);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!openMenuId) return;
    const onDown = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setOpenMenuId(null);
      }
    };
    window.addEventListener("mousedown", onDown);
    return () => window.removeEventListener("mousedown", onDown);
  }, [openMenuId]);

  const activeFilterCount =
    (classFilter !== "all" ? 1 : 0) +
    (residentialFilter !== "all" ? 1 : 0) +
    (statusFilter !== "all" ? 1 : 0);

  const loadSummaryAndAnalytics = useCallback(
    async (silent = false, signal = undefined) => {
      if (silent) setRefreshing(true);
      else setLoadingCharts(true);
      try {
        const cfg = signal ? { signal } : {};
        const [dashRes, anaRes] = await Promise.all([
          boardingService.getDashboard(today, cfg),
          boardingService.getAnalytics(today, cfg),
        ]);
        if (dashRes?.success) setDashboard(dashRes.data);
        if (anaRes?.success) setAnalytics(anaRes.data);
      } catch (err) {
        if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") return;
        toast.error("বোর্ডিং ড্যাশবোর্ড তথ্য লোড করা যায়নি");
      } finally {
        setLoadingCharts(false);
        setRefreshing(false);
      }
    },
    [today]
  );

  const loadStudents = useCallback(
    async (signal) => {
      try {
        setTableFetching(true);
        const res = await boardingService.getBoardingStudents(
          {
            search: debouncedSearch || undefined,
            class_name: classFilter !== "all" ? classFilter : undefined,
            residential_type: residentialFilter !== "all" ? residentialFilter : undefined,
            status: statusFilter !== "all" ? statusFilter : undefined,
            page,
            limit,
          },
          signal ? { signal } : {}
        );
        if (res?.success) {
          setStudents(res.data || []);
          if (Array.isArray(res.classes)) setClasses(res.classes);
          if (res.pagination) setPagination(res.pagination);
        }
      } catch (err) {
        if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") return;
        toast.error("বোর্ডিং ছাত্র তালিকা লোড ব্যর্থ হয়েছে");
      } finally {
        setTableLoading(false);
        setTableFetching(false);
      }
    },
    [debouncedSearch, classFilter, residentialFilter, statusFilter, page, limit]
  );

  useEffect(() => {
    const ctrl = new AbortController();
    loadSummaryAndAnalytics(false, ctrl.signal);
    return () => ctrl.abort();
  }, [loadSummaryAndAnalytics]);

  useEffect(() => {
    const ctrl = new AbortController();
    loadStudents(ctrl.signal);
    return () => ctrl.abort();
  }, [loadStudents]);

  const handleRefreshAll = () => {
    loadSummaryAndAnalytics(true);
    loadStudents();
  };

  const handleExportCsv = async () => {
    try {
      setExporting(true);
      const blob = await boardingService.exportBoardingStudentsCsv({
        search: debouncedSearch || undefined,
        class_name: classFilter !== "all" ? classFilter : undefined,
        residential_type: residentialFilter !== "all" ? residentialFilter : undefined,
        status: statusFilter !== "all" ? statusFilter : undefined,
      });
      const url = URL.createObjectURL(new Blob([blob], { type: "text/csv;charset=utf-8;" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = `boarding-students-${today}.csv`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
      toast.success("CSV ডাউনলোড হয়েছে");
    } catch {
      toast.error("ডাউনলোড ব্যর্থ হয়েছে");
    } finally {
      setExporting(false);
    }
  };

  const handleDeleteStudent = async (st) => {
    setOpenMenuId(null);
    if (!window.confirm(`"${st.student_name}" কে বোর্ডিং তালিকা থেকে সরাতে চান?`)) return;
    try {
      await boardingService.deleteBoardingStudent(st._id);
      toast.success("বোর্ডিং তালিকা থেকে সরানো হয়েছে");
      loadStudents();
      loadSummaryAndAnalytics(true);
    } catch {
      toast.error("মুছতে সমস্যা হয়েছে");
    }
  };

  const mealsToday = dashboard?.mealsToday || { breakfast: 0, lunch: 0, dinner: 0, total: 0 };
  const stuSummary = dashboard?.studentsSummary || { total: 0, residential: 0, nonResidential: 0 };
  const monthlyFinance = dashboard?.monthlyFinance || { collected: 0, bazarExpense: 0, balance: 0, mealRate: 0 };
  const lowStockCount = Number(dashboard?.lowStockCount || 0);

  const kpiCards = [
    {
      title: "আজকের মোট মিল",
      value: `${toBnNumber(mealsToday.total || 0)} বেলা`,
      subtitle: `সকাল: ${toBnNumber(mealsToday.breakfast || 0)} | দুপুর: ${toBnNumber(
        mealsToday.lunch || 0
      )} | রাত: ${toBnNumber(mealsToday.dinner || 0)}`,
      icon: UtensilsCrossed,
      color: "text-[#16a34a]",
      bg: "bg-[#e7f8ef]",
    },
    {
      title: "মোট বোর্ডিং ছাত্র",
      value: `${toBnNumber(stuSummary.total || 0)} জন`,
      subtitle: `আবাসিক: ${toBnNumber(stuSummary.residential || 0)} | অনাবাসিক: ${toBnNumber(
        stuSummary.nonResidential || 0
      )}`,
      icon: Users,
      color: "text-blue-600",
      bg: "bg-blue-50",
    },
    {
      title: "চলতি মাসের বাজার",
      value: formatCurrency(monthlyFinance.bazarExpense || 0),
      subtitle: `মিল রেট: ${formatCurrency(monthlyFinance.mealRate || 0)}`,
      icon: ShoppingBag,
      color: "text-[#d97706]",
      bg: "bg-[#fef6e4]",
    },
    {
      title: "মাসিক ব্যালেন্স",
      value: formatCurrency(monthlyFinance.balance || 0),
      subtitle: `আদায়: ${formatCurrency(monthlyFinance.collected || 0)} | বকেয়া: ${formatCurrency(
        dashboard?.totalDue || 0
      )}`,
      icon: Wallet,
      color: (monthlyFinance.balance || 0) >= 0 ? "text-[#16a34a]" : "text-rose-600",
      bg: (monthlyFinance.balance || 0) >= 0 ? "bg-[#e7f8ef]" : "bg-[#feecec]",
    },
  ];

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      {/* ================= HERO BANNER ================= */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0e3f2d] via-[#176448] to-[#3a8d6b] px-6 py-6 sm:px-8 sm:py-7 shadow-[0_14px_30px_-14px_rgba(18,54,40,0.42)]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <div className="absolute -top-16 -right-12 w-64 h-64 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-20 left-1/3 w-72 h-72 rounded-full bg-[#F2B83B]/15 blur-3xl" />
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/15 text-[11px] font-bold text-white/95 backdrop-blur-xs">
              <UtensilsCrossed className="w-3.5 h-3.5 text-[#F2B83B]" />
              আবাসিক ও মেস পরিচালনা
            </span>
            <h1 className="text-2xl sm:text-[30px] font-extrabold text-white tracking-tight leading-tight">
              বোর্ডিং ব্যবস্থাপনা
            </h1>
            <p className="text-xs sm:text-sm font-medium text-white/80 max-w-2xl">
              দৈনিক মিল রোস্টার, আবাসিক ছাত্র তালিকা, মেনু, বাজার খরচ, ইনভেন্টরি, বিলিং ও কিচেন রিপোর্ট এক জায়গা থেকে সহজে পরিচালনা করুন।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => navigate("/admin/boarding/inventory")}
              className={`h-10 px-3.5 rounded-[8px] border text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 backdrop-blur-xs cursor-pointer transition-colors ${
                lowStockCount > 0
                  ? "bg-[#F2B83B]/20 hover:bg-[#F2B83B]/30 border-[#F2B83B]/45"
                  : "bg-white/12 hover:bg-white/20 border-white/20"
              }`}
            >
              {lowStockCount > 0 ? (
                <AlertTriangle className="w-4 h-4 text-[#F2B83B]" />
              ) : (
                <Package className="w-4 h-4" />
              )}
              ইনভেন্টরি{lowStockCount > 0 ? ` (${toBnNumber(lowStockCount)})` : ""}
            </button>
            <button
              type="button"
              onClick={() => navigate("/admin/boarding/reports")}
              className="h-10 px-3.5 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 backdrop-blur-xs cursor-pointer"
            >
              <FileBarChart className="w-4 h-4" />
              রিপোর্ট
            </button>
            <button
              type="button"
              onClick={handleRefreshAll}
              disabled={refreshing}
              className="h-10 px-3.5 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-white text-xs sm:text-sm font-bold inline-flex items-center gap-1.5 backdrop-blur-xs cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
              রিফ্রেশ
            </button>
            <button
              type="button"
              onClick={() => navigate("/admin/boarding/students")}
              className="h-10 px-4 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-sm font-extrabold inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              ছাত্র যুক্ত
            </button>
          </div>
        </div>
      </div>

      {/* ================= KPI STAT CARDS ================= */}
      <BoardingKpiCards cards={kpiCards} />

      {/* ================= 5 QUICK MENU CARDS (NAVIGATE TO SEPARATE PAGES) ================= */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {QUICK_MENUS.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => navigate(item.path)}
              className="group bg-white rounded-xl border border-slate-100 hover:border-[#1C7D5A]/45 px-4 py-3.5 shadow-[0_6px_18px_-14px_rgba(15,23,42,0.14)] hover:shadow-[0_12px_24px_-14px_rgba(28,125,90,0.28)] transition-all flex items-center justify-between gap-2 text-left cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className={`w-8 h-8 rounded-lg ${item.bg} ${item.color} flex items-center justify-center shrink-0`}>
                  <Icon className="w-4 h-4" />
                </span>
                <span className="text-xs sm:text-[13px] font-extrabold text-slate-800 group-hover:text-[#123628] truncate">
                  {item.label}
                </span>
              </div>
              <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#1C7D5A] shrink-0 transition-colors" />
            </button>
          );
        })}
      </div>

      {/* ================= 8+4 ANALYTICS CHART ROW ================= */}
      <BoardingAnalyticsCharts analytics={analytics} loading={loadingCharts} />

      {/* ================= OVERVIEW STUDENT TABLE ================= */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        {/* Clean Toolbar: Search + Download + Solid Emerald Filter Button */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              placeholder="নাম, রোল বা আইডি খুঁজুন..."
              className="w-full h-10 pl-9 pr-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px] focus:outline-none focus:border-[#1C7D5A] focus:bg-white transition-colors"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={exporting || pagination.total === 0}
              className="h-10 px-4 rounded-[8px] border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-sm font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4 text-slate-500" />}
              ডাউনলোড
            </button>

            <FilterDropdown
              variant="solid"
              activeCount={activeFilterCount}
              onReset={() => {
                setClassFilter("all");
                setResidentialFilter("all");
                setStatusFilter("all");
                setPage(1);
              }}
            >
              <div>
                <label className="text-xs font-bold text-slate-600 mb-1.5 block">শ্রেণি</label>
                <select
                  value={classFilter}
                  onChange={(e) => {
                    setClassFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full h-9 px-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px] font-semibold"
                >
                  <option value="all">সকল শ্রেণি</option>
                  {classes.map((cls) => (
                    <option key={cls.id} value={cls.name}>
                      {cls.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 mb-1.5 block">আবাসিক ধরন</label>
                <select
                  value={residentialFilter}
                  onChange={(e) => {
                    setResidentialFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full h-9 px-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px] font-semibold"
                >
                  <option value="all">সকল ধরন</option>
                  <option value="Residential">আবাসিক</option>
                  <option value="Non-Residential">অনাবাসিক</option>
                  <option value="Lillah">লিল্লাহ / ফ্রি</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 mb-1.5 block">স্ট্যাটাস</label>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full h-9 px-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px] font-semibold"
                >
                  <option value="all">সকল স্ট্যাটাস</option>
                  <option value="Active">সক্রিয়</option>
                  <option value="Inactive">নিষ্ক্রিয়</option>
                </select>
              </div>
            </FilterDropdown>
          </div>
        </div>

        {tableFetching && !tableLoading && (
          <div className="h-0.5 w-full bg-[#e8f5f0] overflow-hidden">
            <div className="h-full w-1/3 bg-[#1C7D5A] animate-pulse rounded-full" />
          </div>
        )}

        <div className={`overflow-x-auto transition-opacity ${tableFetching && !tableLoading ? "opacity-65" : ""}`}>
          <table className="w-full text-sm text-left">
            <thead className="bg-[#f4f8f6] border-b border-slate-100 text-xs font-extrabold text-slate-600">
              <tr>
                <th className="py-3.5 px-5">শিক্ষার্থী</th>
                <th className="py-3.5 px-3">ক্লাস</th>
                <th className="py-3.5 px-3 text-center">রোল</th>
                <th className="py-3.5 px-3">ধরন / প্যাকেজ</th>
                <th className="py-3.5 px-3 text-right">নিট ফি</th>
                <th className="py-3.5 px-3 text-center">স্ট্যাটাস</th>
                <th className="py-3.5 px-5 text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {tableLoading ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#1C7D5A] mb-2" />
                    লোড হচ্ছে...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-slate-500 font-medium">
                    কোনো বোর্ডিং শিক্ষার্থী পাওয়া যায়নি।
                  </td>
                </tr>
              ) : (
                students.map((st) => {
                  const badge = RESIDENTIAL_BADGE[st.residential_type] || RESIDENTIAL_BADGE.Residential;
                  return (
                    <tr key={st._id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3">
                          <StudentAvatar
                            photo={st.photo}
                            name={st.student_name}
                            seed={st.student_id || st.id}
                            sizeClass="w-9 h-9"
                          />
                          <div className="min-w-0">
                            <p className="font-bold text-slate-800 truncate">{st.student_name}</p>
                            <p className="text-[11px] font-semibold text-slate-400">
                              {st.student_code || "—"} {st.guardian_contact ? `• ${st.guardian_contact}` : ""}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-3 text-xs font-bold text-slate-700">
                        {st.class_name}
                        {st.section_name ? ` (${st.section_name})` : ""}
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <span className="inline-flex px-2.5 py-0.5 rounded-full bg-[#e8f5f0] text-[#123628] text-[11px] font-extrabold">
                          {st.roll_number ? toBnNumber(st.roll_number) : "—"}
                        </span>
                      </td>
                      <td className="py-3.5 px-3">
                        <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full border ${badge.className}`}>
                          {badge.label}
                        </span>
                        <div className="text-[11px] text-slate-400 font-medium mt-0.5">{st.meal_plan_name}</div>
                      </td>
                      <td className="py-3.5 px-3 text-right font-extrabold text-[#1C7D5A]">
                        {formatCurrency(st.net_monthly_fee)}
                      </td>
                      <td className="py-3.5 px-3 text-center">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                            st.status === "Active"
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {st.status === "Active" ? "সক্রিয়" : "নিষ্ক্রিয়"}
                        </span>
                      </td>
                      <td className="py-3.5 px-5 text-right relative">
                        <button
                          type="button"
                          onClick={() => setOpenMenuId((prev) => (prev === st._id ? null : st._id))}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-[#123628] hover:bg-slate-100 cursor-pointer"
                          aria-label="অ্যাকশন"
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>
                        {openMenuId === st._id && (
                          <div
                            ref={menuRef}
                            className="absolute right-5 mt-1 w-40 bg-white border border-slate-200 rounded-xl shadow-xl z-30 py-1 text-left"
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                navigate("/admin/boarding/roster");
                              }}
                              className="w-full px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-[#e8f5f0] flex items-center gap-2 cursor-pointer"
                            >
                              <ClipboardList className="w-3.5 h-3.5 text-[#1C7D5A]" />
                              মিল রোস্টার
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                navigate("/admin/boarding/students");
                              }}
                              className="w-full px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-[#e8f5f0] flex items-center gap-2 cursor-pointer"
                            >
                              <Edit2 className="w-3.5 h-3.5 text-blue-600" />
                              এডিট / প্যাকেজ
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteStudent(st)}
                              className="w-full px-3.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center gap-2 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              মুছুন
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
          limit={pagination.limit}
          total={pagination.total}
          totalPages={pagination.totalPages}
          onPageChange={setPage}
          onLimitChange={(nextLimit) => {
            setLimit(nextLimit);
            setPage(1);
          }}
        />
      </div>
    </div>
  );
};

export default BoardingManagementPage;
