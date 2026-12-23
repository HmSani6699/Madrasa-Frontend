import { useState, useEffect, useCallback } from "react";
import { Plus, Trash2, ShoppingBag, Search, Loader2 } from "lucide-react";
import { toast } from "react-hot-toast";
import boardingService from "../../../services/boardingService";
import useDebouncedValue from "../../../hooks/useDebouncedValue";
import FilterDropdown from "../../../components/FilterDropdown";
import ServerPagination from "../../../components/ServerPagination";
import {
  BAZAR_CATEGORIES,
  INVENTORY_UNITS,
  formatCurrency,
  getCurrentMonthStr,
  getTodayDateStr,
} from "./boardingConstants";

const BazarExpenseTab = ({ onRefreshDashboard }) => {
  const [initialLoading, setInitialLoading] = useState(true);
  const [fetching, setFetching] = useState(false);
  const [bazarList, setBazarList] = useState([]);
  const [accounts, setAccounts] = useState([]);
  const [summary, setSummary] = useState({ total: 0, fresh: 0, dry: 0, fuel: 0 });
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  const [monthFilter, setMonthFilter] = useState(getCurrentMonthStr());
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [searchTerm, setSearchTerm] = useState("");
  const debouncedSearch = useDebouncedValue(searchTerm, 300);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    date: getTodayDateStr(),
    item_name: "",
    category: "Fresh",
    quantity: "",
    unit: "kg",
    unit_price: "",
    buyer_name: "",
    account_id: "",
    notes: "",
    add_to_inventory: true,
  });

  const activeFilterCount = categoryFilter !== "all" ? 1 : 0;

  const fetchBazar = useCallback(
    async (signal) => {
      try {
        setFetching(true);
        const res = await boardingService.getBazarList(
          {
            month: monthFilter || undefined,
            category: categoryFilter !== "all" ? categoryFilter : undefined,
            search: debouncedSearch || undefined,
            page,
            limit,
          },
          signal ? { signal } : {}
        );
        if (res.success) {
          setBazarList(res.data || []);
          setSummary(res.summary || { total: 0, fresh: 0, dry: 0, fuel: 0 });
          if (Array.isArray(res.accounts)) setAccounts(res.accounts);
          if (res.pagination) setPagination(res.pagination);
        }
      } catch (err) {
        if (err?.code === "ERR_CANCELED" || err?.name === "CanceledError") return;
        toast.error("বাজার তালিকা লোড করতে সমস্যা হয়েছে");
      } finally {
        setInitialLoading(false);
        setFetching(false);
      }
    },
    [monthFilter, categoryFilter, debouncedSearch, page, limit]
  );

  useEffect(() => {
    const ctrl = new AbortController();
    fetchBazar(ctrl.signal);
    return () => ctrl.abort();
  }, [fetchBazar]);

  const computedTotal = (Number(form.quantity) || 0) * (Number(form.unit_price) || 0);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.item_name.trim() || !form.quantity || form.unit_price === "") {
      return toast.error("পণ্যের নাম, পরিমাণ ও একক মূল্য দিন");
    }

    try {
      setSubmitting(true);
      const res = await boardingService.createBazarEntry({
        ...form,
        account_id: form.account_id || null,
        quantity: Number(form.quantity),
        unit_price: Number(form.unit_price),
        total_cost: Number(computedTotal.toFixed(2)),
        add_to_inventory: form.category === "Dry" ? form.add_to_inventory : false,
      });
      toast.success(res.message || "বাজার খরচ সংরক্ষিত হয়েছে");
      setForm((prev) => ({
        ...prev,
        item_name: "",
        quantity: "",
        unit_price: "",
        notes: "",
      }));
      setPage(1);
      fetchBazar();
      onRefreshDashboard?.();
    } catch (err) {
      toast.error(err.response?.data?.message || "বাজার খরচ সংরক্ষণ ব্যর্থ হয়েছে");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("এই বাজার ভাউচারটি কি মুছে ফেলতে চান?")) return;
    try {
      await boardingService.deleteBazarEntry(id);
      toast.success("বাজার এন্ট্রি মুছে ফেলা হয়েছে");
      fetchBazar();
      onRefreshDashboard?.();
    } catch {
      toast.error("মুছতে সমস্যা হয়েছে");
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left: Entry Form */}
      <div className="lg:col-span-4">
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-slate-100 p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] space-y-3.5 sticky top-24"
        >
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100">
            <div className="w-9 h-9 bg-[#e8f5f0] text-[#1C7D5A] rounded-xl flex items-center justify-center">
              <ShoppingBag className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="font-extrabold text-slate-800 text-sm">দৈনিক বাজার খরচ এন্ট্রি</h3>
              <p className="text-[11px] font-medium text-slate-400">কাঁচা, শুকনো ও জ্বালানি ভাউচার</p>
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
                className="w-full h-9 px-2.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-[8px] focus:outline-none focus:border-[#1C7D5A] focus:bg-white"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600 mb-1 block">ক্যাটাগরি *</label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full h-9 px-2.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-[8px] focus:outline-none focus:border-[#1C7D5A]"
              >
                {BAZAR_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="text-xs font-bold text-slate-600 mb-1 block">পণ্য / বিবরণ *</label>
            <input
              type="text"
              required
              value={form.item_name}
              onChange={(e) => setForm({ ...form, item_name: e.target.value })}
              placeholder="যেমন: চাল, রুই মাছ, তেল"
              className="w-full h-10 px-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px] focus:outline-none focus:border-[#1C7D5A] focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-3 gap-2">
            <div>
              <label className="text-xs font-bold text-slate-600 mb-1 block">পরিমাণ *</label>
              <input
                type="number"
                step="any"
                min="0.01"
                required
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                placeholder="১০"
                className="w-full h-9 px-2.5 text-sm bg-slate-50 border border-slate-200 rounded-[8px] focus:outline-none focus:border-[#1C7D5A]"
              />
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600 mb-1 block">একক</label>
              <select
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                className="w-full h-9 px-2 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-[8px]"
              >
                {INVENTORY_UNITS.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.value}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-bold text-slate-600 mb-1 block">দর (৳) *</label>
              <input
                type="number"
                step="any"
                min="0"
                required
                value={form.unit_price}
                onChange={(e) => setForm({ ...form, unit_price: e.target.value })}
                placeholder="৬৫"
                className="w-full h-9 px-2.5 text-sm bg-slate-50 border border-slate-200 rounded-[8px] focus:outline-none focus:border-[#1C7D5A]"
              />
            </div>
          </div>

          <div className="p-3 bg-[#e8f5f0] border border-[#1C7D5A]/20 rounded-xl flex items-center justify-between">
            <span className="text-xs font-bold text-[#123628]">মোট খরচ</span>
            <span className="text-lg font-black text-[#1C7D5A]">{formatCurrency(computedTotal)}</span>
          </div>

          {form.category === "Dry" && (
            <label className="flex items-center gap-2 p-2.5 rounded-[8px] bg-[#fef6e4] border border-amber-200 text-xs font-bold text-amber-900 cursor-pointer">
              <input
                type="checkbox"
                checked={form.add_to_inventory}
                onChange={(e) => setForm({ ...form, add_to_inventory: e.target.checked })}
                className="accent-[#1C7D5A] w-4 h-4"
              />
              ইনভেন্টরি স্টকে স্বয়ংক্রিয়ভাবে যোগ করুন
            </label>
          )}

          <div>
            <label className="text-xs font-bold text-slate-600 mb-1 block">বাজারকারীর নাম</label>
            <input
              type="text"
              value={form.buyer_name}
              onChange={(e) => setForm({ ...form, buyer_name: e.target.value })}
              placeholder="যেমন: হাফেজ রফিক"
              className="w-full h-9 px-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px] focus:outline-none focus:border-[#1C7D5A]"
            />
          </div>

          {accounts.length > 0 && (
            <div>
              <label className="text-xs font-bold text-slate-600 mb-1 block">
                অ্যাকাউন্ট সমন্বয় (ঐচ্ছিক)
              </label>
              <select
                value={form.account_id}
                onChange={(e) => setForm({ ...form, account_id: e.target.value })}
                className="w-full h-9 px-2.5 text-xs font-semibold bg-slate-50 border border-slate-200 rounded-[8px]"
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
            className="w-full h-10 bg-[#1C7D5A] hover:bg-[#16674a] text-white font-bold text-sm rounded-[8px] shadow-xs flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
          >
            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
            ভাউচার সংরক্ষণ
          </button>
        </form>
      </div>

      {/* Right: KPI + History */}
      <div className="lg:col-span-8 space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            { label: "মোট বাজার", val: summary.total, cls: "text-slate-900" },
            { label: "কাঁচাবাজার", val: summary.fresh, cls: "text-[#16a34a]" },
            { label: "শুকনো বাজার", val: summary.dry, cls: "text-[#d97706]" },
            { label: "জ্বালানি", val: summary.fuel, cls: "text-rose-600" },
          ].map((k) => (
            <div
              key={k.label}
              className="bg-white p-4 rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]"
            >
              <p className="text-[11px] font-bold text-slate-500">{k.label}</p>
              <p className={`text-lg font-black mt-0.5 ${k.cls}`}>{formatCurrency(k.val)}</p>
            </div>
          ))}
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
          <div className="p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="relative flex-1 max-w-xs">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setPage(1);
                }}
                placeholder="পণ্য বা বাজারকারী খুঁজুন..."
                className="w-full h-10 pl-9 pr-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px] focus:outline-none focus:border-[#1C7D5A] focus:bg-white"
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
                className="h-10 px-3 text-xs font-bold text-[#123628] bg-slate-50 border border-slate-200 rounded-[8px] focus:outline-none focus:border-[#1C7D5A]"
              />
              <FilterDropdown
                activeCount={activeFilterCount}
                onReset={() => {
                  setCategoryFilter("all");
                  setPage(1);
                }}
              >
                <div>
                  <label className="text-xs font-bold text-slate-600 mb-1.5 block">ক্যাটাগরি</label>
                  <select
                    value={categoryFilter}
                    onChange={(e) => {
                      setCategoryFilter(e.target.value);
                      setPage(1);
                    }}
                    className="w-full h-9 px-3 text-sm bg-slate-50 border border-slate-200 rounded-[8px] font-semibold"
                  >
                    <option value="all">সকল ক্যাটাগরি</option>
                    <option value="Fresh">Fresh (কাঁচাবাজার)</option>
                    <option value="Dry">Dry (শুকনো বাজার)</option>
                    <option value="Fuel">Fuel (জ্বালানি)</option>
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
                  <th className="py-3.5 px-4">তারিখ</th>
                  <th className="py-3.5 px-3">পণ্য ও ক্যাটাগরি</th>
                  <th className="py-3.5 px-3 text-center">পরিমাণ</th>
                  <th className="py-3.5 px-3 text-right">দর</th>
                  <th className="py-3.5 px-3 text-right">মোট</th>
                  <th className="py-3.5 px-3">বাজারকারী</th>
                  <th className="py-3.5 px-4 text-right">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {initialLoading ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-500">
                      <Loader2 className="w-6 h-6 animate-spin mx-auto text-[#1C7D5A]" />
                    </td>
                  </tr>
                ) : bazarList.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-12 text-center text-slate-500 font-medium">
                      কোনো বাজার খরচের রেকর্ড পাওয়া যায়নি।
                    </td>
                  </tr>
                ) : (
                  bazarList.map((item) => (
                    <tr key={item._id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4 text-xs font-bold text-slate-600 whitespace-nowrap">
                        {item.date}
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-bold text-slate-800">{item.item_name}</div>
                        <span
                          className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-full ${
                            item.category === "Fresh"
                              ? "bg-emerald-50 text-emerald-700"
                              : item.category === "Dry"
                              ? "bg-amber-50 text-amber-700"
                              : "bg-rose-50 text-rose-700"
                          }`}
                        >
                          {item.category}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-center text-xs font-bold">
                        {item.quantity} {item.unit}
                      </td>
                      <td className="py-3 px-3 text-right text-xs font-semibold">
                        {formatCurrency(item.unit_price)}
                      </td>
                      <td className="py-3 px-3 text-right font-extrabold text-[#123628]">
                        {formatCurrency(item.total_cost)}
                      </td>
                      <td className="py-3 px-3 text-xs text-slate-600">{item.buyer_name || "-"}</td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDelete(item._id)}
                          className="p-1.5 text-rose-500 hover:bg-rose-50 rounded-lg cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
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
  );
};

export default BazarExpenseTab;
