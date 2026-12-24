import { useState, useEffect, useCallback } from "react";
import { Send, User, Phone, Loader2, CheckCircle2, Reply } from "lucide-react";
import { toast } from "react-hot-toast";
import { useAuth } from "../../context/AuthContext";
import guardianService from "../../services/guardianService";
import ChildSelectorBar from "../../components/Guardian/ChildSelectorBar";
import ServerPagination from "../../components/ServerPagination";
import { toBnNumber } from "../../utils/admissionHelpers";

const GuardianCommunication = ({ embedded = false }) => {
  const { activeChild } = useAuth();
  const [teachers, setTeachers] = useState([]);
  const [messages, setMessages] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  const [formData, setFormData] = useState({
    teacher_id: "",
    recipient_name: "মাদ্রাসা অফিস / প্রধান শিক্ষক",
    category: "Academic",
    subject: "",
    message: "",
  });

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const res = await guardianService.getCommunication({
        studentId: activeChild?.id,
        page: pagination.page,
        limit: pagination.limit,
      });
      if (res?.success) {
        setTeachers(res.data.teachers || []);
        setMessages(res.data.messages || []);
        if (res.data.pagination) {
          setPagination((prev) => ({ ...prev, ...res.data.pagination }));
        }
      }
    } catch (err) {
      console.error("Failed to fetch communication data:", err);
      toast.error("তথ্য লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  }, [activeChild?.id, pagination.page, pagination.limit]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const handleTeacherSelect = (teacher) => {
    if (!teacher) {
      setFormData((prev) => ({
        ...prev,
        teacher_id: "",
        recipient_name: "মাদ্রাসা অফিস / প্রধান শিক্ষক",
      }));
      return;
    }
    setFormData((prev) => ({
      ...prev,
      teacher_id: teacher.id,
      recipient_name: `${teacher.name} (${teacher.designation})`,
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.message.trim()) return;
    try {
      setSending(true);
      const res = await guardianService.sendMessage({
        ...formData,
        student_id: activeChild?.id || "",
      });
      if (res?.success) {
        toast.success(res.message || "বার্তা পাঠানো হয়েছে");
        setFormData((prev) => ({ ...prev, subject: "", message: "" }));
        setPagination((prev) => ({ ...prev, page: 1 }));
        fetchData();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "বার্তা পাঠানো যায়নি");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {!embedded && <ChildSelectorBar compact />}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Teachers Directory */}
        <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] space-y-3 h-fit">
          <h2 className="text-sm font-extrabold text-slate-900 pb-2.5 border-b border-slate-100">
            সম্মানিত শিক্ষকবৃন্দ ({toBnNumber(teachers.length)})
          </h2>

          {loading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-14 rounded-xl bg-slate-100 animate-pulse" />
              ))}
            </div>
          ) : (
            <div className="space-y-2 max-h-[440px] overflow-y-auto pr-1">
              <button
                type="button"
                onClick={() => handleTeacherSelect(null)}
                className={`w-full p-3 rounded-xl border text-left transition-all cursor-pointer ${
                  !formData.teacher_id
                    ? "bg-[#e8f5f0] border-[#1C7D5A] text-[#123628]"
                    : "bg-slate-50 border-slate-100 hover:border-[#1C7D5A]/40"
                }`}
              >
                <p className="text-xs font-extrabold">মাদ্রাসা অফিস / প্রধান শিক্ষক</p>
                <p className="text-[11px] font-semibold text-slate-500">সাধারণ অনুসন্ধান ও সহায়তা</p>
              </button>

              {teachers.map((teacher) => {
                const active = String(formData.teacher_id) === String(teacher.id);
                return (
                  <button
                    key={teacher.id}
                    type="button"
                    onClick={() => handleTeacherSelect(teacher)}
                    className={`w-full p-3 rounded-xl border text-left flex items-center gap-3 transition-all cursor-pointer ${
                      active
                        ? "bg-[#e8f5f0] border-[#1C7D5A]"
                        : "bg-slate-50 border-slate-100 hover:border-[#1C7D5A]/40"
                    }`}
                  >
                    <div className="w-9 h-9 rounded-full bg-[#1C7D5A]/15 text-[#1C7D5A] flex items-center justify-center shrink-0 overflow-hidden">
                      {teacher.photo ? (
                        <img
                          src={teacher.photo}
                          alt={teacher.name}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <User className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs font-extrabold text-slate-900 truncate">
                          {teacher.name}
                        </p>
                        {teacher.isClassTeacher && (
                          <span className="px-1.5 py-0.5 rounded bg-[#fef6e4] text-[#d97706] text-[9px] font-extrabold shrink-0">
                            শ্রেণি শিক্ষক
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] font-semibold text-slate-500 truncate">
                        {teacher.designation}
                      </p>
                      {teacher.phone && (
                        <p className="text-[10px] font-bold text-[#1C7D5A] flex items-center gap-1 mt-0.5">
                          <Phone className="w-3 h-3" />
                          {teacher.phone}
                        </p>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Compose + Message Thread */}
        <div className="lg:col-span-2 space-y-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white border border-slate-100 rounded-2xl p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <div>
                <h2 className="text-sm sm:text-base font-extrabold text-slate-900">বার্তা পাঠান</h2>
                <p className="text-xs text-[#1C7D5A] font-bold">
                  প্রাপক: {formData.recipient_name}
                </p>
              </div>
              {activeChild && (
                <span className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-[#e8f5f0] text-[#123628]">
                  শিক্ষার্থী: {activeChild.name}
                </span>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">বিষয়বস্তু</label>
                <select
                  value={formData.category}
                  onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                  className="w-full px-3.5 py-2.5 rounded-[8px] border border-slate-200 bg-slate-50 focus:border-[#1C7D5A] focus:bg-white text-xs font-bold text-slate-800 outline-none"
                >
                  <option value="Academic">পড়াশোনা / একাডেমিক</option>
                  <option value="Hifz">হিফজ অগ্রগতি</option>
                  <option value="Attendance">উপস্থিতি</option>
                  <option value="Finance">ফি ও হিসাব</option>
                  <option value="General">সাধারণ</option>
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 block mb-1">শিরোনাম</label>
                <input
                  type="text"
                  value={formData.subject}
                  onChange={(e) => setFormData({ ...formData, subject: e.target.value })}
                  placeholder="সংক্ষিপ্ত বিষয়..."
                  className="w-full px-3.5 py-2.5 rounded-[8px] border border-slate-200 bg-slate-50 focus:border-[#1C7D5A] focus:bg-white text-xs font-semibold text-slate-800 outline-none"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">আপনার বার্তা</label>
              <textarea
                rows={3}
                required
                value={formData.message}
                onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                placeholder="এখানে আপনার বার্তা লিখুন..."
                className="w-full px-3.5 py-2.5 rounded-[8px] border border-slate-200 bg-slate-50 focus:border-[#1C7D5A] focus:bg-white text-sm text-slate-800 outline-none resize-none"
              />
            </div>

            <button
              type="submit"
              disabled={sending}
              className="px-5 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold transition-colors inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              বার্তা পাঠান
            </button>
          </form>

          {/* Messages History */}
          <div className="bg-white border border-slate-100 rounded-2xl shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
            <div className="p-4 border-b border-slate-100">
              <h3 className="text-sm font-extrabold text-slate-900">
                বার্তার ইতিহাস ({toBnNumber(pagination.total)})
              </h3>
            </div>
            {messages.length === 0 ? (
              <p className="text-xs font-semibold text-slate-400 py-10 text-center">
                এখনো কোনো বার্তা পাঠানো হয়নি।
              </p>
            ) : (
              <div className="divide-y divide-slate-100">
                {messages.map((m) => (
                  <div key={m.id} className="p-4 space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-extrabold text-[#1C7D5A]">
                        {m.recipient_name || "মাদ্রাসা অফিস"}
                      </span>
                      <span className="text-[10px] font-semibold text-slate-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                        {m.created_at
                          ? new Date(m.created_at).toLocaleDateString("bn-BD")
                          : "—"}
                      </span>
                    </div>
                    {m.subject && (
                      <p className="text-xs font-extrabold text-slate-900">{m.subject}</p>
                    )}
                    <p className="text-xs text-slate-600">{m.message}</p>
                    {m.reply_text && (
                      <div className="mt-2 p-3 rounded-xl bg-[#e8f5f0]/80 border border-[#1C7D5A]/20 text-xs text-[#123628] space-y-0.5">
                        <p className="font-extrabold flex items-center gap-1 text-[11px] text-[#1C7D5A]">
                          <Reply className="w-3.5 h-3.5" />
                          মাদ্রাসা / শিক্ষকের উত্তর
                        </p>
                        <p>{m.reply_text}</p>
                      </div>
                    )}
                    {m.studentName && (
                      <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                        শিক্ষার্থী: {m.studentName}
                      </span>
                    )}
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
                itemLabel="টি বার্তা"
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default GuardianCommunication;
