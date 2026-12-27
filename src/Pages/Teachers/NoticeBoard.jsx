import { useState, useEffect, useCallback } from "react";
import { Bell, Calendar, CalendarDays, MapPin, Loader2, Megaphone } from "lucide-react";
import { toast } from "react-hot-toast";
import teacherService from "../../services/teacherService";
import { toBnNumber } from "../../utils/admissionHelpers";
import { TeacherHero, TeacherSegmentedTabs } from "../../components/Teacher/TeacherUI";

const TeacherNoticeBoard = () => {
  const [notices, setNotices] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);

  const fetchNotices = useCallback(async () => {
    try {
      setLoading(true);
      const res = await teacherService.getNotices({ filter });
      if (res?.success) {
        setNotices(res.data || []);
      }
    } catch (err) {
      console.error("Failed to load notices:", err);
      toast.error("নোটিশ বোর্ড লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  }, [filter]);

  useEffect(() => {
    fetchNotices();
  }, [fetchNotices]);

  const filteredNotices = notices;

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      <TeacherHero
        eyebrow={`শিক্ষক প্যানেল • বিজ্ঞপ্তি ও ইভেন্ট`}
        title="নোটিশ বোর্ড"
        subtitle={`মাদ্রাসার গুরুত্বপূর্ণ বিজ্ঞপ্তি, পরীক্ষার সময়সূচী ও নির্দেশনা (${toBnNumber(notices.length)}টি)`}
        icon={Megaphone}
      />

      <TeacherSegmentedTabs
        tabs={[
          { id: "all", label: "সকল" },
          { id: "high", label: "জরুরি" },
          { id: "Exam", label: "পরীক্ষা" },
          { id: "Notice", label: "বিজ্ঞপ্তি" },
          { id: "Event", label: "ইভেন্ট" },
        ]}
        activeTab={filter}
        onChange={setFilter}
      />

      {loading ? (
        <div className="bg-white border border-slate-100 rounded-2xl py-16 flex items-center justify-center gap-2 text-slate-500 text-sm shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
          <Loader2 className="w-5 h-5 animate-spin text-[#1C7D5A]" />
          <span>নোটিশ লোড হচ্ছে...</span>
        </div>
      ) : filteredNotices.length === 0 ? (
        <div className="bg-white border border-slate-100 rounded-2xl py-14 text-center text-sm font-medium text-slate-400 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
          কোনো নোটিশ পাওয়া যায়নি।
        </div>
      ) : (
        <div className="space-y-3">
          {filteredNotices.map((notice) => (
            <div
              key={notice.id}
              className="bg-white border border-slate-100 hover:border-[#1C7D5A]/30 rounded-2xl p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3.5">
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
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                        notice.type === "Event"
                          ? "bg-blue-50 text-blue-700"
                          : "bg-[#e8f5f0] text-[#1C7D5A]"
                      }`}
                    >
                      {notice.type === "Exam"
                        ? "পরীক্ষা"
                        : notice.type === "Event"
                          ? "ইভেন্ট"
                          : notice.type === "Holiday"
                            ? "ছুটি"
                            : "বিজ্ঞপ্তি"}
                    </span>
                    {notice.priority === "high" && (
                      <span className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200/70 text-[10px] font-bold">
                        গুরুত্বপূর্ণ
                      </span>
                    )}
                  </div>
                  <h3 className="text-base font-extrabold text-slate-900">{notice.title}</h3>
                  {(notice.summary || notice.description) && (
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {notice.summary || notice.description}
                    </p>
                  )}
                  {notice.location && (
                    <p className="text-[11px] font-medium text-slate-500 flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 text-[#1C7D5A]" />
                      {notice.location}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-500 bg-[#f4f8f6] px-3 py-1.5 rounded-full shrink-0 self-start sm:self-center">
                <Calendar className="w-3.5 h-3.5 text-[#1C7D5A]" />
                {notice.date ? new Date(notice.date).toLocaleDateString("bn-BD") : "—"}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default TeacherNoticeBoard;
