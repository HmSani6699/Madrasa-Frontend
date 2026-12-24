import { useState, useEffect, useCallback } from "react";
import {
  FileText,
  Send,
  Calendar,
  Clock,
  CheckCircle2,
  XCircle,
  Trash2,
  Loader2,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { useAuth } from "../../context/AuthContext";
import guardianService from "../../services/guardianService";
import ChildSelectorBar from "../../components/Guardian/ChildSelectorBar";
import ServerPagination from "../../components/ServerPagination";
import { toBnNumber } from "../../utils/admissionHelpers";

const LeaveApplication = ({ embedded = false }) => {
  const { guardianChildren, activeChild } = useAuth();
  const [applications, setApplications] = useState([]);
  const [summary, setSummary] = useState({ total: 0, pending: 0, approved: 0, rejected: 0 });
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [formData, setFormData] = useState({
    student_id: activeChild?.id || "",
    fromDate: "",
    toDate: "",
    leaveType: "Family",
    reason: "",
  });

  useEffect(() => {
    if (activeChild?.id) {
      setFormData((prev) => ({ ...prev, student_id: activeChild.id }));
    }
  }, [activeChild?.id]);

  const fetchApplications = useCallback(async () => {
    if (!guardianChildren.length) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await guardianService.getLeaveApplications({
        studentId: "all",
        status: statusFilter,
        page: pagination.page,
        limit: pagination.limit,
      });
      if (res?.success) {
        setApplications(res.data.items || []);
        setSummary(res.data.summary || { total: 0, pending: 0, approved: 0, rejected: 0 });
        if (res.data.pagination) {
          setPagination((prev) => ({ ...prev, ...res.data.pagination }));
        }
      }
    } catch (err) {
      console.error("Failed to fetch leave applications:", err);
      toast.error("ছুটির আবেদনের তালিকা লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  }, [guardianChildren.length, statusFilter, pagination.page, pagination.limit]);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.student_id) {
      toast.error("অনুগ্রহ করে শিক্ষার্থী নির্বাচন করুন");
      return;
    }
    if (formData.toDate < formData.fromDate) {
      toast.error("শেষের তারিখ শুরুর তারিখের আগে হতে পারবে না");
      return;
    }
    try {
      setSubmitting(true);
      const res = await guardianService.createLeaveApplication(formData);
      if (res?.success) {
        toast.success(res.message || "ছুটির আবেদন জমা হয়েছে");
        setFormData((prev) => ({ ...prev, fromDate: "", toDate: "", reason: "" }));
        setPagination((prev) => ({ ...prev, page: 1 }));
        fetchApplications();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "আবেদন জমা দেওয়া যায়নি");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancel = async (id) => {
    try {
      const res = await guardianService.deleteLeaveApplication(id);
      if (res?.success) {
        toast.success(res.message || "আবেদন বাতিল করা হয়েছে");
        fetchApplications();
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "আবেদন বাতিল করা যায়নি");
    }
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {!embedded && (
        <>
          <div className="bg-white border border-slate-100 rounded-2xl p-5 flex items-center gap-3.5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
            <div className="w-11 h-11 rounded-xl bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg md:text-xl font-extrabold text-slate-900">ছুটির আবেদন</h1>
              <p className="text-xs font-semibold text-slate-500">
                সন্তানের ছুটির আবেদন জমা দিন ও অনুমোদনের অবস্থা দেখুন
              </p>
            </div>
          </div>
          <ChildSelectorBar compact />
        </>
      )}

      {/* Summary Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "মোট আবেদন", val: summary.total, cls: "text-slate-900" },
          { label: "অপেক্ষমাণ", val: summary.pending, cls: "text-amber-600" },
          { label: "অনুমোদিত", val: summary.approved, cls: "text-emerald-600" },
          { label: "বাতিল", val: summary.rejected, cls: "text-rose-600" },
        ].map((s) => (
          <div
            key={s.label}
            className="bg-white border border-slate-100 rounded-2xl p-4 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.12)]"
          >
            <p className="text-xs font-bold text-slate-500">{s.label}</p>
            <p className={`text-2xl font-black mt-1 ${s.cls}`}>{toBnNumber(s.val || 0)}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-5 gap-4">
        {/* Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-2 bg-white border border-slate-100 rounded-2xl p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] space-y-4 h-fit"
        >
          <h2 className="text-sm sm:text-base font-extrabold text-slate-900 flex items-center gap-2 pb-3 border-b border-slate-100">
            <Send className="w-4 h-4 text-[#1C7D5A]" />
            নতুন ছুটির আবেদন
          </h2>

          {guardianChildren.length > 1 && (
            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">
                শিক্ষার্থী নির্বাচন করুন
              </label>
              <select
                required
                value={formData.student_id}
                onChange={(e) => setFormData({ ...formData, student_id: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-[8px] border border-slate-200 bg-slate-50 focus:border-[#1C7D5A] focus:bg-white text-sm font-bold text-slate-800 outline-none"
              >
                {guardianChildren.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.class || "শ্রেণি"})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label className="text-xs font-bold text-slate-600 block mb-1">ছুটির ধরন</label>
            <select
              value={formData.leaveType}
              onChange={(e) => setFormData({ ...formData, leaveType: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-[8px] border border-slate-200 bg-slate-50 focus:border-[#1C7D5A] focus:bg-white text-sm font-semibold text-slate-800 outline-none"
            >
              <option value="Family">পারিবারিক প্রয়োজন</option>
              <option value="Sick">অসুস্থতা</option>
              <option value="Emergency">জরুরি কারণ</option>
              <option value="Other">অন্যান্য</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">শুরুর তারিখ</label>
              <input
                type="date"
                required
                value={formData.fromDate}
                onChange={(e) => setFormData({ ...formData, fromDate: e.target.value })}
                className="w-full px-3 py-2 rounded-[8px] border border-slate-200 bg-slate-50 focus:border-[#1C7D5A] focus:bg-white text-xs font-bold text-slate-800 outline-none"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600 block mb-1">শেষ তারিখ</label>
              <input
                type="date"
                required
                value={formData.toDate}
                onChange={(e) => setFormData({ ...formData, toDate: e.target.value })}
                className="w-full px-3 py-2 rounded-[8px] border border-slate-200 bg-slate-50 focus:border-[#1C7D5A] focus:bg-white text-xs font-bold text-slate-800 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600 block mb-1">ছুটির কারণ</label>
            <textarea
              rows={3}
              required
              value={formData.reason}
              onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
              placeholder="সংক্ষেপে কারণ উল্লেখ করুন..."
              className="w-full px-3.5 py-2.5 rounded-[8px] border border-slate-200 bg-slate-50 focus:border-[#1C7D5A] focus:bg-white text-sm text-slate-800 outline-none resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            আবেদন জমা দিন
          </button>
        </form>

        {/* History */}
        <div className="lg:col-span-3 bg-white border border-slate-100 rounded-2xl shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden flex flex-col justify-between">
          <div>
            <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
                আবেদনের ইতিহাস
              </h2>
              <div className="flex items-center gap-1">
                {[
                  { id: "all", label: "সকল" },
                  { id: "pending", label: "অপেক্ষমাণ" },
                  { id: "approved", label: "অনুমোদিত" },
                  { id: "rejected", label: "বাতিল" },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      setStatusFilter(f.id);
                      setPagination((prev) => ({ ...prev, page: 1 }));
                    }}
                    className={`px-2.5 py-1 rounded-[8px] text-[11px] font-bold border transition-colors cursor-pointer ${
                      statusFilter === f.id
                        ? "bg-[#1C7D5A] text-white border-[#1C7D5A]"
                        : "bg-slate-50 text-slate-600 border-slate-200"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            {loading ? (
              <div className="p-5 space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-20 rounded-xl bg-slate-100 animate-pulse" />
                ))}
              </div>
            ) : applications.length === 0 ? (
              <div className="py-14 text-center text-xs font-semibold text-slate-400">
                কোনো ছুটির আবেদন পাওয়া যায়নি।
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {applications.map((app) => (
                  <div
                    key={app.id}
                    className="p-4 hover:bg-slate-50/70 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-extrabold text-slate-900">
                          {app.studentName}
                        </span>
                        {app.studentClass && (
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#e8f5f0] text-[#1C7D5A]">
                            {app.studentClass}
                          </span>
                        )}
                        <span className="text-[11px] font-semibold text-slate-500">
                          • {app.leaveType} ({toBnNumber(app.totalDays || 1)} দিন)
                        </span>
                      </div>
                      <p className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#1C7D5A]" />
                        {toBnNumber(app.fromDate)} থেকে {toBnNumber(app.toDate)}
                      </p>
                      <p className="text-xs text-slate-500">{app.reason}</p>
                      {app.reviewNote && (
                        <p className="text-[11px] font-semibold text-[#123628] bg-[#fef6e4] px-2 py-0.5 rounded-md w-fit">
                          মন্তব্য: {app.reviewNote}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-bold ${
                          app.status === "Approved"
                            ? "bg-emerald-50 text-emerald-700"
                            : app.status === "Rejected"
                            ? "bg-rose-50 text-rose-700"
                            : "bg-amber-50 text-amber-700"
                        }`}
                      >
                        {app.status === "Approved" ? (
                          <CheckCircle2 className="w-3.5 h-3.5" />
                        ) : app.status === "Rejected" ? (
                          <XCircle className="w-3.5 h-3.5" />
                        ) : (
                          <Clock className="w-3.5 h-3.5" />
                        )}
                        {app.status === "Approved"
                          ? "অনুমোদিত"
                          : app.status === "Rejected"
                          ? "বাতিল"
                          : "অপেক্ষমাণ"}
                      </span>
                      {app.status === "Pending" && (
                        <button
                          type="button"
                          onClick={() => handleCancel(app.id)}
                          title="আবেদন বাতিল করুন"
                          className="p-2 rounded-[8px] text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {pagination.total > 0 && (
            <ServerPagination
              page={pagination.page}
              limit={pagination.limit}
              total={pagination.total}
              totalPages={pagination.totalPages}
              onPageChange={(p) => setPagination((prev) => ({ ...prev, page: p }))}
              itemLabel="টি আবেদন"
            />
          )}
        </div>
      </div>
    </div>
  );
};

export default LeaveApplication;
