import { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import {
  Receipt,
  CheckCircle2,
  AlertCircle,
  Clock,
  History,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { useAuth } from "../../context/AuthContext";
import guardianService from "../../services/guardianService";
import ChildSelectorBar from "../../components/Guardian/ChildSelectorBar";
import ServerPagination from "../../components/ServerPagination";
import { toBnNumber } from "../../utils/admissionHelpers";

const CATEGORY_LABELS = {
  Academic: "একাডেমিক",
  Boarding: "বোর্ডিং",
  Transport: "পরিবহন",
};

const FeesAndDues = ({ embedded = false, scope: externalScope, onScopeChange }) => {
  const { guardianChildren, activeChild } = useAuth();
  const [internalScope, setInternalScope] = useState(() =>
    guardianChildren.length > 1 ? "all" : activeChild?.id || "all"
  );
  const scope = externalScope !== undefined ? externalScope : internalScope;
  const setScope = onScopeChange || setInternalScope;

  const [statusFilter, setStatusFilter] = useState("pending");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [dues, setDues] = useState([]);
  const [summary, setSummary] = useState({
    totalDue: 0,
    totalPaid: 0,
    pendingCount: 0,
    academicDue: 0,
    boardingDue: 0,
    transportDue: 0,
  });

  useEffect(() => {
    if (guardianChildren.length === 1 && activeChild?.id && externalScope === undefined) {
      setInternalScope(activeChild.id);
    }
  }, [guardianChildren.length, activeChild?.id, externalScope]);

  const fetchFees = useCallback(async () => {
    if (!guardianChildren.length) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await guardianService.getFees({
        studentId: scope,
        status: statusFilter,
        category: categoryFilter,
        page: pagination.page,
        limit: pagination.limit,
      });
      if (res?.success) {
        setDues(res.data.dues || []);
        setSummary(
          res.data.summary || {
            totalDue: 0,
            totalPaid: 0,
            pendingCount: 0,
            academicDue: 0,
            boardingDue: 0,
            transportDue: 0,
          }
        );
        if (res.data.pagination) {
          setPagination((prev) => ({ ...prev, ...res.data.pagination }));
        }
      }
    } catch (err) {
      console.error("Failed to fetch fees:", err);
      toast.error("ফি ও বকেয়া তথ্য লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  }, [scope, statusFilter, categoryFilter, pagination.page, pagination.limit, guardianChildren.length]);

  useEffect(() => {
    fetchFees();
  }, [fetchFees]);

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {!embedded && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="text-lg md:text-xl font-extrabold text-slate-900">ফি এবং বকেয়া</h1>
              <p className="text-xs font-semibold text-slate-500">
                একাডেমিক, বোর্ডিং ও পরিবহন বিলের হালনাগাদ হিসাব
              </p>
            </div>
            <Link
              to="/guardian/finance?tab=history"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-[8px] bg-[#123628] hover:bg-[#1C7D5A] text-white text-xs font-bold transition-colors"
            >
              <History className="w-4 h-4 text-[#F2B83B]" />
              পেমেন্ট ইতিহাস
            </Link>
          </div>
          <ChildSelectorBar allowAll selectedScope={scope} onScopeChange={setScope} />
        </>
      )}

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500">মোট বকেয়া</p>
            <h3
              className={`text-2xl font-black mt-1 ${
                summary.totalDue > 0 ? "text-rose-600" : "text-[#16a34a]"
              }`}
            >
              ৳{toBnNumber(Number(summary.totalDue || 0).toLocaleString())}
            </h3>
            <p className="text-[10px] font-semibold text-slate-400 mt-1">
              একাডেমিক ৳{toBnNumber(Number(summary.academicDue || 0).toLocaleString())} • বোর্ডিং ৳
              {toBnNumber(Number(summary.boardingDue || 0).toLocaleString())} • পরিবহন ৳
              {toBnNumber(Number(summary.transportDue || 0).toLocaleString())}
            </p>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#feecec] text-[#e11d48] flex items-center justify-center shrink-0">
            <AlertCircle className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500">মোট পরিশোধিত</p>
            <h3 className="text-2xl font-black text-[#1C7D5A] mt-1">
              ৳{toBnNumber(Number(summary.totalPaid || 0).toLocaleString())}
            </h3>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#e7f8ef] text-[#16a34a] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-white border border-slate-100 rounded-2xl p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex items-center justify-between">
          <div>
            <p className="text-xs font-bold text-slate-500">অপেক্ষমাণ ইনভয়েস</p>
            <h3 className="text-2xl font-black text-slate-900 mt-1">
              {toBnNumber(summary.pendingCount || 0)}টি
            </h3>
          </div>
          <div className="w-10 h-10 rounded-xl bg-[#fef6e4] text-[#d97706] flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Unified Fee Ledger Table */}
      <div className="bg-white border border-slate-100 rounded-2xl shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <Receipt className="w-5 h-5 text-[#1C7D5A]" />
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
              সমন্বিত বিল ও বকেয়া তালিকা
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPagination((prev) => ({ ...prev, page: 1 }));
              }}
              className="px-3 py-1.5 rounded-[8px] border border-slate-200 bg-slate-50 text-xs font-bold text-slate-700 outline-none cursor-pointer"
            >
              <option value="all">সকল খাত</option>
              <option value="Academic">একাডেমিক</option>
              <option value="Boarding">বোর্ডিং</option>
              <option value="Transport">পরিবহন</option>
            </select>

            <div className="flex items-center gap-1 bg-[#f1f4f2] p-1 rounded-full border border-slate-200/70">
              {[
                { id: "pending", label: "বকেয়া" },
                { id: "paid", label: "পরিশোধিত" },
                { id: "all", label: "সকল" },
              ].map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setStatusFilter(tab.id);
                    setPagination((prev) => ({ ...prev, page: 1 }));
                  }}
                  className={`px-3 py-1 rounded-full text-xs font-bold transition-all cursor-pointer ${
                    statusFilter === tab.id
                      ? "bg-white text-[#123628] shadow-xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : dues.length === 0 ? (
          <div className="py-16 text-center text-xs font-semibold text-slate-400">
            {statusFilter === "pending"
              ? "কোনো বকেয়া বিল পাওয়া যায়নি।"
              : "এই ফিল্টারে কোনো ফি রেকর্ড পাওয়া যায়নি।"}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#f4f8f6] text-xs font-extrabold text-slate-600 border-b border-slate-100">
                <tr>
                  {scope === "all" && <th className="px-4 py-3 text-left">শিক্ষার্থী</th>}
                  <th className="px-4 py-3 text-left">বিবরণ</th>
                  <th className="px-4 py-3 text-center">খাত</th>
                  <th className="px-4 py-3 text-right">মোট ফি</th>
                  <th className="px-4 py-3 text-right">জমা</th>
                  <th className="px-4 py-3 text-right">বকেয়া</th>
                  <th className="px-4 py-3 text-center">অবস্থা</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dues.map((fee) => (
                  <tr key={fee.id} className="hover:bg-slate-50/70 transition-colors">
                    {scope === "all" && (
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="font-extrabold text-slate-900 text-xs">{fee.studentName}</p>
                        <p className="text-[11px] font-semibold text-slate-400">
                          {fee.studentClass}
                        </p>
                      </td>
                    )}
                    <td className="px-4 py-3 font-bold text-slate-800">{fee.title}</td>
                    <td className="px-4 py-3 text-center">
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-[11px] font-bold text-slate-600">
                        {CATEGORY_LABELS[fee.category] || fee.category}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-slate-800 whitespace-nowrap">
                      ৳{toBnNumber(Number(fee.amount).toLocaleString())}
                    </td>
                    <td className="px-4 py-3 text-right font-bold text-[#16a34a] whitespace-nowrap">
                      ৳{toBnNumber(Number(fee.paid).toLocaleString())}
                    </td>
                    <td className="px-4 py-3 text-right font-black text-rose-600 whitespace-nowrap">
                      ৳{toBnNumber(Number(fee.due).toLocaleString())}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                          fee.due === 0
                            ? "bg-emerald-50 text-emerald-700"
                            : fee.paid > 0
                            ? "bg-amber-50 text-amber-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {fee.due === 0 ? "পরিশোধিত" : fee.paid > 0 ? "আংশিক" : "বকেয়া"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
            itemLabel="টি ইনভয়েস"
          />
        )}
      </div>
    </div>
  );
};

export default FeesAndDues;
