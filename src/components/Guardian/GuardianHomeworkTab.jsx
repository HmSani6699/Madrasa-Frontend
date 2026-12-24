import { useState, useEffect, useCallback } from "react";
import {
  BookCheck,
  Search,
  Clock,
  CheckCircle2,
  AlertCircle,
  ExternalLink,
  User,
  Calendar,
} from "lucide-react";
import { toast } from "react-hot-toast";
import guardianService from "../../services/guardianService";
import ServerPagination from "../ServerPagination";
import { toBnNumber } from "../../utils/admissionHelpers";

const HW_STATUS_META = {
  Pending: {
    label: "অপেক্ষমাণ",
    cls: "bg-amber-50 text-amber-700 border-amber-200/70",
  },
  Submitted: {
    label: "জমা হয়েছে",
    cls: "bg-blue-50 text-blue-700 border-blue-200/70",
  },
  Checked: {
    label: "মূল্যায়িত",
    cls: "bg-emerald-50 text-emerald-700 border-emerald-200/70",
  },
  Late: {
    label: "বিলম্বিত",
    cls: "bg-rose-50 text-rose-700 border-rose-200/70",
  },
  Incomplete: {
    label: "অসম্পূর্ণ",
    cls: "bg-slate-100 text-slate-700 border-slate-200",
  },
};

