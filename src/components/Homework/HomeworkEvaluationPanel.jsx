import { useState, useEffect, useCallback } from "react";
import {
  Search,
  Save,
  Loader2,
  ClipboardCheck,
  CheckCircle2,
  Clock,
  AlertCircle,
  Users,
  X,
  BookOpen,
} from "lucide-react";
import { toast } from "react-hot-toast";
import axiosInstance from "../../api/axiosInstance";
import ServerPagination from "../ServerPagination";
import {
  toBnNumber,
  getStudentInitials,
  getAvatarTone,
} from "../../utils/admissionHelpers";

const EVAL_STATUSES = [
  {
    value: "Checked",
    label: "মূল্যায়িত",
    activeCls: "bg-[#1C7D5A] text-white border-[#1C7D5A]",
    idleCls: "bg-[#e8f5f0]/70 text-[#1C7D5A] border-[#1C7D5A]/25 hover:bg-[#d8ede4]",
  },
  {
    value: "Submitted",
    label: "জমা",
    activeCls: "bg-emerald-600 text-white border-emerald-600",
    idleCls: "bg-emerald-50/70 text-emerald-700 border-emerald-200/70 hover:bg-emerald-100/70",
  },
  {
    value: "Late",
    label: "বিলম্বে",
    activeCls: "bg-amber-500 text-white border-amber-500",
    idleCls: "bg-amber-50/70 text-amber-700 border-amber-200/70 hover:bg-amber-100/70",
  },
  {
    value: "Incomplete",
    label: "অসম্পূর্ণ",
    activeCls: "bg-orange-500 text-white border-orange-500",
    idleCls: "bg-orange-50/70 text-orange-700 border-orange-200/70 hover:bg-orange-100/70",
  },
  {
    value: "Pending",
    label: "বাকি",
    activeCls: "bg-rose-600 text-white border-rose-600",
    idleCls: "bg-rose-50/70 text-rose-700 border-rose-200/70 hover:bg-rose-100/70",
  },
];

