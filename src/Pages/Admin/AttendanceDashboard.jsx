import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Activity,
  Sun,
  Sunset,
  Moon,
  ChevronDown,
  QrCode,
  Users,
  UserCheck,
  UserX,
  Clock,
  Fingerprint,
  TrendingUp,
  Printer,
  RefreshCw,
  CalendarDays,
  Loader2,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import { toast } from "react-hot-toast";
import axiosInstance from "../../api/axiosInstance";
import { toBnNumber, getStudentInitials, getAvatarTone } from "../../utils/admissionHelpers";

const SESSIONS = [
  { id: "সকাল", label: "সকাল", icon: Sun },
  { id: "দুপুর", label: "দুপুর", icon: Sun },
  { id: "বিকাল", label: "বিকাল", icon: Sunset },
  { id: "সন্ধ্যা", label: "সন্ধ্যা", icon: Moon },
];

const getLocalBdToday = () => {
  const now = new Date();
  const bd = new Date(now.getTime() + (now.getTimezoneOffset() + 360) * 60000);
  const y = bd.getFullYear();
  const m = String(bd.getMonth() + 1).padStart(2, "0");
  const d = String(bd.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const formatBengaliDateLabel = (dateStr) => {
  if (!dateStr) return "";
  try {
    const [y, m, d] = dateStr.split("-").map(Number);
    const dt = new Date(y, m - 1, d);
    const formatted = dt.toLocaleDateString("bn-BD", {
      weekday: "long",
      day: "numeric",
      month: "long",
    });
    const isToday = dateStr === getLocalBdToday();
    return isToday ? `আজ ${formatted}` : formatted;
  } catch {
    return dateStr;
  }
};

const formatTimeBn = (isoStr) => {
  if (!isoStr) return "";
  try {
    return new Date(isoStr).toLocaleTimeString("bn-BD", {
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
};

const STATUS_BADGE = {
  Present: { label: "উপস্থিত", cls: "bg-emerald-50 text-emerald-700 border border-emerald-200/70" },
  Absent: { label: "অনুপস্থিত", cls: "bg-rose-50 text-rose-700 border border-rose-200/70" },
  Late: { label: "দেরিতে", cls: "bg-amber-50 text-amber-700 border border-amber-200/70" },
  Leave: { label: "ছুটি", cls: "bg-blue-50 text-blue-700 border border-blue-200/70" },
  Excused: { label: "অনুমোদিত ছুটি", cls: "bg-blue-50 text-blue-700 border border-blue-200/70" },
};

const pct = (part, total) => {
  const t = Number(total || 0);
  if (t <= 0) return "0.0%";
  return `${((Number(part || 0) / t) * 100).toFixed(1)}%`;
};

const WeeklyTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-lg px-3.5 py-2.5 text-xs space-y-1">
      <p className="font-extrabold text-slate-800">{label} বার</p>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="flex items-center justify-between gap-4 font-bold">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
            {entry.name}
          </span>
          <span className="text-slate-900">{toBnNumber(entry.value)} জন</span>
        </div>
      ))}
    </div>
  );
};

const ClassTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-lg px-3.5 py-2.5 text-xs space-y-1">
      <p className="font-extrabold text-slate-800">{label}</p>
      {payload.map((entry) => (
        <div key={entry.dataKey} className="flex items-center justify-between gap-4 font-bold">
          <span className="flex items-center gap-1.5 text-slate-600">
            <span className="w-2 h-2 rounded-full" style={{ backgroundColor: entry.color }} />
            {entry.name}
          </span>
          <span className="text-slate-900">{toBnNumber(entry.value)} জন</span>
        </div>
      ))}
    </div>
  );
};

