import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Users,
  CalendarCheck,
  Wallet,
  GraduationCap,
  BookOpen,
  Bell,
  Clock,
  ChevronRight,
  FileText,
  MessageSquare,
  Award,
  UserCircle,
  Bus,
  Utensils,
  Library,
  BookCheck,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import guardianService from "../../services/guardianService";
import ChildSelectorBar from "../../components/Guardian/ChildSelectorBar";
import { toBnNumber } from "../../utils/admissionHelpers";

const STATUS_LABELS_BN = {
  Present: { text: "উপস্থিত", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  Late: { text: "বিলম্বিত", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  Absent: { text: "অনুপস্থিত", cls: "bg-rose-50 text-rose-700 border-rose-200" },
  Leave: { text: "ছুটিতে", cls: "bg-blue-50 text-blue-700 border-blue-200" },
  Excused: { text: "অনুমোদিত", cls: "bg-slate-100 text-slate-600 border-slate-200" },
};

const GuardianDashboard = () => {
  const { user, currentMadrasa, guardianChildren, activeChild, selectChild } = useAuth();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchOverview = useCallback(async () => {
    if (!activeChild?.id) {
      setOverview(null);
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      setError("");
      const res = await guardianService.getOverview(activeChild.id);
      if (res?.success) {
        setOverview(res.data);
      }
    } catch (err) {
      console.error("Failed to fetch guardian overview:", err);
      setError("ড্যাশবোর্ড তথ্য লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  }, [activeChild?.id]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  if (!activeChild || guardianChildren.length === 0) {
    return (
      <div className="bg-white border border-slate-100 rounded-2xl p-10 text-center space-y-3 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
        <div className="w-14 h-14 rounded-2xl bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center mx-auto">
          <Users className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-extrabold text-slate-900">কোনো শিক্ষার্থী সংযুক্ত নেই</h2>
        <p className="text-xs text-slate-500 max-w-md mx-auto">
          আপনার অভিভাবক অ্যাকাউন্টের সাথে এখনো কোনো শিক্ষার্থীর তথ্য পাওয়া যায়নি। অনুগ্রহ করে মাদ্রাসা অফিসে যোগাযোগ করুন।
        </p>
        <Link
          to="/guardian/profile"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-[8px] bg-[#1C7D5A] text-white text-xs font-bold"
        >
          <UserCircle className="w-4 h-4" />
          প্রোফাইল দেখুন
        </Link>
      </div>
    );
  }

  const att = overview?.attendance || {};
  const fin = overview?.finance || {};
  const acad = overview?.academic || {};
  const hifz = overview?.hifz;
  const services = overview?.services || {};
  const todayRoutine = overview?.todayRoutine || [];
  const upcomingHomework = overview?.upcomingHomework || [];
  const notices = overview?.notices || [];
  const allChildrenSummary = overview?.allChildrenSummary || [];
  const unreadReplies = overview?.unreadReplies || 0;
  const todayBadge = att.todayStatus ? STATUS_LABELS_BN[att.todayStatus] : null;
  const examTrend = acad.examTrend || [];
  const attTrend = att.trend || [];

  const quickActions = [
    { label: "উপস্থিতি ও ছুটি", to: "/guardian/attendance", icon: CalendarCheck },
    { label: "ফি ও বকেয়া", to: "/guardian/finance?tab=dues", icon: Wallet },
    { label: "বাড়ির কাজ", to: "/guardian/academics?tab=homework", icon: BookCheck },
    { label: "পরীক্ষার ফলাফল", to: "/guardian/exams?tab=results", icon: Award },
    { label: "হিফজ খাতা", to: "/guardian/hifz", icon: BookOpen },
    { label: "শিক্ষক যোগাযোগ", to: "/guardian/connect?tab=messages", icon: MessageSquare },
  ];

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      {/* Hero Banner (madrasa-theme) */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0e3f2d] via-[#176448] to-[#3a8d6b] px-6 py-7 sm:px-8 sm:py-7 text-white shadow-[0_14px_30px_-14px_rgba(18,54,40,0.42)]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <div className="absolute -right-14 -top-14 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-16 left-1/3 h-48 w-48 rounded-full bg-[#F2B83B]/15 blur-3xl" />
        </div>
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-13 h-13 md:w-15 md:h-15 rounded-2xl bg-white/15 border border-white/25 backdrop-blur-xs flex items-center justify-center overflow-hidden shrink-0">
              {user?.photo ? (
                <img src={user.photo} alt={user.name} className="w-full h-full object-cover" />
              ) : (
                <UserCircle className="w-8 h-8 text-[#F2B83B]" />
              )}
            </div>
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/12 border border-white/15 text-[11px] font-bold text-white/95 backdrop-blur-xs mb-1">
                আসসালামু আলাইকুম • {overview?.madrasa?.name || currentMadrasa?.name || "অভিভাবক পোর্টাল"}
              </span>
              <h1 className="text-2xl sm:text-[28px] font-extrabold tracking-tight leading-tight truncate">
                {user?.name || "সম্মানিত অভিভাবক"}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {unreadReplies > 0 && (
              <Link
                to="/guardian/connect?tab=messages"
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-[8px] bg-rose-500/90 hover:bg-rose-500 text-white text-xs font-extrabold transition-colors"
              >
                <MessageSquare className="w-4 h-4" />
                {toBnNumber(unreadReplies)}টি নতুন উত্তর
              </Link>
            )}
            <Link
              to="/guardian/attendance?tab=leave"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-white text-xs font-bold backdrop-blur-xs transition-colors"
            >
              <FileText className="w-4 h-4 text-[#F2B83B]" />
              ছুটির আবেদন
            </Link>
            <Link
              to="/guardian/finance?tab=dues"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-xs font-extrabold shadow-sm transition-colors"
            >
              <Wallet className="w-4 h-4" />
              ফি ও বকেয়া
            </Link>
          </div>
        </div>
      </div>

      {/* Multi-Child Selector */}
      <ChildSelectorBar />

      {error && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-rose-700 text-xs font-bold">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={fetchOverview}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-white border border-rose-200 text-rose-700 text-xs font-bold cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            পুনরায় চেষ্টা
          </button>
        </div>
      )}


      {/* 4 KPI Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          to="/guardian/attendance"
          className="bg-white border border-slate-100 hover:border-[#1C7D5A]/40 rounded-2xl p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] transition-all flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">মাসিক উপস্থিতি</span>
            <div className="w-9 h-9 rounded-xl bg-[#e7f8ef] text-[#16a34a] flex items-center justify-center">
              <CalendarCheck className="w-4 h-4" />
            </div>
          </div>
          <div>
            {loading ? (
              <div className="h-8 w-20 bg-slate-100 animate-pulse rounded-lg" />
            ) : (
              <h3 className="text-2xl sm:text-[28px] font-black text-slate-900 leading-none">
                {att.rate !== null && att.rate !== undefined ? `${toBnNumber(att.rate)}%` : "—"}
              </h3>
            )}
            <p className="text-[11px] font-semibold text-slate-400 mt-1.5 flex items-center gap-1.5">
              {todayBadge ? (
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${todayBadge.cls}`}>
                  আজ: {todayBadge.text}
                </span>
              ) : (
                <span>উপস্থিত: {toBnNumber(att.present || 0)} দিন</span>
              )}
            </p>
          </div>
        </Link>

        <Link
          to="/guardian/finance?tab=dues"
          className="bg-white border border-slate-100 hover:border-[#1C7D5A]/40 rounded-2xl p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] transition-all flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">মোট বকেয়া ফি</span>
            <div className="w-9 h-9 rounded-xl bg-[#fef6e4] text-[#d97706] flex items-center justify-center">
              <Wallet className="w-4 h-4" />
            </div>
          </div>
          <div>
            {loading ? (
              <div className="h-8 w-24 bg-slate-100 animate-pulse rounded-lg" />
            ) : (
              <h3
                className={`text-2xl sm:text-[28px] font-black leading-none ${(fin.pendingDue || 0) > 0 ? "text-rose-600" : "text-[#16a34a]"
                  }`}
              >
                ৳{toBnNumber(Number(fin.pendingDue || 0).toLocaleString())}
              </h3>
            )}
            <p className="text-[11px] font-semibold text-slate-400 mt-1.5">
              {fin.pendingCount
                ? `${toBnNumber(fin.pendingCount)}টি বকেয়া ইনভয়েস`
                : `মোট পরিশোধ ৳${toBnNumber(Number(fin.recentPaid || 0).toLocaleString())}`}
            </p>
          </div>
        </Link>

        <Link
          to="/guardian/exams?tab=results"
          className="bg-white border border-slate-100 hover:border-[#1C7D5A]/40 rounded-2xl p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] transition-all flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">পরীক্ষার গড় স্কোর</span>
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <GraduationCap className="w-4 h-4" />
            </div>
          </div>
          <div>
            {loading ? (
              <div className="h-8 w-20 bg-slate-100 animate-pulse rounded-lg" />
            ) : (
              <h3 className="text-2xl sm:text-[28px] font-black text-slate-900 leading-none">
                {acad.avgScore !== null && acad.avgScore !== undefined
                  ? `${toBnNumber(acad.avgScore)}%`
                  : "—"}
              </h3>
            )}
            <p className="text-[11px] font-semibold text-slate-400 mt-1.5">
              {acad.avgGpa !== null && acad.avgGpa !== undefined
                ? `গড় জিপিএ ${toBnNumber(acad.avgGpa)}`
                : "ফলাফল এখনো প্রকাশিত হয়নি"}
            </p>
          </div>
        </Link>

        <Link
          to={hifz ? "/guardian/hifz" : "/guardian/academics?tab=homework"}
          className="bg-white border border-slate-100 hover:border-[#1C7D5A]/40 rounded-2xl p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] transition-all flex flex-col justify-between gap-3"
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">
              {hifz ? "সর্বশেষ হিফজ সবক" : "চলমান বাড়ির কাজ"}
            </span>
            <div className="w-9 h-9 rounded-xl bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </div>
          </div>
          <div>
            {loading ? (
              <div className="h-8 w-24 bg-slate-100 animate-pulse rounded-lg" />
            ) : hifz?.sabak?.para ? (
              <h3 className="text-xl font-black text-[#123628] leading-tight">
                পারা {toBnNumber(hifz.sabak.para)}, পৃ. {toBnNumber(hifz.sabak.page || "-")}
              </h3>
            ) : (
              <h3 className="text-2xl sm:text-[28px] font-black text-slate-900 leading-none">
                {toBnNumber(acad.pendingHomeworkCount || 0)}টি
              </h3>
            )}
            <p className="text-[11px] font-semibold text-slate-400 mt-1.5">
              {hifz?.date ? `তারিখ: ${toBnNumber(hifz.date)}` : "অপেক্ষমাণ অ্যাসাইনমেন্ট"}
            </p>
          </div>
        </Link>
      </div>

      {/* Analytics Row: Attendance Trend & Exam Progress */}
      {(attTrend.some((t) => t.total > 0) || examTrend.length > 0) && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-extrabold text-slate-900">
                গত ৬ মাসের উপস্থিতি ট্রেন্ড
              </h2>
              <Link
                to="/guardian/attendance"
                className="text-xs font-bold text-[#1C7D5A] hover:underline"
              >
                বিস্তারিত
              </Link>
            </div>
            <div className="grid grid-cols-6 gap-2 items-end h-32 pt-2">
              {attTrend.map((m) => {
                const h = m.rate !== null ? Math.max(8, m.rate) : 6;
                return (
                  <div key={m.month} className="flex flex-col items-center gap-1.5 h-full justify-end">
                    <span className="text-[10px] font-extrabold text-slate-600">
                      {m.rate !== null ? `${toBnNumber(m.rate)}%` : "—"}
                    </span>
                    <div className="w-full max-w-[34px] h-20 bg-slate-100 rounded-lg overflow-hidden flex items-end">
                      <div
                        className={`w-full rounded-t-lg transition-all duration-500 ${m.rate === null
                            ? "bg-slate-200"
                            : m.rate >= 80
                              ? "bg-[#1C7D5A]"
                              : m.rate >= 60
                                ? "bg-[#EAB33C]"
                                : "bg-rose-500"
                          }`}
                        style={{ height: `${h}%` }}
                      />
                    </div>
                    <span className="text-[10px] font-bold text-slate-400">
                      {toBnNumber(m.month.slice(5))}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-extrabold text-slate-900">
                পরীক্ষার ফলাফল অগ্রগতি
              </h2>
              <Link
                to="/guardian/exams?tab=results"
                className="text-xs font-bold text-[#1C7D5A] hover:underline"
              >
                মার্কশিট
              </Link>
            </div>
            {examTrend.length === 0 ? (
              <div className="h-32 flex items-center justify-center text-xs font-semibold text-slate-400 bg-slate-50 rounded-xl">
                এখনো কোনো পরীক্ষার ফলাফল প্রকাশিত হয়নি
              </div>
            ) : (
              <div className="space-y-3">
                {examTrend.map((ex) => (
                  <div key={ex.examId} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-700 truncate pr-2">{ex.examName}</span>
                      <span className="text-[#123628] shrink-0">
                        {toBnNumber(ex.pct)}%
                        {ex.avgGpa !== null ? ` • GPA ${toBnNumber(ex.avgGpa)}` : ""}
                      </span>
                    </div>
                    <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#123628] to-[#1C7D5A] transition-all duration-500"
                        style={{ width: `${Math.min(100, Math.max(4, ex.pct))}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          {/* Today's Routine */}
          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                    আজকের ক্লাস রুটিন
                  </h2>
                  <p className="text-[11px] font-semibold text-slate-400">
                    {activeChild.name} • {activeChild.class}
                  </p>
                </div>
              </div>
              <Link
                to="/guardian/academics?tab=routine"
                className="text-xs font-extrabold text-[#1C7D5A] hover:underline flex items-center gap-0.5"
              >
                পূর্ণ রুটিন <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {loading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[1, 2].map((i) => (
                  <div key={i} className="h-16 bg-slate-100 animate-pulse rounded-xl" />
                ))}
              </div>
            ) : todayRoutine.length === 0 ? (
              <div className="py-8 text-center rounded-xl bg-slate-50 border border-dashed border-slate-200 text-xs font-semibold text-slate-400">
                আজকের জন্য কোনো ক্লাস রুটিন নির্ধারিত নেই।
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {todayRoutine.map((period) => (
                  <div
                    key={period.id}
                    className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-100 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-extrabold text-slate-800 truncate">
                        {period.subject}
                      </p>
                      <p className="text-[11px] font-semibold text-slate-500 truncate">
                        শিক্ষক: {period.teacher}
                        {period.roomNumber ? ` • কক্ষ ${period.roomNumber}` : ""}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-[8px] bg-[#e8f5f0] text-[#123628] text-[11px] font-extrabold shrink-0">
                      {period.startTime} - {period.endTime}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Upcoming Homework + Services Strip */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
                  <BookCheck className="w-4 h-4 text-[#1C7D5A]" />
                  সাম্প্রতিক বাড়ির কাজ
                </h2>
                <Link
                  to="/guardian/academics?tab=homework"
                  className="text-xs font-bold text-[#1C7D5A] hover:underline"
                >
                  সব দেখুন
                </Link>
              </div>
              {upcomingHomework.length === 0 ? (
                <p className="text-xs text-slate-400 font-semibold py-6 text-center bg-slate-50 rounded-xl">
                  নতুন কোনো বাড়ির কাজ নেই
                </p>
              ) : (
                <div className="space-y-2.5">
                  {upcomingHomework.map((hw) => (
                    <div
                      key={hw.id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-slate-800 truncate">{hw.title}</p>
                        <p className="text-[10px] font-semibold text-slate-500">
                          {hw.subjectName} • শেষ: {toBnNumber(hw.dueDate)}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${hw.status === "Checked"
                            ? "bg-emerald-50 text-emerald-700"
                            : hw.status === "Submitted"
                              ? "bg-blue-50 text-blue-700"
                              : "bg-amber-50 text-amber-700"
                          }`}
                      >
                        {hw.status === "Checked"
                          ? "মূল্যায়িত"
                          : hw.status === "Submitted"
                            ? "জমা"
                            : "বাকি"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h2 className="text-sm font-extrabold text-slate-900">সেবা ও সুবিধা</h2>
                  <Link
                    to="/guardian/finance?tab=services"
                    className="text-xs font-bold text-[#1C7D5A] hover:underline"
                  >
                    বিস্তারিত
                  </Link>
                </div>
                <div className="space-y-2.5">
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                    <span className="flex items-center gap-2 text-xs font-bold text-slate-700">
                      <Utensils className="w-4 h-4 text-[#d97706]" />
                      বোর্ডিং
                    </span>
                    <span className="text-[11px] font-extrabold text-slate-600">
                      {services.boarding?.enrolled
                        ? services.boarding.residential_type || "সক্রিয়"
                        : "নিবন্ধিত নয়"}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                    <span className="flex items-center gap-2 text-xs font-bold text-slate-700">
                      <Bus className="w-4 h-4 text-blue-600" />
                      পরিবহন
                    </span>
                    <span className="text-[11px] font-extrabold text-slate-600 truncate max-w-[140px]">
                      {services.transport?.enrolled
                        ? services.transport.route_name || services.transport.stoppage || "সক্রিয়"
                        : "নিবন্ধিত নয়"}
                    </span>
                  </div>
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-100 flex items-center justify-between">
                    <span className="flex items-center gap-2 text-xs font-bold text-slate-700">
                      <Library className="w-4 h-4 text-[#1C7D5A]" />
                      লাইব্রেরি বই
                    </span>
                    <span className="text-[11px] font-extrabold text-slate-600">
                      {toBnNumber(services.issuedBooksCount || 0)}টি ইস্যু
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
            <h2 className="text-sm font-extrabold text-slate-900 mb-3">দ্রুত সেবা সমূহ</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {quickActions.map((act) => {
                const Icon = act.icon;
                return (
                  <Link
                    key={act.to}
                    to={act.to}
                    className="p-3 rounded-xl bg-slate-50 border border-slate-100 hover:border-[#1C7D5A]/40 hover:bg-[#e8f5f0]/60 transition-all flex items-center gap-2.5 group"
                  >
                    <div className="w-9 h-9 rounded-xl bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-extrabold text-slate-800">{act.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>

        {/* Notices Column */}
        <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between h-full">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#EAB33C]" />
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                  নোটিশ ও ঘোষণা
                </h2>
              </div>
              {notices.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-[#fef6e4] text-[#d97706] text-[10px] font-extrabold border border-amber-200/70">
                  {toBnNumber(notices.length)}টি
                </span>
              )}
            </div>

            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-20 bg-slate-100 animate-pulse rounded-xl" />
                ))}
              </div>
            ) : notices.length === 0 ? (
              <div className="py-12 text-center rounded-xl bg-slate-50 border border-dashed border-slate-200 text-xs font-semibold text-slate-400">
                নতুন কোনো নোটিশ বা ঘোষণা নেই।
              </div>
            ) : (
              <div className="space-y-3">
                {notices.map((n) => (
                  <div
                    key={n.id}
                    className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-100 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${n.priority === "high"
                            ? "bg-rose-50 text-rose-600"
                            : n.type === "Event"
                              ? "bg-blue-50 text-blue-700"
                              : "bg-[#e8f5f0] text-[#1C7D5A]"
                          }`}
                      >
                        {n.priority === "high"
                          ? "জরুরি"
                          : n.type === "Event"
                            ? "ইভেন্ট"
                            : n.type === "Holiday"
                              ? "ছুটি"
                              : "বিজ্ঞপ্তি"}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-400">
                        {n.date ? new Date(n.date).toLocaleDateString("bn-BD") : ""}
                      </span>
                    </div>
                    <p className="text-xs font-extrabold text-slate-800 line-clamp-1">{n.title}</p>
                    {n.summary && (
                      <p className="text-[11px] text-slate-500 line-clamp-2">{n.summary}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <Link
            to="/guardian/connect?tab=notices"
            className="mt-4 w-full py-2.5 rounded-[8px] bg-[#123628] hover:bg-[#1C7D5A] text-white text-xs font-extrabold text-center transition-colors block"
          >
            সব নোটিশ দেখুন
          </Link>
        </div>
      </div>
    </div>
  );
};

export default GuardianDashboard;
