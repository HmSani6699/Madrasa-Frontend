import { useState, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  ArrowLeft,
  UserCheck,
  QrCode,
  Fingerprint,
  Sun,
  Sunset,
  Moon,
  ChevronDown,
  CalendarDays,
  Clock,
  ShieldCheck,
  Upload,
  RefreshCw,
} from "lucide-react";
import ManualAttendancePanel from "../../components/Attendance/ManualAttendancePanel";
import QrAttendancePanel from "../../components/Attendance/QrAttendancePanel";

const SESSIONS = [
  { id: "সকাল", label: "সকাল", icon: Sun },
  { id: "দুপুর", label: "দুপুর", icon: Sun },
  { id: "বিকাল", label: "বিকাল", icon: Sunset },
  { id: "সন্ধ্যা", label: "সন্ধ্যা", icon: Moon },
];

const MODES = [
  {
    id: "manual",
    label: "ম্যানুয়াল মার্কিং",
    sub: "ক্লাস ও স্টাফ ভিত্তিক বাল্ক হাজিরা",
    icon: UserCheck,
    activeClass: "bg-[#16a34a] text-white border-[#16a34a] shadow-sm",
    iconBoxIdle: "bg-emerald-50 text-emerald-600",
  },
  {
    id: "qr",
    label: "QR অ্যাটেনডেন্স",
    sub: "শিক্ষার্থী / স্টাফ ID কার্ড স্ক্যান",
    icon: QrCode,
    activeClass: "bg-[#1C7D5A] text-white border-[#1C7D5A] shadow-sm",
    iconBoxIdle: "bg-[#eaf4f0] text-[#1C7D5A]",
    badge: "সক্রিয়",
  },
  {
    id: "biometric",
    label: "বায়োমেট্রিক",
    sub: "ফিঙ্গারপ্রিন্ট ডিভাইস (শীঘ্রই)",
    icon: Fingerprint,
    activeClass: "bg-[#e7a926] text-[#123628] border-[#e7a926] shadow-sm",
    iconBoxIdle: "bg-[#fef6e4] text-[#d97706]",
  },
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
    return dateStr === getLocalBdToday() ? `আজ ${formatted}` : formatted;
  } catch {
    return dateStr;
  }
};

const VALID_MODES = ["manual", "qr", "biometric"];

