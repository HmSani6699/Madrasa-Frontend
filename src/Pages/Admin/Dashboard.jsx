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
    hint: "নতুন রসিদ তৈরি",
    to: "/admin/accounting/fees/collect",
    icon: Wallet,
    iconWrap:
      "bg-[#e8f5f0] text-[#1C7D5A] group-hover:bg-[#1C7D5A] group-hover:text-white dark:bg-[#1C7D5A]/20 dark:text-[#6ee7b7]",
  },
  {
    label: "ছাত্র ভর্তি",
    hint: "নতুন শিক্ষার্থী নিবন্ধন",
    to: "/admin/admission/create",
    icon: UserPlus,
    iconWrap:
      "bg-[#fef8eb] text-[#c99327] group-hover:bg-[#EAB33C] group-hover:text-[#123628] dark:bg-[#EAB33C]/15 dark:text-[#EAB33C]",
  },
  {
    label: "দৈনিক হাজিরা",
    hint: "আজকের উপস্থিতি",
    to: "/admin/attendance/student",
    icon: UserCheck,
    iconWrap:
      "bg-[#e8f5f0] text-[#1C7D5A] group-hover:bg-[#1C7D5A] group-hover:text-white dark:bg-[#1C7D5A]/20 dark:text-[#6ee7b7]",
  },
  {
    label: "এসএমএস ও নোটিশ",
    hint: "অভিভাবক বার্তা",
    to: "/admin/sms-portal",
    icon: MessageSquare,
    iconWrap:
      "bg-[#123628]/8 text-[#123628] group-hover:bg-[#123628] group-hover:text-[#EAB33C] dark:bg-[#1C7D5A]/25 dark:text-[#e8f5f0]",
  },
  {
    label: "আর্থিক রিপোর্ট",
    hint: "আয়-ব্যয় হিসাব",
    to: "/admin/accounting/report/income-expense",
    icon: FileBarChart,
    iconWrap:
      "bg-[#fef8eb] text-[#c99327] group-hover:bg-[#EAB33C] group-hover:text-[#123628] dark:bg-[#EAB33C]/15 dark:text-[#EAB33C]",
  },
  {
    label: "প্রতিষ্ঠান সেটিংস",
    hint: "মাদ্রাসা প্রোফাইল",
    to: "/admin/settings/profile",
    icon: Settings,
    iconWrap:
      "bg-[#123628]/8 text-[#123628] group-hover:bg-[#123628] group-hover:text-[#EAB33C] dark:bg-[#1C7D5A]/25 dark:text-[#e8f5f0]",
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
        <div className="relative overflow-hidden bg-gradient-to-r from-[#123628] via-[#174a37] to-[#123628] text-white p-4 sm:p-5 rounded-2xl shadow-lg shadow-[#123628]/15 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border border-[#EAB33C]/45">
          <div className="absolute left-0 top-0 bottom-0 w-1.5 bg-[#EAB33C]" />
          <div className="flex items-center gap-3.5 pl-1">
            <div className="p-2.5 bg-[#EAB33C]/15 border border-[#EAB33C]/35 rounded-xl shrink-0">
              <Bell className="w-5 h-5 text-[#EAB33C] animate-bounce" />
            </div>
            <div>
              <p className="font-bold text-sm sm:text-base text-[#fef8eb]">
                সাবস্ক্রিপশন মেয়াদ শেষের সতর্কতা!
              </p>
              <p className="text-xs text-[#e8f5f0]/90 mt-0.5">
                আপনার মাদ্রাসার সাবস্ক্রিপশন মেয়াদের আর মাত্র{" "}
                <span className="font-extrabold text-[#EAB33C] underline">
                  {formatBnNumber(daysLeft)} দিন
                </span>{" "}
                বাকি আছে। সাময়িক বন্ধ হওয়া এড়াতে সময়মতো বিল পরিশোধ করুন।
              </p>
            </div>
          </div>
          <Link
            to="/admin/settings/subscription"
            className="shrink-0 bg-[#EAB33C] hover:bg-[#f2c256] text-[#123628] px-4 py-2 rounded-xl text-xs font-extrabold shadow-md text-center transition-colors"
          >
            শেষ তারিখ: {new Date(nextBillingDate).toLocaleDateString("bn-BD")}
          </Link>
        </div>
      )}

      {/* Executive Mohtamim Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#123628] via-[#164b37] to-[#1C7D5A] text-white p-5 sm:p-6 lg:p-7 shadow-lg shadow-[#123628]/15 border border-[#1C7D5A]/30">
        {/* Subtle Islamic Geometric Pattern Overlay */}
        <svg
          className="absolute inset-0 w-full h-full opacity-[0.06] pointer-events-none select-none"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern
              id="dashboard-hero-stars"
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
          <rect width="100%" height="100%" fill="url(#dashboard-hero-stars)" />
        </svg>

        {/* Brand Ambient Glows */}
        <div className="absolute -right-12 -top-12 w-60 h-60 rounded-full bg-[#EAB33C]/18 blur-3xl pointer-events-none" />
        <div className="absolute -left-12 -bottom-12 w-52 h-52 rounded-full bg-[#1C7D5A]/35 blur-3xl pointer-events-none" />

        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
          {/* Left Greeting & Context */}
          <div className="lg:col-span-7 space-y-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/10 border border-[#EAB33C]/30 text-xs font-semibold text-[#fef8eb]">
              <Sparkles className="w-3.5 h-3.5 text-[#EAB33C] shrink-0" />
              <span className="font-arabic text-sm leading-normal" dir="rtl" lang="ar">
                السَّلَامُ عَلَيْكُمْ وَرَحْمَةُ اللَّهِ
              </span>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                {displayName}
              </h1>
              <Moon className="w-6 h-6 text-[#EAB33C] fill-[#EAB33C]/35 shrink-0" />
            </div>

            <div className="flex items-center gap-2 text-xs text-[#e8f5f0]/90">
              <CalendarDays className="w-4 h-4 text-[#EAB33C] shrink-0" />
              <span>
                {todayLabel}
                {currentMadrasa?.name ? ` • ${currentMadrasa.name}` : ""}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1.5">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/10 border border-white/15 text-[11px] font-bold text-[#e8f5f0]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#EAB33C]" />
                অবস্থা: {madrasaStatus === "Active" ? "সক্রিয়" : madrasaStatus}
              </span>

              {meta.pendingOnlineAdmissions > 0 && (
                <Link
                  to="/admin/admissions/online"
                  className="px-3 py-1.5 rounded-full bg-[#EAB33C] text-[#123628] text-[11px] font-extrabold hover:bg-[#f2c256] transition-colors shadow-xs"
                >
                  অনলাইন ভর্তি আবেদন: {formatBnNumber(meta.pendingOnlineAdmissions)}টি
                </Link>
              )}

              <Link
                to="/admin/accounting/report/free-collection"
                className="inline-flex items-center gap-1 px-4 py-1.5 rounded-full bg-white text-[#123628] text-xs font-extrabold hover:bg-[#fef8eb] transition-colors shadow-xs"
              >
                বিস্তারিত রিপোর্ট <ChevronRight className="w-3.5 h-3.5 text-[#1C7D5A]" />
              </Link>

              <button
                type="button"
                onClick={() => fetchDashboard(true)}
                disabled={refreshing}
                title="ড্যাশবোর্ড রিফ্রেশ করুন"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-semibold text-[#e8f5f0] transition-colors cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 text-[#EAB33C] ${refreshing ? "animate-spin" : ""}`} />
                রিফ্রেশ
              </button>
            </div>
          </div>

          {/* Right Translucent Glass Summary Panel */}
          <div className="lg:col-span-5 rounded-2xl bg-[#0d291e]/55 backdrop-blur-md border border-white/15 p-4 space-y-3 shadow-inner">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-[#fef8eb] flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#EAB33C] animate-pulse" />
                আজকের তাৎক্ষণিক হিসাব
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#EAB33C]/20 border border-[#EAB33C]/30 text-[10px] font-bold text-[#EAB33C]">
                {meta.currentMonthName || "চলতি মাস"}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl bg-white/8 border border-white/10 p-2.5">
                <p className="text-[10px] text-[#e8f5f0]/80 font-medium">আজকের আদায়</p>
                {loading ? (
                  <div className="h-5 w-14 bg-white/20 rounded animate-pulse mt-1" />
                ) : (
                  <p className="text-sm sm:text-base font-extrabold text-white mt-0.5 truncate">
                    {formatBDT(hero.todayIncome)}
                  </p>
                )}
              </div>

              <div className="rounded-xl bg-white/8 border border-white/10 p-2.5">
                <p className="text-[10px] text-[#e8f5f0]/80 font-medium">আজকের খরচ</p>
                {loading ? (
                  <div className="h-5 w-14 bg-white/20 rounded animate-pulse mt-1" />
                ) : (
                  <p className="text-sm sm:text-base font-extrabold text-white mt-0.5 truncate">
                    {formatBDT(hero.todayExpense)}
                  </p>
                )}
              </div>

              <div className="rounded-xl bg-[#EAB33C]/12 border border-[#EAB33C]/25 p-2.5">
                <p className="text-[10px] text-[#fef8eb]/90 font-medium">বর্তমান ক্যাশ</p>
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
                <span className="text-[#e8f5f0]/85 font-medium">চলতি মাসের আদায় অগ্রগতি</span>
                <span className="font-extrabold text-[#EAB33C]">
                  {formatBnNumber(hero.collectionRate ?? 0)}%
                </span>
              </div>
              <div className="h-2 rounded-full bg-white/15 overflow-hidden">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#EAB33C] to-[#f4cb68] transition-all duration-700"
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
