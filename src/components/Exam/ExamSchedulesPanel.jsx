import { useState, useEffect, useCallback } from "react";
import {
  Plus,
  Search,
  SquarePen,
  Trash2,
  X,
  Loader2,
  CalendarDays,
  MapPin,
  Clock,
  RotateCcw,
} from "lucide-react";
import { toast } from "react-hot-toast";
import axiosInstance from "../../api/axiosInstance";
import ServerPagination from "../ServerPagination";
import ExportMenu from "../ExportMenu";
import DeleteConfirmationModal from "../DeleteConfirmationModal";
import {
  toBnNumber,
  useDebouncedValue,
  downloadBackendCsv,
  downloadBackendExcel,
  downloadBackendPdf,
} from "../../utils/admissionHelpers";
import { formatDateBn, formatTime12 } from "./examConstants";

const ExamSchedulesPanel = ({
  exams = [],
  classes = [],
  refreshToken = 0,
  onDataChange,
}) => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 350);
  const [examFilter, setExamFilter] = useState("");
  const [classFilter, setClassFilter] = useState("");
  const [sortBy, setSortBy] = useState("date_asc");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });

  // Bulk schedule builder modal
  const [bulkOpen, setBulkOpen] = useState(false);
  const [bulkExamId, setBulkExamId] = useState("");
  const [bulkClassId, setBulkClassId] = useState("");
  const [bulkSubjects, setBulkSubjects] = useState([]);
  const [bulkDraft, setBulkDraft] = useState({});
  const [bulkLoadingSubs, setBulkLoadingSubs] = useState(false);
  const [bulkSaving, setBulkSaving] = useState(false);

  // Single edit modal
  const [editOpen, setEditOpen] = useState(false);
  const [editSaving, setEditSaving] = useState(false);
  const [editForm, setEditForm] = useState(null);

  const [deleteTarget, setDeleteTarget] = useState(null);

  const buildParams = useCallback(
    (extra = {}) => ({
      search: debouncedSearch || undefined,
      exam_id: examFilter || undefined,
      class_id: classFilter || undefined,
      sortBy,
      page,
      limit,
      ...extra,
    }),
    [debouncedSearch, examFilter, classFilter, sortBy, page, limit]
  );

  const fetchSchedules = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axiosInstance.get("/v1/examination/schedules", {
        params: buildParams(),
      });
      if (res.data?.success) {
        setRows(res.data.data || []);
        setPagination(res.data.pagination || { total: 0, page, limit, totalPages: 1 });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "পরীক্ষার রুটিন লোড করা যায়নি");
    } finally {
      setLoading(false);
    }
  }, [buildParams, page, limit]);

  useEffect(() => {
    fetchSchedules();
  }, [fetchSchedules, refreshToken]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, examFilter, classFilter, sortBy]);

  // Load class subjects + existing schedules from backend when opening/changing bulk builder
  useEffect(() => {
    if (!bulkOpen || !bulkClassId) {
      setBulkSubjects([]);
      setBulkDraft({});
      return;
    }
    let cancelled = false;
    setBulkLoadingSubs(true);
    axiosInstance
      .get("/v1/examination/options", {
        params: { class_id: bulkClassId, exam_id: bulkExamId || undefined },
      })
      .then((res) => {
        if (cancelled || !res.data?.success) return;
        const subs = res.data.data?.subjects || [];
        const existing = res.data.data?.scheduledSubjects || [];
        const existingMap = new Map(existing.map((e) => [String(e.subject_id), e]));
        const nextDraft = {};
        subs.forEach((s) => {
          const hit = existingMap.get(String(s.id));
          nextDraft[s.id] = {
            exam_date: hit?.exam_date || "",
            start_time: hit?.start_time ? String(hit.start_time).slice(0, 5) : "",
            end_time: hit?.end_time ? String(hit.end_time).slice(0, 5) : "",
            room_no: hit?.room_no || "",
            full_marks: hit?.full_marks ?? 100,
            pass_marks: hit?.pass_marks ?? 33,
          };
        });
        setBulkSubjects(subs);
        setBulkDraft(nextDraft);
      })
      .catch(() => {
        if (!cancelled) toast.error("বিষয়ের তালিকা লোড করা যায়নি");
      })
      .finally(() => {
        if (!cancelled) setBulkLoadingSubs(false);
      });
    return () => {
      cancelled = true;
    };
  }, [bulkOpen, bulkExamId, bulkClassId]);

  const openBulkModal = () => {
    setBulkExamId(examFilter || (exams[0] ? String(exams[0].id) : ""));
    setBulkClassId(classFilter || "");
    setBulkOpen(true);
  };

  const handleBulkSave = async (e) => {
    e.preventDefault();
    if (!bulkExamId || !bulkClassId) {
      return toast.error("পরীক্ষা এবং শ্রেণি নির্বাচন করুন");
    }
    const schedules = bulkSubjects
      .map((s) => {
        const d = bulkDraft[s.id];
        if (!d || !d.exam_date || !d.start_time || !d.end_time) return null;
        return {
          subject_id: s.id,
          exam_date: d.exam_date,
          start_time: d.start_time,
          end_time: d.end_time,
          room_no: d.room_no || null,
          full_marks: Number(d.full_marks || 100),
          pass_marks: Number(d.pass_marks ?? 33),
        };
      })
      .filter(Boolean);

    if (schedules.length === 0) {
      return toast.error("অন্তত একটি বিষয়ের তারিখ ও সময় প্রদান করুন");
    }

    setBulkSaving(true);
    try {
      const res = await axiosInstance.post("/v1/examination/schedules/bulk", {
        exam_id: bulkExamId,
        class_id: bulkClassId,
        schedules,
      });
      toast.success(res.data?.message || "সময়সূচি সংরক্ষিত হয়েছে");
      setBulkOpen(false);
      fetchSchedules();
      onDataChange?.();
    } catch (err) {
      toast.error(err.response?.data?.message || "সময়সূচি সংরক্ষণে সমস্যা হয়েছে");
    } finally {
      setBulkSaving(false);
    }
  };

  const openEditModal = (row) => {
    setEditForm({
      id: row.id,
      exam_id: row.exam_id,
      class_id: row.class_id,
      subject_id: row.subject_id,
      exam_name: row.exam_name,
      class_name: row.class_name,
      subject_name: row.subject_name,
      exam_date: row.exam_date || "",
      start_time: row.start_time ? String(row.start_time).slice(0, 5) : "",
      end_time: row.end_time ? String(row.end_time).slice(0, 5) : "",
      room_no: row.room_no || "",
      full_marks: row.full_marks ?? 100,
      pass_marks: row.pass_marks ?? 33,
    });
    setEditOpen(true);
  };

  const handleEditSave = async (e) => {
    e.preventDefault();
    if (!editForm) return;
    setEditSaving(true);
    try {
      await axiosInstance.put(`/v1/examination/schedules/${editForm.id}`, {
        exam_id: editForm.exam_id,
        class_id: editForm.class_id,
        subject_id: editForm.subject_id,
        exam_date: editForm.exam_date,
        start_time: editForm.start_time,
        end_time: editForm.end_time,
        room_no: editForm.room_no || null,
        full_marks: Number(editForm.full_marks || 100),
        pass_marks: Number(editForm.pass_marks ?? 33),
      });
      toast.success("সময়সূচি আপডেট হয়েছে");
      setEditOpen(false);
      fetchSchedules();
      onDataChange?.();
    } catch (err) {
      toast.error(err.response?.data?.message || "আপডেট করতে সমস্যা হয়েছে");
    } finally {
      setEditSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget?.id) return;
    try {
      await axiosInstance.delete(`/v1/examination/schedules/${deleteTarget.id}`);
      toast.success("সময়সূচি মুছে ফেলা হয়েছে");
      setDeleteTarget(null);
      fetchSchedules();
      onDataChange?.();
    } catch (err) {
      toast.error(err.response?.data?.message || "মুছে ফেলা যায়নি");
      setDeleteTarget(null);
    }
  };

  const handleExport = async (kind) => {
    try {
      const params = buildParams({ type: "schedules" });
      if (kind === "csv") {
        await downloadBackendCsv("/v1/examination/export", params, "exam-schedules");
        toast.success("CSV ডাউনলোড হয়েছে");
      } else if (kind === "excel") {
        await downloadBackendExcel("/v1/examination/export", params, "ExamSchedules", "exam-schedules");
        toast.success("Excel ডাউনলোড হয়েছে");
      } else {
        await downloadBackendPdf("/v1/examination/export", params, {
          title: "পরীক্ষার সময়সূচি (রুটিন)",
          summaryItems: [],
        });
      }
    } catch {
      toast.error("এক্সপোর্ট করতে সমস্যা হয়েছে");
    }
  };

  const hasFilters = Boolean(debouncedSearch || examFilter || classFilter || sortBy !== "date_asc");

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="বিষয়, শ্রেণি বা রুম খুঁজুন..."
              className="w-full pl-9 pr-3 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
            />
          </div>

          <select
            value={examFilter}
            onChange={(e) => setExamFilter(e.target.value)}
            className="px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
          >
            <option value="">সব পরীক্ষা</option>
            {exams.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.name} ({toBnNumber(ex.academic_year)})
              </option>
            ))}
          </select>

          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            className="px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
          >
            <option value="">সব শ্রেণি</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>



          {hasFilters && (
            <button
              type="button"
              onClick={() => {
                setSearchInput("");
                setExamFilter("");
                setClassFilter("");
                setSortBy("date_asc");
              }}
              className="px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold text-slate-600 hover:border-[#1C7D5A] hover:text-[#1C7D5A] inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              রিসেট
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ExportMenu
            label="এক্সপোর্ট"
            pdfLabel="প্রিন্ট / PDF"
            excelLabel="Excel (.xlsx)"
            csvLabel="CSV (.csv)"
            onExportCSV={() => handleExport("csv")}
            onExportExcel={() => handleExport("excel")}
            onExportPDF={() => handleExport("pdf")}
          />
          <button
            type="button"
            onClick={openBulkModal}
            className="px-4 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            রুটিন যোগ
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-100">
        <table className="w-full">
          <thead className="bg-[#f4f8f6]">
            <tr className="text-[11px] font-extrabold text-slate-600">
              <th className="px-4 py-3 text-left">বিষয় ও পরীক্ষা</th>
              <th className="px-4 py-3 text-center">শ্রেণি</th>
              <th className="px-4 py-3 text-center">তারিখ ও সময়</th>
              <th className="px-4 py-3 text-center">রুম</th>
              <th className="px-4 py-3 text-center">নম্বর (পাস / পূর্ণ)</th>
              <th className="px-4 py-3 text-right">অ্যাকশন</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {loading ? (
              <tr>
                <td colSpan="6" className="py-14 text-center">
                  <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A] mx-auto mb-2" />
                  <p className="text-xs font-bold text-slate-500">রুটিন লোড হচ্ছে...</p>
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan="6" className="py-14 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-[#eaf4f0] text-[#1C7D5A] flex items-center justify-center mx-auto mb-3">
                    <CalendarDays className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-extrabold text-slate-700">কোনো সময়সূচি পাওয়া যায়নি</p>
                  <p className="text-xs font-medium text-slate-500 mt-1">
                    &ldquo;রুটিন যোগ / সম্পাদনা&rdquo; বাটনে ক্লিক করে একসাথে পুরো শ্রেণির রুটিন তৈরি করুন।
                  </p>
                </td>
              </tr>
            ) : (
              rows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-4 py-3.5">
                    <p className="text-sm font-extrabold text-slate-800">{row.subject_name}</p>
                    <p className="text-[11px] font-semibold text-slate-500">{row.exam_name}</p>
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <span className="inline-flex px-2.5 py-1 rounded-full bg-[#eaf4f0] text-[#123628] text-[11px] font-bold">
                      {row.class_name}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-center whitespace-nowrap">
                    <p className="text-xs font-bold text-slate-800">{formatDateBn(row.exam_date)}</p>
                    <p className="text-[11px] font-semibold text-slate-500 inline-flex items-center gap-1 mt-0.5">
                      <Clock className="w-3 h-3 text-[#1C7D5A]" />
                      {formatTime12(row.start_time)} — {formatTime12(row.end_time)}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 text-center text-xs font-bold text-slate-600">
                    {row.room_no ? (
                      <span className="inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5 text-slate-400" />
                        {row.room_no}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <span className="inline-flex px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-extrabold">
                      {toBnNumber(row.pass_marks)} / {toBnNumber(row.full_marks)}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(row)}
                        className="p-1.5 rounded-lg text-[#1C7D5A] hover:bg-[#eaf4f0] cursor-pointer"
                      >
                        <SquarePen className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(row)}
                        className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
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
        limitOptions={[10, 15, 30, 50]}
        itemLabel="টি সময়সূচি"
      />

      {/* Atomic Bulk Schedule Modal */}
      {bulkOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-5 py-4 bg-[#f4f8f6] border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-extrabold text-[#123628]">একসাথে শ্রেণির পরীক্ষার রুটিন</h3>
                <p className="text-[11px] font-semibold text-slate-500">
                  বিদ্যমান সময়সূচি স্বয়ংক্রিয়ভাবে লোড হবে ও এক ক্লিকে সেভ হবে
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBulkOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-white hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleBulkSave} className="flex flex-col flex-1 overflow-hidden">
              <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-3 border-b border-slate-100">
                <div className="space-y-1">
                  <label className="text-xs font-extrabold text-slate-600">পরীক্ষা *</label>
                  <select
                    value={bulkExamId}
                    onChange={(e) => setBulkExamId(e.target.value)}
                    className="w-full px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                  >
                    <option value="">পরীক্ষা নির্বাচন করুন</option>
                    {exams.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.name} ({toBnNumber(ex.academic_year)})
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-extrabold text-slate-600">শ্রেণি *</label>
                  <select
                    value={bulkClassId}
                    onChange={(e) => setBulkClassId(e.target.value)}
                    className="w-full px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                  >
                    <option value="">শ্রেণি নির্বাচন করুন</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-5">
                {bulkLoadingSubs ? (
                  <div className="py-12 text-center">
                    <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A] mx-auto" />
                  </div>
                ) : !bulkClassId ? (
                  <p className="py-12 text-center text-xs font-bold text-slate-400">
                    বিষয়ের রুটিন দেখতে একটি শ্রেণি নির্বাচন করুন
                  </p>
                ) : bulkSubjects.length === 0 ? (
                  <p className="py-12 text-center text-xs font-bold text-slate-400">
                    এই শ্রেণির জন্য কোনো বিষয় পাওয়া যায়নি
                  </p>
                ) : (
                  <div className="overflow-x-auto rounded-xl border border-slate-100">
                    <table className="w-full text-xs">
                      <thead className="bg-[#f4f8f6] text-[11px] font-extrabold text-slate-600">
                        <tr>
                          <th className="px-3 py-2.5 text-left">বিষয়</th>
                          <th className="px-2 py-2.5 text-left">তারিখ *</th>
                          <th className="px-2 py-2.5 text-left">শুরু *</th>
                          <th className="px-2 py-2.5 text-left">শেষ *</th>
                          <th className="px-2 py-2.5 text-left">রুম</th>
                          <th className="px-2 py-2.5 text-left">পূর্ণ</th>
                          <th className="px-2 py-2.5 text-left">পাস</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {bulkSubjects.map((s) => {
                          const d = bulkDraft[s.id] || {};
                          const setField = (field, val) =>
                            setBulkDraft((prev) => ({
                              ...prev,
                              [s.id]: { ...prev[s.id], [field]: val },
                            }));
                          return (
                            <tr key={s.id} className="hover:bg-slate-50/70">
                              <td className="px-3 py-2 font-extrabold text-slate-800 whitespace-nowrap">
                                {s.name}
                              </td>
                              <td className="px-2 py-2">
                                <input
                                  type="date"
                                  value={d.exam_date || ""}
                                  onChange={(e) => setField("exam_date", e.target.value)}
                                  className="px-2 py-1.5 rounded-[6px] bg-slate-50 border border-slate-200 focus:border-[#1C7D5A] focus:bg-white outline-none"
                                />
                              </td>
                              <td className="px-2 py-2">
                                <input
                                  type="time"
                                  value={d.start_time || ""}
                                  onChange={(e) => setField("start_time", e.target.value)}
                                  className="px-2 py-1.5 rounded-[6px] bg-slate-50 border border-slate-200 focus:border-[#1C7D5A] focus:bg-white outline-none"
                                />
                              </td>
                              <td className="px-2 py-2">
                                <input
                                  type="time"
                                  value={d.end_time || ""}
                                  onChange={(e) => setField("end_time", e.target.value)}
                                  className="px-2 py-1.5 rounded-[6px] bg-slate-50 border border-slate-200 focus:border-[#1C7D5A] focus:bg-white outline-none"
                                />
                              </td>
                              <td className="px-2 py-2">
                                <input
                                  type="text"
                                  value={d.room_no || ""}
                                  onChange={(e) => setField("room_no", e.target.value)}
                                  placeholder="১০১"
                                  className="w-16 px-2 py-1.5 rounded-[6px] bg-slate-50 border border-slate-200 focus:border-[#1C7D5A] focus:bg-white outline-none"
                                />
                              </td>
                              <td className="px-2 py-2">
                                <input
                                  type="number"
                                  value={d.full_marks ?? 100}
                                  onChange={(e) => setField("full_marks", e.target.value)}
                                  className="w-16 px-2 py-1.5 rounded-[6px] bg-slate-50 border border-slate-200 focus:border-[#1C7D5A] focus:bg-white outline-none"
                                />
                              </td>
                              <td className="px-2 py-2">
                                <input
                                  type="number"
                                  value={d.pass_marks ?? 33}
                                  onChange={(e) => setField("pass_marks", e.target.value)}
                                  className="w-16 px-2 py-1.5 rounded-[6px] bg-slate-50 border border-slate-200 focus:border-[#1C7D5A] focus:bg-white outline-none"
                                />
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              <div className="px-5 py-3.5 bg-[#f8faf9] border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setBulkOpen(false)}
                  className="px-4 py-2 rounded-[8px] bg-white border border-slate-200 text-xs font-bold text-slate-600 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={bulkSaving || !bulkExamId || !bulkClassId}
                  className="px-5 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {bulkSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  সব সময়সূচি সংরক্ষণ করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Single Edit Modal */}
      {editOpen && editForm && (
        <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-5 py-4 bg-[#f4f8f6] border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-extrabold text-[#123628]">সময়সূচি সম্পাদনা</h3>
                <p className="text-[11px] font-semibold text-slate-500">
                  {editForm.subject_name} • {editForm.class_name}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleEditSave} className="p-5 space-y-3">
              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-600">তারিখ *</label>
                <input
                  type="date"
                  required
                  value={editForm.exam_date}
                  onChange={(e) => setEditForm((p) => ({ ...p, exam_date: e.target.value }))}
                  className="w-full px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-extrabold text-slate-600">শুরু *</label>
                  <input
                    type="time"
                    required
                    value={editForm.start_time}
                    onChange={(e) => setEditForm((p) => ({ ...p, start_time: e.target.value }))}
                    className="w-full px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-extrabold text-slate-600">শেষ *</label>
                  <input
                    type="time"
                    required
                    value={editForm.end_time}
                    onChange={(e) => setEditForm((p) => ({ ...p, end_time: e.target.value }))}
                    className="w-full px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1">
                  <label className="text-xs font-extrabold text-slate-600">রুম</label>
                  <input
                    type="text"
                    value={editForm.room_no}
                    onChange={(e) => setEditForm((p) => ({ ...p, room_no: e.target.value }))}
                    className="w-full px-2.5 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-extrabold text-slate-600">পূর্ণ নম্বর</label>
                  <input
                    type="number"
                    value={editForm.full_marks}
                    onChange={(e) => setEditForm((p) => ({ ...p, full_marks: e.target.value }))}
                    className="w-full px-2.5 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-extrabold text-slate-600">পাস নম্বর</label>
                  <input
                    type="number"
                    value={editForm.pass_marks}
                    onChange={(e) => setEditForm((p) => ({ ...p, pass_marks: e.target.value }))}
                    className="w-full px-2.5 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>
              </div>
              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditOpen(false)}
                  className="px-4 py-2 rounded-[8px] bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={editSaving}
                  className="px-5 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {editSaving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  আপডেট করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <DeleteConfirmationModal
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onDelete={confirmDelete}
        title="সময়সূচি মুছে ফেলুন"
        description={
          <>
            আপনি কি নিশ্চিত যে <span className="font-bold text-slate-800">&ldquo;{deleteTarget?.subject_name}&rdquo;</span> ({deleteTarget?.class_name}) এর সময়সূচি মুছে ফেলতে চান?
          </>
        }
        cancelText="বাতিল"
        confirmText="মুছে ফেলুন"
      />
    </div>
  );
};

export default ExamSchedulesPanel;