const TakeAttendance = ({ defaultMode, defaultManualType }) => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const urlMode = searchParams.get("mode");
  const urlDate = searchParams.get("date");
  const urlSession = searchParams.get("session");
  const urlType = searchParams.get("type");

  const resolvedMode = VALID_MODES.includes(urlMode)
    ? urlMode
    : VALID_MODES.includes(defaultMode)
      ? defaultMode
      : "manual";

  const resolvedManualType = ["student", "staff", "exam"].includes(urlType)
    ? urlType
    : ["student", "staff", "exam"].includes(defaultManualType)
      ? defaultManualType
      : "student";

  const [mode, setMode] = useState(resolvedMode);
  const [selectedDate, setSelectedDate] = useState(urlDate || getLocalBdToday());
  const [selectedSession, setSelectedSession] = useState(
    SESSIONS.some((s) => s.id === urlSession) ? urlSession : "সকাল"
  );
  const [sessionMenuOpen, setSessionMenuOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    setMode(resolvedMode);
  }, [resolvedMode]);

  useEffect(() => {
    const onDocClick = (e) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target)) {
        setSessionMenuOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  const handleModeChange = (nextMode) => {
    setMode(nextMode);
    const next = new URLSearchParams(searchParams);
    next.set("mode", nextMode);
    setSearchParams(next, { replace: true });
  };

  const activeSession = SESSIONS.find((s) => s.id === selectedSession) || SESSIONS[0];
  const ActiveSessionIcon = activeSession.icon;

  return (
    <div className="space-y-5 pb-10 animate-in fade-in duration-300">
      {/* Top Header Banner */}
      <section className="relative rounded-2xl bg-gradient-to-br from-[#0e3f2d] via-[#176448] to-[#3a8d6b] px-6 py-6 sm:px-8 sm:py-7 shadow-[0_14px_30px_-14px_rgba(18,54,40,0.42)]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <div className="absolute -top-16 -right-10 h-56 w-56 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-20 left-1/3 h-48 w-48 rounded-full bg-[#F2B83B]/15 blur-3xl" />
        </div>

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => navigate("/admin/attendance")}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 hover:bg-white/20 border border-white/15 text-[11px] font-bold text-white/95 backdrop-blur-xs transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              হাজিরা ড্যাশবোর্ডে ফিরুন
            </button>
            <h1 className="text-2xl sm:text-[28px] font-extrabold text-white tracking-tight leading-tight">
              হাজিরা গ্রহণ
            </h1>
            <p className="text-xs sm:text-sm font-medium text-emerald-50/90">
              {formatBengaliDateLabel(selectedDate)} • পছন্দের পদ্ধতি নির্বাচন করে হাজিরা নিন
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {/* Session Picker */}
            <div ref={dropdownRef} className="relative">
              <button
                type="button"
                onClick={() => setSessionMenuOpen((o) => !o)}
                className="px-4 py-2.5 rounded-xl bg-white/12 hover:bg-white/18 border border-white/20 text-white text-sm font-bold inline-flex items-center gap-2 backdrop-blur-xs transition-all cursor-pointer min-w-[120px] justify-between"
              >
                <span className="inline-flex items-center gap-2">
                  <ActiveSessionIcon className="w-4 h-4 text-emerald-100" />
                  {activeSession.label}
                </span>
                <ChevronDown className={`w-4 h-4 text-white/80 transition-transform ${sessionMenuOpen ? "rotate-180" : ""}`} />
              </button>
              {sessionMenuOpen && (
                <div className="absolute right-0 mt-2 w-40 bg-white rounded-xl border border-slate-100 shadow-xl py-1.5 z-30">
                  {SESSIONS.map((s) => {
                    const SIcon = s.icon;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setSelectedSession(s.id);
                          setSessionMenuOpen(false);
                        }}
                        className={`w-full px-3.5 py-2 text-left text-xs font-bold flex items-center gap-2 transition-colors cursor-pointer ${
                          s.id === selectedSession ? "bg-[#eaf4f0] text-[#123628]" : "text-slate-600 hover:bg-slate-50"
                        }`}
                      >
                        <SIcon className={`w-3.5 h-3.5 ${s.id === selectedSession ? "text-[#1C7D5A]" : "text-slate-400"}`} />
                        {s.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Date Picker */}
            <div className="relative inline-flex items-center">
              <CalendarDays className="w-4 h-4 text-white/85 absolute left-3 pointer-events-none" />
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => e.target.value && setSelectedDate(e.target.value)}
                className="pl-9 pr-3 py-2.5 rounded-xl bg-white/12 hover:bg-white/18 border border-white/20 text-white text-sm font-bold outline-none backdrop-blur-xs [color-scheme:dark]"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 3-Mode Selector Cards (Manual default, QR, Biometric) */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {MODES.map((m) => {
          const Icon = m.icon;
          const isActive = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              onClick={() => handleModeChange(m.id)}
              className={`text-left rounded-2xl border p-4 sm:p-5 flex items-center gap-4 transition-all cursor-pointer ${
                isActive
                  ? m.activeClass
                  : "bg-white border-slate-100 hover:border-[#1C7D5A]/30 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.12)]"
              }`}
            >
              <div
                className={`w-12 h-12 rounded-xl flex items-center justify-center shrink-0 transition-colors ${
                  isActive ? "bg-white/20 text-current" : m.iconBoxIdle
                }`}
              >
                <Icon className="w-6 h-6" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className={`text-[15px] font-extrabold truncate ${isActive ? "text-current" : "text-slate-900"}`}>
                    {m.label}
                  </p>
                  {m.badge && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                        isActive ? "bg-white/20 text-white" : "bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      {m.badge}
                    </span>
                  )}
                </div>
                <p className={`text-xs font-medium mt-0.5 truncate ${isActive ? "opacity-85" : "text-slate-400"}`}>
                  {m.sub}
                </p>
              </div>
            </button>
          );
        })}
      </section>

      {/* Active Mode Content */}
      {mode === "manual" && (
        <ManualAttendancePanel
          date={selectedDate}
          onDateChange={setSelectedDate}
          initialType={resolvedManualType}
        />
      )}

      {mode === "qr" && (
        <QrAttendancePanel
          date={selectedDate}
          sessionLabel={selectedSession}
        />
      )}

      {mode === "biometric" && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] px-6 py-12 sm:py-16">
          <div className="max-w-lg mx-auto text-center space-y-5">
            <div className="w-20 h-20 mx-auto rounded-2xl bg-[#fef3d4] text-[#d97706] flex items-center justify-center shadow-xs">
              <Fingerprint className="w-10 h-10" />
            </div>

            <div className="space-y-2">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 border border-amber-200/70 text-[11px] font-extrabold text-amber-700">
                <Clock className="w-3 h-3" />
                শীঘ্রই আসছে
              </span>
              <h2 className="text-2xl font-extrabold text-slate-900">বায়োমেট্রিক ডিভাইস সিঙ্ক</h2>
              <p className="text-sm text-slate-500 leading-relaxed">
                ফিঙ্গারপ্রিন্ট ও ফেস রিকগনিশন মেশিনের (ZKTeco / ADMS) সাথে রিয়েল-টাইম অটো-সিঙ্ক সুবিধা শীঘ্রই চালু করা হবে।
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-left">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-2.5 text-xs font-semibold text-slate-600">
                <ShieldCheck className="w-4 h-4 text-[#1C7D5A] shrink-0 mt-0.5" />
                <span>মেশিন পাঞ্চের সাথে সাথে অভিভাবকের মোবাইলে অটো SMS</span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 flex items-start gap-2.5 text-xs font-semibold text-slate-600">
                <ShieldCheck className="w-4 h-4 text-[#1C7D5A] shrink-0 mt-0.5" />
                <span>ক্লাউড সিঙ্ক ও CSV/Excel অফলাইন লগ আপলোড</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                type="button"
                disabled
                className="px-5 py-2.5 rounded-xl bg-slate-100 text-slate-400 text-xs font-extrabold inline-flex items-center gap-2 cursor-not-allowed"
              >
                <Upload className="w-4 h-4" />
                CSV/Excel আপলোড (শীঘ্রই)
              </button>
              <button
                type="button"
                disabled
                className="px-5 py-2.5 rounded-xl bg-amber-100 text-amber-700/70 text-xs font-extrabold inline-flex items-center gap-2 cursor-not-allowed"
              >
                <RefreshCw className="w-4 h-4" />
                ডিভাইস সিঙ্ক (শীঘ্রই)
              </button>
            </div>

            <div className="pt-5 border-t border-slate-100 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => handleModeChange("qr")}
                className="px-5 py-2.5 rounded-xl bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <QrCode className="w-4 h-4" />
                QR অ্যাটেনডেন্স ব্যবহার করুন
              </button>
              <button
                type="button"
                onClick={() => handleModeChange("manual")}
                className="px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <UserCheck className="w-4 h-4" />
                ম্যানুয়াল মার্কিং-এ যান
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default TakeAttendance;
