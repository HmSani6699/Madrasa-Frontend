import { useState, useEffect, useCallback } from "react";
import { Search, Receipt, CheckCircle2, X, Printer } from "lucide-react";
import { toast } from "react-hot-toast";
import { useAuth } from "../../context/AuthContext";
import guardianService from "../../services/guardianService";
import ChildSelectorBar from "../../components/Guardian/ChildSelectorBar";
import ServerPagination from "../../components/ServerPagination";
import { toBnNumber } from "../../utils/admissionHelpers";

const PaymentHistory = ({ embedded = false, scope: externalScope, onScopeChange }) => {
  const { guardianChildren, activeChild, currentMadrasa } = useAuth();
  const [internalScope, setInternalScope] = useState(() =>
    guardianChildren.length > 1 ? "all" : activeChild?.id || "all"
  );
  const scope = externalScope !== undefined ? externalScope : internalScope;
  const setScope = onScopeChange || setInternalScope;

  const [searchInput, setSearchInput] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [summary, setSummary] = useState({ totalPaid: 0, count: 0 });
  const [loading, setLoading] = useState(true);
  const [transactions, setTransactions] = useState([]);
  const [selectedReceipt, setSelectedReceipt] = useState(null);

  useEffect(() => {
    const t = setTimeout(() => {
      setSearchTerm(searchInput.trim());
      setPagination((prev) => ({ ...prev, page: 1 }));
    }, 320);
    return () => clearTimeout(t);
  }, [searchInput]);

  const fetchHistory = useCallback(async () => {
    if (!guardianChildren.length) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await guardianService.getPayments({
        studentId: scope,
        search: searchTerm,
        page: pagination.page,
        limit: pagination.limit,
      });
      if (res?.success) {
        setTransactions(res.data.transactions || []);
        setSummary(res.data.summary || { totalPaid: 0, count: 0 });
        if (res.data.pagination) {
          setPagination((prev) => ({ ...prev, ...res.data.pagination }));
        }
      }
    } catch (err) {
      console.error("Failed to fetch payment history:", err);
      toast.error("পেমেন্ট ইতিহাস লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  }, [scope, searchTerm, pagination.page, pagination.limit, guardianChildren.length]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      {!embedded && (
        <ChildSelectorBar allowAll selectedScope={scope} onScopeChange={setScope} />
      )}

      <div className="bg-white border border-slate-100 rounded-2xl shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900">
              পেমেন্ট ইতিহাস ও রসিদ
            </h2>
            <p className="text-xs font-semibold text-slate-500">
              মোট পরিশোধ: <strong className="text-[#1C7D5A]">৳{toBnNumber(Number(summary.totalPaid || 0).toLocaleString())}</strong>{" "}
              ({toBnNumber(summary.count || 0)}টি লেনদেন)
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="রসিদ নং, নাম বা মাধ্যম খুঁজুন..."
              className="w-full pl-9 pr-3 py-2 rounded-[8px] border border-slate-200 bg-slate-50 focus:border-[#1C7D5A] focus:bg-white text-xs font-semibold text-slate-800 outline-none"
            />
          </div>
        </div>

        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : transactions.length === 0 ? (
          <div className="py-16 text-center text-xs font-semibold text-slate-400">
            কোনো পেমেন্ট রেকর্ড পাওয়া যায়নি।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#f4f8f6] text-xs font-extrabold text-slate-600 border-b border-slate-100">
                <tr>
                  <th className="px-4 py-3 text-left">রসিদ নং</th>
                  {scope === "all" && <th className="px-4 py-3 text-left">শিক্ষার্থী</th>}
                  <th className="px-4 py-3 text-left">তারিখ</th>
                  <th className="px-4 py-3 text-left">মাধ্যম</th>
                  <th className="px-4 py-3 text-right">পরিমাণ</th>
                  <th className="px-4 py-3 text-center">অবস্থা</th>
                  <th className="px-4 py-3 text-right">রসিদ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {transactions.map((txn) => (
                  <tr key={txn.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3 font-extrabold text-[#1C7D5A] whitespace-nowrap">
                      {txn.receipt_no}
                    </td>
                    {scope === "all" && (
                      <td className="px-4 py-3 whitespace-nowrap font-bold text-slate-800">
                        {txn.studentName || "—"}
                      </td>
                    )}
                    <td className="px-4 py-3 text-xs font-semibold text-slate-500 whitespace-nowrap">
                      {txn.date ? new Date(txn.date).toLocaleDateString("bn-BD") : "—"}
                    </td>
                    <td className="px-4 py-3 text-xs font-bold text-slate-700 whitespace-nowrap">
                      {txn.method}
                    </td>
                    <td className="px-4 py-3 text-right font-black text-slate-900 whitespace-nowrap">
                      ৳{toBnNumber(Number(txn.amount).toLocaleString())}
                    </td>
                    <td className="px-4 py-3 text-center whitespace-nowrap">
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[11px] font-bold">
                        <CheckCircle2 className="w-3 h-3" />
                        সফল
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setSelectedReceipt(txn)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-slate-50 border border-slate-200 hover:border-[#1C7D5A] text-xs font-bold text-slate-700 cursor-pointer"
                      >
                        <Receipt className="w-3.5 h-3.5 text-[#1C7D5A]" />
                        রসিদ
                      </button>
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
            itemLabel="টি লেনদেন"
          />
        )}
      </div>

      {/* Receipt Preview Modal */}
      {selectedReceipt && (
        <div
          className="fixed inset-0 z-[200] bg-black/50 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setSelectedReceipt(null)}
        >
          <div
            className="bg-white border border-slate-100 rounded-2xl w-full max-w-md shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-gradient-to-br from-[#0e3f2d] to-[#1C7D5A] text-white p-5 flex items-center justify-between">
              <div>
                <p className="text-[11px] text-[#F2B83B] font-extrabold">পেমেন্ট রসিদ</p>
                <h3 className="text-base font-extrabold">{currentMadrasa?.name || "মাদ্রাসা"}</h3>
              </div>
              <button
                type="button"
                onClick={() => setSelectedReceipt(null)}
                className="p-1.5 rounded-lg bg-white/15 hover:bg-white/25 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3 text-sm">
              {[
                { label: "রসিদ নং", value: selectedReceipt.receipt_no, bold: true },
                { label: "শিক্ষার্থী", value: selectedReceipt.studentName || "—" },
                {
                  label: "তারিখ",
                  value: selectedReceipt.date
                    ? new Date(selectedReceipt.date).toLocaleDateString("bn-BD")
                    : "—",
                },
                { label: "মাধ্যম", value: selectedReceipt.method },
              ].map((row) => (
                <div key={row.label} className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500 text-xs font-semibold">{row.label}</span>
                  <span className={row.bold ? "font-extrabold text-slate-900" : "font-bold text-slate-800"}>
                    {row.value}
                  </span>
                </div>
              ))}
              <div className="flex justify-between py-1.5 border-b border-slate-100">
                <span className="text-slate-500 text-xs font-semibold">পরিশোধিত পরিমাণ</span>
                <span className="font-black text-[#1C7D5A] text-base">
                  ৳{toBnNumber(Number(selectedReceipt.amount).toLocaleString())}
                </span>
              </div>
              {selectedReceipt.remaining_due > 0 && (
                <div className="flex justify-between py-1.5 border-b border-slate-100">
                  <span className="text-slate-500 text-xs font-semibold">অবশিষ্ট বকেয়া</span>
                  <span className="font-extrabold text-rose-600">
                    ৳{toBnNumber(Number(selectedReceipt.remaining_due).toLocaleString())}
                  </span>
                </div>
              )}

              <div className="pt-3 flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex-1 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                  প্রিন্ট করুন
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedReceipt(null)}
                  className="px-4 py-2.5 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  বন্ধ
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PaymentHistory;
