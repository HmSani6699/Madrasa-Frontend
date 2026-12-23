import { useState, useEffect, useCallback } from "react";
import {
  Search,
  RefreshCw,
  Loader2,
  CheckCircle2,
  XCircle,
  Clock,
  FlaskConical,
  MessageSquare,
} from "lucide-react";
import { toast } from "react-hot-toast";
import smsService from "../../../services/smsService";
import useDebouncedValue from "../../../hooks/useDebouncedValue";
import FilterDropdown from "../../../components/FilterDropdown";
import ServerPagination from "../../../components/ServerPagination";
import { toBnNumber } from "../../../utils/admissionHelpers";

const CATEGORY_META = {
  broadcast: { label: "ব্রডকাস্ট", cls: "bg-[#e8f5f0] text-[#123628] border-[#1C7D5A]/20" },
  attendance: { label: "হাজিরা (Auto)", cls: "bg-blue-50 text-blue-700 border-blue-200/70" },
  fees: { label: "ফি আদায়", cls: "bg-amber-50 text-amber-700 border-amber-200/70" },
  admission: { label: "ভর্তি", cls: "bg-emerald-50 text-emerald-700 border-emerald-200/70" },
  general: { label: "সাধারণ", cls: "bg-slate-100 text-slate-600 border-slate-200" },
};

const DELIVERY_BADGE = {
  sent: { label: "প্রেরিত", icon: CheckCircle2, cls: "bg-emerald-50 text-emerald-700 border-emerald-200/80" },
  queued: { label: "কিউড", icon: Clock, cls: "bg-blue-50 text-blue-700 border-blue-200/80" },
  simulated: { label: "সিমুলেটেড", icon: FlaskConical, cls: "bg-amber-50 text-amber-700 border-amber-200/80" },
  failed: { label: "ব্যর্থ", icon: XCircle, cls: "bg-rose-50 text-rose-700 border-rose-200/80" },
};

