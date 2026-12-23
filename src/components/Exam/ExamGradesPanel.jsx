import { useState, useEffect, useCallback } from "react";
import {
  Plus,
  Search,
  SquarePen,
  Trash2,
  X,
  Loader2,
  Award,
  Sparkles,
} from "lucide-react";
import { toast } from "react-hot-toast";
import axiosInstance from "../../api/axiosInstance";
import ServerPagination from "../ServerPagination";
import DeleteConfirmationModal from "../DeleteConfirmationModal";
import { toBnNumber, useDebouncedValue } from "../../utils/admissionHelpers";
import { getGradeBadgeTone } from "./examConstants";

const INITIAL_FORM = {
  id: null,
  name: "",
  grade_point: "",
  min_marks: "",
  max_marks: "",
  remarks: "",
  status: "active",
};

const ExamGradesPanel = ({ refreshToken = 0, onDataChange }) => {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 350);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 20, totalPages: 1 });

  const [modalOpen, setModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [presetLoading, setPresetLoading] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const fetchGrades = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axiosInstance.get("/v1/examination/grades", {
        params: {
          search: debouncedSearch || undefined,
          page,
          limit,
        },
      });
      if (res.data?.success) {
        setRows(res.data.data || []);
        setPagination(res.data.pagination || { total: 0, page, limit, totalPages: 1 });
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "গ্রেড তালিকা লোড করা যায়নি");
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, page, limit]);

  useEffect(() => {
    fetchGrades();
  }, [fetchGrades, refreshToken]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const openAdd = () => {
    setForm(INITIAL_FORM);
    setModalOpen(true);
  };

  const openEdit = (g) => {
    setForm({
      id: g.id,
      name: g.name,
      grade_point: String(g.grade_point),
      min_marks: String(g.min_marks),
      max_marks: String(g.max_marks),
      remarks: g.remarks || "",
      status: g.status || "active",
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || form.grade_point === "" || form.min_marks === "" || form.max_marks === "") {
      return toast.error("সব আবশ্যিক ঘর পূরণ করুন");
    }
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        grade_point: Number(form.grade_point),
        min_marks: Number(form.min_marks),
        max_marks: Number(form.max_marks),
        remarks: form.remarks.trim() || null,
        status: form.status,
      };
      if (form.id) {
        await axiosInstance.put(`/v1/examination/grades/${form.id}`, payload);
        toast.success("গ্রেড আপডেট হয়েছে");
      } else {
        await axiosInstance.post("/v1/examination/grades", payload);
        toast.success("গ্রেড যুক্ত হয়েছে");
      }
      setModalOpen(false);
      fetchGrades();
      onDataChange?.();
    } catch (err) {
      toast.error(err.response?.data?.message || "সংরক্ষণ করা যায়নি");
    } finally {
      setSaving(false);
    }
  };

  const handleLoadPreset = async () => {
    setPresetLoading(true);
    try {
      const res = await axiosInstance.post("/v1/examination/grades/preset");
      toast.success(res.data?.message || "স্ট্যান্ডার্ড গ্রেড স্কেল যুক্ত হয়েছে");
      fetchGrades();
      onDataChange?.();
    } catch (err) {
      toast.error(err.response?.data?.message || "প্রিসেট যোগ করা যায়নি");
    } finally {
      setPresetLoading(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget?.id) return;
    try {
      await axiosInstance.delete(`/v1/examination/grades/${deleteTarget.id}`);
      toast.success("গ্রেড মুছে ফেলা হয়েছে");
      setDeleteTarget(null);
      fetchGrades();
      onDataChange?.();
    } catch (err) {
      toast.error(err.response?.data?.message || "মুছে ফেলা যায়নি");
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="গ্রেড বা মন্তব্য খুঁজুন..."
            className="w-full pl-9 pr-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {pagination.total === 0 && !loading && (
            <button
              type="button"
              disabled={presetLoading}
              onClick={handleLoadPreset}
              className="px-3.5 py-2 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {presetLoading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              স্ট্যান্ডার্ড প্রিসেট (A+ – F)
            </button>
          )}
          <button
            type="button"
            onClick={openAdd}
            className="px-4 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            নতুন গ্রেড
          </button>
        </div>
      </div>

      <div className="overflow-x-auto rounded-xl border border-slate-100">
        <table className="w-full">
          <thead className="bg-[#f4f8f6]">
            <tr className="text-[11px] font-extrabold text-slate-600">
              <th className="px-4 py-3 text-left">গ্রেড</th>
              <th className="px-4 py-3 text-center">পয়েন্ট (GPA)</th>
              <th className="px-4 py-3 text-center">নম্বর সীমা (%)</th>
              <th className="px-4 py-3 text-left">মন্তব্য</th>
              <th className="px-4 py-3 text-center">অবস্থা</th>
              <th className="px-4 py-3 text-right">অ্যাকশন</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 bg-white">
            {loading ? (
              <tr>
                <td colSpan="6" className="py-14 text-center">
                  <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A] mx-auto mb-2" />
                  <p className="text-xs font-bold text-slate-500">গ্রেড স্কেল লোড হচ্ছে...</p>
                </td>
              </tr>
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan="6" className="py-14 text-center">
                  <div className="w-12 h-12 rounded-2xl bg-[#eaf4f0] text-[#1C7D5A] flex items-center justify-center mx-auto mb-3">
                    <Award className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-extrabold text-slate-700">কোনো গ্রেড স্কেল তৈরি করা হয়নি</p>
                  <p className="text-xs font-medium text-slate-500 mt-1">
                    এক ক্লিকে &ldquo;স্ট্যান্ডার্ড প্রিসেট&rdquo; যোগ করুন অথবা নিজে নতুন গ্রেড তৈরি করুন।
                  </p>
                </td>
              </tr>
            ) : (
              rows.map((g) => (
                <tr key={g.id} className="hover:bg-slate-50/70 transition-colors">
                  <td className="px-4 py-3.5">
                    <span className={`inline-flex px-3 py-1 rounded-full border text-xs font-black ${getGradeBadgeTone(g.grade_point)}`}>
                      {g.name}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-center text-sm font-black text-[#123628]">
                    {toBnNumber(Number(g.grade_point).toFixed(2))}
                  </td>
                  <td className="px-4 py-3.5 text-center text-xs font-bold text-slate-700">
                    {toBnNumber(g.min_marks)}% — {toBnNumber(g.max_marks)}%
                  </td>
                  <td className="px-4 py-3.5 text-xs font-semibold text-slate-600">
                    {g.remarks || "—"}
                  </td>
                  <td className="px-4 py-3.5 text-center">
                    <span
                      className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                        g.status === "active"
                          ? "bg-emerald-50 text-emerald-700 border border-emerald-200/70"
                          : "bg-slate-100 text-slate-500 border border-slate-200"
                      }`}
                    >
                      {g.status === "active" ? "সক্রিয়" : "নিষ্ক্রিয়"}
                    </span>
                  </td>
                  <td className="px-4 py-3.5 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(g)}
                        className="p-1.5 rounded-lg text-[#1C7D5A] hover:bg-[#eaf4f0] cursor-pointer"
                      >
                        <SquarePen className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(g)}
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

      {pagination.totalPages > 1 && (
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
          itemLabel="টি গ্রেড"
        />
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="px-5 py-4 bg-[#f4f8f6] border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-[#123628]">
                {form.id ? "গ্রেড হালনাগাদ" : "নতুন গ্রেড যোগ করুন"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:bg-white hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-5 space-y-3.5">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-extrabold text-slate-600">গ্রেড নাম *</label>
                  <input
                    type="text"
                    value={form.name}
                    onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="যেমন: A+"
                    className="w-full px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-extrabold text-slate-600">পয়েন্ট (GPA) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="10"
                    value={form.grade_point}
                    onChange={(e) => setForm((p) => ({ ...p, grade_point: e.target.value }))}
                    placeholder="5.00"
                    className="w-full px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-extrabold text-slate-600">সর্বনিম্ন (%) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={form.min_marks}
                    onChange={(e) => setForm((p) => ({ ...p, min_marks: e.target.value }))}
                    placeholder="80"
                    className="w-full px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-extrabold text-slate-600">সর্বোচ্চ (%) *</label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={form.max_marks}
                    onChange={(e) => setForm((p) => ({ ...p, max_marks: e.target.value }))}
                    placeholder="100"
                    className="w-full px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-sm font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>
              </div>
              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-600">মন্তব্য (ঐচ্ছিক)</label>
                <input
                  type="text"
                  value={form.remarks}
                  onChange={(e) => setForm((p) => ({ ...p, remarks: e.target.value }))}
                  placeholder="যেমন: মুমতাজ (অসাধারণ)"
                  className="w-full px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-semibold outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-extrabold text-slate-600">অবস্থা</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}
                  className="w-full px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                >
                  <option value="active">সক্রিয়</option>
                  <option value="inactive">নিষ্ক্রিয়</option>
                </select>
              </div>
              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 rounded-[8px] bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  সংরক্ষণ করুন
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
        title="গ্রেড মুছে ফেলুন"
        description={
          <>
            আপনি কি নিশ্চিত যে <span className="font-bold text-slate-800">&ldquo;{deleteTarget?.name}&rdquo;</span> গ্রেডটি মুছে ফেলতে চান?
          </>
        }
        cancelText="বাতিল"
        confirmText="মুছে ফেলুন"
      />
    </div>
  );
};

export default ExamGradesPanel;
