import { useState, useEffect, useCallback } from "react";
import { Calculator, Receipt, Wallet, Loader2, X, Search } from "lucide-react";
import { toast } from "react-hot-toast";
import transportService from "../../../services/transportService";
import useDebouncedValue from "../../../hooks/useDebouncedValue";
import FilterDropdown from "../../../components/FilterDropdown";
import ServerPagination from "../../../components/ServerPagination";
import { formatCurrency, getCurrentMonthStr } from "./transportConstants";
import TransportPageHeader from "./TransportPageHeader";

const TransportBillingPage = ({ embedded = false, onRefreshDashboard }) => {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthStr());
  const [routeFilter, setRouteFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebouncedValue(searchTerm, 300);

  const [bills, setBills] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [metrics, setMetrics] = useState({});
  const [accounts, setAccounts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  const [initialLoading, setInitialLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [generating, setGenerating] = useState(false);

  const [collectTarget, setCollectTarget] = useState(null);
  const [collectForm, setCollectForm] = useState({
    paid_amount: "",
    payment_method: "Cash",
    account_id: "",
    remarks: "",
  });
  const [collecting, setCollecting] = useState(false);

  const activeFilterCount = (routeFilter !== "all" ? 1 : 0) + (statusFilter !== "all" ? 1 : 0);

  const fetchBills = useCallback(
    async (signal) => {
      try {
        setFetching(true);
        const res = await transportService.getBills(
          {
            month: selectedMonth,
            route_id: routeFilter !== "all" ? routeFilter : undefined,
            status: statusFilter !== "all" ? statusFilter : undefined,
            search: debouncedSearch || undefined,
            page,
            limit,
          },
          signal ? { signal } : {}
        );
        if (res.success) {
          setBills(res.data || []);
          setMetrics(res.metrics || {});
          if (Array.isArray(res.accounts)) setAccounts(res.accounts);
          if (Array.isArray(res.routes)) setRoutes(res.routes);
          if (res.pagination) setPagination(res.pagination);
        }
      } catch (err) {
        if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") return;
        toast.error("বিল তালিকা লোড করতে সমস্যা হয়েছে");
      } finally {
        setInitialLoading(false);
        setFetching(false);
      }
    },
    [selectedMonth, routeFilter, statusFilter, debouncedSearch, page, limit]
  );

  useEffect(() => {
    const ctrl = new AbortController();
    fetchBills(ctrl.signal);
    return () => ctrl.abort();
  }, [fetchBills]);

  const handleGenerateBills = async () => {
    try {
      setGenerating(true);
      const res = await transportService.generateMonthlyBills({ month: selectedMonth });
      toast.success(res.message || "বিল জেনারেট সম্পন্ন");
      setPage(1);
      fetchBills();
    } catch (err) {
      toast.error(err.response?.data?.message || "বিল জেনারেট ব্যর্থ হয়েছে");
    } finally {
      setGenerating(false);
    }
  };

  const openCollectModal = (bill) => {
    setCollectTarget(bill);
    setCollectForm({
      paid_amount: String(bill.due_amount || 0),
      payment_method: "Cash",
      account_id: accounts[0]?._id || "",
      remarks: "",
    });
  };

  const handleCollectSubmit = async (e) => {
    e.preventDefault();
    if (!collectTarget) return;
    const amt = Number(collectForm.paid_amount);
    if (!amt || amt <= 0) return toast.error("সঠিক পরিমাণ লিখুন");

    try {
      setCollecting(true);
      const res = await transportService.collectBillPayment(collectTarget._id, {
        paid_amount: amt,
        payment_method: collectForm.payment_method,
        account_id: collectForm.account_id || null,
        remarks: collectForm.remarks,
      });
      toast.success(res.message || "ফি আদায় সম্পন্ন");
      setCollectTarget(null);
      fetchBills();
      onRefreshDashboard?.();
    } catch (err) {
      toast.error(err.response?.data?.message || "ফি আদায় ব্যর্থ হয়েছে");
    } finally {
      setCollecting(false);
    }
  };

  return (
    <div className={embedded ? "space-y-4" : "space-y-5 pb-8 animate-in fade-in duration-300"}>
      {!embedded && (
        <TransportPageHeader
          title="মাসিক ট্রান্সপোর্ট বিলিং"
          subtitle="সক্রিয় ট্রান্সপোর্ট ছাত্রদের রুট ও স্টপেজ ভাড়া অনুযায়ী মাসিক বিল তৈরি ও ফি আদায়"
          icon={Receipt}
          rightActions={
            <button
              type="button"
              onClick={handleGenerateBills}
              disabled={generating}
              className="h-10 px-4 bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] rounded-[8px] text-sm font-extrabold inline-flex items-center gap-1.5 shadow-sm cursor-pointer disabled:opacity-60"
            >
              {generating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Calculator className="w-4 h-4" />}
              বিল জেনারেট করুন
            </button>
          }
        />
      )}

      {/* Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
          <p className="text-xs font-bold text-slate-500">মোট বিল ({selectedMonth})</p>
          <p className="text-xl font-black text-slate-900 mt-1">{formatCurrency(metrics.totalBilled)}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
          <p className="text-xs font-bold text-slate-500">মোট আদায়</p>
          <p className="text-xl font-black text-[#16a34a] mt-1">{formatCurrency(metrics.totalCollected)}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
          <p className="text-xs font-bold text-slate-500">মোট বকেয়া</p>
          <p className="text-xl font-black text-rose-600 mt-1">{formatCurrency(metrics.totalDue)}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
          <p className="text-xs font-bold text-slate-500">খরচ বাদে নিট</p>
          <p className="text-xl font-black text-indigo-600 mt-1">{formatCurrency(metrics.netBalance)}</p>
          <p className="text-[11px] font-semibold text-slate-400">খরচ: {formatCurrency(metrics.totalExpense)}</p>
        </div>
      </div>

      {/* Table Card */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              placeholder="ছাত্র, রুট বা স্টপেজ খুঁজুন..."
              className="w-full h-10 pl-9 pr-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm focus:outline-none focus:border-[#1C7D5A] focus:bg-white"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => {
                setSelectedMonth(e.target.value);
                setPage(1);
              }}
              className="h-10 px-3 text-xs font-bold text-[#123628] bg-slate-50 border border-slate-200 rounded-[8px]"
            />
            {embedded && (
              <button
                type="button"
                onClick={handleGenerateBills}
                disabled={generating}
                className="h-10 px-3.5 bg-[#1C7D5A] hover:bg-[#16674a] text-white rounded-[8px] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                {generating ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Calculator className="w-3.5 h-3.5" />}
                বিল জেনারেট
              </button>
            )}
            <FilterDropdown
              activeCount={activeFilterCount}
              onReset={() => {
                setRouteFilter("all");
                setStatusFilter("all");
                setPage(1);
              }}
            >
              <div>
                <label className="text-xs font-bold text-slate-600 mb-1.5 block">রুট</label>
                <select
                  value={routeFilter}
                  onChange={(e) => {
                    setRouteFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full h-9 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold"
                >
                  <option value="all">সকল রুট</option>
                  {routes.map((r) => (
                    <option key={r._id} value={r._id}>{r.route_name}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 mb-1.5 block">বিল অবস্থা</label>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full h-9 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold"
                >
                  <option value="all">সকল অবস্থা</option>
                  <option value="unpaid">অপরিশোধিত (Unpaid)</option>
                  <option value="partial">আংশিক (Partial)</option>
                  <option value="paid">পরিশোধিত (Paid)</option>
                  <option value="waived">মওকুফ (Waived)</option>
                </select>
              </div>
            </FilterDropdown>
          </div>
        </div>

        {fetching && !initialLoading && (
          <div className="h-0.5 w-full bg-[#e8f5f0] overflow-hidden">
            <div className="h-full w-1/3 bg-[#1C7D5A] animate-pulse rounded-full" />
          </div>
        )}

        <div className={`overflow-x-auto transition-opacity ${fetching && !initialLoading ? "opacity-65" : ""}`}>
          {initialLoading ? (
            <div className="p-14 text-center">
              <Loader2 className="w-7 h-7 animate-spin mx-auto text-[#1C7D5A] mb-2" />
              <p className="text-sm text-slate-500">বিল লোড হচ্ছে...</p>
            </div>
          ) : bills.length === 0 ? (
            <div className="p-14 text-center text-sm text-slate-500 font-medium">
              এই মাসের কোনো বিল পাওয়া যায়নি। &ldquo;বিল জেনারেট করুন&rdquo; বাটনে ক্লিক করুন।
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#f4f8f6] border-b border-slate-100 text-xs font-extrabold text-slate-600">
                <tr className="whitespace-nowrap">
                  <th className="py-3.5 px-5">ছাত্র</th>
                  <th className="py-3.5 px-3">রুট ও স্টপেজ</th>
                  <th className="py-3.5 px-3">মোট / ছাড়</th>
                  <th className="py-3.5 px-3">নিট বিল</th>
                  <th className="py-3.5 px-3">পরিশোধ</th>
                  <th className="py-3.5 px-3">বকেয়া</th>
                  <th className="py-3.5 px-3">অবস্থা</th>
                  <th className="py-3.5 px-5 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {bills.map((b) => (
                  <tr key={b._id} className="hover:bg-slate-50/70 whitespace-nowrap">
                    <td className="py-3.5 px-5">
                      <div className="font-bold text-slate-800">{b.student_name}</div>
                      <div className="text-xs text-slate-500">
                        {b.class_name || ""} • রোল: {b.roll_number || "—"}
                      </div>
                    </td>
                    <td className="py-3.5 px-3">
                      <div className="font-bold text-slate-700">{b.route_name || "—"}</div>
                      <div className="text-xs text-slate-500">{b.stoppage || "—"}</div>
                    </td>
                    <td className="py-3.5 px-3 text-xs text-slate-600">
                      <div>{formatCurrency(b.gross_amount)}</div>
                      {b.waiver_percent > 0 && <div className="text-amber-600 font-bold">-{b.waiver_percent}%</div>}
                    </td>
                    <td className="py-3.5 px-3 font-bold text-slate-800">{formatCurrency(b.net_payable)}</td>
                    <td className="py-3.5 px-3 font-bold text-[#16a34a]">{formatCurrency(b.paid_amount)}</td>
                    <td className="py-3.5 px-3 font-bold text-rose-600">{formatCurrency(b.due_amount)}</td>
                    <td className="py-3.5 px-3">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${b.status === "Paid"
                            ? "bg-emerald-50 text-emerald-700"
                            : b.status === "Partial"
                              ? "bg-amber-50 text-amber-700"
                              : b.status === "Waived"
                                ? "bg-blue-50 text-blue-700"
                                : "bg-rose-50 text-rose-700"
                          }`}
                      >
                        {b.status === "Paid"
                          ? "পরিশোধিত"
                          : b.status === "Partial"
                            ? "আংশিক"
                            : b.status === "Waived"
                              ? "মওকুফ"
                              : "বকেয়া"}
                      </span>
                    </td>
                    <td className="py-3.5 px-5 text-right">
                      {b.due_amount > 0 ? (
                        <button
                          type="button"
                          onClick={() => openCollectModal(b)}
                          className="px-3 py-1.5 bg-[#1C7D5A] hover:bg-[#16674a] text-white rounded-[8px] text-xs font-bold inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Wallet className="w-3.5 h-3.5" />
                          ফি আদায়
                        </button>
                      ) : (
                        <span className="text-xs font-semibold text-slate-400">
                          {b.last_receipt_no || "সম্পন্ন"}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        <ServerPagination
          page={pagination.page}
          limit={pagination.limit}
          total={pagination.total}
          totalPages={pagination.totalPages}
          itemLabel="টি বিল"
          onPageChange={setPage}
          onLimitChange={(nextLimit) => {
            setLimit(nextLimit);
            setPage(1);
          }}
        />
      </div>

      {/* Collect Payment Modal */}
      {collectTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full shadow-2xl overflow-hidden">
            <div className="px-6 py-4 bg-[#123628] text-white flex items-center justify-between">
              <h3 className="text-base font-bold">ট্রান্সপোর্ট ফি আদায়</h3>
              <button
                type="button"
                onClick={() => setCollectTarget(null)}
                className="p-1.5 hover:bg-white/10 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCollectSubmit} className="p-6 space-y-4">
              <div className="p-3 bg-[#f4f8f6] rounded-xl text-xs space-y-1">
                <div className="font-bold text-slate-800 text-sm">{collectTarget.student_name}</div>
                <div className="text-slate-500">
                  {collectTarget.route_name} • {collectTarget.stoppage}
                </div>
                <div className="font-extrabold text-rose-600">বকেয়া: {formatCurrency(collectTarget.due_amount)}</div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 mb-1 block">আদায়কৃত টাকা (৳) *</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={collectTarget.due_amount}
                  value={collectForm.paid_amount}
                  onChange={(e) => setCollectForm({ ...collectForm, paid_amount: e.target.value })}
                  className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-bold text-[#1C7D5A]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">পেমেন্ট মাধ্যম</label>
                  <select
                    value={collectForm.payment_method}
                    onChange={(e) => setCollectForm({ ...collectForm, payment_method: e.target.value })}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
                  >
                    <option value="Cash">নগদ (Cash)</option>
                    <option value="bKash">বিকাশ (bKash)</option>
                    <option value="Nagad">নগদ (Nagad)</option>
                    <option value="Bank">ব্যাংক (Bank)</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 mb-1 block">জমা অ্যাকাউন্ট</label>
                  <select
                    value={collectForm.account_id}
                    onChange={(e) => setCollectForm({ ...collectForm, account_id: e.target.value })}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
                  >
                    <option value="">স্বয়ংক্রিয় ক্যাশ</option>
                    {accounts.map((acc) => (
                      <option key={acc._id} value={acc._id}>{acc.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 mb-1 block">মন্তব্য</label>
                <input
                  value={collectForm.remarks}
                  onChange={(e) => setCollectForm({ ...collectForm, remarks: e.target.value })}
                  placeholder="রশিদ বা বিশেষ নোট"
                  className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
                />
              </div>

              <div className="flex justify-end gap-2.5 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setCollectTarget(null)}
                  className="px-4 py-2 rounded-[8px] text-sm font-bold text-slate-600 hover:bg-slate-100 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="submit"
                  disabled={collecting}
                  className="px-5 py-2 rounded-[8px] text-sm font-bold bg-[#1C7D5A] text-white hover:bg-[#16674a] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {collecting && <Loader2 className="w-4 h-4 animate-spin" />}
                  আদায় নিশ্চিত করুন
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default TransportBillingPage;