const SmsLogsTab = ({ refreshSignal = 0 }) => {
  const [logs, setLogs] = useState([]);
  const [summary, setSummary] = useState({ total: 0, totalParts: 0, totalCost: 0, failedCount: 0 });
  const [loading, setLoading] = useState(true);
  const [expandedId, setExpandedId] = useState(null);

  // 100% server-side filters
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [category, setCategory] = useState("all");
  const [status, setStatus] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, category, status, dateFrom, dateTo]);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    try {
      const res = await smsService.getLogs({
        page,
        limit,
        search: debouncedSearch || undefined,
        category: category !== "all" ? category : undefined,
        status: status !== "all" ? status : undefined,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      });
      if (res?.success) {
        setLogs(res.data || []);
        if (res.pagination) setPagination(res.pagination);
        if (res.summary) setSummary(res.summary);
      }
    } catch {
      toast.error("এসএমএস লগ লোড করা যায়নি");
    } finally {
      setLoading(false);
    }
  }, [page, limit, debouncedSearch, category, status, dateFrom, dateTo, refreshSignal]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const activeFilterCount =
    (category !== "all" ? 1 : 0) + (status !== "all" ? 1 : 0) + (dateFrom ? 1 : 0) + (dateTo ? 1 : 0);

  const resetFilters = () => {
    setCategory("all");
    setStatus("all");
    setDateFrom("");
    setDateTo("");
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
      {/* Toolbar */}
      <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h2 className="text-sm font-extrabold text-[#123628]">প্রেরিত এসএমএস লগ</h2>
          <span className="px-2.5 py-0.5 rounded-full bg-[#e8f5f0] text-[#1C7D5A] text-[11px] font-extrabold">
            {toBnNumber(summary.total)} টি
          </span>
          <span className="hidden sm:inline-block text-xs font-semibold text-slate-400">
            • মোট খরচ: <strong className="text-slate-700">৳ {Number(summary.totalCost || 0).toFixed(2)}</strong>
            {" • "}মোট পার্ট: <strong className="text-slate-700">{toBnNumber(summary.totalParts)}</strong>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:flex-none">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="নম্বর, নাম বা বার্তা খুঁজুন..."
              className="h-10 w-full sm:w-64 pl-9 pr-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-medium outline-none focus:border-[#1C7D5A] focus:bg-white transition-colors"
            />
          </div>

          <FilterDropdown activeCount={activeFilterCount} onReset={resetFilters}>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 block">ক্যাটাগরি</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full h-9 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A]"
              >
                <option value="all">সকল ক্যাটাগরি</option>
                <option value="broadcast">ব্রডকাস্ট</option>
                <option value="attendance">হাজিরা (Auto)</option>
                <option value="fees">ফি আদায়</option>
                <option value="admission">ভর্তি</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 block">ডেলিভারি অবস্থা</label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full h-9 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A]"
              >
                <option value="all">সকল অবস্থা</option>
                <option value="sent">প্রেরিত</option>
                <option value="queued">কিউড</option>
                <option value="simulated">সিমুলেটেড</option>
                <option value="failed">ব্যর্থ</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-500 block">শুরুর তারিখ</label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-full h-9 px-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold outline-none focus:border-[#1C7D5A]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-500 block">শেষ তারিখ</label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="w-full h-9 px-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold outline-none focus:border-[#1C7D5A]"
                />
              </div>
            </div>
          </FilterDropdown>

          <button
            type="button"
            onClick={fetchLogs}
            className="h-10 w-10 inline-flex items-center justify-center rounded-[8px] border border-slate-200 bg-slate-50 hover:bg-white text-slate-600 hover:text-[#1C7D5A] cursor-pointer"
            aria-label="রিফ্রেশ"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-[#f8faf9] border-b border-slate-100">
            <tr className="text-[11px] font-extrabold text-slate-500 whitespace-nowrap">
              <th className="px-5 py-3.5">সময়</th>
              <th className="px-5 py-3.5">ক্যাটাগরি</th>
              <th className="px-5 py-3.5">প্রাপক ও নম্বর</th>
              <th className="px-5 py-3.5">বার্তা</th>
              <th className="px-5 py-3.5 text-center">পার্ট</th>
              <th className="px-5 py-3.5 text-right">খরচ</th>
              <th className="px-5 py-3.5 text-center">অবস্থা</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-5 py-14 text-center text-slate-400 font-semibold">
                  <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A] mx-auto mb-2" />
                  এসএমএস লগ লোড হচ্ছে...
                </td>
              </tr>
            ) : logs.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-14 text-center">
                  <MessageSquare className="w-8 h-8 text-slate-200 mx-auto mb-2" />
                  <p className="text-sm font-bold text-slate-500">কোনো এসএমএস লগ পাওয়া যায়নি</p>
                  <p className="text-xs text-slate-400 mt-0.5">ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন</p>
                </td>
              </tr>
            ) : (
              logs.map((log) => {
                const cat = CATEGORY_META[log.category] || CATEGORY_META.general;
                const badge = DELIVERY_BADGE[log.status] || DELIVERY_BADGE.sent;
                const BadgeIcon = badge.icon;
                const expanded = expandedId === log.id;
                return (
                  <tr
                    key={log.id}
                    onClick={() => setExpandedId(expanded ? null : log.id)}
                    className="hover:bg-slate-50/70 transition-colors cursor-pointer"
                  >
                    <td className="px-5 py-3.5 text-slate-500 font-medium whitespace-nowrap">
                      {log.created_at
                        ? new Date(log.created_at).toLocaleString("bn-BD", {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })
                        : "-"}
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${cat.cls}`}
                      >
                        {cat.label}
                        {log.attendance_status ? ` (${log.attendance_status})` : ""}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 whitespace-nowrap">
                      <p className="font-bold text-slate-800">
                        {log.recipient_name || "গ্রাহক"}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500">{log.recipient_phone}</p>
                    </td>
                    <td className="px-5 py-3.5 max-w-md text-slate-600 font-medium">
                      <p className={expanded ? "whitespace-normal" : "truncate max-w-xs sm:max-w-sm"}>
                        {log.message}
                      </p>
                      {log.error_message && expanded && (
                        <p className="text-[11px] text-rose-600 font-semibold mt-1">
                          ত্রুটি: {log.error_message}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-center font-bold text-slate-600 whitespace-nowrap">
                      {toBnNumber(log.sms_parts)}
                    </td>
                    <td className="px-5 py-3.5 text-right font-black text-[#123628] whitespace-nowrap">
                      ৳ {Number(log.cost || 0).toFixed(2)}
                    </td>
                    <td className="px-5 py-3.5 text-center whitespace-nowrap">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${badge.cls}`}
                      >
                        <BadgeIcon className="w-3 h-3" />
                        {badge.label}
                      </span>
                    </td>
                  </tr>
                );
              })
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
        onLimitChange={(next) => {
          setLimit(next);
          setPage(1);
        }}
        limitOptions={[15, 30, 50]}
        itemLabel="টি লগ"
      />
    </div>
  );
};

export default SmsLogsTab;