const HomeworkEvaluationPanel = ({
  selectedHomeworkId = "",
  onSelectHomeworkId,
  refreshToken = 0,
  onEvaluationsSaved,
}) => {
  const [hwOptions, setHwOptions] = useState([]);
  const [optionsLoading, setOptionsLoading] = useState(false);

  const [homeworkMeta, setHomeworkMeta] = useState(null);
  const [summary, setSummary] = useState({
    totalStudents: 0,
    Submitted: 0,
    Checked: 0,
    Late: 0,
    Incomplete: 0,
    Pending: 0,
    completed: 0,
    completionRate: 0,
    avgMarks: null,
  });
  const [rows, setRows] = useState([]);
  const [dirtyMap, setDirtyMap] = useState({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Server-side filters & pagination
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 20,
    totalPages: 1,
  });

  // Load recent homework options from backend for the selector
  const fetchHomeworkOptions = useCallback(async () => {
    setOptionsLoading(true);
    try {
      const res = await axiosInstance.get("/v1/homework", {
        params: { page: 1, limit: 100, sortBy: "newest" },
      });
      if (res.data?.success) {
        const list = res.data.data || [];
        setHwOptions(list);
        if (!selectedHomeworkId && list.length > 0) {
          onSelectHomeworkId?.(String(list[0].id));
        }
      }
    } catch (err) {
      console.error("Failed to fetch homework options:", err);
    } finally {
      setOptionsLoading(false);
    }
  }, [selectedHomeworkId, onSelectHomeworkId]);

  useEffect(() => {
    fetchHomeworkOptions();
  }, [fetchHomeworkOptions, refreshToken]);

  // Debounce server-side student search
  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Fetch paginated student roster strictly from backend
  const fetchRoster = useCallback(async () => {
    if (!selectedHomeworkId) {
      setHomeworkMeta(null);
      setRows([]);
      return;
    }
    setLoading(true);
    try {
      const res = await axiosInstance.get(`/v1/homework/${selectedHomeworkId}/evaluations`, {
        params: {
          page,
          limit,
          search: searchQuery || undefined,
          status: statusFilter || undefined,
        },
      });
      if (res.data?.success && res.data?.data) {
        const d = res.data.data;
        setHomeworkMeta(d.homework || null);
        setSummary(d.summary || {});
        setRows(d.evaluations || []);
        setPagination(d.pagination || { total: 0, page, limit, totalPages: 1 });
        setDirtyMap({});
      }
    } catch (err) {
      console.error("Failed to load evaluation roster:", err);
      toast.error(err.response?.data?.message || "মূল্যায়ন তালিকা লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  }, [selectedHomeworkId, page, limit, searchQuery, statusFilter]);

  useEffect(() => {
    fetchRoster();
  }, [fetchRoster, refreshToken]);

  const updateRowField = (studentId, field, value) => {
    setRows((prev) =>
      prev.map((row) =>
        row.student_id === studentId ? { ...row, [field]: value } : row
      )
    );
    setDirtyMap((prev) => ({
      ...prev,
      [studentId]: {
        ...(prev[studentId] || {}),
        student_id: studentId,
        [field]: value,
      },
    }));
  };

  const applyBulkStatusToPage = (statusVal) => {
    if (rows.length === 0) return;
    setRows((prev) => prev.map((r) => ({ ...r, status: statusVal })));
    setDirtyMap((prev) => {
      const next = { ...prev };
      rows.forEach((r) => {
        next[r.student_id] = {
          ...(next[r.student_id] || {}),
          student_id: r.student_id,
          status: statusVal,
        };
      });
      return next;
    });
  };

  const handleSaveEvaluations = async () => {
    if (!selectedHomeworkId) return;
    const dirtyIds = Object.keys(dirtyMap);
    if (dirtyIds.length === 0) {
      toast.error("সংরক্ষণের জন্য কোনো পরিবর্তন নেই");
      return;
    }

    const evaluations = rows
      .filter((r) => dirtyMap[r.student_id])
      .map((r) => ({
        student_id: r.student_id,
        status: r.status || "Pending",
        marks: r.marks !== "" && r.marks !== null && r.marks !== undefined ? Number(r.marks) : null,
        max_marks:
          r.max_marks !== "" && r.max_marks !== null && r.max_marks !== undefined
            ? Number(r.max_marks)
            : homeworkMeta?.max_marks || null,
        grade: r.grade || null,
        remarks: r.remarks || null,
      }));

    if (evaluations.length === 0) return;

    setSaving(true);
    try {
      const res = await axiosInstance.put(
        `/v1/homework/${selectedHomeworkId}/evaluations`,
        { evaluations }
      );
      if (res.data?.success) {
        toast.success(res.data.message || "মূল্যায়ন সফলভাবে সংরক্ষণ করা হয়েছে");
        setDirtyMap({});
        fetchRoster();
        onEvaluationsSaved?.();
      }
    } catch (err) {
      console.error("Failed to save evaluations:", err);
      toast.error(err.response?.data?.message || "মূল্যায়ন সংরক্ষণ করতে সমস্যা হয়েছে");
    } finally {
      setSaving(false);
    }
  };

  const dirtyCount = Object.keys(dirtyMap).length;

  return (
    <div className="space-y-4">
      {/* Selector & Quick Actions */}
      <div className="p-4 sm:p-5 bg-[#f8faf9] border border-slate-100 rounded-xl flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div className="flex-1 space-y-1.5 min-w-0">
          <label className="text-xs font-extrabold text-slate-700 flex items-center gap-1.5">
            <BookOpen className="w-3.5 h-3.5 text-[#1C7D5A]" />
            মূল্যায়নের জন্য বাড়ির কাজ নির্বাচন করুন
            {optionsLoading && <Loader2 className="w-3 h-3 animate-spin text-[#1C7D5A]" />}
          </label>
          <select
            value={selectedHomeworkId}
            onChange={(e) => {
              onSelectHomeworkId?.(e.target.value);
              setPage(1);
              setStatusFilter("");
              setSearchInput("");
              setSearchQuery("");
            }}
            className="w-full px-3.5 py-2.5 rounded-[8px] bg-white border border-slate-200 text-sm font-bold text-slate-800 outline-none focus:border-[#1C7D5A] cursor-pointer"
          >
            <option value="">বাড়ির কাজ নির্বাচন করুন</option>
            {hwOptions.map((hw) => (
              <option key={hw.id} value={hw.id}>
                {hw.title} — {hw.class_name}
                {hw.section_name ? ` (${hw.section_name})` : ""} • {hw.subject_name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={rows.length === 0 || saving}
            onClick={() => applyBulkStatusToPage("Submitted")}
            className="px-3 py-2 rounded-[8px] bg-emerald-50 hover:bg-emerald-100 border border-emerald-200/70 text-emerald-700 text-xs font-extrabold transition-colors disabled:opacity-50 cursor-pointer"
          >
            সবাই জমা
          </button>
          <button
            type="button"
            disabled={rows.length === 0 || saving}
            onClick={() => applyBulkStatusToPage("Checked")}
            className="px-3 py-2 rounded-[8px] bg-[#e8f5f0] hover:bg-[#d8ede4] border border-[#1C7D5A]/25 text-[#1C7D5A] text-xs font-extrabold transition-colors disabled:opacity-50 cursor-pointer"
          >
            সবাই মূল্যায়িত
          </button>
          <button
            type="button"
            disabled={dirtyCount === 0 || saving}
            onClick={handleSaveEvaluations}
            className="px-4 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm disabled:opacity-50 transition-colors cursor-pointer"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            সংরক্ষণ করুন {dirtyCount > 0 ? `(${toBnNumber(dirtyCount)})` : ""}
          </button>
        </div>
      </div>

      {!selectedHomeworkId ? (
        <div className="py-16 text-center space-y-3 bg-white rounded-xl border border-slate-100">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-[#eaf4f0] text-[#1C7D5A] flex items-center justify-center">
            <ClipboardCheck className="w-7 h-7" />
          </div>
          <p className="text-sm font-extrabold text-slate-700">
            কোনো বাড়ির কাজ নির্বাচিত হয়নি
          </p>
          <p className="text-xs font-medium text-slate-500">
            শিক্ষার্থীদের জমা ও মূল্যায়ন তালিকা দেখতে উপরের ড্রপডাউন থেকে একটি বাড়ির কাজ নির্বাচন করুন।
          </p>
        </div>
      ) : (
        <>
          {/* Live Summary Strip */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <div className="p-3.5 rounded-xl bg-white border border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold text-slate-500">মোট শিক্ষার্থী</p>
                <p className="text-xl font-black text-slate-900">
                  {toBnNumber(summary.totalStudents || 0)}
                </p>
              </div>
              <span className="w-8 h-8 rounded-lg bg-[#eaf4f0] text-[#1C7D5A] flex items-center justify-center">
                <Users className="w-4 h-4" />
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold text-slate-500">মূল্যায়িত</p>
                <p className="text-xl font-black text-[#1C7D5A]">
                  {toBnNumber(summary.Checked || 0)}
                </p>
              </div>
              <span className="w-8 h-8 rounded-lg bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center">
                <ClipboardCheck className="w-4 h-4" />
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold text-slate-500">জমা দিয়েছে</p>
                <p className="text-xl font-black text-emerald-700">
                  {toBnNumber(summary.Submitted || 0)}
                </p>
              </div>
              <span className="w-8 h-8 rounded-lg bg-[#e7f8ef] text-[#16a34a] flex items-center justify-center">
                <CheckCircle2 className="w-4 h-4" />
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold text-slate-500">বিলম্বে জমা</p>
                <p className="text-xl font-black text-amber-600">
                  {toBnNumber(summary.Late || 0)}
                </p>
              </div>
              <span className="w-8 h-8 rounded-lg bg-[#fef6e4] text-[#d97706] flex items-center justify-center">
                <Clock className="w-4 h-4" />
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-slate-100 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold text-slate-500">বাকি আছে</p>
                <p className="text-xl font-black text-rose-600">
                  {toBnNumber(summary.Pending || 0)}
                </p>
              </div>
              <span className="w-8 h-8 rounded-lg bg-[#feecec] text-[#e11d48] flex items-center justify-center">
                <AlertCircle className="w-4 h-4" />
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-white border border-slate-100 flex flex-col justify-center">
              <p className="text-[11px] font-bold text-slate-500">সম্পন্নের হার</p>
              <p className="text-xl font-black text-[#123628]">
                {toBnNumber(summary.completionRate || 0)}%
              </p>
              {summary.avgMarks !== null && summary.avgMarks !== undefined && (
                <p className="text-[10px] font-semibold text-slate-400">
                  গড় নম্বর: {toBnNumber(summary.avgMarks)}
                </p>
              )}
            </div>
          </div>

          {/* Server-side Filter Bar */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-sm">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="শিক্ষার্থীর নাম, রোল বা আইডি খুঁজুন..."
                className="w-full pl-9 pr-8 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white transition-all"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] cursor-pointer"
              >
                <option value="">সব অবস্থা</option>
                {EVAL_STATUSES.map((st) => (
                  <option key={st.value} value={st.value}>
                    {st.label}
                  </option>
                ))}
              </select>
              {homeworkMeta?.max_marks ? (
                <span className="px-3 py-2 rounded-[8px] bg-[#eaf4f0] text-[#1C7D5A] text-xs font-extrabold">
                  পূর্ণমান: {toBnNumber(homeworkMeta.max_marks)}
                </span>
              ) : null}
            </div>
          </div>

          {/* Roster Table */}
          <div className="rounded-xl border border-slate-100 overflow-hidden bg-white">
            {loading ? (
              <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-400">
                <Loader2 className="w-7 h-7 animate-spin text-[#1C7D5A]" />
                <p className="text-xs font-bold">মূল্যায়ন তালিকা লোড হচ্ছে...</p>
              </div>
            ) : rows.length === 0 ? (
              <div className="py-14 text-center space-y-2">
                <p className="text-sm font-extrabold text-slate-600">কোনো শিক্ষার্থী পাওয়া যায়নি</p>
                <p className="text-xs font-medium text-slate-400">
                  ফিল্টার পরিবর্তন করে অথবা নতুন শিক্ষার্থী ভর্তি করে আবার চেষ্টা করুন।
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[820px]">
                  <thead className="bg-[#f4f8f6]">
                    <tr>
                      <th className="px-4 py-3 text-left text-xs font-extrabold text-slate-600">
                        শিক্ষার্থী
                      </th>
                      <th className="px-4 py-3 text-center text-xs font-extrabold text-slate-600">
                        অবস্থা নির্ধারণ করুন
                      </th>
                      <th className="px-4 py-3 text-center text-xs font-extrabold text-slate-600 w-28">
                        নম্বর
                      </th>
                      <th className="px-4 py-3 text-left text-xs font-extrabold text-slate-600 w-56">
                        মন্তব্য
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((row) => {
                      const isDirty = Boolean(dirtyMap[row.student_id]);
                      return (
                        <tr
                          key={row.student_id}
                          className={`hover:bg-slate-50/70 transition-colors ${
                            isDirty ? "bg-[#f4faf7]" : ""
                          }`}
                        >
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              {row.photo ? (
                                <img
                                  src={row.photo}
                                  alt={row.student_name}
                                  className="w-9 h-9 rounded-full object-cover border border-slate-200"
                                />
                              ) : (
                                <div
                                  className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${getAvatarTone(
                                    row.student_id
                                  )}`}
                                >
                                  {getStudentInitials(row.student_name)}
                                </div>
                              )}
                              <div className="min-w-0">
                                <p className="text-sm font-extrabold text-slate-800 truncate">
                                  {row.student_name}
                                </p>
                                <p className="text-[11px] font-semibold text-slate-500">
                                  রোল: {row.roll_number ? toBnNumber(row.roll_number) : "—"} •{" "}
                                  {row.student_code}
                                  {row.section_name ? ` • ${row.section_name}` : ""}
                                </p>
                              </div>
                            </div>
                          </td>

                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center justify-center gap-1.5">
                              {EVAL_STATUSES.map((st) => {
                                const active = row.status === st.value;
                                return (
                                  <button
                                    key={st.value}
                                    type="button"
                                    onClick={() =>
                                      updateRowField(row.student_id, "status", st.value)
                                    }
                                    className={`px-2.5 py-1 rounded-[8px] border text-[11px] font-extrabold transition-all cursor-pointer ${
                                      active ? st.activeCls : st.idleCls
                                    }`}
                                  >
                                    {st.label}
                                  </button>
                                );
                              })}
                            </div>
                          </td>

                          <td className="px-4 py-3 text-center">
                            <input
                              type="number"
                              min="0"
                              max="1000"
                              step="0.5"
                              value={row.marks}
                              onChange={(e) =>
                                updateRowField(row.student_id, "marks", e.target.value)
                              }
                              placeholder="নম্বর"
                              className="w-20 px-2.5 py-1.5 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold text-center text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                            />
                            {row.grade && (
                              <span className="block text-[10px] font-extrabold text-[#1C7D5A] mt-0.5">
                                গ্রেড: {row.grade}
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3">
                            <input
                              type="text"
                              value={row.remarks}
                              onChange={(e) =>
                                updateRowField(row.student_id, "remarks", e.target.value)
                              }
                              placeholder="সংক্ষিপ্ত মন্তব্য..."
                              className="w-full px-2.5 py-1.5 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white"
                            />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <ServerPagination
              page={pagination.page}
              limit={pagination.limit}
              total={pagination.total}
              totalPages={pagination.totalPages}
              onPageChange={(nextPage) => setPage(nextPage)}
              onLimitChange={(nextLimit) => {
                setLimit(nextLimit);
                setPage(1);
              }}
              limitOptions={[10, 20, 50, 100]}
              itemLabel="জন শিক্ষার্থী"
            />
          </div>
        </>
      )}
    </div>
  );
};

export default HomeworkEvaluationPanel;
