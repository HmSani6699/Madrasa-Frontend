import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Users,
  BookOpen,
  Clock,
  Bell,
  ChevronRight,
  LayoutGrid,
  UserCheck,
  GraduationCap,
  CalendarDays,
  FileSpreadsheet,
  MessageSquare,
  Wallet,
  UserCircle,
  ClipboardList,
  Loader2,
  MapPin,
  FileText,
} from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import teacherService from "../../services/teacherService";

const DAY_LABELS_BN = {
  Saturday: "শনিবার",
  Sunday: "রবিবার",
  Monday: "সোমবার",
  Tuesday: "মঙ্গলবার",
  Wednesday: "বুধবার",
  Thursday: "বৃহস্পতিবার",
  Friday: "শুক্রবার",
};

const PERIOD_STATUS_BN = {
  ongoing: {
    label: "চলমান",
    cls: "bg-[#1C7D5A] text-white border-[#1C7D5A]",
  },
  finished: {
    label: "সম্পন্ন",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800",
  },
  upcoming: {
    label: "আসন্ন",
    cls: "bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800",
  },
};

const TeachersDashboard = () => {
  const { user, currentMadrasa } = useAuth();
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchOverview = useCallback(async () => {
    try {
      setLoading(true);
      const res = await teacherService.getOverview();
      if (res?.success) {
        setOverview(res.data);
      }
    } catch (err) {
      console.error("Failed to fetch teacher overview:", err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOverview();
  }, [fetchOverview]);

  const teacher = overview?.teacher || {};
  const stats = overview?.stats || {};
  const todaySchedule = overview?.todaySchedule || [];
  const todayAtt = overview?.todayAttendanceSummary || {};
  const recentHomework = overview?.recentHomework || [];
  const recentMessages = overview?.recentMessages || [];
  const notices = overview?.notices || [];

  const displayName = teacher.name || user?.name || "সম্মানিত শিক্ষক";
  const avatarSrc = teacher.photo || user?.avatar || "";
  const todayBn = DAY_LABELS_BN[overview?.todayDayName] || "আজ";

  const kpiCards = [
    {
      label: "নির্ধারিত ক্লাস",
      value: stats.assignedClasses ?? 0,
      sub: `আজকের পিরিয়ড: ${stats.todayClassesCount ?? 0}টি`,
      icon: CalendarDays,
      cls: "text-[#1C7D5A] bg-[#e8f5f0] dark:bg-[#1C7D5A]/20",
      to: "/teacher/academic/schedule",
    },
    {
      label: "নির্ধারিত বিষয়",
      value: stats.assignedSubjects ?? 0,
      sub: `চলমান বাড়ির কাজ: ${stats.activeHomeworkCount ?? 0}টি`,
      icon: BookOpen,
      cls: "text-amber-600 bg-amber-50 dark:bg-amber-950/30",
      to: "/teacher/academic/subjects",
    },
    {
      label: "আমার শিক্ষার্থী",
      value: stats.myStudents ?? 0,
      sub:
        todayAtt.markedCount > 0
          ? `আজ উপস্থিত: ${todayAtt.present || 0} জন`
          : "আজকের হাজিরা নেওয়া হয়নি",
      icon: Users,
      cls: "text-emerald-600 bg-emerald-50 dark:bg-emerald-950/30",
      to: "/teacher/student/list",
    },
    {
      label: "অপেক্ষমাণ ছুটির আবেদন",
      value: stats.pendingLeavesCount ?? 0,
      sub: `অভিভাবক বার্তা: ${stats.guardianMessagesCount ?? 0}টি`,
      icon: ClipboardList,
      cls: "text-blue-600 bg-blue-50 dark:bg-blue-950/30",
      to: "/teacher/student/leave",
    },
  ];

  const quickActions = [
    { label: "দৈনিক উপস্থিতি", to: "/teacher/attendance/daily", icon: UserCheck },
    { label: "বাড়ির কাজ", to: "/teacher/homework/add", icon: BookOpen },
    { label: "নম্বর এন্ট্রি", to: "/teacher/exam/marks", icon: GraduationCap },
    { label: "হিফজ খাতা", to: "/teacher/hifz/dashboard", icon: FileSpreadsheet },
    { label: "ছুটির আবেদন", to: "/teacher/student/leave", icon: FileText },
    { label: "অভিভাবক বার্তা", to: "/teacher/message", icon: MessageSquare },
    { label: "আমার রুটিন", to: "/teacher/academic/schedule", icon: Clock },
    { label: "আমার বেতন", to: "/teacher/finance/salary", icon: Wallet },
  ];

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-500">
      {/* Compact Welcome Banner (Matched with Madrasa Sheba Theme) */}
      <div className="bg-gradient-to-r from-[#123628] via-[#175740] to-[#1C7D5A] rounded-2xl p-5 md:p-6 text-white shadow-sm relative overflow-hidden">
        <div className="absolute -right-10 -top-10 w-44 h-44 rounded-full bg-[#EAB33C]/15 blur-2xl pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 md:w-14 md:h-14 rounded-2xl bg-white/15 border border-white/20 flex items-center justify-center overflow-hidden shrink-0">
              {avatarSrc ? (
                <img src={avatarSrc} alt={displayName} className="w-full h-full object-cover" />
              ) : (
                <UserCircle className="w-7 h-7 text-[#EAB33C]" />
              )}
            </div>
            <div>
              <p className="text-xs font-medium text-emerald-100/85">
                আসসালামু আলাইকুম • {currentMadrasa?.name || "শিক্ষক প্যানেল"}
                {teacher.designation ? ` • ${teacher.designation}` : ""}
              </p>
              <h1 className="text-xl md:text-2xl font-bold tracking-tight">
                {displayName}
              </h1>
              <p className="text-[11px] text-emerald-100/75 mt-0.5">
                আজ {todayBn} •{" "}
                {new Date().toLocaleDateString("bn-BD", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
                {teacher.employeeID ? ` • আইডি: ${teacher.employeeID}` : ""}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/teacher/attendance/daily"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#EAB33C] hover:bg-[#d9a22e] text-[#123628] text-xs font-bold transition-colors"
            >
              <UserCheck className="w-4 h-4" />
              আজকের হাজিরা নিন
            </Link>
            <Link
              to="/teacher/profile"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold transition-colors"
            >
              <UserCircle className="w-4 h-4 text-[#EAB33C]" />
              আমার প্রোফাইল
            </Link>
          </div>
        </div>
      </div>

      {/* 4 Minimal KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {kpiCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <Link
              key={idx}
              to={card.to}
              className="bg-surface border border-border rounded-2xl p-5 shadow-xs hover:border-[#1C7D5A]/40 transition-all flex items-center justify-between group"
            >
              <div className="min-w-0 pr-2">
                <p className="text-xs font-semibold text-fg-muted">{card.label}</p>
                {loading ? (
                  <div className="h-7 w-16 bg-slate-200 dark:bg-slate-700 animate-pulse rounded mt-1" />
                ) : (
                  <h3 className="text-2xl font-bold text-fg-main mt-1 group-hover:text-[#1C7D5A] transition-colors">
                    {card.value}
                  </h3>
                )}
                <p className="text-[11px] text-fg-muted mt-1 truncate">{card.sub}</p>
              </div>
              <div className={`p-3 rounded-xl ${card.cls} shrink-0 group-hover:scale-105 transition-transform`}>
                <Icon className="w-5 h-5" />
              </div>
            </Link>
          );
        })}
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left Column (Today's Classes + Quick Actions + Recent Homework) */}
        <div className="lg:col-span-2 space-y-5">
          {/* Today's Class Schedule */}
          <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A] flex items-center justify-center">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-base font-bold text-fg-main">
                    আজকের ক্লাস রুটিন ({todayBn})
                  </h2>
                  <p className="text-[11px] text-fg-muted">
                    আপনার নির্ধারিত পিরিয়ড ও শ্রেণিকক্ষের সময়সূচী
                  </p>
                </div>
              </div>
              <Link
                to="/teacher/academic/schedule"
                className="text-xs font-bold text-[#1C7D5A] hover:underline flex items-center gap-1"
              >
                সাপ্তাহিক রুটিন <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {loading ? (
              <div className="py-10 flex justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A]" />
              </div>
            ) : todaySchedule.length === 0 ? (
              <div className="py-10 text-center rounded-xl bg-background border border-dashed border-border space-y-1.5">
                <p className="text-xs font-semibold text-fg-main">
                  আজকের জন্য কোনো ক্লাস রুটিন নির্ধারিত নেই।
                </p>
                <p className="text-[11px] text-fg-muted">
                  সম্পূর্ণ সাপ্তাহিক রুটিন দেখতে &ldquo;সাপ্তাহিক রুটিন&rdquo; বাটনে ক্লিক করুন।
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {todaySchedule.map((item, idx) => {
                  const statusMeta = PERIOD_STATUS_BN[item.status] || PERIOD_STATUS_BN.upcoming;
                  return (
                    <div
                      key={item.id || idx}
                      className={`p-3.5 rounded-xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                        item.status === "ongoing"
                          ? "bg-[#e8f5f0]/70 dark:bg-[#1C7D5A]/15 border-[#1C7D5A]/40"
                          : "bg-background border-border hover:border-[#1C7D5A]/30"
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="px-3 py-2 rounded-lg bg-surface border border-border text-center shrink-0 min-w-[96px]">
                          <p className="text-xs font-bold text-[#1C7D5A]">
                            {item.startTime}
                          </p>
                          <p className="text-[10px] text-fg-muted">
                            থেকে {item.endTime}
                          </p>
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-sm font-bold text-fg-main truncate">
                            {item.subject}
                          </h4>
                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-fg-muted mt-0.5">
                            <span className="flex items-center gap-1 font-medium">
                              <LayoutGrid className="w-3 h-3 text-[#1C7D5A]" />
                              {item.className}
                              {item.sectionName ? ` (${item.sectionName})` : ""}
                            </span>
                            {item.roomNumber && (
                              <span className="flex items-center gap-1">
                                <MapPin className="w-3 h-3 text-[#EAB33C]" />
                                কক্ষ {item.roomNumber}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border ${statusMeta.cls}`}
                        >
                          {statusMeta.label}
                        </span>
                        <Link
                          to="/teacher/attendance/daily"
                          className="px-3 py-1.5 rounded-lg bg-surface border border-border hover:border-[#1C7D5A] text-[11px] font-bold text-fg-main hover:text-[#1C7D5A] transition-colors"
                        >
                          হাজিরা
                        </Link>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Quick Actions Grid */}
          <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs">
            <h2 className="text-sm font-bold text-fg-main mb-3">দ্রুত কার্যক্রম</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {quickActions.map((act) => {
                const Icon = act.icon;
                return (
                  <Link
                    key={act.to}
                    to={act.to}
                    className="p-3.5 rounded-xl bg-background border border-border hover:border-[#1C7D5A]/50 hover:bg-[#e8f5f0]/40 dark:hover:bg-[#1C7D5A]/15 transition-all flex flex-col items-center text-center gap-2 group"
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

          {/* Recent Homework Summary */}
          {recentHomework.length > 0 && (
            <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs">
              <div className="flex items-center justify-between mb-3">
                <h2 className="text-sm font-bold text-fg-main">সাম্প্রতিক বাড়ির কাজ</h2>
                <Link
                  to="/teacher/homework/evaluation"
                  className="text-xs font-bold text-[#1C7D5A] hover:underline flex items-center gap-1"
                >
                  সব দেখুন <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {recentHomework.slice(0, 4).map((hw) => (
                  <div
                    key={hw.id}
                    className="p-3 rounded-xl bg-background border border-border flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-fg-main truncate">{hw.title}</p>
                      <p className="text-[11px] text-fg-muted mt-0.5 truncate">
                        {hw.className} • {hw.subjectName}
                      </p>
                    </div>
                    <span className="text-[10px] font-semibold text-[#1C7D5A] bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 px-2 py-0.5 rounded shrink-0">
                      {hw.dueDate ? new Date(hw.dueDate).toLocaleDateString("bn-BD") : "—"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column (Notices + Guardian Messages) */}
        <div className="space-y-5">
          {/* Notice Board */}
          <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <Bell className="w-4 h-4 text-[#EAB33C]" />
                  <h2 className="text-base font-bold text-fg-main">নোটিশ বোর্ড</h2>
                </div>
                {notices.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold border border-amber-200">
                    {notices.length}টি
                  </span>
                )}
              </div>

              {notices.length === 0 ? (
                <div className="py-8 text-center rounded-xl bg-background border border-dashed border-border text-xs text-fg-muted">
                  নতুন কোনো নোটিশ বা বিজ্ঞপ্তি নেই।
                </div>
              ) : (
                <div className="space-y-2.5">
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
                          {n.type === "Exam"
                            ? "পরীক্ষা"
                            : n.type === "Event"
                            ? "ইভেন্ট"
                            : "বিজ্ঞপ্তি"}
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
              to="/teacher/notice"
              className="mt-4 w-full py-2.5 rounded-xl bg-[#123628] hover:bg-[#1C7D5A] text-white text-xs font-bold text-center transition-colors block"
            >
              সব নোটিশ দেখুন
            </Link>
          </div>

          {/* Guardian Messages Preview */}
          <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <MessageSquare className="w-4 h-4 text-[#1C7D5A]" />
                <h2 className="text-base font-bold text-fg-main">অভিভাবক বার্তা</h2>
              </div>
              <Link
                to="/teacher/message"
                className="text-xs font-bold text-[#1C7D5A] hover:underline"
              >
                সব দেখুন
              </Link>
            </div>

            {recentMessages.length === 0 ? (
              <div className="py-8 text-center rounded-xl bg-background border border-dashed border-border text-xs text-fg-muted">
                অভিভাবকদের কাছ থেকে নতুন কোনো বার্তা নেই।
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentMessages.slice(0, 3).map((m) => (
                  <Link
                    key={m.id}
                    to="/teacher/message"
                    className="block p-3 rounded-xl bg-background border border-border hover:border-[#1C7D5A]/40 transition-colors space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-fg-main truncate">
                        {m.guardianName}
                      </span>
                      <span className="text-[10px] text-fg-muted shrink-0">
                        {m.created_at ? new Date(m.created_at).toLocaleDateString("bn-BD") : ""}
                      </span>
                    </div>
                    {m.studentName && (
                      <p className="text-[10px] font-semibold text-[#1C7D5A]">
                        শিক্ষার্থী: {m.studentName}
                      </p>
                    )}
                    <p className="text-[11px] text-fg-muted line-clamp-2">{m.message}</p>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default TeachersDashboard;
