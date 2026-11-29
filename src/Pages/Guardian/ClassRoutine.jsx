import { useState, useEffect, useCallback } from "react";
import { Calendar, Clock, MapPin, User, Loader2, Printer } from "lucide-react";
import { toast } from "react-hot-toast";
import { useAuth } from "../../context/AuthContext";
import guardianService from "../../services/guardianService";
import ChildSelectorBar from "../../components/Guardian/ChildSelectorBar";

const DAYS_ORDER = [
  { key: "Saturday", bn: "শনিবার" },
  { key: "Sunday", bn: "রবিবার" },
  { key: "Monday", bn: "সোমবার" },
  { key: "Tuesday", bn: "মঙ্গলবার" },
  { key: "Wednesday", bn: "বুধবার" },
  { key: "Thursday", bn: "বৃহস্পতিবার" },
  { key: "Friday", bn: "শুক্রবার" },
];

const GuardianClassRoutine = () => {
  const { activeChild } = useAuth();
  const [routines, setRoutines] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchRoutine = useCallback(async () => {
    if (!activeChild?.id) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await guardianService.getRoutine(activeChild.id);
      if (res?.success) {
        setRoutines(res.data.routines || []);
      }
    } catch (err) {
      console.error("Failed to fetch routine:", err);
      toast.error("ক্লাস রুটিন লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  }, [activeChild?.id]);

  useEffect(() => {
    fetchRoutine();
  }, [fetchRoutine]);

  const routineMap = new Map(routines.map((r) => [r.day, r.periods || []]));

  return (
    <div className="space-y-5 pb-10 animate-in fade-in duration-500">
      {/* Header */}
      <div className="bg-surface border border-border rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A] flex items-center justify-center shrink-0">
            <Calendar className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg md:text-xl font-bold text-fg-main">সাপ্তাহিক ক্লাস রুটিন</h1>
            <p className="text-xs text-fg-muted">
              {activeChild
                ? `${activeChild.name} • ${activeChild.class || ""}${
                    activeChild.section ? ` (${activeChild.section})` : ""
                  }`
                : "সাপ্তাহিক সময়সূচী"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#1C7D5A] hover:bg-[#123628] text-white text-xs font-bold transition-colors self-start sm:self-auto cursor-pointer"
        >
          <Printer className="w-4 h-4" />
          প্রিন্ট করুন
        </button>
      </div>

      {/* Multi-Child Selector */}
      <ChildSelectorBar compact />

      {/* Weekly Routine Cards */}
      {loading ? (
        <div className="bg-surface border border-border rounded-2xl py-16 flex items-center justify-center gap-2 text-fg-muted text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-[#1C7D5A]" />
          <span>ক্লাস রুটিন লোড হচ্ছে...</span>
        </div>
      ) : routines.length === 0 ? (
        <div className="bg-surface border border-border rounded-2xl py-14 text-center text-xs text-fg-muted">
          এই শ্রেণির জন্য এখনো কোনো ক্লাস রুটিন তৈরি করা হয়নি।
        </div>
      ) : (
        <div className="space-y-3">
          {DAYS_ORDER.map((day) => {
            const periods = routineMap.get(day.key) || [];
            if (periods.length === 0) return null;
            return (
              <div
                key={day.key}
                className="bg-surface border border-border rounded-2xl p-4 md:p-5 shadow-xs"
              >
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-border">
                  <h3 className="text-sm font-bold text-[#123628] dark:text-emerald-200">
                    {day.bn} ({day.key})
                  </h3>
                  <span className="text-[11px] font-semibold text-fg-muted">
                    {periods.length}টি পিরিয়ড
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {periods.map((p, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-xl bg-background border border-border space-y-1.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-fg-main truncate">
                          {p.subject}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A] text-[10px] font-bold shrink-0 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {p.startTime} - {p.endTime}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-[11px] text-fg-muted">
                        <span className="flex items-center gap-1 truncate">
                          <User className="w-3 h-3 text-[#1C7D5A]" />
                          {p.teacher}
                        </span>
                        {p.roomNumber && (
                          <span className="flex items-center gap-1 shrink-0">
                            <MapPin className="w-3 h-3" />
                            কক্ষ {p.roomNumber}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default GuardianClassRoutine;
