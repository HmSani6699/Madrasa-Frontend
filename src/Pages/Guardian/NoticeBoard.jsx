import { useState, useEffect, useCallback } from "react";
import { Bell, Calendar, CalendarDays, MapPin } from "lucide-react";
import { toast } from "react-hot-toast";
import guardianService from "../../services/guardianService";
import ServerPagination from "../../components/ServerPagination";

const GuardianNoticeBoard = ({ embedded = false }) => {
  const [notices, setNotices] = useState([]);
  const [kindFilter, setKindFilter] = useState("all");
  const [priorityFilter, setPriorityFilter] = useState("all");
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);

  const fetchNotices = useCallback(async () => {
    try {
      setLoading(true);
      const res = await guardianService.getNotices({
        kind: kindFilter,
        priority: priorityFilter,
        page: pagination.page,
        limit: pagination.limit,
      });
      if (res?.success) {
        setNotices(res.data.items || []);
        if (res.data.pagination) {
          setPagination((prev) => ({ ...prev, ...res.data.pagination }));
        }
      }
    } catch (err) {
      console.error("Failed to fetch notices:", err);
      toast.error("নোটিশ বোর্ড লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  }, [kindFilter, priorityFilter, pagination.page, pagination.limit]);

  useEffect(() => {
    fetchNotices();
  }, [fetchNotices]);

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      <div className="flex flex-wrap items-center justify-between gap-3">
        {!embedded ? (
          <div>
            <h1 className="text-lg md:text-xl font-extrabold text-slate-900">নোটিশ বোর্ড</h1>
            <p className="text-xs font-semibold text-slate-500">
              মাদ্রাসার গুরুত্বপূর্ণ বিজ্ঞপ্তি, ইভেন্ট ও ছুটির ঘোষণা
            </p>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-1.5 bg-[#f1f4f2] p-1 rounded-full border border-slate-200/70">
            {[
              { id: "all", label: "সকল" },
              { id: "notice", label: "বিজ্ঞপ্তি" },
              { id: "event", label: "ইভেন্ট" },
              { id: "holiday", label: "ছুটি" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setKindFilter(tab.id);
                  setPagination((prev) => ({ ...prev, page: 1 }));
                }}
                className={`px-3 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                  kindFilter === tab.id
                    ? "bg-white text-[#123628] shadow-xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}

        <select
          value={priorityFilter}
          onChange={(e) => {
            setPriorityFilter(e.target.value);
            setPagination((prev) => ({ ...prev, page: 1 }));
          }}
          className="px-3 py-2 rounded-[8px] border border-slate-200 bg-white text-xs font-bold text-slate-700 outline-none cursor-pointer"
        >
          <option value="all">সকল গুরুত্ব</option>
          <option value="high">জরুরি</option>
          <option value="medium">সাধারণ</option>
        </select>
      </div>

      <div className="bg-white border border-slate-100 rounded-2xl shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        {loading ? (
          <div className="p-5 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : notices.length === 0 ? (
          <div className="py-16 text-center text-xs font-semibold text-slate-400">
            কোনো নোটিশ পাওয়া যায়নি।
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {notices.map((notice) => (
              <div
                key={notice.id}
                className="p-4 sm:p-5 hover:bg-slate-50/60 transition-colors flex flex-col sm:flex-row sm:items-start justify-between gap-4"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      notice.priority === "high"
                        ? "bg-[#feecec] text-[#e11d48]"
                        : notice.type === "Event"
                        ? "bg-blue-50 text-blue-600"
                        : "bg-[#e8f5f0] text-[#1C7D5A]"
                    }`}
                  >
                    {notice.type === "Event" ? (
                      <CalendarDays className="w-5 h-5" />
                    ) : (
                      <Bell className="w-5 h-5" />
                    )}
                  </div>
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                          notice.type === "Event"
                            ? "bg-blue-50 text-blue-700"
                            : notice.type === "Holiday"
                            ? "bg-amber-50 text-amber-700"
                            : "bg-[#e8f5f0] text-[#1C7D5A]"
                        }`}
                      >
                        {notice.type === "Event"
                          ? "ইভেন্ট"
                          : notice.type === "Holiday"
                          ? "ছুটি"
                          : "বিজ্ঞপ্তি"}
                      </span>
                      {notice.priority === "high" && (
                        <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 text-[10px] font-bold">
                          গুরুত্বপূর্ণ
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                      {notice.title}
                    </h3>
                    {notice.summary && (
                      <p className="text-xs text-slate-600 leading-relaxed whitespace-pre-line">
                        {notice.summary}
                      </p>
                    )}
                    {notice.location && (
                      <p className="text-[11px] font-semibold text-slate-500 flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-[#1C7D5A]" />
                        {notice.location}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 shrink-0">
                  <Calendar className="w-3.5 h-3.5 text-[#1C7D5A]" />
                  {notice.date ? new Date(notice.date).toLocaleDateString("bn-BD") : "—"}
                </div>
              </div>
            ))}
          </div>
        )}

        {pagination.total > 0 && (
          <ServerPagination
            page={pagination.page}
            limit={pagination.limit}
            total={pagination.total}
            totalPages={pagination.totalPages}
            onPageChange={(p) => setPagination((prev) => ({ ...prev, page: p }))}
            itemLabel="টি নোটিশ"
          />
        )}
      </div>
    </div>
  );
};

export default GuardianNoticeBoard;