const AttendanceDashboard = () => {
  const navigate = useNavigate();
  const [selectedDate, setSelectedDate] = useState(getLocalBdToday);
  const [selectedSession, setSelectedSession] = useState("সকাল");
  const [sessionMenuOpen, setSessionMenuOpen] = useState(false);
  const [activeTab, setActiveTab] = useState("live"); // "live" | "report"

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dashboard, setDashboard] = useState({
    stats: {
      totalStudents: 0,
      present: 0,
      absent: 0,
      late: 0,
      leave: 0,
      markedCount: 0,
      staffTotal: 0,
      staffPresent: 0,
      staffAbsent: 0,
      staffLate: 0,
      staffLeave: 0,
      staffMarked: 0,
    },
    weeklyTrend: [],
    classBreakdown: [],
    liveCheckIns: [],
  });

  const sessionDropdownRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (sessionDropdownRef.current && !sessionDropdownRef.current.contains(e.target)) {
        setSessionMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const fetchDashboard = useCallback(
    async (silent = false) => {
      try {
        if (silent) setRefreshing(true);
        else setLoading(true);
        const res = await axiosInstance.get("/v1/attendance/dashboard", {
          params: { date: selectedDate },
        });
        if (res.data?.success && res.data?.data) {
          setDashboard(res.data.data);
        }
      } catch (err) {
        console.error("Failed to fetch attendance dashboard:", err);
        toast.error(err?.response?.data?.message || "হাজিরা ড্যাশবোর্ড লোড করা যায়নি");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [selectedDate]
  );

  useEffect(() => {
    fetchDashboard(false);
  }, [fetchDashboard]);

  const goToTakeAttendance = (mode = "manual") => {
    const params = new URLSearchParams();
    params.set("mode", mode);
    if (selectedDate) params.set("date", selectedDate);
    if (selectedSession) params.set("session", selectedSession);
    navigate(`/admin/attendance/take?${params.toString()}`);
  };

  const { stats, weeklyTrend, classBreakdown, liveCheckIns } = dashboard;
  const activeSession = SESSIONS.find((s) => s.id === selectedSession) || SESSIONS[0];
  const ActiveSessionIcon = activeSession.icon;

  const kpiCards = [
    {
      label: "মোট শিক্ষার্থী",
      value: toBnNumber(stats.totalStudents),
      sub: "সক্রিয় তালিকা",
      icon: Users,
      iconBg: "bg-[#eaf3ef]",
      iconColor: "text-[#1C7D5A]",
    },
    {
      label: "উপস্থিত",
      value: toBnNumber(stats.present),
      sub: pct(stats.present, stats.totalStudents),
      icon: UserCheck,
      iconBg: "bg-[#e7f8ef]",
      iconColor: "text-[#16a34a]",
    },
    {
      label: "অনুপস্থিত",
      value: toBnNumber(stats.absent),
      sub: pct(stats.absent, stats.totalStudents),
      icon: UserX,
      iconBg: "bg-[#feecec]",
      iconColor: "text-[#e11d48]",
    },
    {
      label: "দেরিতে",
      value: toBnNumber(stats.late),
      sub: pct(stats.late, stats.totalStudents),
      icon: Clock,
      iconBg: "bg-[#fef6e4]",
      iconColor: "text-[#d97706]",
    },
  ];

  const hasChartData = weeklyTrend.some((d) => d.present > 0 || d.absent > 0 || d.late > 0);
  const classChartData = classBreakdown.slice(0, 10);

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
              <Activity className="w-3.5 h-3.5 text-emerald-200" />
              রিয়েল-টাইম হাজিরা
            </span>
            <h1 className="text-2xl sm:text-[32px] font-extrabold text-white tracking-tight leading-tight">
              হাজিরা ড্যাশবোর্ড
            </h1>
            <p className="text-xs sm:text-sm font-medium text-emerald-50/90">
              {formatBengaliDateLabel(selectedDate)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3">
            {/* Session Dropdown */}
            <div ref={sessionDropdownRef} className="relative">
              <button
                type="button"
                onClick={() => setSessionMenuOpen((o) => !o)}
                className="px-4 py-2.5 rounded-[8px] bg-white/12 hover:bg-white/18 border border-white/20 text-white text-sm font-bold inline-flex items-center gap-2.5 backdrop-blur-xs transition-all cursor-pointer min-w-[128px] justify-between"
              >
                <span className="inline-flex items-center gap-2">
                  <ActiveSessionIcon className="w-4 h-4 text-emerald-100" />
                  {activeSession.label}
                </span>
                <ChevronDown className={`w-4 h-4 text-white/80 transition-transform ${sessionMenuOpen ? "rotate-180" : ""}`} />
              </button>

              {sessionMenuOpen && (
                <div className="absolute right-0 mt-2 w-40 bg-white rounded-[8px] border border-slate-100 shadow-xl py-1.5 z-30">
                  {SESSIONS.map((s) => {
                    const SIcon = s.icon;
                    const isSelected = s.id === selectedSession;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setSelectedSession(s.id);
                          setSessionMenuOpen(false);
                        }}
                        className={`w-full px-3.5 py-2 text-left text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${isSelected
                          ? "bg-[#eaf4f0] text-[#123628]"
                          : "text-slate-600 hover:bg-slate-50"
                          }`}
                      >
                        <SIcon className={`w-3.5 h-3.5 ${isSelected ? "text-[#1C7D5A]" : "text-slate-400"}`} />
                        {s.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* QR Scan Button */}
            <button
              type="button"
              onClick={() => goToTakeAttendance("qr")}
              className="px-4 py-2.5 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-bold inline-flex items-center gap-2 backdrop-blur-xs transition-all cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
              QR স্ক্যান
            </button>

            {/* Primary CTA: Navigate to Take Attendance Page */}
            <button
              type="button"
              onClick={() => goToTakeAttendance("manual")}
              className="px-5 py-2.5 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-sm font-extrabold inline-flex items-center gap-2 shadow-sm transition-all cursor-pointer"
            >
              <UserCheck className="w-4 h-4" />
              হাজিরা নিন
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
              key={card.label}
              className="bg-white rounded-2xl border border-slate-100 px-5 py-4 sm:py-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between gap-2.5"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs sm:text-[13px] font-bold text-slate-600">{card.label}</p>
                <div className={`w-9 h-9 rounded-xl ${card.iconBg} flex items-center justify-center shrink-0`}>
                  <Icon className={`w-4.5 h-4.5 ${card.iconColor}`} />
                </div>
              </div>
              <div>
                <p className="text-2xl sm:text-[28px] font-black text-slate-900 leading-none">
                  {loading ? "—" : card.value}
                </p>
                <p className="text-[11px] font-semibold text-slate-400 mt-1.5">{card.sub}</p>
              </div>
            </div>
          );
        })}
      </section>

      {/* ================= 3 ATTENDANCE METHOD CARDS ================= */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Card 1: QR Attendance */}
        <button
          type="button"
          onClick={() => goToTakeAttendance("qr")}
          className="group text-left bg-white rounded-2xl border border-slate-100 hover:border-[#1C7D5A]/40 p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] hover:shadow-[0_12px_26px_-14px_rgba(28,125,90,0.28)] transition-all cursor-pointer"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="w-12 h-12 rounded-xl bg-[#1C7D5A] text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
              <QrCode className="w-6 h-6" />
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              সক্রিয়
            </span>
          </div>
          <h3 className="text-[15px] font-extrabold text-slate-900 mt-4">QR অ্যাটেনডেন্স</h3>
          <p className="text-xs font-medium text-slate-400 mt-1">শিক্ষার্থী ID কার্ড স্ক্যান করুন</p>
        </button>

        {/* Card 2: Biometric */}
        <button
          type="button"
          onClick={() => goToTakeAttendance("biometric")}
          className="group text-left bg-white rounded-2xl border border-slate-100 hover:border-[#EAB33C]/50 p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] hover:shadow-[0_12px_26px_-14px_rgba(234,179,60,0.25)] transition-all cursor-pointer"
        >
          <div className="w-12 h-12 rounded-xl bg-[#e7a926] text-[#123628] flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
            <Fingerprint className="w-6 h-6" />
          </div>
          <h3 className="text-[15px] font-extrabold text-slate-900 mt-4">বায়োমেট্রিক</h3>
          <p className="text-xs font-medium text-slate-400 mt-1">ফিঙ্গারপ্রিন্ট ডিভাইস (শীঘ্রই)</p>
        </button>

        {/* Card 3: Manual Marking */}
        <button
          type="button"
          onClick={() => goToTakeAttendance("manual")}
          className="group text-left bg-white rounded-2xl border border-slate-100 hover:border-emerald-500/40 p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] hover:shadow-[0_12px_26px_-14px_rgba(22,163,74,0.24)] transition-all cursor-pointer"
        >
          <div className="w-12 h-12 rounded-xl bg-[#16a34a] text-white flex items-center justify-center shadow-sm group-hover:scale-105 transition-transform">
            <UserCheck className="w-6 h-6" />
          </div>
          <h3 className="text-[15px] font-extrabold text-slate-900 mt-4">ম্যানুয়াল মার্কিং</h3>
          <p className="text-xs font-medium text-slate-400 mt-1">ক্লাস ভিত্তিক বাল্ক হাজিরা</p>
        </button>
      </section>

      {/* ================= 2 ANALYTICS CHARTS ================= */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Weekly Attendance Trend */}
        <div className="bg-white rounded-2xl border border-slate-100 p-5 sm:p-6 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
          <div className="flex items-start justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <TrendingUp className="w-4.5 h-4.5 text-[#1C7D5A]" />
                সাপ্তাহিক হাজিরা ট্রেন্ড
              </h2>
              <p className="text-xs font-medium text-slate-400 mt-0.5">গত ৭ দিনের তুলনা</p>
            </div>
          </div>

          <div className="h-[250px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={weeklyTrend} margin={{ top: 8, right: 16, left: -12, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef2f6" />
                <XAxis
                  dataKey="dayLabel"
                  tick={{ fill: "#64748b", fontSize: 12, fontWeight: 600 }}
                  axisLine={{ stroke: "#e2e8f0" }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tickFormatter={(v) => toBnNumber(v)}
                  tick={{ fill: "#64748b", fontSize: 11, fontWeight: 600 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<WeeklyTooltip />} />
                <Line
                  type="monotone"
                  dataKey="present"
                  name="উপস্থিত"
                  stroke="#1C7D5A"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: "#1C7D5A", strokeWidth: 2, stroke: "#fff" }}
                  activeDot={{ r: 5 }}
                />
                <Line
                  type="monotone"
                  dataKey="absent"
                  name="অনুপস্থিত"
                  stroke="#dc2626"
                  strokeWidth={2.5}
                  dot={{ r: 3.5, fill: "#dc2626", strokeWidth: 2, stroke: "#fff" }}
                  activeDot={{ r: 5 }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-3 flex items-center justify-center gap-6 text-xs font-bold">
            <span className="inline-flex items-center gap-1.5 text-[#1C7D5A]">
              <span className="w-2.5 h-2.5 rounded-full bg-[#1C7D5A]" />
              উপস্থিত
            </span>
            <span className="inline-flex items-center gap-1.5 text-rose-600">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-600" />
              অনুপস্থিত
            </span>
            {!hasChartData && !loading && (
              <span className="text-[11px] font-medium text-slate-400">• এখনো ৭ দিনের ডেটা নেই</span>
            )}
          </div>
        </div>

        {/* Class-wise Attendance */}
        <div className="bg-white rounded-2xl border border-slate-100 p-5 sm:p-6 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
          <div className="flex items-start justify-between gap-2 mb-5">
            <div>
              <h2 className="text-base font-extrabold text-slate-900 flex items-center gap-2">
                <Users className="w-4.5 h-4.5 text-[#1C7D5A]" />
                ক্লাস ভিত্তিক উপস্থিতি
              </h2>
              <p className="text-xs font-medium text-slate-400 mt-0.5">আজকের উপস্থিতির চিত্র</p>
            </div>
          </div>

          {classChartData.length === 0 && !loading ? (
            <div className="h-[275px] flex items-center justify-center text-xs font-semibold text-slate-400">
              কোনো সক্রিয় ক্লাস পাওয়া যায়নি
            </div>
          ) : (
            <>
              <div className="h-[250px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={classChartData} margin={{ top: 8, right: 12, left: -12, bottom: 4 }} barGap={2}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef2f6" />
                    <XAxis
                      dataKey="class_name"
                      tick={{ fill: "#64748b", fontSize: 11, fontWeight: 600 }}
                      axisLine={{ stroke: "#e2e8f0" }}
                      tickLine={false}
                      interval={0}
                      tickFormatter={(v) => (String(v).length > 10 ? `${String(v).slice(0, 10)}…` : v)}
                    />
                    <YAxis
                      allowDecimals={false}
                      tickFormatter={(v) => toBnNumber(v)}
                      tick={{ fill: "#64748b", fontSize: 11, fontWeight: 600 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip content={<ClassTooltip />} />
                    <Bar dataKey="present" name="উপস্থিত" fill="#1C7D5A" radius={[5, 5, 0, 0]} maxBarSize={22} />
                    <Bar dataKey="absent" name="অনুপস্থিত" fill="#ef4444" radius={[5, 5, 0, 0]} maxBarSize={22} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
              <div className="mt-3 flex items-center justify-center gap-6 text-xs font-bold">
                <span className="inline-flex items-center gap-1.5 text-[#1C7D5A]">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#1C7D5A]" />
                  উপস্থিত
                </span>
                <span className="inline-flex items-center gap-1.5 text-rose-500">
                  <span className="w-2.5 h-2.5 rounded-sm bg-rose-500" />
                  অনুপস্থিত
                </span>
              </div>
            </>
          )}
        </div>
      </section>

      {/* ================= BOTTOM TABS: LIVE LOG / REPORT ================= */}
      <section className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="inline-flex items-center bg-[#f1f4f2] p-1 rounded-full border border-slate-200/70 self-start">
            <button
              type="button"
              onClick={() => setActiveTab("live")}
              className={`px-4 py-2 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 transition-all cursor-pointer ${activeTab === "live"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-500 hover:text-slate-700"
                }`}
            >
              <Activity className="w-3.5 h-3.5" />
              লাইভ লগ
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("report")}
              className={`px-4 py-2 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 transition-all cursor-pointer ${activeTab === "report"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-500 hover:text-slate-700"
                }`}
            >
              <Printer className="w-3.5 h-3.5" />
              রিপোর্ট
            </button>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative inline-flex items-center">
              <CalendarDays className="w-3.5 h-3.5 text-[#1C7D5A] absolute left-3 pointer-events-none" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                className="pl-9 pr-3 py-2 rounded-[8px] bg-white border border-slate-200 text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A]"
              />
            </div>
            <button
              type="button"
              onClick={() => fetchDashboard(true)}
              disabled={refreshing}
              className="p-2 rounded-xl bg-white border border-slate-200 hover:border-[#1C7D5A]/40 text-slate-600 hover:text-[#1C7D5A] transition-colors cursor-pointer"
              title="রিফ্রেশ করুন"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
            </button>
          </div>
        </div>

        {activeTab === "live" ? (
          <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <h2 className="text-base font-extrabold text-slate-900">লাইভ চেক-ইন</h2>
                {stats.staffTotal > 0 && (
                  <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-[11px] font-bold">
                    স্টাফ উপস্থিত: {toBnNumber(stats.staffPresent)} / {toBnNumber(stats.staffTotal)}
                  </span>
                )}
              </div>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                লাইভ
              </span>
            </div>

            {loading ? (
              <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-400">
                <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A]" />
                <p className="text-xs font-bold">হাজিরা তথ্য লোড হচ্ছে...</p>
              </div>
            ) : liveCheckIns.length === 0 ? (
              <div className="py-16 px-6 text-center space-y-4">
                <p className="text-sm font-semibold text-slate-500">আজ এখনো হাজিরা গ্রহণ হয়নি</p>
                <div className="flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => goToTakeAttendance("qr")}
                    className="px-4 py-2 rounded-xl bg-[#eaf4f0] hover:bg-[#d8ede4] text-[#123628] text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5 text-[#1C7D5A]" />
                    QR স্ক্যান শুরু করুন
                  </button>
                  <button
                    type="button"
                    onClick={() => goToTakeAttendance("manual")}
                    className="px-4 py-2 rounded-xl bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    হাজিরা নিন
                  </button>
                </div>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px]">
                  <thead className="bg-[#f8faf9] text-slate-500">
                    <tr>
                      <th className="px-6 py-3 text-left text-[11px] font-extrabold">নাম ও পরিচয়</th>
                      <th className="px-4 py-3 text-left text-[11px] font-extrabold">ধরন</th>
                      <th className="px-4 py-3 text-left text-[11px] font-extrabold">শ্রেণী / পদবী</th>
                      <th className="px-4 py-3 text-center text-[11px] font-extrabold">পদ্ধতি</th>
                      <th className="px-4 py-3 text-center text-[11px] font-extrabold">অবস্থা</th>
                      <th className="px-6 py-3 text-right text-[11px] font-extrabold">সময়</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {liveCheckIns.map((item) => {
                      const badge = STATUS_BADGE[item.status] || STATUS_BADGE.Present;
                      return (
                        <tr key={item.id} className="hover:bg-slate-50/70 transition-colors">
                          <td className="px-6 py-3">
                            <div className="flex items-center gap-3">
                              {item.photo ? (
                                <img
                                  src={item.photo}
                                  alt={item.name}
                                  className="w-8 h-8 rounded-full object-cover border border-slate-200 shrink-0"
                                />
                              ) : (
                                <div className={`w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-extrabold shrink-0 ${getAvatarTone(item.entity_id)}`}>
                                  {getStudentInitials(item.name)}
                                </div>
                              )}
                              <div>
                                <p className="text-sm font-bold text-slate-800">{item.name}</p>
                                <p className="text-[11px] font-medium text-slate-400">{item.code}</p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold ${item.type === "staff"
                                ? "bg-amber-50 text-amber-700"
                                : "bg-slate-100 text-slate-600"
                                }`}
                            >
                              {item.type === "staff" ? "স্টাফ" : "শিক্ষার্থী"}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs font-semibold text-slate-600">{item.meta || "—"}</td>
                          <td className="px-4 py-3 text-center">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${item.source === "qr"
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-500"
                                }`}
                            >
                              {item.source === "qr" ? "QR" : "ম্যানুয়াল"}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-center">
                            <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center ${badge.cls}`}>
                              {badge.label}
                            </span>
                          </td>
                          <td className="px-6 py-3 text-right text-xs font-semibold text-slate-400">
                            {formatTimeBn(item.updated_at)}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          /* ================= DAILY SUMMARY REPORT TAB ================= */
          <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-extrabold text-slate-900">ক্লাস ভিত্তিক হাজিরা রিপোর্ট</h2>
                <p className="text-xs font-medium text-slate-400 mt-0.5">
                  {formatBengaliDateLabel(selectedDate)} — সারসংক্ষেপ
                </p>
              </div>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <Printer className="w-3.5 h-3.5" />
                প্রিন্ট
              </button>
            </div>

            {classBreakdown.length === 0 ? (
              <div className="py-16 text-center text-sm font-semibold text-slate-400">
                কোনো ক্লাসের রিপোর্ট পাওয়া যায়নি
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px]">
                  <thead className="bg-[#f8faf9] text-slate-600">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-extrabold">ক্লাস</th>
                      <th className="px-4 py-3 text-center text-xs font-extrabold">মোট</th>
                      <th className="px-4 py-3 text-center text-xs font-extrabold text-emerald-700">উপস্থিত</th>
                      <th className="px-4 py-3 text-center text-xs font-extrabold text-rose-600">অনুপস্থিত</th>
                      <th className="px-4 py-3 text-center text-xs font-extrabold text-amber-600">দেরিতে</th>
                      <th className="px-4 py-3 text-center text-xs font-extrabold text-blue-600">ছুটি</th>
                      <th className="px-6 py-3 text-right text-xs font-extrabold">উপস্থিতির হার</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {classBreakdown.map((cls) => (
                      <tr key={cls.class_id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-6 py-3 text-sm font-bold text-slate-800">{cls.class_name}</td>
                        <td className="px-4 py-3 text-center text-sm font-bold text-slate-600">
                          {toBnNumber(cls.totalStudents)}
                        </td>
                        <td className="px-4 py-3 text-center text-sm font-bold text-emerald-600">
                          {toBnNumber(cls.present)}
                        </td>
                        <td className="px-4 py-3 text-center text-sm font-bold text-rose-600">
                          {toBnNumber(cls.absent)}
                        </td>
                        <td className="px-4 py-3 text-center text-sm font-bold text-amber-600">
                          {toBnNumber(cls.late)}
                        </td>
                        <td className="px-4 py-3 text-center text-sm font-bold text-blue-600">
                          {toBnNumber(cls.leave)}
                        </td>
                        <td className="px-6 py-3 text-right">
                          <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-extrabold">
                            {pct(cls.present, cls.totalStudents)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot className="bg-[#f4f8f6] font-extrabold text-slate-800 border-t border-slate-200/70">
                    <tr>
                      <td className="px-6 py-3 text-sm">মোট শিক্ষার্থী</td>
                      <td className="px-4 py-3 text-center text-sm">{toBnNumber(stats.totalStudents)}</td>
                      <td className="px-4 py-3 text-center text-sm text-emerald-700">{toBnNumber(stats.present)}</td>
                      <td className="px-4 py-3 text-center text-sm text-rose-600">{toBnNumber(stats.absent)}</td>
                      <td className="px-4 py-3 text-center text-sm text-amber-600">{toBnNumber(stats.late)}</td>
                      <td className="px-4 py-3 text-center text-sm text-blue-600">{toBnNumber(stats.leave)}</td>
                      <td className="px-6 py-3 text-right text-sm text-emerald-700">
                        {pct(stats.present, stats.totalStudents)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}

            {stats.staffTotal > 0 && (
              <div className="px-6 py-3.5 bg-slate-50/70 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-600">
                <span>শিক্ষক ও স্টাফ সারসংক্ষেপ</span>
                <div className="flex flex-wrap items-center gap-3">
                  <span>মোট: {toBnNumber(stats.staffTotal)}</span>
                  <span className="text-emerald-700">উপস্থিত: {toBnNumber(stats.staffPresent)}</span>
                  <span className="text-rose-600">অনুপস্থিত: {toBnNumber(stats.staffAbsent)}</span>
                  <span className="text-amber-600">দেরিতে: {toBnNumber(stats.staffLate)}</span>
                  <span className="text-blue-600">ছুটি: {toBnNumber(stats.staffLeave)}</span>
                </div>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
};

export default AttendanceDashboard;
