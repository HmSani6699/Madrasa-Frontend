import { useState, useEffect, useCallback } from "react";
import { Calculator, Receipt, Wallet, Loader2, X, Search } from "lucide-react";
import { toast } from "react-hot-toast";
import boardingService from "../../../services/boardingService";
import useDebouncedValue from "../../../hooks/useDebouncedValue";
import FilterDropdown from "../../../components/FilterDropdown";
import ServerPagination from "../../../components/ServerPagination";
import { formatCurrency, getCurrentMonthStr } from "./boardingConstants";
import BoardingPageHeader from "./BoardingPageHeader";

const BoardingBillingPage = ({ embedded = false, onRefreshDashboard }) => {
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthStr());
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebouncedValue(searchTerm, 300);

  const [bills, setBills] = useState([]);
  const [billMetrics, setBillMetrics] = useState({});
  const [accounts, setAccounts] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  const [initialLoading, setInitialLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [billingModeGen, setBillingModeGen] = useState("Auto");
  const [generatingBills, setGeneratingBills] = useState(false);

  const [collectTarget, setCollectTarget] = useState(null);
  const [collectForm, setCollectForm] = useState({
    paid_amount: "",
    payment_method: "Cash",
    account_id: "",
    remarks: "",
  });
  const [collecting, setCollecting] = useState(false);

  const fetchBills = useCallback(
    async (signal) => {
      try {
        setFetching(true);
        const res = await boardingService.getBills(
          {
            month: selectedMonth,
            status: statusFilter !== "all" ? statusFilter : undefined,
            search: debouncedSearch || undefined,
            page,
            limit,
          },
          signal ? { signal } : {}
        );
        if (res.success) {
          setBills(res.data || []);
          setBillMetrics(res.metrics || {});
          setAccounts(res.accounts || []);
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
    [selectedMonth, statusFilter, debouncedSearch, page, limit]
  );

  useEffect(() => {
    const ctrl = new AbortController();
    fetchBills(ctrl.signal);
    return () => ctrl.abort();
  }, [fetchBills]);

  const handleGenerateBills = async () => {
    try {
      setGeneratingBills(true);
      const res = await boardingService.generateMonthlyBills({
        month: selectedMonth,
        billing_mode: billingModeGen,
      });
      toast.success(res.message || "বিল জেনারেট সম্পন্ন");
      setPage(1);
      fetchBills();
    } catch (err) {
      toast.error(err.response?.data?.message || "বিল জেনারেট ব্যর্থ হয়েছে");
    } finally {
      setGeneratingBills(false);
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
      const res = await boardingService.collectBillPayment(collectTarget._id, {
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
        <BoardingPageHeader
          title="মাসিক বিলিং ও মিল-রেট হিসাব"
          subtitle="ফিক্সড প্যাকেজ বা মিল-রেট ফর্মুলায় মাসিক বিল জেনারেট এবং ফি আদায়"
          icon={Receipt}
          rightActions={
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={billingModeGen}
                onChange={(e) => setBillingModeGen(e.target.value)}
                className="h-10 px-3 text-xs font-bold bg-white/15 border border-white/25 text-white rounded-[8px] backdrop-blur-xs focus:outline-none [&>option]:text-slate-900"
              >
                <option value="Auto">অটো মোড</option>
                <option value="Fixed">সবাইকে ফিক্সড</option>
                <option value="MealRate">সবাইকে মিল-রেট</option>
              </select>
              <button
                type="button"
                onClick={handleGenerateBills}
                disabled={generatingBills}
                className="h-10 px-4 bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-sm font-extrabold rounded-[8px] inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {generatingBills ? <Loader2 className="w-4 h-4 animate-spin" /> : <Calculator className="w-4 h-4" />}
                বিল জেনারেট
              </button>
            </div>
          }
        />
      )}

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
          <p className="text-xs font-bold text-slate-500">মোট বিলকৃত</p>
          <p className="text-xl font-black text-slate-900 mt-1">{formatCurrency(billMetrics.totalBilled)}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
          <p className="text-xs font-bold text-slate-500">মোট আদায়</p>
          <p className="text-xl font-black text-[#16a34a] mt-1">{formatCurrency(billMetrics.totalCollected)}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
          <p className="text-xs font-bold text-slate-500">মোট বকেয়া</p>
          <p className="text-xl font-black text-rose-600 mt-1">{formatCurrency(billMetrics.totalDue)}</p>
        </div>
        <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
          <p className="text-xs font-bold text-slate-500">বর্তমান মিল রেট</p>
          <p className="text-xl font-black text-[#d97706] mt-1">{formatCurrency(billMetrics.mealRate)}</p>
          <p className="text-[11px] font-semibold text-slate-400">
            বাজার: {formatCurrency(billMetrics.totalBazarCost)} ÷ {billMetrics.totalMeals || 0} মিল
          </p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPage(1);
              }}
              placeholder="নাম, রোল বা আইডি খুঁজুন..."
              className="w-full h-10 pl-9 pr-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px] focus:outline-none focus:border-[#1C7D5A] focus:bg-white"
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
              <>
                <select
                  value={billingModeGen}
                  onChange={(e) => setBillingModeGen(e.target.value)}
                  className="h-10 px-2.5 text-xs font-bold text-slate-700 bg-slate-50 border border-slate-200 rounded-[8px]"
                >
                  <option value="Auto">অটো মোড</option>
                  <option value="Fixed">ফিক্সড</option>
                  <option value="MealRate">মিল-রেট</option>
                </select>
                <button
                  type="button"
                  onClick={handleGenerateBills}
                  disabled={generatingBills}
                  className="h-10 px-3.5 bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-bold rounded-[8px] inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {generatingBills ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Calculator className="w-3.5 h-3.5" />}
                  বিল জেনারেট
                </button>
              </>
            )}
            <FilterDropdown
              activeCount={statusFilter !== "all" ? 1 : 0}
              onReset={() => {
                setStatusFilter("all");
                setPage(1);
              }}
            >
              <div>
                <label className="text-xs font-bold text-slate-600 mb-1.5 block">বিল অবস্থা</label>
                <select
                  value={statusFilter}
                  onChange={(e) => {
                    setStatusFilter(e.target.value);
                    setPage(1);
                  }}
                  className="w-full h-9 px-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px] font-semibold"
                >
                  <option value="all">সকল অবস্থা</option>
                  <option value="unpaid">অপরিশোধিত</option>
                  <option value="partial">আংশিক</option>
                  <option value="paid">পরিশোধিত</option>
                  <option value="waived">মওকুফ / লিল্লাহ</option>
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
          <table className="w-full text-sm text-left">
            <thead className="bg-[#f4f8f6] border-b border-slate-100 text-xs font-extrabold text-slate-600">
              <tr>
                <th className="py-3.5 px-5">ছাত্র</th>
                <th className="py-3.5 px-3">মোড</th>
                <th className="py-3.5 px-3 text-center">মিল</th>
                <th className="py-3.5 px-3 text-right">প্রদেয়</th>
                <th className="py-3.5 px-3 text-right">আদায়</th>
                <th className="py-3.5 px-3 text-right">বকেয়া</th>
                <th className="py-3.5 px-3 text-center">স্ট্যাটাস</th>
                <th className="py-3.5 px-5 text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {initialLoading ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#1C7D5A]" />
                  </td>
                </tr>
              ) : bills.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-500 font-medium">
                    {selectedMonth} মাসের কোনো বিল পাওয়া যায়নি।
                  </td>
                </tr>
              ) : (
                bills.map((b) => (
                  <tr key={b._id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-5">
                      <div className="font-bold text-slate-800">{b.student_name}</div>
                      <div className="text-xs text-slate-500">
                        {b.class_name || ""} {b.meal_plan_name ? `• ${b.meal_plan_name}` : ""}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-xs font-semibold">
                      {b.billing_mode === "MealRate" ? "মিল-রেট" : "ফিক্সড"}
                    </td>
                    <td className="py-3 px-3 text-center font-bold">{b.meal_count || 0}</td>
                    <td className="py-3 px-3 text-right font-bold">{formatCurrency(b.net_payable)}</td>
                    <td className="py-3 px-3 text-right font-bold text-[#16a34a]">
                      {formatCurrency(b.paid_amount)}
                    </td>
                    <td className="py-3 px-3 text-right font-bold text-rose-600">
                      {formatCurrency(b.due_amount)}
                    </td>
                    <td className="py-3 px-3 text-center">
                      <span
                        className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                          b.status === "Paid"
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
                    <td className="py-3 px-5 text-right">
                      {b.due_amount > 0 ? (
                        <button
                          type="button"
                          onClick={() => openCollectModal(b)}
                          className="px-3 py-1.5 bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-bold rounded-[8px] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <Wallet className="w-3.5 h-3.5" /> আদায়
                        </button>
                      ) : (
                        <span className="text-xs font-semibold text-slate-400">
                          {b.last_receipt_no || "সম্পন্ন"}
                        </span>
                      )}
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
          itemLabel="টি বিল"
          onPageChange={setPage}
          onLimitChange={(nextLimit) => {
            setLimit(nextLimit);
            setPage(1);
          }}
        />
      </div>

      {collectTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleCollectSubmit}
            className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
          >
            <div className="px-6 py-4 bg-[#123628] text-white flex items-center justify-between">
              <div>
                <h3 className="font-bold text-base">বোর্ডিং ফি আদায়</h3>
                <p className="text-xs text-white/75">
                  {collectTarget.student_name} ({collectTarget.month})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCollectTarget(null)}
                className="p-1.5 hover:bg-white/10 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="p-3 bg-[#f4f8f6] rounded-xl flex justify-between text-sm">
                <span className="text-slate-600 font-semibold">বর্তমান বকেয়া:</span>
                <span className="font-extrabold text-rose-600">{formatCurrency(collectTarget.due_amount)}</span>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 mb-1 block">আদায়কৃত টাকা (৳)</label>
                <input
                  type="number"
                  min={1}
                  max={collectTarget.due_amount}
                  required
                  value={collectForm.paid_amount}
                  onChange={(e) => setCollectForm({ ...collectForm, paid_amount: e.target.value })}
                  className="w-full h-10 px-3 text-base font-bold bg-slate-50 border border-slate-200 rounded-[8px]"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1 block">পেমেন্ট মাধ্যম</label>
                  <select
                    value={collectForm.payment_method}
                    onChange={(e) => setCollectForm({ ...collectForm, payment_method: e.target.value })}
                    className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px]"
                  >
                    <option value="Cash">ক্যাশ (Cash)</option>
                    <option value="bKash">বিকাশ (bKash)</option>
                    <option value="Nagad">নগদ (Nagad)</option>
                    <option value="Bank">ব্যাংক (Bank)</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1 block">অ্যাকাউন্ট</label>
                  <select
                    value={collectForm.account_id}
                    onChange={(e) => setCollectForm({ ...collectForm, account_id: e.target.value })}
                    className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px]"
                  >
                    <option value="">ডিফল্ট ক্যাশ</option>
                    {accounts.map((acc) => (
                      <option key={acc._id} value={acc._id}>
                        {acc.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-600 mb-1 block">মন্তব্য (ঐচ্ছিক)</label>
                <input
                  type="text"
                  value={collectForm.remarks}
                  onChange={(e) => setCollectForm({ ...collectForm, remarks: e.target.value })}
                  placeholder="রসিদ বা মন্তব্য..."
                  className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px]"
                />
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-100 bg-slate-50 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setCollectTarget(null)}
                className="px-4 py-2 text-sm font-bold text-slate-600 hover:bg-slate-200/70 rounded-[8px] cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="submit"
                disabled={collecting}
                className="px-5 py-2 bg-[#1C7D5A] hover:bg-[#16674a] text-white text-sm font-bold rounded-[8px] inline-flex items-center gap-2 cursor-pointer"
              >
                {collecting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Wallet className="w-4 h-4" />}
                নিশ্চিত করুন
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default BoardingBillingPage;
