import { useState, useEffect, useCallback } from "react";
import { Fuel, Plus, Trash2, Search, Loader2 } from "lucide-react";
import { toast } from "react-hot-toast";
import transportService from "../../../services/transportService";
import useDebouncedValue from "../../../hooks/useDebouncedValue";
import FilterDropdown from "../../../components/FilterDropdown";
import ServerPagination from "../../../components/ServerPagination";
import {
  EXPENSE_CATEGORIES,
  EXPENSE_UNITS,
  formatCurrency,
  getCurrentMonthStr,
  getTodayDateStr,
} from "./transportConstants";
import TransportPageHeader from "./TransportPageHeader";

const TransportExpensesPage = ({ embedded = false, onRefreshDashboard }) => {
  const [initialLoading, setInitialLoading] = useState(true);
  const [fetching, setFetching] = useState(false);

  const [expenses, setExpenses] = useState([]);
  const [vehicles, setVehicles] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [summary, setSummary] = useState({ total: 0, fuel: 0, maintenance: 0, allowance: 0, other: 0 });
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  const [monthFilter, setMonthFilter] = useState(getCurrentMonthStr());
  const [vehicleFilter, setVehicleFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebouncedValue(searchTerm, 300);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    date: getTodayDateStr(),
    vehicle_id: "",
    category: "Fuel",
    title: "",
    quantity: "",
    unit: "liter",
    odometer_km: "",
    amount: "",
    paid_by: "",
    account_id: "",
    notes: "",
  });

  const activeFilterCount = (vehicleFilter !== "all" ? 1 : 0) + (categoryFilter !== "all" ? 1 : 0);

  const fetchExpenses = useCallback(
    async (signal) => {
      try {
        setFetching(true);
        const res = await transportService.getExpenses(
          {
            month: monthFilter || undefined,
            vehicle_id: vehicleFilter !== "all" ? vehicleFilter : undefined,
            category: categoryFilter !== "all" ? categoryFilter : undefined,
            search: debouncedSearch || undefined,
            page,
            limit,
          },
          signal ? { signal } : {}
        );
        if (res.success) {
          setExpenses(res.data || []);
          setSummary(res.summary || { total: 0, fuel: 0, maintenance: 0, allowance: 0, other: 0 });
          if (Array.isArray(res.vehicles)) setVehicles(res.vehicles);
          if (Array.isArray(res.accounts)) setAccounts(res.accounts);
          if (res.pagination) setPagination(res.pagination);
        }
      } catch (err) {
        if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") return;
        toast.error("খরচের তালিকা লোড করতে সমস্যা হয়েছে");
      } finally {
        setInitialLoading(false);
        setFetching(false);
      }
    },
    [monthFilter, vehicleFilter, categoryFilter, debouncedSearch, page, limit]
  );

  useEffect(() => {
    const ctrl = new AbortController();
    fetchExpenses(ctrl.signal);
    return () => ctrl.abort();
  }, [fetchExpenses]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim() || !form.amount) {
      return toast.error("খরচের বিবরণ ও টাকার পরিমাণ দিন");
    }

    try {
      setSubmitting(true);
      const res = await transportService.createExpense({
        ...form,
        vehicle_id: form.vehicle_id || null,
        account_id: form.account_id || null,
        amount: Number(form.amount),
        quantity: form.quantity !== "" ? Number(form.quantity) : null,
        odometer_km: form.odometer_km !== "" ? Number(form.odometer_km) : null,
      });
      toast.success(res.message || "পরিবহন খরচ সংরক্ষিত হয়েছে");
      setForm((prev) => ({ ...prev, title: "", quantity: "", odometer_km: "", amount: "", notes: "" }));
      setPage(1);
      fetchExpenses();
      onRefreshDashboard?.();
    } catch (err) {
      toast.error(err.response?.data?.message || "খরচ সংরক্ষণ ব্যর্থ হয়েছে");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("এই খরচের ভাউচারটি কি মুছে ফেলতে চান?")) return;
    try {
      await transportService.deleteExpense(id);
      toast.success("খরচের এন্ট্রি মুছে ফেলা হয়েছে");
      fetchExpenses();
      onRefreshDashboard?.();
    } catch {
      toast.error("মুছতে সমস্যা হয়েছে");
    }
  };

  return (
    <div className={embedded ? "space-y-4" : "space-y-5 pb-8 animate-in fade-in duration-300"}>
      {!embedded && (
        <TransportPageHeader
          title="জ্বালানি, মেরামত ও পরিবহন খরচ"
          subtitle="গাড়িভিত্তিক দৈনিক তেল-গ্যাস, সার্ভিসিং, ড্রাইভার ভাতা এবং অফিস অ্যাকাউন্ট সমন্বয়"
          icon={Fuel}
        />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Left: Entry Form */}
        <div className="lg:col-span-4">
          <form
            onSubmit={handleSubmit}
            className="bg-white rounded-2xl border border-slate-100 p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] space-y-3.5 sticky top-24"
          >
            <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
              <div className="w-9 h-9 bg-[#e8f5f0] text-[#1C7D5A] rounded-xl flex items-center justify-center">
                <Fuel className="w-4.5 h-4.5" />
              </div>
              <div>
                <h3 className="font-extrabold text-slate-800 text-sm">নতুন পরিবহন খরচ</h3>
                <p className="text-[11px] font-medium text-slate-400">তেল/গ্যাস, মেরামত ও ভাউচার</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-xs font-bold text-slate-600 mb-1 block">তারিখ *</label>
                <input
                  type="date"
                  required
                  value={form.date}
                  onChange={(e) => setForm({ ...form, date: e.target.value })}
                  className="w-full h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 mb-1 block">গাড়ি</label>
                <select
                  value={form.vehicle_id}
                  onChange={(e) => setForm({ ...form, vehicle_id: e.target.value })}
                  className="w-full h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold"
                >
                  <option value="">সাধারণ / সকল</option>
                  {vehicles.map((v) => (
                    <option key={v._id} value={v._id}>{v.vehicle_no}</option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 mb-1 block">খরচের খাত *</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>{c.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 mb-1 block">বিবরণ *</label>
              <input
                required
                value={form.title}
                onChange={(e) => setForm({ ...form, title: e.target.value })}
                placeholder="যেমন: অকটেন / ব্রেক প্যাড"
                className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
              />
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-xs font-bold text-slate-600 mb-1 block">পরিমাণ</label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  value={form.quantity}
                  onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                  placeholder="0"
                  className="w-full h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 mb-1 block">একক</label>
                <select
                  value={form.unit}
                  onChange={(e) => setForm({ ...form, unit: e.target.value })}
                  className="w-full h-9 px-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold"
                >
                  {EXPENSE_UNITS.map((u) => (
                    <option key={u.value} value={u.value}>{u.value}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 mb-1 block">মিটার (km)</label>
                <input
                  type="number"
                  min={0}
                  value={form.odometer_km}
                  onChange={(e) => setForm({ ...form, odometer_km: e.target.value })}
                  placeholder="km"
                  className="w-full h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-xs font-bold text-slate-600 mb-1 block">মোট টাকা (৳) *</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={form.amount}
                  onChange={(e) => setForm({ ...form, amount: e.target.value })}
                  placeholder="0"
                  className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-extrabold text-[#1C7D5A]"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-600 mb-1 block">পরিশোধকারী</label>
                <input
                  value={form.paid_by}
                  onChange={(e) => setForm({ ...form, paid_by: e.target.value })}
                  placeholder="ড্রাইভার / অফিস"
                  className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm"
                />
              </div>
            </div>

            {accounts.length > 0 && (
              <div>
                <label className="text-xs font-bold text-slate-600 mb-1 block">
                  অ্যাকাউন্ট সমন্বয় (ঐচ্ছিক)
                </label>
                <select
                  value={form.account_id}
                  onChange={(e) => setForm({ ...form, account_id: e.target.value })}
                  className="w-full h-9 px-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold"
                >
                  <option value="">শুধু রেকর্ড রাখুন</option>
                  {accounts.map((acc) => (
                    <option key={acc._id} value={acc._id}>
                      {acc.name} ({formatCurrency(acc.balance)})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full h-10 bg-[#1C7D5A] hover:bg-[#16674a] text-white rounded-[8px] text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
              খরচ সংরক্ষণ
            </button>
          </form>
        </div>

        {/* Right: Summary & History */}
        <div className="lg:col-span-8 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
              <p className="text-[11px] font-bold text-slate-500">মোট খরচ</p>
              <p className="text-lg font-black text-slate-900 mt-0.5">{formatCurrency(summary.total)}</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
              <p className="text-[11px] font-bold text-slate-500">জ্বালানি</p>
              <p className="text-lg font-black text-[#d97706] mt-0.5">{formatCurrency(summary.fuel)}</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
              <p className="text-[11px] font-bold text-slate-500">মেরামত</p>
              <p className="text-lg font-black text-rose-600 mt-0.5">{formatCurrency(summary.maintenance)}</p>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
              <p className="text-[11px] font-bold text-slate-500">ভাতা ও অন্যান্য</p>
              <p className="text-lg font-black text-blue-600 mt-0.5">
                {formatCurrency((summary.allowance || 0) + (summary.other || 0))}
              </p>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
            <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="relative flex-1 max-w-xs">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setPage(1);
                  }}
                  placeholder="বিবরণ বা গাড়ি খুঁজুন..."
                  className="w-full h-10 pl-9 pr-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm focus:outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="month"
                  value={monthFilter}
                  onChange={(e) => {
                    setMonthFilter(e.target.value);
                    setPage(1);
                  }}
                  className="h-10 px-3 text-xs font-bold text-[#123628] bg-slate-50 border border-slate-200 rounded-[8px]"
                />
                <FilterDropdown
                  activeCount={activeFilterCount}
                  onReset={() => {
                    setVehicleFilter("all");
                    setCategoryFilter("all");
                    setPage(1);
                  }}
                >
                  <div>
                    <label className="text-xs font-bold text-slate-600 mb-1.5 block">গাড়ি</label>
                    <select
                      value={vehicleFilter}
                      onChange={(e) => {
                        setVehicleFilter(e.target.value);
                        setPage(1);
                      }}
                      className="w-full h-9 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold"
                    >
                      <option value="all">সকল গাড়ি</option>
                      {vehicles.map((v) => (
                        <option key={v._id} value={v._id}>{v.vehicle_no}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="text-xs font-bold text-slate-600 mb-1.5 block">খরচের খাত</label>
                    <select
                      value={categoryFilter}
                      onChange={(e) => {
                        setCategoryFilter(e.target.value);
                        setPage(1);
                      }}
                      className="w-full h-9 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold"
                    >
                      <option value="all">সকল খাত</option>
                      {EXPENSE_CATEGORIES.map((c) => (
                        <option key={c.value} value={c.value}>{c.label}</option>
                      ))}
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
                <div className="p-12 text-center">
                  <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#1C7D5A]" />
                </div>
              ) : expenses.length === 0 ? (
                <div className="p-12 text-center text-sm text-slate-500 font-medium">
                  কোনো খরচের রেকর্ড পাওয়া যায়নি
                </div>
              ) : (
                <table className="w-full text-left border-collapse">
                  <thead className="bg-[#f4f8f6] border-b border-slate-100 text-xs font-extrabold text-slate-600">
                    <tr>
                      <th className="py-3.5 px-4">তারিখ</th>
                      <th className="py-3.5 px-3">গাড়ি ও খাত</th>
                      <th className="py-3.5 px-3">বিবরণ</th>
                      <th className="py-3.5 px-3 text-right">টাকা</th>
                      <th className="py-3.5 px-4 text-right">অ্যাকশন</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-sm">
                    {expenses.map((ex) => (
                      <tr key={ex._id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4 text-xs font-bold text-slate-600 whitespace-nowrap">
                          {ex.date}
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-800 text-xs">{ex.vehicle_no || "সাধারণ"}</div>
                          <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[10px] font-bold">
                            {ex.category}
                          </span>
                        </td>
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-800">{ex.title}</div>
                          <div className="text-xs text-slate-500">
                            {ex.quantity ? `${ex.quantity} ${ex.unit || ""}` : ""}
                            {ex.odometer_km ? ` • ${ex.odometer_km} km` : ""}
                            {ex.paid_by ? ` • ${ex.paid_by}` : ""}
                          </div>
                        </td>
                        <td className="py-3 px-3 text-right font-extrabold text-rose-600">
                          {formatCurrency(ex.amount)}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => handleDelete(ex._id)}
                            className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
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
              itemLabel="টি এন্ট্রি"
              onPageChange={setPage}
              onLimitChange={(nextLimit) => {
                setLimit(nextLimit);
                setPage(1);
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default TransportExpensesPage;
