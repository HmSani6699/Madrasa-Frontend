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
import { toBnNumber } from "../../utils/admissionHelpers";
import { TeacherHero } from "../../components/Teacher/TeacherUI";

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
    cls: "bg-emerald-600 text-white border-emerald-600",
  },
  finished: {
    label: "সম্পন্ন",
    cls: "bg-emerald-50/80 text-emerald-700 border-emerald-200/70",
  },
  upcoming: {
    label: "আসন্ন",
    cls: "bg-amber-50/80 text-amber-700 border-amber-200/70",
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
      sub: `আজকের পিরিয়ড: ${toBnNumber(stats.todayClassesCount ?? 0)}টি`,
      icon: CalendarDays,
      cls: "text-[#1C7D5A] bg-[#e8f5f0]",
      to: "/teacher/academics?tab=schedule",
    },
    {
      label: "নির্ধারিত বিষয়",
      value: stats.assignedSubjects ?? 0,
      sub: `চলমান বাড়ির কাজ: ${toBnNumber(stats.activeHomeworkCount ?? 0)}টি`,
      icon: BookOpen,
      cls: "text-[#d97706] bg-[#fef6e4]",
      to: "/teacher/academics?tab=subjects",
    },
    {
      label: "আমার শিক্ষার্থী",
      value: stats.myStudents ?? 0,
      sub:
        todayAtt.markedCount > 0
          ? `আজ উপস্থিত: ${toBnNumber(todayAtt.present || 0)} জন`
          : "আজকের হাজিরা নেওয়া হয়নি",
      icon: Users,
      cls: "text-[#16a34a] bg-[#e7f8ef]",
      to: "/teacher/students?tab=list",
    },
    {
      label: "অপেক্ষমাণ ছুটির আবেদন",
      value: stats.pendingLeavesCount ?? 0,
      sub:
        stats.unreadMessagesCount > 0
          ? `অপঠিত বার্তা: ${toBnNumber(stats.unreadMessagesCount)}টি`
          : `অভিভাবক বার্তা: ${toBnNumber(stats.guardianMessagesCount ?? 0)}টি`,
      icon: ClipboardList,
      cls: "text-blue-600 bg-blue-50",
      to: "/teacher/students?tab=leave",
    },
  ];

  const quickActions = [
    { label: "দৈনিক উপস্থিতি", to: "/teacher/attendance?tab=daily", icon: UserCheck },
    { label: "বাড়ির কাজ", to: "/teacher/homework?tab=manage", icon: BookOpen },
    { label: "নম্বর এন্ট্রি", to: "/teacher/exams?tab=marks", icon: GraduationCap },
    { label: "হিফজ খাতা", to: "/teacher/hifz", icon: FileSpreadsheet },
    { label: "ছুটির আবেদন", to: "/teacher/students?tab=leave", icon: FileText },
    { label: "অভিভাবক বার্তা", to: "/teacher/connect?tab=messages", icon: MessageSquare },
    { label: "আমার রুটিন", to: "/teacher/academics?tab=schedule", icon: Clock },
    { label: "আমার বেতন", to: "/teacher/salary", icon: Wallet },
  ];

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      <TeacherHero
        eyebrow={`আসসালামু আলাইকুম • ${currentMadrasa?.name || "শিক্ষক প্যানেল"}${
          teacher.designation ? ` • ${teacher.designation}` : ""
        }`}
        title={displayName}
        subtitle={`আজ ${todayBn} • ${new Date().toLocaleDateString("bn-BD", {
          day: "numeric",
          month: "long",
          year: "numeric",
        })}${teacher.employeeID ? ` • আইডি: ${teacher.employeeID}` : ""}`}
        avatar={avatarSrc}
        icon={UserCircle}
        actions={
          <>
            <Link
              to="/teacher/attendance?tab=daily"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-xs sm:text-sm font-extrabold shadow-sm transition-colors"
            >
              <UserCheck className="w-4 h-4" />
              আজকের হাজিরা নিন
            </Link>
            <Link
              to="/teacher/profile"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-white text-xs sm:text-sm font-bold backdrop-blur-xs transition-colors"
            >
              <UserCircle className="w-4 h-4 text-[#F2B83B]" />
              আমার প্রোফাইল
            </Link>
          </>
        }
      />

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card, idx) => {
          const Icon = card.icon;
          return (
            <Link
              key={idx}
              to={card.to}
              className="bg-white border border-slate-100 rounded-2xl p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] hover:border-[#1C7D5A]/40 hover:shadow-[0_12px_26px_-14px_rgba(28,125,90,0.28)] transition-all flex flex-col justify-between gap-2.5 group"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-500">{card.label}</p>
                <div
                  className={`w-9 h-9 rounded-xl ${card.cls} flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform`}
                >
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div>
                {loading ? (
                  <div className="h-7 w-16 bg-slate-100 animate-pulse rounded" />
                ) : (
                  <h3 className="text-2xl sm:text-[28px] font-black text-slate-900 leading-none group-hover:text-[#1C7D5A] transition-colors">
                    {toBnNumber(card.value)}
                  </h3>
                )}
                <p className="text-[11px] font-semibold text-slate-400 mt-1.5 truncate">
                  {card.sub}
                </p>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Left Column */}
        <div className="lg:col-span-2 space-y-5">
          {/* Today's Class Schedule */}
          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center">
                  <Clock className="w-4 h-4" />
                </div>
                <div>
                  <h2 className="text-base font-extrabold text-slate-900">
                    আজকের ক্লাস রুটিন ({todayBn})
                  </h2>
                  <p className="text-[11px] font-medium text-slate-500">
                    আপনার নির্ধারিত পিরিয়ড ও শ্রেণিকক্ষের সময়সূচী
                  </p>
                </div>
              </div>
              <Link
                to="/teacher/academics?tab=schedule"
                className="text-xs font-extrabold text-[#1C7D5A] hover:underline flex items-center gap-1"
              >
                সাপ্তাহিক রুটিন <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {loading ? (
              <div className="py-10 flex justify-center">
                <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A]" />
              </div>
            ) : todaySchedule.length === 0 ? (
              <div className="py-10 text-center rounded-xl bg-[#f4f8f6] border border-dashed border-slate-200 space-y-1.5">
                <p className="text-xs font-bold text-slate-700">
                  আজকের জন্য কোনো ক্লাস রুটিন নির্ধারিত নেই।
                </p>
                <p className="text-[11px] text-slate-500">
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
                          ? "bg-[#e8f5f0]/75 border-[#1C7D5A]/40"
                          : "bg-[#f8faf9] border-slate-100 hover:border-[#1C7D5A]/30"
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div className="px-3 py-2 rounded-[8px] bg-white border border-slate-200/70 text-center shrink-0 min-w-[96px]">
                          <p className="text-xs font-extrabold text-[#1C7D5A]">
                            {item.startTime}
                          </p>
                          <p className="text-[10px] font-semibold text-slate-400">
                            থেকে {item.endTime}
                          </p>
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-sm font-extrabold text-slate-900 truncate">
                            {item.subject}
                          </h4>
                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-500 font-medium mt-0.5">
                            <span className="flex items-center gap-1">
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
                          to="/teacher/attendance?tab=daily"
                          className="px-3 py-1.5 rounded-[8px] bg-white border border-slate-200 hover:border-[#1C7D5A] text-[11px] font-bold text-slate-700 hover:text-[#1C7D5A] transition-colors"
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
          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
            <h2 className="text-sm font-extrabold text-slate-900 mb-3.5">দ্রুত কার্যক্রম</h2>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {quickActions.map((act) => {
                const Icon = act.icon;
                return (
                  <Link
                    key={act.to}
                    to={act.to}
                    className="p-3.5 rounded-xl bg-[#f8faf9] border border-slate-100 hover:border-[#1C7D5A]/45 hover:bg-[#e8f5f0]/50 transition-all flex flex-col items-center text-center gap-2 group"
                  >
                    <div className="w-9 h-9 rounded-xl bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                      <Icon className="w-4 h-4" />
                    </div>
                    <span className="text-xs font-bold text-slate-800">{act.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Recent Homework Summary */}
          {recentHomework.length > 0 && (
            <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
              <div className="flex items-center justify-between mb-3.5">
                <h2 className="text-sm font-extrabold text-slate-900">সাম্প্রতিক বাড়ির কাজ</h2>
                <Link
                  to="/teacher/homework?tab=evaluation"
                  className="text-xs font-extrabold text-[#1C7D5A] hover:underline flex items-center gap-1"
                >
                  সব দেখুন <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {recentHomework.slice(0, 4).map((hw) => (
                  <div
                    key={hw.id}
                    className="p-3.5 rounded-xl bg-[#f8faf9] border border-slate-100 flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-slate-900 truncate">{hw.title}</p>
                      <p className="text-[11px] font-medium text-slate-500 mt-0.5 truncate">
                        {hw.className} • {hw.subjectName}
                      </p>
                    </div>
                    <span className="text-[10px] font-bold text-[#1C7D5A] bg-[#e8f5f0] px-2 py-0.5 rounded-full shrink-0">
                      {hw.dueDate ? new Date(hw.dueDate).toLocaleDateString("bn-BD") : "—"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right Column */}
        <div className="space-y-5">
          {/* Notice Board */}
          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-lg bg-[#fef6e4] text-[#d97706] flex items-center justify-center">
                    <Bell className="w-4 h-4" />
                  </div>
                  <h2 className="text-base font-extrabold text-slate-900">নোটিশ বোর্ড</h2>
                </div>
                {notices.length > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-extrabold border border-amber-200/70">
                    {toBnNumber(notices.length)}টি
                  </span>
                )}
              </div>

              {notices.length === 0 ? (
                <div className="py-8 text-center rounded-xl bg-[#f4f8f6] border border-dashed border-slate-200 text-xs font-medium text-slate-500">
                  নতুন কোনো নোটিশ বা বিজ্ঞপ্তি নেই।
                </div>
              ) : (
                <div className="space-y-2.5">
                  {notices.map((n) => (
                    <div
                      key={n.id}
                      className="p-3 rounded-xl bg-[#f8faf9] border border-slate-100 space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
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
                        <span className="text-[10px] font-medium text-slate-400">
                          {n.date ? new Date(n.date).toLocaleDateString("bn-BD") : ""}
                        </span>
                      </div>
                      <p className="text-xs font-bold text-slate-900 line-clamp-1">{n.title}</p>
                      {n.summary && (
                        <p className="text-[11px] text-slate-500 line-clamp-2">{n.summary}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <Link
              to="/teacher/connect?tab=notices"
              className="mt-4 w-full py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold text-center transition-colors block"
            >
              সব নোটিশ দেখুন
            </Link>
          </div>

          {/* Guardian Messages Preview */}
          <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center">
                  <MessageSquare className="w-4 h-4" />
                </div>
                <h2 className="text-base font-extrabold text-slate-900">অভিভাবক বার্তা</h2>
                {stats.unreadMessagesCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 text-[10px] font-extrabold border border-rose-200/70">
                    {toBnNumber(stats.unreadMessagesCount)} অপঠিত
                  </span>
                )}
              </div>
              <Link
                to="/teacher/connect?tab=messages"
                className="text-xs font-extrabold text-[#1C7D5A] hover:underline"
              >
                সব দেখুন
              </Link>
            </div>

            {recentMessages.length === 0 ? (
              <div className="py-8 text-center rounded-xl bg-[#f4f8f6] border border-dashed border-slate-200 text-xs font-medium text-slate-500">
                অভিভাবকদের কাছ থেকে নতুন কোনো বার্তা নেই।
              </div>
            ) : (
              <div className="space-y-2.5">
                {recentMessages.slice(0, 3).map((m) => (
                  <Link
                    key={m.id}
                    to="/teacher/connect?tab=messages"
                    className={`block p-3 rounded-xl border hover:border-[#1C7D5A]/40 transition-colors space-y-1 ${
                      m.sender === "guardian" && !m.isRead
                        ? "bg-[#e8f5f0]/50 border-[#1C7D5A]/30"
                        : "bg-[#f8faf9] border-slate-100"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-slate-900 truncate">
                        {m.guardianName}
                      </span>
                      <span className="text-[10px] font-medium text-slate-400 shrink-0">
                        {m.created_at ? new Date(m.created_at).toLocaleDateString("bn-BD") : ""}
                      </span>
                    </div>
                    {m.studentName && (
                      <p className="text-[10px] font-bold text-[#1C7D5A]">
                        শিক্ষার্থী: {m.studentName}
                      </p>
                    )}
                    <p className="text-[11px] text-slate-500 line-clamp-2">{m.message}</p>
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
