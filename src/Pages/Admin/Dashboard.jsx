import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Bell,
  CalendarDays,
  Wallet,
  UserPlus,
  UserCheck,
  MessageSquare,
  FileBarChart,
  Settings,
  RefreshCw,
  Moon,
  Sparkles,
  AlertCircle,
  ChevronRight,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import portalService from "../../services/portalService";
import FinancialSection from "../../components/mohtamimDashboard/FinancialSection";
import AcademicSection from "../../components/mohtamimDashboard/AcademicSection";
import DuesAndActivitySection from "../../components/mohtamimDashboard/DuesAndActivitySection";
import { formatBDT, formatBnNumber } from "../../components/mohtamimDashboard/formatters";

const QUICK_ACTIONS = [
  {
    label: "ফি আদায়",
    to: "/admin/accounting/fees/collect",
    icon: Wallet,
    iconBg: "bg-[#1C7D5A] text-white",
  },
  {
    label: "ছাত্র ভর্তি",
    to: "/admin/admission/create",
    icon: UserPlus,
    iconBg: "bg-amber-500 text-white",
  },
  {
    label: "দৈনিক হাজিরা",
    to: "/admin/attendance/student",
    icon: UserCheck,
    iconBg: "bg-emerald-600 text-white",
  },
  {
    label: "এসএমএস ও নোটিশ",
    to: "/admin/sms-portal",
    icon: MessageSquare,
    iconBg: "bg-teal-600 text-white",
  },
  {
    label: "আর্থিক রিপোর্ট",
    to: "/admin/accounting/report/income-expense",
    icon: FileBarChart,
    iconBg: "bg-amber-600 text-white",
  },
  {
    label: "প্রতিষ্ঠান সেটিংস",
    to: "/admin/settings/profile",
    icon: Settings,
    iconBg: "bg-[#123628] text-white",
  },
];

