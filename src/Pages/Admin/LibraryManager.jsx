import { useState, useEffect, useCallback } from "react";
import {
  Library,
  BookOpen,
  BookMarked,
  AlertTriangle,
  Plus,
  Search,
  ArrowRightLeft,
  SquarePen,
  Trash2,
  RefreshCw,
  Loader2,
  Layers,
  MapPin,
} from "lucide-react";
import { toast } from "react-hot-toast";
import libraryService from "../../services/libraryService";
import useDebouncedValue from "../../hooks/useDebouncedValue";
import FilterDropdown from "../../components/FilterDropdown";
import ServerPagination from "../../components/ServerPagination";
import { toBnNumber } from "../../utils/admissionHelpers";
import BookFormModal from "./Library/BookFormModal";
import IssueBookModal from "./Library/IssueBookModal";
import ReturnRenewModal from "./Library/ReturnRenewModal";
import CirculationTab from "./Library/CirculationTab";

const EMPTY_STATS = {
  totalTitles: 0,
  totalCopies: 0,
  availableCopies: 0,
  outOfStockTitles: 0,
  totalCategories: 0,
  activeIssued: 0,
  overdueCount: 0,
  returnedCount: 0,
  lostCount: 0,
  todayIssued: 0,
  todayReturned: 0,
  categories: [],
};

