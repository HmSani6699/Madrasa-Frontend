import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Bell,
  Megaphone,
  CalendarDays,
  Calendar,
  Clock,
  MapPin,
  Users,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { toast } from "react-hot-toast";
import eventService from "../../services/eventService";

const formatTime = (timeStr) => {
  if (!timeStr) return "";
  if (/am|pm/i.test(timeStr)) return timeStr;
  const [h, m] = timeStr.split(":").map(Number);
  if (Number.isNaN(h) || Number.isNaN(m)) return timeStr;
  const suffix = h >= 12 ? "PM" : "AM";
  return `${String(h % 12 || 12).padStart(2, "0")}:${String(m).padStart(2, "0")} ${suffix}`;
};

const PanelNoticeBoard = () => {
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  const fetchFeed = useCallback(async () => {
    try {
      setLoading(true);
      const res = await eventService.getFeed({ includeCompleted: true, limit: 50 });
      if (res?.success) {
        setItems(res.data || []);
      }
    } catch (err) {
      console.error("Failed to load notices & events:", err);
      toast.error("নোটিশ ও ইভেন্ট লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFeed();
    const onUpdated = () => fetchFeed();
    window.addEventListener("madrasa:events-updated", onUpdated);
    return () => window.removeEventListener("madrasa:events-updated", onUpdated);
  }, [fetchFeed]);

  const filteredItems = useMemo(() => {
    if (filter === "all") return items;
    return items.filter(
      (n) =>
        n.priority === filter ||
        n.type === filter ||
        n.kind === filter.toLowerCase()
    );
  }, [items, filter]);

  return (
    <div className="space-y-5 pb-10 animate-in fade-in duration-500">
      {/* Header */}
      <div className="bg-surface border border-border rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xs">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A] flex items-center justify-center shrink-0">
            <Megaphone className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg md:text-xl font-bold text-fg-main">
              নোটিশ ও ইভেন্ট বোর্ড
            </h1>
            <p className="text-xs text-fg-muted">
              মাদ্রাসা প্রশাসনের সর্বশেষ বিজ্ঞপ্তি, নির্দেশনা ও আসন্ন ইভেন্টসমূহ
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-background p-1 rounded-xl border border-border w-fit">
            {[
              { id: "all", label: "সকল" },
              { id: "high", label: "জরুরি" },
              { id: "Notice", label: "নোটিশ" },
              { id: "Event", label: "অনুষ্ঠান" },
              { id: "Holiday", label: "ছুটি" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                  filter === tab.id
                    ? "bg-[#1C7D5A] text-white"
                    : "text-fg-muted hover:text-fg-main"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={fetchFeed}
            title="রিফ্রেশ করুন"
            className="p-2 rounded-xl border border-border bg-background hover:border-[#1C7D5A] text-fg-muted hover:text-[#1C7D5A] transition-colors cursor-pointer"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* List */}
      {loading ? (
        <div className="bg-surface border border-border rounded-2xl py-16 flex items-center justify-center gap-2 text-fg-muted text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-[#1C7D5A]" />
          <span>নোটিশ ও ইভেন্ট লোড হচ্ছে...</span>
        </div>
      ) : filteredItems.length === 0 ? (
        <div className="bg-surface border border-border rounded-2xl py-14 text-center text-xs text-fg-muted">
          কোনো নোটিশ বা ইভেন্ট পাওয়া যায়নি।
        </div>
      ) : (
        <div className="space-y-3">
          {filteredItems.map((item) => {
            const isEvent = item.kind === "event" || item.type === "Event";
            const isHoliday = item.kind === "holiday" || item.type === "Holiday";
            const statusLabelBn =
              item.status === "active"
                ? "সক্রিয়"
                : item.status === "planned"
                ? "পরিকল্পিত"
                : item.status === "completed"
                ? "সম্পন্ন"
                : item.status;
            return (
              <div
                key={item.id || item._id}
                className="bg-surface border border-border rounded-2xl p-5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-[#1C7D5A]/35 transition-colors"
              >
                <div className="flex items-start gap-3.5">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      item.priority === "high"
                        ? "bg-rose-50 text-rose-600 dark:bg-rose-950/30"
                        : isHoliday
                        ? "bg-blue-50 text-blue-600 dark:bg-blue-950/30"
                        : isEvent
                        ? "bg-[#e8f5f0] text-[#1C7D5A] dark:bg-[#1C7D5A]/20"
                        : "bg-amber-50 text-amber-700 dark:bg-amber-950/30"
                    }`}
                  >
                    {isEvent ? <CalendarDays className="w-5 h-5" /> : <Bell className="w-5 h-5" />}
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          isHoliday
                            ? "bg-blue-50 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300"
                            : isEvent
                            ? "bg-[#e8f5f0] text-[#1C7D5A] dark:bg-[#1C7D5A]/20"
                            : "bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"
                        }`}
                      >
                        {isHoliday ? "ছুটি" : isEvent ? "অনুষ্ঠান" : "নোটিশ"}
                      </span>
                      {item.priority === "high" && (
                        <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-600 text-[10px] font-bold">
                          গুরুত্বপূর্ণ
                        </span>
                      )}
                      {item.status && (
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-fg-muted text-[10px] font-semibold">
                          {statusLabelBn}
                        </span>
                      )}
                    </div>

                    <h3 className="text-base font-bold text-fg-main">{item.title}</h3>

                    {(item.description || item.summary) && (
                      <p className="text-xs text-fg-muted leading-relaxed whitespace-pre-line">
                        {item.description || item.summary}
                      </p>
                    )}

                    {(item.location || item.time || item.attendees) && (
                      <div className="flex flex-wrap items-center gap-3 pt-1 text-[11px] text-fg-muted">
                        {item.time && (
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-[#1C7D5A]" />
                            {formatTime(item.time)}
                          </span>
                        )}
                        {item.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#1C7D5A]" />
                            {item.location}
                          </span>
                        )}
                        {item.attendees && (
                          <span className="inline-flex items-center gap-1">
                            <Users className="w-3.5 h-3.5 text-slate-400" />
                            {item.attendees}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-semibold text-fg-muted shrink-0">
                  <Calendar className="w-3.5 h-3.5 text-[#1C7D5A]" />
                  {item.date
                    ? new Date(
                        String(item.date).includes("T") ? item.date : `${item.date}T00:00:00`
                      ).toLocaleDateString("bn-BD")
                    : "—"}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default PanelNoticeBoard;
