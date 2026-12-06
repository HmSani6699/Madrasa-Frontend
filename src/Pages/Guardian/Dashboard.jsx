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
  Loader2,
  UserCircle,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import guardianService from "../../services/guardianService";
import ChildSelectorBar from "../../components/Guardian/ChildSelectorBar";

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

  const fetchOverview = useCallback(async () => {
    if (!activeChild?.id) {
      setOverview(null);
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await guardianService.getOverview(activeChild.id);
      if (res?.success) {
        setOverview(res.data);
      }
    } catch (err) {
      console.error("Failed to fetch guardian overview:", err);
    } finally {
      setLoading(false);
    }
  }, [activeChild?.id]);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  if (!activeChild || guardianChildren.length === 0) {
    return (
      <div className="bg-surface border border-border rounded-2xl p-10 text-center space-y-3">
        <div className="w-14 h-14 rounded-2xl bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center mx-auto">
          <Users className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-bold text-fg-main">কোনো শিক্ষার্থী সংযুক্ত নেই</h2>
        <p className="text-xs text-fg-muted max-w-md mx-auto">
          আপনার অভিভাবক অ্যাকাউন্টের সাথে এখনো কোনো শিক্ষার্থীর তথ্য পাওয়া যায়নি। অনুগ্রহ করে মাদ্রাসা অফিসে যোগাযোগ করুন।
        </p>
        <Link
          to="/guardian/profile"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1C7D5A] text-white text-xs font-bold"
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
  const todayRoutine = overview?.todayRoutine || [];
  const notices = overview?.notices || [];
  const allChildrenSummary = overview?.allChildrenSummary || [];
  const todayBadge = att.todayStatus ? STATUS_LABELS_BN[att.todayStatus] : null;

  const quickActions = [
    { label: "উপস্থিতি", to: "/guardian/attendance", icon: CalendarCheck },
    { label: "ফি ও বকেয়া", to: "/guardian/finance/fees", icon: Wallet },
    { label: "হিফজ খাতা", to: "/guardian/hifz", icon: BookOpen },
    { label: "পরীক্ষার ফলাফল", to: "/guardian/examination/results", icon: Award },
    { label: "ছুটির আবেদন", to: "/guardian/leave-application", icon: FileText },
    { label: "শিক্ষক যোগাযোগ", to: "/guardian/message", icon: MessageSquare },
  ];

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-500">
      {/* Compact Welcome Banner (Matched with Main Site Theme) */}
      <div className="bg-gradient-to-r from-[#123628] via-[#175740] to-[#1C7D5A] rounded-[8px] p-5 md:p-6 text-white shadow-sm relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-44 h-44 rounded-full bg-[#EAB33C]/15 blur-2xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center overflow-hidden shrink-0">
              {user?.photo ? (
                <img src={user.photo} alt={user.name} className="w-full h-full object-cover" />
              ) : (
                <UserCircle className="w-7 h-7 text-[#EAB33C]" />
              )}
            </div>
            <div>
              <p className="text-xs font-medium text-emerald-100/80">
                আসসালামু আলাইকুম • {currentMadrasa?.name || "অভিভাবক পোর্টাল"}
              </p>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight">
                {user?.name || "সম্মানিত অভিভাবক"}
              </h1>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/guardian/profile"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold transition-colors"
            >
              <UserCircle className="w-4 h-4 text-[#EAB33C]" />
              অভিভাবক প্রোফাইল
            </Link>
            <Link
              to="/guardian/finance/fees"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#EAB33C] hover:bg-[#d9a22e] text-[#123628] text-xs font-bold transition-colors"
            >
              <Wallet className="w-4 h-4" />
              ফি ও বকেয়া
            </Link>
          </div>
        </div>
      </div>

      {/* Multi-Child Selector Bar */}
      <ChildSelectorBar />

      {/* Multi-Child Comparative Strip (Only when parent has 2+ children) */}
      {allChildrenSummary.length > 1 && (
        <div className="bg-surface border border-border rounded-2xl p-4 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-bold text-fg-muted uppercase tracking-wider">
              সব সন্তানের আজকের সারসংক্ষেপ
            </h2>
            <Link
              to="/guardian/finance/fees"
              className="text-xs font-bold text-[#1C7D5A] hover:underline flex items-center gap-1"
            >
              সম্মিলিত ফি দেখুন <ChevronRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {allChildrenSummary.map((item) => {
              const isSelected = activeChild.id === item.id;
              const badge = item.todayStatus ? STATUS_LABELS_BN[item.todayStatus] : null;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    const found = guardianChildren.find((c) => c.id === item.id);
                    if (found) selectChild(found);
                  }}
                  className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${isSelected
                      ? "bg-[#e8f5f0]/70 dark:bg-[#1C7D5A]/15 border-[#1C7D5A]"
                      : "bg-background border-border hover:border-[#1C7D5A]/40"
                    }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-fg-main truncate">{item.name}</p>
                    <p className="text-[11px] text-fg-muted truncate">
                      {item.class || "শ্রেণি"}
                      {item.roll ? ` • রোল ${item.roll}` : ""}
                    </p>
                  </div>
                  <div className="text-right shrink-0 space-y-1">
                    {badge ? (
                      <span
                        className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold border ${badge.cls}`}
                      >
                        {badge.text}
                      </span>
                    ) : (
                      <span className="inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold bg-slate-100 text-slate-500">
                        হাজিরা হয়নি
                      </span>
                    )}
                    <p
                      className={`text-[11px] font-bold ${item.pendingDue > 0 ? "text-rose-600" : "text-emerald-600"
                        }`}
                    >
                      {item.pendingDue > 0
                        ? `বকেয়া: ৳${item.pendingDue.toLocaleString()}`
                        : "বকেয়া নেই"}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Active Child 4 Minimal KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-fg-muted">মাসিক উপস্থিতি</p>
            {loading ? (
              <div className="h-7 w-20 bg-slate-200 animate-pulse rounded mt-1" />
            ) : (
              <h3 className="text-2xl font-bold text-[#1C7D5A] mt-1">
                {att.rate !== null && att.rate !== undefined ? `${att.rate}%` : "—"}
              </h3>
            )}
            <p className="text-[11px] text-fg-muted mt-1 flex items-center gap-1.5">
              {todayBadge ? (
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${todayBadge.cls}`}>
                  আজ: {todayBadge.text}
                </span>
              ) : (
                <span>উপস্থিত: {att.present || 0} দিন</span>
              )}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A]">
            <CalendarCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-fg-muted">বকেয়া ফি</p>
            {loading ? (
              <div className="h-7 w-24 bg-slate-200 animate-pulse rounded mt-1" />
            ) : (
              <h3
                className={`text-2xl font-bold mt-1 ${(fin.pendingDue || 0) > 0 ? "text-rose-600" : "text-emerald-600"
                  }`}
              >
                ৳ {Number(fin.pendingDue || 0).toLocaleString()}
              </h3>
            )}
            <p className="text-[11px] text-fg-muted mt-1">
              সাম্প্রতিক পরিশোধ: ৳ {Number(fin.recentPaid || 0).toLocaleString()}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-amber-600">
            <Wallet className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-fg-muted">পরীক্ষার গড় ফলাফল</p>
            {loading ? (
              <div className="h-7 w-20 bg-slate-200 animate-pulse rounded mt-1" />
            ) : (
              <h3 className="text-2xl font-bold text-fg-main mt-1">
                {acad.avgScore !== null && acad.avgScore !== undefined
                  ? `${acad.avgScore}%`
                  : "—"}
              </h3>
            )}
            <p className="text-[11px] text-fg-muted mt-1">
              {acad.resultsCount ? `${acad.resultsCount}টি বিষয়ের মূল্যায়ন` : "ফলাফল এখনো প্রকাশিত হয়নি"}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-blue-50 dark:bg-blue-950/30 text-blue-600">
            <GraduationCap className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-fg-muted">
              {hifz ? "সর্বশেষ হিফজ সবক" : "আজকের ক্লাস"}
            </p>
            {loading ? (
              <div className="h-7 w-24 bg-slate-200 animate-pulse rounded mt-1" />
            ) : hifz?.sabak?.para ? (
              <h3 className="text-lg font-bold text-[#1C7D5A] mt-1">
                পারা {hifz.sabak.para}, পৃ. {hifz.sabak.page || "-"}
              </h3>
            ) : (
              <h3 className="text-2xl font-bold text-fg-main mt-1">
                {todayRoutine.length}টি ক্লাস
              </h3>
            )}
            <p className="text-[11px] text-fg-muted mt-1">
              {hifz?.date ? `তারিখ: ${hifz.date}` : `${activeChild.class || "রুটিন"}`}
            </p>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 text-emerald-600">
            <BookOpen className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left: Today's Routine & Quick Actions */}
        <div className="lg:col-span-2 space-y-5">
          <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <Clock className="w-5 h-5 text-[#1C7D5A]" />
                <div>
                  <h2 className="text-base font-bold text-fg-main">
                    আজকের ক্লাস রুটিন ({activeChild.name})
                  </h2>
                  <p className="text-[11px] text-fg-muted">
                    {activeChild.class}
                    {activeChild.section ? ` (${activeChild.section})` : ""}
                  </p>
                </div>
              </div>
              <Link
                to="/guardian/academic/routine"
                className="text-xs font-bold text-[#1C7D5A] hover:underline flex items-center gap-1"
              >
                পূর্ণ রুটিন <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {loading ? (
              <div className="py-8 flex justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A]" />
              </div>
            ) : todayRoutine.length === 0 ? (
              <div className="py-8 text-center rounded-xl bg-background border border-dashed border-border text-xs text-fg-muted">
                আজকের জন্য কোনো ক্লাস রুটিন নির্ধারিত নেই।
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {todayRoutine.map((period, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl bg-background border border-border flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-fg-main truncate">{period.subject}</p>
                      <p className="text-[11px] text-fg-muted truncate">
                        শিক্ষক: {period.teacher}
                        {period.roomNumber ? ` • কক্ষ ${period.roomNumber}` : ""}
                      </p>
                    </div>
                    <span className="px-2.5 py-1 rounded-lg bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A] text-[11px] font-bold shrink-0">
                      {period.startTime} - {period.endTime}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Quick Actions Grid */}
          <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs">
            <h2 className="text-sm font-bold text-fg-main mb-3">দ্রুত সেবা সমূহ</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {quickActions.map((act) => {
                const Icon = act.icon;
                return (
                  <Link
                    key={act.to}
                    to={act.to}
                    className="p-3.5 rounded-xl bg-background border border-border hover:border-[#1C7D5A]/50 hover:bg-[#e8f5f0]/40 transition-all flex items-center gap-3 group"
                  >
                    <div className="w-9 h-9 rounded-lg bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-bold text-fg-main">{act.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right: Notices & Alerts */}
        <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#EAB33C]" />
                <h2 className="text-base font-bold text-fg-main">নোটিশ ও বার্তা</h2>
              </div>
              {notices.length > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold border border-amber-200">
                  {notices.length}টি
                </span>
              )}
            </div>

            {notices.length === 0 ? (
              <div className="py-10 text-center rounded-xl bg-background border border-dashed border-border text-xs text-fg-muted">
                নতুন কোনো নোটিশ বা বার্তা নেই।
              </div>
            ) : (
              <div className="space-y-3">
                {notices.map((n) => (
                  <div
                    key={n.id}
                    className="p-3 rounded-xl bg-background border border-border space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                          n.type === "Event"
                            ? "bg-blue-50 text-blue-700"
                            : "bg-[#e8f5f0] text-[#1C7D5A]"
                        }`}
                      >
                        {n.type === "Event"
                          ? "ইভেন্ট"
                          : n.type === "Notice"
                          ? "বিজ্ঞপ্তি"
                          : n.type === "Exam"
                          ? "পরীক্ষা"
                          : n.type}
                      </span>
                      <span className="text-[10px] text-fg-muted">
                        {n.date ? new Date(n.date).toLocaleDateString("bn-BD") : ""}
                      </span>
                    </div>
                    <p className="text-xs font-bold text-fg-main line-clamp-1">{n.title}</p>
                    {n.summary && (
                      <p className="text-[11px] text-fg-muted line-clamp-2">{n.summary}</p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <Link
            to="/guardian/notice"
            className="mt-4 w-full py-2.5 rounded-xl bg-[#123628] hover:bg-[#1C7D5A] text-white text-xs font-bold text-center transition-colors block"
          >
            সব নোটিশ দেখুন
          </Link>
        </div>
      </div>
    </div>
  );
};

export default GuardianDashboard;
