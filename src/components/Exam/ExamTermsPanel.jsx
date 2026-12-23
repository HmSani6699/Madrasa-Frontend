import { useState, useEffect, useCallback } from "react";
import {
  Plus,
  Search,
  SquarePen,
  Trash2,
  X,
  Loader2,
  CalendarDays,
  RotateCcw,
  BookmarkCheck,
  CheckCircle2,
} from "lucide-react";
import { toast } from "react-hot-toast";
import axiosInstance from "../../api/axiosInstance";
import ServerPagination from "../ServerPagination";
import DeleteConfirmationModal from "../DeleteConfirmationModal";
import {
  toBnNumber,
  useDebouncedValue,
  ACADEMIC_YEAR_OPTIONS,
} from "../../utils/admissionHelpers";
import { EXAM_STATUS_META, formatDateBn, CURRENT_YEAR } from "./examConstants";

const INITIAL_FORM = {
  id: null,
  exam_name_id: "",
  name: "",
  academic_year: CURRENT_YEAR,
  start_date: "",
  end_date: "",
  status: "upcoming",
  description: "",
};

const ExamTermsPanel = ({ examNames = [], refreshToken = 0, autoOpenAddToken = 0, onDataChange }) => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 350);
  const [statusFilter, setStatusFilter] = useState("");
  const [yearFilter, setYearFilter] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });

  // Exam create/edit modal
  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);

  // Quick status update tracker
  const [updatingId, setUpdatingId] = useState(null);

  // Delete modal
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Exam Name templates modal
  const [tplModalOpen, setTplModalOpen] = useState(false);
  const [tplList, setTplList] = useState([]);
  const [tplLoading, setTplLoading] = useState(false);
  const [tplName, setTplName] = useState("");
  const [tplCode, setTplCode] = useState("");
  const [tplSaving, setTplSaving] = useState(false);

  const fetchExams = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axiosInstance.get("/v1/examination/exams", {
        params: {
          search: debouncedSearch || undefined,
          status: statusFilter || undefined,
          academic_year: yearFilter || undefined,
          page,
          limit,
        },
      });
      if (res.data?.success) {
        setRows(res.data.data || []);
        setPagination(res.data.pagination || { total: 0, page, limit, totalPages: 1 });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "পরীক্ষার তালিকা লোড করা যায়নি");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter, yearFilter, page, limit]);

  useEffect(() => {
    fetchExams();
  }, [fetchExams, refreshToken]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter, yearFilter]);

  const fetchTemplates = useCallback(async () => {
    setTplLoading(true);
    try {
      const res = await axiosInstance.get("/v1/examination/exam-names", { params: { limit: 100 } });
      if (res.data?.success) setTplList(res.data.data || []);
    } catch {
      toast.error("টেমপ্লেট তালিকা লোড করা যায়নি");
    } finally {
      setTplLoading(false);
    }
  }, []);

  const openTplModal = () => {
    setTplModalOpen(true);
    fetchTemplates();
  };

  const handleCreateTemplate = async (e) => {
    e.preventDefault();
    if (!tplName.trim()) return toast.error("টেমপ্লেটের নাম লিখুন");
    setTplSaving(true);
    try {
      const res = await axiosInstance.post("/v1/examination/exam-names", {
        name: tplName.trim(),
        code: tplCode.trim() || null,
        status: "active",
      });
      if (res.data?.success) {
        toast.success(res.data.message || "টেমপ্লেট যুক্ত হয়েছে");
        setTplName("");
        setTplCode("");
        fetchTemplates();
        onDataChange?.();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "টেমপ্লেট যুক্ত করা যায়নি");
    } finally {
      setTplSaving(false);
    }
  };

  const handleDeleteTemplate = async (tpl) => {
    try {
      await axiosInstance.delete(`/v1/examination/exam-names/${tpl.id}`);
      toast.success("টেমপ্লেট মুছে ফেলা হয়েছে");
      fetchTemplates();
      onDataChange?.();
    } catch (err) {
      toast.error(err.response?.data?.message || "মুছে ফেলা যায়নি");
    }
  };

  const openAdd = () => {
    setForm(INITIAL_FORM);
    setModalOpen(true);
  };

  useEffect(() => {
    if (autoOpenAddToken > 0) {
      setForm(INITIAL_FORM);
      setModalOpen(true);
    }
  }, [autoOpenAddToken]);

  const openEdit = (exam) => {
    setForm({
      id: exam.id,
      exam_name_id: exam.exam_name_id ? String(exam.exam_name_id) : "",
      name: exam.name || "",
      academic_year: exam.academic_year || CURRENT_YEAR,
      start_date: exam.start_date || "",
      end_date: exam.end_date || "",
      status: exam.status || "upcoming",
      description: exam.description || "",
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim() && !form.exam_name_id) {
      return toast.error("পরীক্ষার নাম লিখুন অথবা টেমপ্লেট নির্বাচন করুন");
    }
    if (!form.academic_year.trim()) {
      return toast.error("শিক্ষাবর্ষ প্রদান করুন");
    }
    setSaving(true);
    try {
      const payload = {
        exam_name_id: form.exam_name_id || null,
        name: form.name.trim(),
        academic_year: form.academic_year.trim(),
        start_date: form.start_date || null,
        end_date: form.end_date || null,
        status: form.status,
        description: form.description.trim() || null,
      };
      if (form.id) {
        await axiosInstance.put(`/v1/examination/exams/${form.id}`, payload);
        toast.success("পরীক্ষা সফলভাবে আপডেট হয়েছে");
      } else {
        await axiosInstance.post("/v1/examination/exams", payload);
        toast.success("নতুন পরীক্ষা তৈরি হয়েছে");
      }
      setModalOpen(false);
      fetchExams();
      onDataChange?.();
    } catch (err) {
      toast.error(err.response?.data?.message || "সংরক্ষণ করতে সমস্যা হয়েছে");
    } finally {
      setSaving(false);
    }
  };

  const handleQuickStatus = async (examId, nextStatus) => {
    setUpdatingId(examId);
    try {
      const res = await axiosInstance.patch(`/v1/examination/exams/${examId}/status`, {
        status: nextStatus,
      });
      toast.success(res.data?.message || "অবস্থা আপডেট হয়েছে");
      fetchExams();
      onDataChange?.();
    } catch (err) {
      toast.error(err.response?.data?.message || "অবস্থা পরিবর্তন করা যায়নি");
    } finally {
      setUpdatingId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget?.id) return;
    try {
      await axiosInstance.delete(`/v1/examination/exams/${deleteTarget.id}`);
      toast.success("পরীক্ষাটি মুছে ফেলা হয়েছে");
      setDeleteTarget(null);
      fetchExams();
      onDataChange?.();
    } catch (err) {
      toast.error(err.response?.data?.message || "মুছে ফেলা যায়নি");
      setDeleteTarget(null);
    }
  };

  const hasFilters = Boolean(debouncedSearch || statusFilter || yearFilter);

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="bg-white p-4 rounded-[8px] flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[200px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="পরীক্ষার নাম বা শিক্ষাবর্ষ খুঁজুন..."
              className="w-full pl-9 pr-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white transition-colors"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
          >
            <option value="">সব অবস্থা</option>
            <option value="upcoming">আসন্ন</option>
            <option value="ongoing">চলমান</option>
            <option value="completed">সম্পন্ন</option>
            <option value="published">প্রকাশিত</option>
          </select>

          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
          >
            <option value="">সব শিক্ষাবর্ষ</option>
            {ACADEMIC_YEAR_OPTIONS.map((yr) => (
              <option key={yr.value} value={yr.value}>
                {yr.label}
              </option>
            ))}
          </select>

          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                setStatusFilter("");
                setYearFilter("");
              }}
              className="px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold text-slate-600 hover:border-[#1C7D5A] hover:text-[#1C7D5A] inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              রিসেট
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openTplModal}
            className="px-3.5 py-2 rounded-[8px] bg-[#e8f5f0] hover:bg-[#d8ede4] text-[#123628] text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <BookmarkCheck className="w-3.5 h-3.5 text-[#1C7D5A]" />
            টার্ম টেমপ্লেট
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="px-4 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            নতুন পরীক্ষা
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-100">
        <table className="w-full">
          <thead className="bg-[#f4f8f6]">
            <tr className="text-[11px] font-extrabold text-slate-600">
              <th className="px-4 py-3 text-left">পরীক্ষার নাম</th>
              <th className="px-4 py-3 text-center">শিক্ষাবর্ষ</th>
              <th className="px-4 py-3 text-center">সময়সীমা</th>
              <th className="px-4 py-3 text-center">রুটিন ও ফলাফল</th>
              <th className="px-4 py-3 text-center">অবস্থা</th>
              <th className="px-4 py-3 text-right">অ্যাকশন</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {loading ? (
              <tr>
                <td colSpan="6" className="py-14 text-center">
                  <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A] mx-auto mb-2" />
                  <p className="text-xs font-bold text-slate-500">পরীক্ষার তালিকা লোড হচ্ছে...</p>
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan="6" className="py-14 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-[#eaf4f0] text-[#1C7D5A] flex items-center justify-center mx-auto mb-3">
                    <CalendarDays className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-extrabold text-slate-700">কোনো পরীক্ষা পাওয়া যায়নি</p>
                  <p className="text-xs font-medium text-slate-500 mt-1">
                    নতুন পরীক্ষা যোগ করতে &ldquo;নতুন পরীক্ষা&rdquo; বাটনে ক্লিক করুন।
                  </p>
                </td>
              </tr>
            ) : (
              rows.map((exam) => {
                const meta = EXAM_STATUS_META[exam.status] || EXAM_STATUS_META.upcoming;
                return (
                  <tr key={exam.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3.5">
                      <p className="text-sm font-extrabold text-slate-800">{exam.name}</p>
                      {exam.description && (
                        <p className="text-[11px] font-medium text-slate-500 line-clamp-1 mt-0.5">
                          {exam.description}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <span className="inline-flex px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold">
                        {toBnNumber(exam.academic_year)}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 text-center text-xs font-semibold text-slate-600 whitespace-nowrap">
                      {exam.start_date || exam.end_date
                        ? `${formatDateBn(exam.start_date)} — ${formatDateBn(exam.end_date)}`
                        : "নির্ধারিত নয়"}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <div className="inline-flex items-center gap-1.5 text-[11px] font-bold">
                        <span className="px-2 py-0.5 rounded-md bg-[#eaf4f0] text-[#1C7D5A]">
                          {toBnNumber(exam.schedule_count || 0)} রুটিন
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-700">
                          {toBnNumber(exam.evaluated_students || 0)} শিক্ষার্থী
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      <select
                        value={exam.status}
                        disabled={updatingId === exam.id}
                        onChange={(e) => handleQuickStatus(exam.id, e.target.value)}
                        className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold outline-none cursor-pointer disabled:opacity-60 ${meta.badge}`}
                      >
                        <option value="upcoming">আসন্ন</option>
                        <option value="ongoing">চলমান</option>
                        <option value="completed">সম্পন্ন</option>
                        <option value="published">প্রকাশিত</option>
                      </select>
                    </td>
                    <td className="px-4 py-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        {exam.status !== "published" && (
                          <button
                            type="button"
                            title="ফলাফল প্রকাশ করুন"
                            onClick={() => handleQuickStatus(exam.id, "published")}
                            className="p-1.5 rounded-lg text-emerald-600 hover:bg-emerald-50 transition-colors cursor-pointer"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          type="button"
                          title="সম্পাদনা"
                          onClick={() => openEdit(exam)}
                          className="p-1.5 rounded-lg text-[#1C7D5A] hover:bg-[#eaf4f0] transition-colors cursor-pointer"
                        >
                          <SquarePen className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          title="মুছুন"
                          onClick={() => setDeleteTarget(exam)}
                          className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <ServerPagination
        page={pagination.page}
        limit={pagination.limit}
        total={pagination.total}
        totalPages={pagination.totalPages}
        onPageChange={setPage}
        onLimitChange={(val) => {
          setLimit(val);
          setPage(1);
        }}
        limitOptions={[10, 20, 50]}
        itemLabel="টি পরীক্ষা"
      />

      {/* Add/Edit Exam Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-lg shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-5 py-4 bg-[#f4f8f6] border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#123628]">
                {form.id ? "পরীক্ষার তথ্য হালনাগাদ" : "নতুন পরীক্ষা তৈরি করুন"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-white hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-4">
              {examNames.length > 0 && (
                <div className="space-y-1">
                  <label className="text-xs font-extrabold text-slate-600">টার্ম টেমপ্লেট (ঐচ্ছিক)</label>
                  <select
                    value={form.exam_name_id}
                    onChange={(e) => {
                      const val = e.target.value;
                      const tpl = examNames.find((t) => String(t.id) === val);
                      setForm((prev) => ({
                        ...prev,
                        exam_name_id: val,
                        name: !prev.name && tpl ? tpl.name : prev.name,
                      }));
                    }}
                    className="w-full px-3 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                  >
                    <option value="">টেমপ্লেট নির্বাচন করুন (ঐচ্ছিক)</option>
                    {examNames.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-600">
                  পরীক্ষার নাম <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={form.name}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="যেমন: প্রথম সাময়িক পরীক্ষা ২০২৬"
                  className="w-full px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-extrabold text-slate-600">
                    শিক্ষাবর্ষ <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={form.academic_year}
                    onChange={(e) => setForm((p) => ({ ...p, academic_year: e.target.value }))}
                    placeholder="2026"
                    className="w-full px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-extrabold text-slate-600">অবস্থা</label>
                  <select
                    value={form.status}
                    onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                    className="w-full px-3.5 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-bold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                  >
                    <option value="upcoming">আসন্ন</option>
                    <option value="ongoing">চলমান</option>
                    <option value="completed">সম্পন্ন</option>
                    <option value="published">প্রকাশিত</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-extrabold text-slate-600">শুরুর তারিখ</label>
                  <input
                    type="date"
                    value={form.start_date}
                    onChange={(e) => setForm((p) => ({ ...p, start_date: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-extrabold text-slate-600">শেষ তারিখ</label>
                  <input
                    type="date"
                    value={form.end_date}
                    onChange={(e) => setForm((p) => ({ ...p, end_date: e.target.value }))}
                    className="w-full px-3 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-600">বিবরণ / নির্দেশনা (ঐচ্ছিক)</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="পরীক্ষা সংক্রান্ত সংক্ষিপ্ত নোট..."
                  className="w-full px-3.5 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-medium text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-[8px] bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  {form.id ? "আপডেট করুন" : "সংরক্ষণ করুন"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Exam Name Template Modal */}
      {tplModalOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-5 py-4 bg-[#f4f8f6] border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#123628]">পরীক্ষার টার্ম টেমপ্লেট</h3>
              <button
                type="button"
                onClick={() => setTplModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-white hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <form onSubmit={handleCreateTemplate} className="flex gap-2">
                <input
                  type="text"
                  value={tplName}
                  onChange={(e) => setTplName(e.target.value)}
                  placeholder="যেমন: অর্ধ-বার্ষিক"
                  className="flex-1 px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-semibold outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
                <input
                  type="text"
                  value={tplCode}
                  onChange={(e) => setTplCode(e.target.value)}
                  placeholder="কোড"
                  className="w-20 px-2.5 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-semibold outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
                <button
                  type="submit"
                  disabled={tplSaving}
                  className="px-3.5 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold cursor-pointer disabled:opacity-60"
                >
                  যোগ
                </button>
              </form>

              <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-100 divide-y divide-slate-100">
                {tplLoading ? (
                  <div className="py-8 text-center">
                    <Loader2 className="w-5 h-5 animate-spin text-[#1C7D5A] mx-auto" />
                  </div>
                ) : tplList.length === 0 ? (
                  <p className="py-6 text-center text-xs font-bold text-slate-400">কোনো টেমপ্লেট নেই</p>
                ) : (
                  tplList.map((tpl) => (
                    <div key={tpl.id} className="px-3.5 py-2.5 flex items-center justify-between">
                      <div>
                        <p className="text-xs font-extrabold text-slate-800">{tpl.name}</p>
                        {tpl.code && <p className="text-[10px] font-bold text-slate-400">{tpl.code}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteTemplate(tpl)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <DeleteConfirmationModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onDelete={confirmDelete}
        title="পরীক্ষা মুছে ফেলুন"
        description={
          <>
            আপনি কি নিশ্চিত যে <span className="font-bold text-slate-800">&ldquo;{deleteTarget?.name}&rdquo;</span> মুছে ফেলতে চান? ফলাফল যুক্ত থাকলে এটি মুছে ফেলা যাবে না।
          </>
        }
        cancelText="বাতিল"
        confirmText="মুছে ফেলুন"
      />
    </div>
  );
};

export default ExamTermsPanel;
