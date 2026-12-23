import { useState, useEffect, useCallback } from "react";
import {
  Search,
  RefreshCw,
  Loader2,
  RotateCcw,
  CalendarPlus,
  CheckCircle2,
  AlertTriangle,
  Clock,
  XCircle,
  BookOpen,
} from "lucide-react";
import { toast } from "react-hot-toast";
import libraryService from "../../../services/libraryService";
import useDebouncedValue from "../../../hooks/useDebouncedValue";
import FilterDropdown from "../../../components/FilterDropdown";
import ServerPagination from "../../../components/ServerPagination";
import { toBnNumber } from "../../../utils/admissionHelpers";

const ISSUE_STATUS_META = {
  issued: { label: "ইস্যুড", icon: Clock, cls: "bg-blue-50 text-blue-700 border-blue-200/80" },
  overdue: { label: "মেয়াদোত্তীর্ণ", icon: AlertTriangle, cls: "bg-rose-50 text-rose-700 border-rose-200/80" },
  returned: { label: "ফেরতকৃত", icon: CheckCircle2, cls: "bg-emerald-50 text-emerald-700 border-emerald-200/80" },
  lost: { label: "হারানো", icon: XCircle, cls: "bg-slate-100 text-slate-600 border-slate-300" },
};

const CirculationTab = ({ refreshSignal = 0, onReturnOrRenew }) => {
  const [issues, setIssues] = useState([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [statusFilter, setStatusFilter] = useState("all");
  const [userTypeFilter, setUserTypeFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(12);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter, userTypeFilter, sortBy, dateFrom, dateTo]);

  const fetchIssues = useCallback(async () => {
    setLoading(true);
    try {
      const res = await libraryService.getIssues({
        page,
        limit,
        search: debouncedSearch || undefined,
        status: statusFilter !== "all" ? statusFilter : undefined,
        user_type: userTypeFilter !== "all" ? userTypeFilter : undefined,
        sort: sortBy,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
      });
      if (res?.success) {
        setIssues(res.data || []);
        if (res.pagination) setPagination(res.pagination);
      }
    } catch {
      toast.error("ইস্যু রেজিস্টার লোড করা যায়নি");
    } finally {
      setLoading(false);
    }
  }, [page, limit, debouncedSearch, statusFilter, userTypeFilter, sortBy, dateFrom, dateTo, refreshSignal]);

  useEffect(() => {
    fetchIssues();
  }, [fetchIssues]);

  const activeFilterCount =
    (statusFilter !== "all" ? 1 : 0) +
    (userTypeFilter !== "all" ? 1 : 0) +
    (sortBy !== "newest" ? 1 : 0) +
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0);

  const resetFilters = () => {
    setStatusFilter("all");
    setUserTypeFilter("all");
    setSortBy("newest");
    setDateFrom("");
    setDateTo("");
  };

  return (
    <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
      <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="text-sm font-extrabold text-[#123628]">ইস্যু ও ফেরত রেজিস্টার</h2>
          <span className="px-2.5 py-0.5 rounded-full bg-[#e8f5f0] text-[#1C7D5A] text-[11px] font-extrabold">
            {toBnNumber(pagination.total)} টি
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:flex-none">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="বই, ISBN বা গ্রহীতার নাম..."
              className="h-10 w-full sm:w-64 pl-9 pr-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-medium outline-none focus:border-[#1C7D5A] focus:bg-white"
            />
          </div>

          <FilterDropdown activeCount={activeFilterCount} onReset={resetFilters}>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 block">অবস্থা</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full h-9 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A]"
              >
                <option value="all">সকল অবস্থা</option>
                <option value="issued">চলমান ইস্যু</option>
                <option value="overdue">মেয়াদোত্তীর্ণ</option>
                <option value="returned">ফেরতকৃত</option>
                <option value="lost">হারানো</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 block">গ্রহীতার ধরন</label>
              <select
                value={userTypeFilter}
                onChange={(e) => setUserTypeFilter(e.target.value)}
                className="w-full h-9 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A]"
              >
                <option value="all">সকল গ্রহীতা</option>
                <option value="Student">শিক্ষার্থী</option>
                <option value="Staff">শিক্ষক / স্টাফ</option>
              </select>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-600 block">সাজানো (Sort)</label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="w-full h-9 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A]"
              >
                <option value="newest">সাম্প্রতিক ইস্যু</option>
                <option value="due_asc">ফেরতের তারিখ (আগে)</option>
                <option value="due_desc">ফেরতের তারিখ (পরে)</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-500 block">ইস্যু শুরু</label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="w-full h-9 px-2 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-semibold outline-none focus:border-[#1C7D5A]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-[11px] font-bold text-slate-500 block">ইস্যু শেষ</label>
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
            onClick={fetchIssues}
            className="h-10 w-10 inline-flex items-center justify-center rounded-[8px] border border-slate-200 bg-slate-50 hover:bg-white text-slate-600 hover:text-[#1C7D5A] cursor-pointer"
            aria-label="রিফ্রেশ"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead className="bg-[#f8faf9] border-b border-slate-100">
            <tr className="text-[11px] font-extrabold text-slate-500 whitespace-nowrap">
              <th className="px-5 py-3.5">বইয়ের তথ্য</th>
              <th className="px-5 py-3.5">গ্রহীতা</th>
              <th className="px-5 py-3.5">ইস্যু তারিখ</th>
              <th className="px-5 py-3.5">ফেরতের তারিখ</th>
              <th className="px-5 py-3.5 text-center">অবস্থা</th>
              <th className="px-5 py-3.5 text-center">পদক্ষেপ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-5 py-14 text-center text-slate-400 font-semibold">
                  <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A] mx-auto mb-2" />
                  রেজিস্টার লোড হচ্ছে...
                </td>
              </tr>
            ) : issues.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-14 text-center">
                  <BookOpen className="w-8 h-8 text-slate-200 mx-auto mb-2" />
                  <p className="text-sm font-bold text-slate-500">কোনো ইস্যু রেকর্ড পাওয়া যায়নি</p>
                </td>
              </tr>
            ) : (
              issues.map((issue) => {
                const statusKey = issue.effective_status || issue.status;
                const meta = ISSUE_STATUS_META[statusKey] || ISSUE_STATUS_META.issued;
                const StatusIcon = meta.icon;
                const isActive = issue.status === "issued";

                return (
                  <tr key={issue.id} className="hover:bg-slate-50/70 transition-colors whitespace-nowrap">
                    <td className="px-5 py-3.5">
                      <p className="font-bold text-slate-800">{issue.book_title}</p>
                      <p className="text-[11px] text-slate-400 font-medium">
                        {issue.book_author}
                        {issue.shelf_location ? ` • ${issue.shelf_location}` : ""}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="font-bold text-slate-800">{issue.borrower_name}</p>
                      <p className="text-[11px] text-slate-400 font-medium">
                        {issue.user_type === "Staff" ? "শিক্ষক/স্টাফ" : "শিক্ষার্থী"}
                        {issue.borrower_meta ? ` • ${issue.borrower_meta}` : ""}
                      </p>
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-slate-600">{issue.issue_date}</td>
                    <td className="px-5 py-3.5">
                      <p className={`font-bold ${statusKey === "overdue" ? "text-rose-600" : "text-slate-700"}`}>
                        {issue.due_date}
                      </p>
                      {issue.return_date && (
                        <p className="text-[10px] font-semibold text-emerald-600">
                          ফেরত: {issue.return_date}
                        </p>
                      )}
                      {issue.days_overdue > 0 && (
                        <p className="text-[10px] font-extrabold text-rose-600">
                          {toBnNumber(issue.days_overdue)} দিন বাকি
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${meta.cls}`}
                      >
                        <StatusIcon className="w-3 h-3" />
                        {meta.label}
                      </span>
                      {issue.fine_amount > 0 && (
                        <p className="text-[10px] font-bold text-rose-600 mt-0.5">
                          জরিমানা: ৳{issue.fine_amount}
                        </p>
                      )}
                    </td>
                    <td className="px-5 py-3.5">
                      {isActive ? (
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onReturnOrRenew?.(issue, "return")}
                            className="px-2.5 py-1.5 rounded-[8px] bg-[#e8f5f0] hover:bg-[#d8ede4] text-[#123628] text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <RotateCcw className="w-3 h-3 text-[#1C7D5A]" />
                            ফেরত
                          </button>
                          <button
                            type="button"
                            onClick={() => onReturnOrRenew?.(issue, "renew")}
                            className="px-2.5 py-1.5 rounded-[8px] bg-blue-50 hover:bg-blue-100 text-blue-700 text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer transition-colors"
                          >
                            <CalendarPlus className="w-3 h-3" />
                            মেয়াদ
                          </button>
                        </div>
                      ) : (
                        <span className="text-slate-300 font-bold text-center block">—</span>
                      )}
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
        limitOptions={[12, 24, 50]}
        itemLabel="টি রেকর্ড"
      />
    </div>
  );
};

export default CirculationTab;