const LibraryManager = () => {
  const [activeTab, setActiveTab] = useState("catalog"); // "catalog" | "circulation"

  // Server stats & catalog state
  const [stats, setStats] = useState(EMPTY_STATS);
  const [statsLoading, setStatsLoading] = useState(true);

  const [books, setBooks] = useState([]);
  const [booksLoading, setBooksLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Server-side filters & pagination
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [availabilityFilter, setAvailabilityFilter] = useState("all");
  const [sortBy, setSortBy] = useState("newest");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(12);
  const [pagination, setPagination] = useState({ page: 1, limit: 12, total: 0, totalPages: 1 });

  // Circulation tab refresh trigger
  const [circulationRefresh, setCirculationRefresh] = useState(0);

  // Modals
  const [formModal, setFormModal] = useState({ open: false, mode: "add", book: null });
  const [savingBook, setSavingBook] = useState(false);
  const [issueModal, setIssueModal] = useState({ open: false, book: null });
  const [returnModal, setReturnModal] = useState({ issue: null, mode: "return" });
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, categoryFilter, availabilityFilter, sortBy]);

  const loadStats = useCallback(async () => {
    setStatsLoading(true);
    try {
      const res = await libraryService.getStats();
      if (res?.success && res.data) setStats(res.data);
    } catch {
      // silent fallback
    } finally {
      setStatsLoading(false);
    }
  }, []);

  const loadBooks = useCallback(async () => {
    setBooksLoading(true);
    try {
      const res = await libraryService.getBooks({
        page,
        limit,
        search: debouncedSearch || undefined,
        category: categoryFilter !== "all" ? categoryFilter : undefined,
        availability: availabilityFilter !== "all" ? availabilityFilter : undefined,
        sort: sortBy,
      });
      if (res?.success) {
        setBooks(res.data || []);
        if (res.pagination) setPagination(res.pagination);
      }
    } catch {
      toast.error("বইয়ের তালিকা লোড করা যায়নি");
    } finally {
      setBooksLoading(false);
      setRefreshing(false);
    }
  }, [page, limit, debouncedSearch, categoryFilter, availabilityFilter, sortBy]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  useEffect(() => {
    loadBooks();
  }, [loadBooks]);

  const refreshAll = () => {
    setRefreshing(true);
    loadStats();
    loadBooks();
    setCirculationRefresh((n) => n + 1);
  };

  const handleSaveBook = async (payload) => {
    try {
      setSavingBook(true);
      if (formModal.mode === "add") {
        const res = await libraryService.createBook(payload);
        if (res?.success) toast.success(res.message || "নতুন বই যুক্ত হয়েছে");
      } else if (formModal.book) {
        const res = await libraryService.updateBook(formModal.book.id, payload);
        if (res?.success) toast.success(res.message || "বইয়ের তথ্য আপডেট হয়েছে");
      }
      setFormModal({ open: false, mode: "add", book: null });
      refreshAll();
    } catch (err) {
      toast.error(err.response?.data?.message || "বই সংরক্ষণ করা যায়নি");
    } finally {
      setSavingBook(false);
    }
  };

  const handleDeleteBook = async () => {
    if (!deleteTarget) return;
    try {
      setDeleting(true);
      const res = await libraryService.deleteBook(deleteTarget.id);
      if (res?.success) toast.success(res.message || "বই মুছে ফেলা হয়েছে");
      setDeleteTarget(null);
      refreshAll();
    } catch (err) {
      toast.error(err.response?.data?.message || "বই মুছে ফেলা যায়নি");
    } finally {
      setDeleting(false);
    }
  };

  const activeFilterCount =
    (categoryFilter !== "all" ? 1 : 0) +
    (availabilityFilter !== "all" ? 1 : 0) +
    (sortBy !== "newest" ? 1 : 0);

  const resetFilters = () => {
    setCategoryFilter("all");
    setAvailabilityFilter("all");
    setSortBy("newest");
  };

  const kpiCards = [
    {
      label: "মোট বইয়ের শিরোনাম",
      value: toBnNumber(stats.totalTitles),
      sub: `${toBnNumber(stats.totalCategories)} টি ক্যাটাগরি`,
      icon: Library,
      iconBg: "#eaf4f0",
      iconColor: "#1C7D5A",
      onClick: () => {
        setActiveTab("catalog");
        resetFilters();
      },
    },
    {
      label: "উপলব্ধ / মোট কপি",
      value: `${toBnNumber(stats.availableCopies)} / ${toBnNumber(stats.totalCopies)}`,
      sub: `স্টক শেষ: ${toBnNumber(stats.outOfStockTitles)} টি`,
      icon: BookOpen,
      iconBg: "#e7f8ef",
      iconColor: "#16a34a",
      onClick: () => {
        setActiveTab("catalog");
        setAvailabilityFilter("available");
      },
    },
    {
      label: "চলমান ইস্যু বই",
      value: toBnNumber(stats.activeIssued),
      sub: `আজ ইস্যু: ${toBnNumber(stats.todayIssued)} • ফেরত: ${toBnNumber(stats.todayReturned)}`,
      icon: BookMarked,
      iconBg: "#fef6e4",
      iconColor: "#d97706",
      onClick: () => setActiveTab("circulation"),
    },
    {
      label: "মেয়াদোত্তীর্ণ",
      value: toBnNumber(stats.overdueCount),
      sub: `মোট ফেরত: ${toBnNumber(stats.returnedCount)} • হারানো: ${toBnNumber(stats.lostCount)}`,
      icon: AlertTriangle,
      iconBg: "#feecec",
      iconColor: "#e11d48",
      onClick: () => setActiveTab("circulation"),
    },
  ];

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      {/* Hero Banner (madrasa-theme) */}
      <div className="relative rounded-2xl bg-gradient-to-br from-[#0e3f2d] via-[#176448] to-[#3a8d6b] px-6 py-7 sm:px-8 sm:py-8 shadow-[0_14px_30px_-14px_rgba(18,54,40,0.42)] overflow-hidden">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <div className="absolute -top-20 -right-14 w-64 h-64 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-24 left-1/3 w-72 h-72 rounded-full bg-[#F2B83B]/15 blur-3xl" />
        </div>

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/15 text-[11px] font-bold text-white/95 backdrop-blur-xs">
              <Library className="w-3.5 h-3.5 text-[#F2B83B]" />
              কিতাবখানা ও লাইব্রেরি ব্যবস্থাপনা
            </span>
            <h1 className="text-2xl sm:text-[32px] font-extrabold text-white tracking-tight leading-tight">
              লাইব্রেরি
            </h1>
            <p className="text-sm font-medium text-white/80 max-w-2xl">
              বইয়ের ক্যাটালগ সংরক্ষণ, শেলফ ব্যবস্থাপনা, শিক্ষার্থী ও শিক্ষকদের মাঝে ইস্যু-ফেরত এবং মেয়াদোত্তীর্ণ বইয়ের হিসাব এক জায়গায়।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={refreshAll}
              className="h-10 px-4 bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-bold rounded-[8px] backdrop-blur-xs inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
              রিফ্রেশ
            </button>
            <button
              type="button"
              onClick={() => setIssueModal({ open: true, book: null })}
              className="h-10 px-4 bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-bold rounded-[8px] backdrop-blur-xs inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <ArrowRightLeft className="w-4 h-4" />
              বই ইস্যু করুন
            </button>
            <button
              type="button"
              onClick={() => setFormModal({ open: true, mode: "add", book: null })}
              className="h-10 px-4 bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-sm font-extrabold rounded-[8px] shadow-sm inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              নতুন বই যুক্ত করুন
            </button>
          </div>
        </div>
      </div>

      {/* KPI Stat Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {kpiCards.map((card) => {
          const Icon = card.icon;
          return (
            <div
              key={card.label}
              onClick={card.onClick}
              className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] p-4 sm:p-5 flex flex-col justify-between gap-3 cursor-pointer hover:border-[#1C7D5A]/40 hover:shadow-[0_12px_26px_-14px_rgba(28,125,90,0.28)] transition-all"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs font-bold text-slate-500 leading-snug">{card.label}</p>
                <div
                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                  style={{ backgroundColor: card.iconBg, color: card.iconColor }}
                >
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div>
                <p className="text-2xl sm:text-[28px] font-black text-slate-900 tracking-tight leading-none">
                  {statsLoading ? "—" : card.value}
                </p>
                <p className="text-[11px] font-semibold text-slate-400 mt-1.5">{card.sub}</p>
              </div>
            </div>
          );
        })}
      </div>

      {/* Segmented Tabs */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="inline-flex p-1 rounded-full bg-[#f1f4f2] border border-slate-200/70">
          <button
            type="button"
            onClick={() => setActiveTab("catalog")}
            className={`px-4 py-2 rounded-full text-xs sm:text-sm font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === "catalog"
                ? "bg-white text-[#123628] shadow-xs"
                : "text-slate-600 hover:text-[#123628]"
            }`}
          >
            <BookOpen className={`w-3.5 h-3.5 ${activeTab === "catalog" ? "text-[#1C7D5A]" : ""}`} />
            বইয়ের তালিকা
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("circulation")}
            className={`px-4 py-2 rounded-full text-xs sm:text-sm font-extrabold flex items-center gap-1.5 transition-all cursor-pointer ${
              activeTab === "circulation"
                ? "bg-white text-[#123628] shadow-xs"
                : "text-slate-600 hover:text-[#123628]"
            }`}
          >
            <ArrowRightLeft className={`w-3.5 h-3.5 ${activeTab === "circulation" ? "text-[#1C7D5A]" : ""}`} />
            ইস্যু ও ফেরত রেজিস্টার
            {stats.overdueCount > 0 && (
              <span className="ml-0.5 px-1.5 py-0.5 rounded-full text-[10px] font-black bg-rose-500 text-white leading-none">
                {toBnNumber(stats.overdueCount)}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* TAB 1: BOOK CATALOG */}
      {activeTab === "catalog" && (
        <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
          <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-extrabold text-[#123628]">বইয়ের ক্যাটালগ</h2>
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
                  placeholder="নাম, লেখক, ISBN বা শেলফ..."
                  className="h-10 w-full sm:w-64 pl-9 pr-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-medium outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
              </div>

              <FilterDropdown activeCount={activeFilterCount} onReset={resetFilters}>
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 block">ক্যাটাগরি</label>
                  <select
                    value={categoryFilter}
                    onChange={(e) => setCategoryFilter(e.target.value)}
                    className="w-full h-9 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A]"
                  >
                    <option value="all">সকল ক্যাটাগরি</option>
                    {(stats.categories || []).map((cat) => (
                      <option key={cat.name} value={cat.name}>
                        {cat.name} ({toBnNumber(cat.count)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 block">প্রাপ্যতা</label>
                  <select
                    value={availabilityFilter}
                    onChange={(e) => setAvailabilityFilter(e.target.value)}
                    className="w-full h-9 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A]"
                  >
                    <option value="all">সব বই</option>
                    <option value="available">উপলব্ধ আছে</option>
                    <option value="issued">ইস্যুড কপি আছে</option>
                    <option value="out_of_stock">স্টক শেষ</option>
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-600 block">সাজানো (Sort)</label>
                  <select
                    value={sortBy}
                    onChange={(e) => setSortBy(e.target.value)}
                    className="w-full h-9 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A]"
                  >
                    <option value="newest">সর্বশেষ যুক্ত</option>
                    <option value="title_asc">নাম (ক → হ / A–Z)</option>
                    <option value="title_desc">নাম (হ → ক / Z–A)</option>
                    <option value="qty_desc">মোট কপি (বেশি → কম)</option>
                    <option value="avail_asc">কম উপলব্ধ কপি</option>
                  </select>
                </div>
              </FilterDropdown>

              <button
                type="button"
                onClick={refreshAll}
                className="h-10 w-10 inline-flex items-center justify-center rounded-[8px] border border-slate-200 bg-slate-50 hover:bg-white text-slate-600 hover:text-[#1C7D5A] cursor-pointer"
                aria-label="রিফ্রেশ"
              >
                <RefreshCw className={`w-4 h-4 ${booksLoading ? "animate-spin" : ""}`} />
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead className="bg-[#f8faf9] border-b border-slate-100">
                <tr className="text-[11px] font-extrabold text-slate-500 whitespace-nowrap">
                  <th className="px-5 py-3.5 w-12">ক্রম</th>
                  <th className="px-5 py-3.5">বইয়ের নাম ও লেখক</th>
                  <th className="px-5 py-3.5">ক্যাটাগরি</th>
                  <th className="px-5 py-3.5">ISBN / শেলফ</th>
                  <th className="px-5 py-3.5 text-center">মোট / উপলব্ধ</th>
                  <th className="px-5 py-3.5 text-center">অবস্থা</th>
                  <th className="px-5 py-3.5 text-center">পদক্ষেপ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {booksLoading ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-14 text-center text-slate-400 font-semibold">
                      <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A] mx-auto mb-2" />
                      বইয়ের তালিকা লোড হচ্ছে...
                    </td>
                  </tr>
                ) : books.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-5 py-14 text-center">
                      <Library className="w-8 h-8 text-slate-200 mx-auto mb-2" />
                      <p className="text-sm font-bold text-slate-500">কোনো বই পাওয়া যায়নি</p>
                      <p className="text-xs text-slate-400 mt-0.5">
                        নতুন বই যুক্ত করতে উপরের &ldquo;নতুন বই যুক্ত করুন&rdquo; বাটনে ক্লিক করুন
                      </p>
                    </td>
                  </tr>
                ) : (
                  books.map((book, idx) => {
                    const isAvailable = book.available_quantity > 0;
                    const serial = (pagination.page - 1) * pagination.limit + idx + 1;
                    return (
                      <tr key={book.id} className="hover:bg-slate-50/70 transition-colors whitespace-nowrap">
                        <td className="px-5 py-3.5 font-bold text-slate-400">{toBnNumber(serial)}</td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center shrink-0">
                              <BookOpen className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => setFormModal({ open: true, mode: "edit", book })}
                                className="text-sm font-bold text-slate-800 hover:text-[#1C7D5A] transition-colors cursor-pointer text-left truncate max-w-xs block"
                              >
                                {book.title}
                              </button>
                              <p className="text-[11px] font-medium text-slate-400 truncate max-w-xs">
                                {book.author}
                                {book.publisher ? ` • ${book.publisher}` : ""}
                              </p>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-3.5">
                          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#f4f8f6] text-[#123628] text-[11px] font-bold">
                            <Layers className="w-3 h-3 text-[#1C7D5A]" />
                            {book.category}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <p className="font-mono text-[11px] font-semibold text-slate-600">
                            {book.isbn || "—"}
                          </p>
                          {book.shelf_location && (
                            <p className="text-[11px] font-medium text-slate-400 inline-flex items-center gap-1 mt-0.5">
                              <MapPin className="w-3 h-3" />
                              {book.shelf_location}
                            </p>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-center">
                          <p className="font-black text-slate-800">
                            <span className={isAvailable ? "text-emerald-700" : "text-rose-600"}>
                              {toBnNumber(book.available_quantity)}
                            </span>
                            <span className="text-slate-300 mx-1">/</span>
                            <span>{toBnNumber(book.quantity)}</span>
                          </p>
                          {book.issued_count > 0 && (
                            <p className="text-[10px] font-bold text-amber-600">
                              ইস্যু: {toBnNumber(book.issued_count)}
                              {book.overdue_count > 0 ? ` (বকেয়া: ${toBnNumber(book.overdue_count)})` : ""}
                            </p>
                          )}
                        </td>
                        <td className="px-5 py-3.5 text-center">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${
                              isAvailable
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200/80"
                                : "bg-rose-50 text-rose-700 border-rose-200/80"
                            }`}
                          >
                            <span
                              className={`w-1.5 h-1.5 rounded-full ${
                                isAvailable ? "bg-emerald-500" : "bg-rose-500"
                              }`}
                            />
                            {isAvailable ? "উপলব্ধ" : "স্টক শেষ"}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              disabled={!isAvailable}
                              onClick={() => setIssueModal({ open: true, book })}
                              title="বই ইস্যু করুন"
                              className="px-2.5 py-1.5 rounded-[8px] bg-[#e8f5f0] hover:bg-[#d8ede4] text-[#123628] text-[11px] font-extrabold inline-flex items-center gap-1 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer transition-colors"
                            >
                              <ArrowRightLeft className="w-3 h-3 text-[#1C7D5A]" />
                              ইস্যু
                            </button>
                            <button
                              type="button"
                              onClick={() => setFormModal({ open: true, mode: "edit", book })}
                              title="সম্পাদনা"
                              className="p-1.5 rounded-[8px] hover:bg-emerald-50 text-[#1C7D5A] cursor-pointer transition-colors"
                            >
                              <SquarePen className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(book)}
                              title="মুছে ফেলুন"
                              className="p-1.5 rounded-[8px] hover:bg-rose-50 text-rose-500 cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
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
            itemLabel="টি বই"
          />
        </div>
      )}

      {/* TAB 2: CIRCULATION REGISTER */}
      {activeTab === "circulation" && (
        <CirculationTab
          refreshSignal={circulationRefresh}
          onReturnOrRenew={(issue, mode) => setReturnModal({ issue, mode })}
        />
      )}

      {/* Modals */}
      <BookFormModal
        isOpen={formModal.open}
        mode={formModal.mode}
        book={formModal.book}
        categories={stats.categories || []}
        saving={savingBook}
        onClose={() => setFormModal({ open: false, mode: "add", book: null })}
        onSave={handleSaveBook}
      />

      <IssueBookModal
        isOpen={issueModal.open}
        initialBook={issueModal.book}
        onClose={() => setIssueModal({ open: false, book: null })}
        onIssued={refreshAll}
      />

      <ReturnRenewModal
        issue={returnModal.issue}
        mode={returnModal.mode}
        onClose={() => setReturnModal({ issue: null, mode: "return" })}
        onDone={refreshAll}
      />

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[100] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-sm shadow-2xl p-6 text-center space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="w-14 h-14 bg-rose-50 text-rose-500 rounded-full flex items-center justify-center mx-auto">
              <Trash2 className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-extrabold text-slate-900">বই মুছে ফেলবেন?</h3>
              <p className="text-xs font-medium text-slate-500">
                <strong className="text-slate-800">{deleteTarget.title}</strong> ক্যাটালগ থেকে স্থায়ীভাবে মুছে যাবে।
              </p>
            </div>
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="flex-1 h-10 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold rounded-[8px] cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDeleteBook}
                className="flex-1 h-10 bg-rose-600 hover:bg-rose-700 text-white text-sm font-extrabold rounded-[8px] inline-flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
                মুছে ফেলুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default LibraryManager;
