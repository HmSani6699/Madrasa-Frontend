import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { Bell, CalendarDays, Megaphone, Clock, MapPin, ChevronRight, Loader2 } from "lucide-react";
import eventService from "../../services/eventService";

const PanelNoticesCard = ({
  title = "নোটিশ ও ইভেন্ট",
  viewAllPath = "",
  limit = 4,
}) => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchFeed = useCallback(async () => {
    try {
      setLoading(true);
      const res = await eventService.getFeed({ limit });
      if (res?.success) {
        setItems(res.data || []);
      }
    } catch (err) {
      console.error("Failed to fetch panel notices card:", err);
    } finally {
      setLoading(false);
    }
  }, [limit]);

  useEffect(() => {
    fetchFeed();
    const onUpdated = () => fetchFeed();
    window.addEventListener("madrasa:events-updated", onUpdated);
    return () => window.removeEventListener("madrasa:events-updated", onUpdated);
  }, [fetchFeed]);

  return (
    <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Bell className="w-4 h-4 text-[#EAB33C]" />
            <h2 className="text-base font-bold text-fg-main">{title}</h2>
          </div>
          {items.length > 0 && (
            <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold border border-amber-200">
              {items.length}টি
            </span>
          )}
        </div>

        {loading ? (
          <div className="py-8 flex justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-[#1C7D5A]" />
          </div>
        ) : items.length === 0 ? (
          <div className="py-8 text-center rounded-xl bg-background border border-dashed border-border text-xs text-fg-muted">
            নতুন কোনো নোটিশ বা ইভেন্ট নেই।
          </div>
        ) : (
          <div className="space-y-2.5">
            {items.map((n) => {
              const isEvent = n.kind === "event" || n.type === "Event";
              const isHoliday = n.kind === "holiday" || n.type === "Holiday";
              return (
                <div
                  key={n.id || n._id}
                  className="p-3 rounded-xl bg-background border border-border space-y-1 hover:border-[#1C7D5A]/30 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded ${
                        isHoliday
                          ? "bg-blue-50 text-blue-700"
                          : isEvent
                          ? "bg-[#e8f5f0] text-[#1C7D5A]"
                          : "bg-amber-50 text-amber-700"
                      }`}
                    >
                      {isEvent ? (
                        <CalendarDays className="w-3 h-3" />
                      ) : (
                        <Megaphone className="w-3 h-3" />
                      )}
                      {isHoliday ? "ছুটি" : isEvent ? "অনুষ্ঠান" : "নোটিশ"}
                    </span>
                    <span className="text-[10px] text-fg-muted flex items-center gap-1">
                      <Clock className="w-3 h-3 text-[#1C7D5A]" />
                      {n.date
                        ? new Date(
                            String(n.date).includes("T") ? n.date : `${n.date}T00:00:00`
                          ).toLocaleDateString("bn-BD")
                        : "—"}
                    </span>
                  </div>
                  <p className="text-xs font-bold text-fg-main line-clamp-1">{n.title}</p>
                  {(n.description || n.summary) && (
                    <p className="text-[11px] text-fg-muted line-clamp-2">
                      {n.description || n.summary}
                    </p>
                  )}
                  {n.location && (
                    <p className="text-[10px] text-fg-muted flex items-center gap-1">
                      <MapPin className="w-3 h-3 text-[#1C7D5A]" />
                      {n.location}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {viewAllPath && (
        <Link
          to={viewAllPath}
          className="mt-4 w-full py-2.5 rounded-xl bg-[#123628] hover:bg-[#1C7D5A] text-white text-xs font-bold text-center transition-colors inline-flex items-center justify-center gap-1"
        >
          সব নোটিশ ও ইভেন্ট দেখুন
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      )}
    </div>
  );
};

export default PanelNoticesCard;
