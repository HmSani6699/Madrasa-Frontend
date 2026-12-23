import { useState, useEffect, useCallback } from "react";
import { Clock, Utensils, Save, Loader2 } from "lucide-react";
import { toast } from "react-hot-toast";
import boardingService from "../../../services/boardingService";
import { WEEKDAYS_BN, WEEKDAY_KEYS } from "./boardingConstants";
import BoardingPageHeader from "./BoardingPageHeader";

const MealSchedulePage = ({ embedded = false }) => {
  const [loading, setLoading] = useState(true);
  const [schedules, setSchedules] = useState([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [saving, setSaving] = useState(false);

  const fetchSchedules = useCallback(async () => {
    try {
      setLoading(true);
      const res = await boardingService.getSchedules();
      if (res.success) {
        setSchedules(
          (res.data || []).map((s) => ({
            ...s,
            weekly_menu: { ...(s.weekly_menu || {}) },
          }))
        );
      }
    } catch {
      toast.error("মিল শিডিউল লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSchedules();
  }, [fetchSchedules]);

  const current = schedules[activeIdx];

  const handleFieldChange = (field, value) => {
    setSchedules((prev) =>
      prev.map((item, idx) => (idx === activeIdx ? { ...item, [field]: value } : item))
    );
  };

  const handleWeeklyMenuChange = (day, value) => {
    setSchedules((prev) =>
      prev.map((item, idx) =>
        idx === activeIdx
          ? {
              ...item,
              weekly_menu: { ...(item.weekly_menu || {}), [day]: value },
            }
          : item
      )
    );
  };

  const handleSave = async () => {
    if (!current) return;
    try {
      setSaving(true);
      await boardingService.updateSchedule(current._id, {
        start_time: current.start_time,
        end_time: current.end_time,
        default_menu: current.default_menu,
        weekly_menu: current.weekly_menu,
      });
      toast.success(`${current.meal_name_bn || current.meal_name} এর শিডিউল সংরক্ষিত হয়েছে`);
      fetchSchedules();
    } catch (err) {
      toast.error(err.response?.data?.message || "শিডিউল আপডেট ব্যর্থ হয়েছে");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={embedded ? "space-y-4" : "space-y-5 pb-8 animate-in fade-in duration-300"}>
      {!embedded && (
        <BoardingPageHeader
          title="মিল শিডিউল ও সাপ্তাহিক মেনু"
          subtitle="সকাল, দুপুর ও রাতের খাবারের সময় এবং বার অনুযায়ী সাপ্তাহিক মেনু নির্ধারণ করুন"
          icon={Utensils}
          rightActions={
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || !current || loading}
              className="h-10 px-4 bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-sm font-extrabold rounded-[8px] shadow-sm inline-flex items-center gap-2 transition-colors disabled:opacity-60 cursor-pointer"
            >
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              সংরক্ষণ করুন
            </button>
          }
        />
      )}

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-100 p-14 text-center shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
          <Loader2 className="w-7 h-7 animate-spin mx-auto text-[#1C7D5A] mb-2" />
          <p className="text-sm text-slate-500 font-medium">শিডিউল লোড হচ্ছে...</p>
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
          {/* Segmented Pill Tabs */}
          <div className="px-5 py-4 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex bg-[#f1f4f2] p-1 rounded-full border border-slate-200/70 gap-1">
              {schedules.map((s, idx) => (
                <button
                  key={s._id || s.meal_name}
                  type="button"
                  onClick={() => setActiveIdx(idx)}
                  className={`px-4 py-1.5 text-xs sm:text-sm font-bold rounded-full transition-all cursor-pointer ${
                    idx === activeIdx
                      ? "bg-white text-[#123628] shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  }`}
                >
                  {s.meal_name_bn || s.meal_name}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2.5">
              {current && (
                <span className="text-xs font-bold text-[#1C7D5A] bg-[#e8f5f0] px-3 py-1.5 rounded-full inline-flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  {current.start_time} – {current.end_time}
                </span>
              )}
              {embedded && (
                <button
                  type="button"
                  onClick={handleSave}
                  disabled={saving || !current}
                  className="h-9 px-4 bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs sm:text-sm font-bold rounded-[8px] inline-flex items-center gap-1.5 transition-colors disabled:opacity-60 cursor-pointer"
                >
                  {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                  সংরক্ষণ
                </button>
              )}
            </div>
          </div>

          {current && (
            <div className="p-5 sm:p-6 space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 bg-[#f4f8f6] p-4 rounded-xl border border-slate-200/70">
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1.5 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#1C7D5A]" /> শুরু হওয়ার সময়
                  </label>
                  <input
                    type="time"
                    value={current.start_time || ""}
                    onChange={(e) => handleFieldChange("start_time", e.target.value)}
                    className="w-full h-10 px-3 bg-white border border-slate-200 rounded-[8px] text-sm font-bold focus:outline-none focus:border-[#1C7D5A]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1.5 flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-[#1C7D5A]" /> শেষ হওয়ার সময়
                  </label>
                  <input
                    type="time"
                    value={current.end_time || ""}
                    onChange={(e) => handleFieldChange("end_time", e.target.value)}
                    className="w-full h-10 px-3 bg-white border border-slate-200 rounded-[8px] text-sm font-bold focus:outline-none focus:border-[#1C7D5A]"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1.5 block">ডিফল্ট মেনু</label>
                  <input
                    type="text"
                    value={current.default_menu || ""}
                    onChange={(e) => handleFieldChange("default_menu", e.target.value)}
                    placeholder="যেমন: ভাত, ডাল ও মাছ"
                    className="w-full h-10 px-3 bg-white border border-slate-200 rounded-[8px] text-sm focus:outline-none focus:border-[#1C7D5A]"
                  />
                </div>
              </div>

              <div>
                <h3 className="text-sm font-extrabold text-[#123628] mb-3">
                  সাপ্তাহিক মেনু চার্ট ({current.meal_name_bn || current.meal_name})
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                  {WEEKDAY_KEYS.map((day) => (
                    <div
                      key={day}
                      className={`p-4 rounded-xl border transition-colors ${
                        day === "Friday"
                          ? "bg-[#fef6e4]/70 border-amber-200"
                          : "bg-slate-50/70 border-slate-200/80"
                      }`}
                    >
                      <label className="text-xs font-extrabold text-slate-700 mb-2 flex items-center justify-between">
                        <span>{WEEKDAYS_BN[day]}</span>
                        {day === "Friday" && (
                          <span className="text-[10px] px-2 py-0.5 bg-amber-100 text-amber-800 rounded-full font-bold">
                            জুমা স্পেশাল
                          </span>
                        )}
                      </label>
                      <input
                        type="text"
                        value={current.weekly_menu?.[day] || ""}
                        onChange={(e) => handleWeeklyMenuChange(day, e.target.value)}
                        placeholder="মেনু লিখুন..."
                        className="w-full h-9 px-3 bg-white border border-slate-200 rounded-[8px] text-sm focus:outline-none focus:border-[#1C7D5A]"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default MealSchedulePage;
