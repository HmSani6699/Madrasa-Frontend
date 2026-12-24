import { useState, useEffect, useCallback } from "react";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  UserCheck,
  UserX,
  Clock,
  FileCheck,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { useAuth } from "../../context/AuthContext";
import guardianService from "../../services/guardianService";
import ChildSelectorBar from "../../components/Guardian/ChildSelectorBar";
import { toBnNumber } from "../../utils/admissionHelpers";

const getCurrentMonthStr = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};

const shiftMonth = (monthStr, delta) => {
  const [y, m] = monthStr.split("-").map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
};

const GuardianAttendance = ({ embedded = false }) => {
  const { activeChild } = useAuth();
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthStr);
  const [loading, setLoading] = useState(true);
  const [records, setRecords] = useState([]);
  const [trend, setTrend] = useState([]);
  const [summary, setSummary] = useState({
    present: 0,
    absent: 0,
    late: 0,
    leave: 0,
    total: 0,
    rate: 0,
  });

  const fetchAttendance = useCallback(async () => {
    if (!activeChild?.id) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await guardianService.getAttendance(activeChild.id, selectedMonth);
      if (res?.success) {
        setRecords(res.data.records || []);
        setSummary(
          res.data.summary || { present: 0, absent: 0, late: 0, leave: 0, total: 0, rate: 0 }
        );
        setTrend(res.data.trend || []);
      }
    } catch (err) {
      console.error("Failed to fetch attendance:", err);
      toast.error("উপস্থিতির তথ্য লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  }, [activeChild?.id, selectedMonth]);

  useEffect(() => {
    fetchAttendance();
  }, [fetchAttendance]);

  const [yearNum, monthNum] = selectedMonth.split("-").map(Number);
  const daysInMonth = new Date(yearNum, monthNum, 0).getDate();
  const firstWeekday = new Date(yearNum, monthNum - 1, 1).getDay();
  const monthLabel = new Date(yearNum, monthNum - 1, 1).toLocaleDateString("bn-BD", {
    month: "long",
    year: "numeric",
  });

  const recordByDay = new Map(records.map((r) => [r.day, r]));

  const statCards = [
    {
      label: "উপস্থিত",
      value: toBnNumber(summary.present || 0),
      sub: "দিন",
      icon: UserCheck,
      cls: "text-[#16a34a] bg-[#e7f8ef]",
    },
    {
      label: "অনুপস্থিত",
      value: toBnNumber(summary.absent || 0),
      sub: "দিন",
      icon: UserX,
      cls: "text-[#e11d48] bg-[#feecec]",
    },
    {
      label: "বিলম্বিত",
      value: toBnNumber(summary.late || 0),
      sub: "দিন",
      icon: Clock,
      cls: "text-[#d97706] bg-[#fef6e4]",
    },
    {
      label: "উপস্থিতি হার",
      value: `${toBnNumber(summary.rate || 0)}%`,
      sub: `মোট ${toBnNumber(summary.total || 0)} কার্যদিবস`,
      icon: FileCheck,
      cls: "text-[#1C7D5A] bg-[#e8f5f0]",
    },
  ];

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {!embedded && (
        <>
          <div className="bg-white border border-slate-100 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
            <div className="flex items-center gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center shrink-0">
                <CalendarDays className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg md:text-xl font-extrabold text-slate-900">দৈনিক উপস্থিতি</h1>
                <p className="text-xs font-semibold text-slate-500">
                  {activeChild
                    ? `${activeChild.name} • ${activeChild.class || ""}`
                    : "মাসিক হাজিরা বিবরণী"}
                </p>
              </div>
            </div>
          </div>
          <ChildSelectorBar compact />
        </>
      )}

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {statCards.map((s, idx) => {
          const Icon = s.icon;
          return (
            <div
              key={idx}
              className="bg-white border border-slate-100 rounded-2xl p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">{s.label}</span>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${s.cls}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div>
                <p className="text-2xl font-black text-slate-900 leading-none">
                  {loading ? "…" : s.value}
                </p>
                <p className="text-[11px] font-semibold text-slate-400 mt-1">{s.sub}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Monthly Calendar */}
      <div className="bg-white border border-slate-100 rounded-2xl p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-5">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSelectedMonth((m) => shiftMonth(m, -1))}
              className="p-2 rounded-[8px] border border-slate-200 bg-slate-50 hover:border-[#1C7D5A] text-slate-600 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
              className="px-3 py-1.5 rounded-[8px] border border-slate-200 bg-slate-50 focus:border-[#1C7D5A] focus:bg-white text-xs font-extrabold text-slate-800 outline-none"
            />
            <button
              type="button"
              onClick={() => setSelectedMonth((m) => shiftMonth(m, 1))}
              className="p-2 rounded-[8px] border border-slate-200 bg-slate-50 hover:border-[#1C7D5A] text-slate-600 cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 ml-1 hidden sm:block">
              {monthLabel}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold text-slate-500">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500" /> উপস্থিত
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500" /> অনুপস্থিত
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500" /> বিলম্বিত
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-blue-500" /> ছুটি
            </span>
          </div>
        </div>

        {loading ? (
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: 28 }).map((_, i) => (
              <div key={i} className="h-14 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
            {["রবি", "সোম", "মঙ্গল", "বুধ", "বৃহঃ", "শুক্র", "শনি"].map((d) => (
              <div key={d} className="text-center text-xs font-extrabold text-slate-500 py-2">
                {d}
              </div>
            ))}

            {Array.from({ length: firstWeekday }).map((_, i) => (
              <div key={`pad-${i}`} className="h-13 sm:h-16 rounded-xl bg-slate-50/50" />
            ))}

            {Array.from({ length: daysInMonth }).map((_, idx) => {
              const day = idx + 1;
              const rec = recordByDay.get(day);
              const status = rec?.status || "";

              let boxCls = "bg-slate-50/70 border-slate-100 text-slate-400";
              let dotCls = "";
              let shortLabel = "";

              if (status === "Present") {
                boxCls = "bg-emerald-50/80 border-emerald-200/80 text-emerald-800";
                dotCls = "bg-emerald-500";
                shortLabel = "উপস্থিত";
              } else if (status === "Absent") {
                boxCls = "bg-rose-50/80 border-rose-200/80 text-rose-800";
                dotCls = "bg-rose-500";
                shortLabel = "অনুপস্থিত";
              } else if (status === "Late") {
                boxCls = "bg-amber-50/80 border-amber-200/80 text-amber-800";
                dotCls = "bg-amber-500";
                shortLabel = "বিলম্বিত";
              } else if (status === "Leave" || status === "Excused") {
                boxCls = "bg-blue-50/80 border-blue-200/80 text-blue-800";
                dotCls = "bg-blue-500";
                shortLabel = "ছুটি";
              }

              return (
                <div
                  key={day}
                  title={rec?.remarks || shortLabel || `${day}`}
                  className={`h-13 sm:h-16 rounded-xl border p-1.5 sm:p-2 flex flex-col justify-between transition-all ${boxCls}`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold">
                      {toBnNumber(day < 10 ? `0${day}` : day)}
                    </span>
                    {dotCls && <span className={`w-2 h-2 rounded-full ${dotCls}`} />}
                  </div>
                  {shortLabel && (
                    <span className="text-[10px] font-bold truncate hidden sm:block">
                      {shortLabel}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 6-Month Attendance Trend */}
      {trend.some((t) => t.total > 0) && (
        <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
          <h3 className="text-sm font-extrabold text-slate-900 mb-4">
            গত ৬ মাসের উপস্থিতি বিশ্লেষণ
          </h3>
          <div className="grid grid-cols-6 gap-2 sm:gap-4 items-end h-36">
            {trend.map((m) => (
              <div key={m.month} className="flex flex-col items-center gap-1.5 h-full justify-end">
                <span className="text-[11px] font-extrabold text-slate-700">
                  {m.rate !== null ? `${toBnNumber(m.rate)}%` : "—"}
                </span>
                <div className="w-full max-w-[42px] h-24 bg-slate-100 rounded-xl overflow-hidden flex items-end">
                  <div
                    className={`w-full rounded-t-xl transition-all duration-500 ${
                      m.rate === null
                        ? "bg-slate-200"
                        : m.rate >= 80
                        ? "bg-[#1C7D5A]"
                        : m.rate >= 60
                        ? "bg-[#EAB33C]"
                        : "bg-rose-500"
                    }`}
                    style={{ height: `${m.rate !== null ? Math.max(8, m.rate) : 6}%` }}
                  />
                </div>
                <span className="text-[10px] font-bold text-slate-500">
                  {toBnNumber(m.month)}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default GuardianAttendance;