const GuardianHomeworkTab = ({ activeChild }) => {
  const [items, setItems] = useState([]);
  const [summary, setSummary] = useState({
    total: 0,
    pending: 0,
    submitted: 0,
    checked: 0,
    late: 0,
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    totalPages: 1,
  });
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = setTimeout(() => {
      setSearchQuery(searchInput.trim());
      setPagination((prev) => ({ ...prev, page: 1 }));
    }, 320);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const fetchHomework = useCallback(async () => {
    if (!activeChild?.id) {
      setItems([]);
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await guardianService.getHomework({
        studentId: activeChild.id,
        status: statusFilter,
        search: searchQuery,
        page: pagination.page,
        limit: pagination.limit,
      });
      if (res?.success) {
        setItems(res.data.items || []);
        setSummary(res.data.summary || { total: 0, pending: 0, submitted: 0, checked: 0, late: 0 });
        if (res.data.pagination) {
          setPagination((prev) => ({ ...prev, ...res.data.pagination }));
        }
      }
    } catch (err) {
      console.error("Failed to load homework:", err);
      toast.error("বাড়ির কাজের তথ্য লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  }, [activeChild?.id, statusFilter, searchQuery, pagination.page, pagination.limit]);

  useEffect(() => {
    fetchHomework();
  }, [fetchHomework]);

  const kpis = [
    {
      label: "মোট কাজ",
      value: summary.total,
      icon: BookCheck,
      iconCls: "text-[#1C7D5A] bg-[#e8f5f0]",
    },
    {
      label: "অপেক্ষমাণ",
      value: summary.pending,
      icon: Clock,
      iconCls: "text-amber-600 bg-[#fef6e4]",
    },
    {
      label: "মূল্যায়িত",
      value: summary.checked,
      icon: CheckCircle2,
      iconCls: "text-emerald-600 bg-[#e7f8ef]",
    },
    {
      label: "বিলম্বিত",
      value: summary.late,
      icon: AlertCircle,
      iconCls: "text-rose-600 bg-[#feecec]",
    },
  ];

  return (
    <div className="space-y-4">
      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {kpis.map((k) => {
          const Icon = k.icon;
          return (
            <div
              key={k.label}
              className="bg-white border border-slate-100 rounded-2xl p-4 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col gap-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-slate-500">{k.label}</span>
                <div className={`w-9 h-9 rounded-xl flex items-center justify-center ${k.iconCls}`}>
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <span className="text-2xl font-black text-slate-900">
                {loading ? "…" : toBnNumber(k.value || 0)}
              </span>
            </div>
          );
        })}
      </div>

      {/* Filters + List Card */}
      <div className="bg-white border border-slate-100 rounded-2xl shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: "all", label: "সকল" },
              { id: "Pending", label: "অপেক্ষমাণ" },
              { id: "Submitted", label: "জমা হয়েছে" },
              { id: "Checked", label: "মূল্যায়িত" },
              { id: "Late", label: "বিলম্বিত" },
            ].map((st) => (
              <button
                key={st.id}
                type="button"
                onClick={() => {
                  setStatusFilter(st.id);
                  setPagination((prev) => ({ ...prev, page: 1 }));
                }}
                className={`px-3 py-1.5 rounded-[8px] text-xs font-bold border transition-all cursor-pointer ${
                  statusFilter === st.id
                    ? "bg-[#1C7D5A] text-white border-[#1C7D5A]"
                    : "bg-slate-50 text-slate-600 border-slate-200 hover:border-[#1C7D5A]/40"
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="শিরোনাম বা বিষয় খুঁজুন..."
              className="w-full pl-9 pr-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 focus:border-[#1C7D5A] focus:bg-white text-xs font-semibold text-slate-800 outline-none"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="py-16 px-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center mx-auto mb-3">
              <BookCheck className="w-6 h-6" />
            </div>
            <p className="text-sm font-extrabold text-slate-700">কোনো বাড়ির কাজ পাওয়া যায়নি</p>
            <p className="text-xs text-slate-400 mt-1">
              শিক্ষক নতুন বাড়ির কাজ যুক্ত করলে এখানে সাথে সাথে দেখা যাবে।
            </p>
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {items.map((hw) => {
              const meta = HW_STATUS_META[hw.status] || HW_STATUS_META.Pending;
              return (
                <div
                  key={hw.id}
                  className="p-4 sm:p-5 hover:bg-slate-50/70 transition-colors flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#e8f5f0] text-[#1C7D5A] text-[11px] font-bold">
                        {hw.subjectName}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${meta.cls}`}
                      >
                        {meta.label}
                      </span>
                      {hw.maxMarks !== null && (
                        <span className="text-[11px] font-bold text-slate-500">
                          পূর্ণমান: {toBnNumber(hw.maxMarks)}
                        </span>
                      )}
                    </div>
                    <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                      {hw.title}
                    </h3>
                    {hw.description && (
                      <p className="text-xs text-slate-600 line-clamp-2">{hw.description}</p>
                    )}
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold text-slate-500 pt-0.5">
                      <span className="inline-flex items-center gap-1">
                        <User className="w-3.5 h-3.5 text-[#1C7D5A]" />
                        {hw.teacherName}
                      </span>
                      <span className="inline-flex items-center gap-1">
                        <Calendar className="w-3.5 h-3.5 text-[#d97706]" />
                        জমার শেষ তারিখ: {toBnNumber(hw.dueDate)}
                      </span>
                      {hw.remarks && (
                        <span className="text-[#123628] bg-[#fef6e4] px-2 py-0.5 rounded-md">
                          মন্তব্য: {hw.remarks}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    {hw.marks !== null && (
                      <div className="px-3 py-2 rounded-xl bg-[#e8f5f0] text-center min-w-[78px]">
                        <p className="text-[10px] font-bold text-[#1C7D5A]">প্রাপ্ত নম্বর</p>
                        <p className="text-sm font-black text-[#123628]">
                          {toBnNumber(hw.marks)}
                          {hw.maxMarks !== null ? `/${toBnNumber(hw.maxMarks)}` : ""}
                        </p>
                      </div>
                    )}
                    {hw.attachmentUrl && (
                      <a
                        href={hw.attachmentUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[8px] bg-slate-50 hover:bg-[#e8f5f0] border border-slate-200 text-xs font-bold text-slate-700 hover:text-[#123628]"
                      >
                        <ExternalLink className="w-3.5 h-3.5 text-[#1C7D5A]" />
                        ফাইল
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {pagination.total > 0 && (
          <ServerPagination
            page={pagination.page}
            limit={pagination.limit}
            total={pagination.total}
            totalPages={pagination.totalPages}
            onPageChange={(p) => setPagination((prev) => ({ ...prev, page: p }))}
            onLimitChange={(lim) => setPagination((prev) => ({ ...prev, limit: lim, page: 1 }))}
            itemLabel="টি বাড়ির কাজ"
          />
        )}
      </div>
    </div>
  );
};

export default GuardianHomeworkTab;