const AdminDashboard = () => {
  const { user, currentMadrasa } = useAuth();
  const [selectedYear, setSelectedYear] = useState(() => new Date().getFullYear());
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [data, setData] = useState(null);

  const sub = currentMadrasa?.subscription || {};
  const nextBillingDate = sub.nextBillingDate;
  const madrasaStatus = currentMadrasa?.status || "Active";

  let daysLeft = null;
  let showBillingWarning = false;

  if (nextBillingDate && madrasaStatus === "Active") {
    const dueDate = new Date(nextBillingDate);
    const today = new Date();
    dueDate.setHours(0, 0, 0, 0);
    today.setHours(0, 0, 0, 0);
    daysLeft = Math.ceil((dueDate - today) / (1000 * 60 * 60 * 24));
    if (daysLeft >= 0 && daysLeft <= 5) {
      showBillingWarning = true;
    }
  }

  const fetchDashboard = useCallback(
    async (isManualRefresh = false) => {
      try {
        if (isManualRefresh) setRefreshing(true);
        else setLoading(true);
        setErrorMsg("");

        const res = await portalService.getMohtamimDashboard({ year: selectedYear });
        if (res?.success) {
          setData(res.data);
        } else {
          setErrorMsg(res?.message || "ড্যাশবোর্ড তথ্য লোড করা যায়নি");
        }
      } catch (err) {
        console.error("Failed to fetch Mohtamim dashboard:", err);
        setErrorMsg(
          err?.response?.data?.message || "ড্যাশবোর্ড তথ্য লোড করতে সমস্যা হয়েছে"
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

  const hero = data?.hero || {};
  const meta = data?.meta || {};
  const displayName = user?.name || "মুহতামিম / প্রিন্সিপাল সাহেব";
  const todayLabel = new Date().toLocaleDateString("bn-BD", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  return (
    <div className="space-y-6 pb-10 animate-in fade-in duration-500">
      {/* SaaS Subscription Expiry Warning */}
      {showBillingWarning && (
        <div className="bg-gradient-to-r from-amber-500 to-orange-600 text-white p-4 sm:p-5 rounded-2xl shadow-lg shadow-orange-500/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-orange-400/20">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-white/15 rounded-xl shrink-0">
              <Bell className="w-5 h-5 text-white animate-bounce" />
            </div>
            <div>
              <p className="font-bold text-sm sm:text-base">
                সাবস্ক্রিপশন মেয়াদ শেষের সতর্কতা!
              </p>
              <p className="text-xs text-white/90 mt-0.5">
                আপনার মাদ্রাসার সাবস্ক্রিপশন মেয়াদের আর মাত্র{" "}
                <span className="font-bold underline">{formatBnNumber(daysLeft)} দিন</span> বাকি
                আছে। সাময়িক বন্ধ হওয়া এড়াতে সময়মতো বিল পরিশোধ করুন।
              </p>
            </div>
          </div>
          <Link
            to="/admin/settings/subscription"
            className="shrink-0 bg-white text-orange-600 px-4 py-2 rounded-xl text-xs font-bold shadow-md text-center hover:bg-orange-50 transition-colors"
          >
            শেষ তারিখ: {new Date(nextBillingDate).toLocaleDateString("bn-BD")}
          </Link>
        </div>
      )}

      {/* Executive Mohtamim Hero Banner */}
      <div className="relative overflow-hidden rounded-[6px] bg-gradient-to-r from-[#123628] via-[#175740] to-[#1C7D5A] text-white p-5 sm:p-6 lg:p-7 shadow-md">
        <div className="absolute -right-12 -top-12 w-56 h-56 rounded-full bg-[#EAB33C]/15 blur-3xl pointer-events-none" />
        <div className="absolute -left-12 -bottom-12 w-48 h-48 rounded-full bg-emerald-400/10 blur-3xl pointer-events-none" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          {/* Left Greeting & Context */}
          <div className="lg:col-span-7 space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-xs font-semibold text-emerald-100">
              <Sparkles className="w-3.5 h-3.5 text-[#EAB33C] shrink-0" />
              <span className="font-arabic text-sm leading-normal" dir="rtl" lang="ar">
                السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ
              </span>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">
                {displayName}
              </h1>
              <Moon className="w-6 h-6 text-[#EAB33C] fill-[#EAB33C]/30 shrink-0" />
            </div>

            <div className="flex items-center gap-2 text-xs text-emerald-100/90">
              <CalendarDays className="w-4 h-4 text-[#EAB33C] shrink-0" />
              <span>
                {todayLabel}
                {currentMadrasa?.name ? ` • ${currentMadrasa.name}` : ""}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold">
                অবস্থা: {madrasaStatus === "Active" ? "সক্রিয়" : madrasaStatus}
              </span>

              {meta.pendingOnlineAdmissions > 0 && (
                <Link
                  to="/admin/admissions/online"
                  className="px-3 py-1 rounded-full bg-[#EAB33C] text-[#123628] text-[11px] font-extrabold hover:bg-[#f0be50] transition-colors"
                >
                  অনলাইন ভর্তি আবেদন: {formatBnNumber(meta.pendingOnlineAdmissions)}টি
                </Link>
              )}

              <Link
                to="/admin/accounting/report/free-collection"
                className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full bg-white text-[#123628] text-xs font-extrabold hover:bg-emerald-50 transition-colors shadow-xs"
              >
                বিস্তারিত রিপোর্ট <ChevronRight className="w-3.5 h-3.5" />
              </Link>

              <button
                type="button"
                onClick={() => fetchDashboard(true)}
                disabled={refreshing}
                title="ড্যাশবোর্ড রিফ্রেশ করুন"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
                রিফ্রেশ
              </button>
            </div>
          </div>

          {/* Right Translucent Glass Summary Panel */}
          <div className="lg:col-span-5 rounded-2xl bg-white/10 backdrop-blur-md border border-white/15 p-4 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-emerald-50 flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#EAB33C] animate-pulse" />
                আজকের তাৎক্ষণিক হিসাব
              </span>
              <span className="px-2 py-0.5 rounded-full bg-white/15 text-[10px] font-bold text-emerald-100">
                {meta.currentMonthName || "চলতি মাস"}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-white/10 border border-white/10 p-2.5">
                <p className="text-[10px] text-emerald-100/80 font-medium">আজকের আদায়</p>
                {loading ? (
                  <div className="h-5 w-14 bg-white/20 rounded animate-pulse mt-1" />
                ) : (
                  <p className="text-sm sm:text-base font-extrabold text-white mt-0.5 truncate">
                    {formatBDT(hero.todayIncome)}
                  </p>
                )}
              </div>

              <div className="rounded-xl bg-white/10 border border-white/10 p-2.5">
                <p className="text-[10px] text-emerald-100/80 font-medium">আজকের খরচ</p>
                {loading ? (
                  <div className="h-5 w-14 bg-white/20 rounded animate-pulse mt-1" />
                ) : (
                  <p className="text-sm sm:text-base font-extrabold text-white mt-0.5 truncate">
                    {formatBDT(hero.todayExpense)}
                  </p>
                )}
              </div>

              <div className="rounded-xl bg-white/10 border border-white/10 p-2.5">
                <p className="text-[10px] text-emerald-100/80 font-medium">বর্তমান ক্যাশ</p>
                {loading ? (
                  <div className="h-5 w-14 bg-white/20 rounded animate-pulse mt-1" />
                ) : (
                  <p className="text-sm sm:text-base font-extrabold text-[#EAB33C] mt-0.5 truncate">
                    {formatBDT(hero.currentBalance)}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1.5 pt-0.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-emerald-100/85 font-medium">চলতি মাসের আদায় অগ্রগতি</span>
                <span className="font-extrabold text-[#EAB33C]">
                  {formatBnNumber(hero.collectionRate ?? 0)}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-[#EAB33C] transition-all duration-700"
                  style={{ width: `${Math.min(100, Number(hero.collectionRate || 0))}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Action 6-Card Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        {QUICK_ACTIONS.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.to}
              to={action.to}
              className="bg-surface border border-border rounded-2xl p-3.5 shadow-xs hover:shadow-md hover:border-[#1C7D5A]/40 transition-all flex flex-col items-center justify-center gap-2 text-center group"
            >
              <div
                className={`w-10 h-10 rounded-xl flex items-center justify-center shadow-xs group-hover:scale-105 transition-transform ${action.iconBg}`}
              >
                <Icon className="w-5 h-5" />
              </div>
              <span className="text-xs font-bold text-fg-main group-hover:text-[#1C7D5A] transition-colors">
                {action.label}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Error Alert if API failed */}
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

      {/* Section 1: Financial Overview */}
      <FinancialSection
        financial={data?.financial}
        selectedYear={selectedYear}
        availableYears={meta.availableYears}
        onYearChange={(yr) => setSelectedYear(yr)}
        loading={loading}
      />

      {/* Section 2: Students & Attendance */}
      <AcademicSection academic={data?.academic} loading={loading} />

      {/* Section 3 & 4: Dues Analytics & Recent Activity */}
      <DuesAndActivitySection
        duesAnalytics={data?.duesAnalytics}
        activity={data?.activity}
        selectedYear={selectedYear}
        loading={loading}
      />
    </div>
  );
};

export default AdminDashboard;
