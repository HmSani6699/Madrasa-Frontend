import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  SlidersHorizontal,
  Users,
  UserCheck,
  UserPlus,
  Contact,
  ShieldCheck,
  MoreHorizontal,
  Eye,
  Pencil,
  Trash2,
  X,
  RotateCcw,
  Loader2,
  Phone,
  Mail,
  MapPin,
  Briefcase,
  Upload,
  ImagePlus,
  AlertTriangle,
  Check,
  GraduationCap,
} from "lucide-react";
import { toast } from "react-hot-toast";
import axiosInstance from "../../api/axiosInstance";
import { useAuth } from "../../context/AuthContext";
import ExportMenu from "../../components/ExportMenu";
import ServerPagination from "../../components/ServerPagination";
import {
  toBnNumber,
  getStudentInitials,
  getAvatarTone,
  compressImageFile,
  downloadBackendCsv,
  downloadBackendExcel,
  downloadBackendPdf,
  useDebouncedValue,
} from "../../utils/admissionHelpers";

const FILTER_LABELS = {
  all: "সকল অভিভাবক",
  with_children: "সন্তান যুক্ত",
  multi_children: "একাধিক সন্তান",
  with_account: "পোর্টাল অ্যাকাউন্ট",
};

const ParentList = () => {
  const navigate = useNavigate();
  const { currentMadrasa } = useAuth();

  // Search & server-side filters
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 350);
  const [filterMode, setFilterMode] = useState("all");
  const [draftFilterMode, setDraftFilterMode] = useState("all");
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  // Server-side pagination state
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [parents, setParents] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [stats, setStats] = useState({
    total: 0,
    withChildren: 0,
    multiChildren: 0,
    withAccount: 0,
  });
  const [loading, setLoading] = useState(true);

  // Selection, menus & modals
  const [selectedIds, setSelectedIds] = useState([]);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [showAddModal, setShowAddModal] = useState(false);
  const [editParent, setEditParent] = useState(null);
  const [viewParent, setViewParent] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);

  const reqSeqRef = useRef(0);

  // Close row dropdown menu when clicking outside
  useEffect(() => {
    const closeMenu = () => setOpenMenuId(null);
    window.addEventListener("click", closeMenu);
    return () => window.removeEventListener("click", closeMenu);
  }, []);

  // Fetch paginated parents & aggregate stats from backend
  const fetchParents = useCallback(async () => {
    const seq = ++reqSeqRef.current;
    setLoading(true);
    try {
      const params = {
        page,
        limit,
        ...(filterMode !== "all" ? { filter: filterMode } : {}),
        ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
      };
      const res = await axiosInstance.get("/v1/parents", { params });
      if (seq !== reqSeqRef.current) return;
      if (res.data?.success) {
        setParents(res.data.data || []);
        setTotal(Number(res.data.total || 0));
        setTotalPages(Math.max(1, Number(res.data.totalPages || 1)));
        if (res.data.stats) setStats(res.data.stats);
      }
    } catch (err) {
      if (seq !== reqSeqRef.current) return;
      console.error("Failed to fetch parents:", err);
      toast.error("অভিভাবকের তালিকা লোড করা যায়নি");
    } finally {
      if (seq === reqSeqRef.current) setLoading(false);
    }
  }, [page, limit, filterMode, debouncedSearch]);

  useEffect(() => {
    fetchParents();
  }, [fetchParents]);

  // Reset to page 1 on search/filter changes
  useEffect(() => {
    setPage(1);
    setSelectedIds([]);
  }, [debouncedSearch, filterMode]);

  const activeFilterCount = filterMode !== "all" ? 1 : 0;

  const handleStatClick = (key) => {
    setFilterMode((prev) => (prev === key && key !== "all" ? "all" : key));
  };

  const resetFilters = () => {
    setFilterMode("all");
    setDraftFilterMode("all");
    setSearchInput("");
    setPage(1);
    setSelectedIds([]);
  };

  const getExportParams = () => ({
    ...(filterMode !== "all" ? { filter: filterMode } : {}),
    ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
    ...(selectedIds.length > 0 ? { ids: selectedIds.join(",") } : {}),
  });

  const handleExportCSV = async () => {
    setExporting(true);
    try {
      await downloadBackendCsv("/v1/parents/export", getExportParams(), "parents-list");
      toast.success("CSV ডাউনলোড সম্পন্ন হয়েছে");
    } catch (err) {
      toast.error(err.message || "CSV ডাউনলোড ব্যর্থ হয়েছে");
    } finally {
      setExporting(false);
    }
  };

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      const result = await downloadBackendExcel(
        "/v1/parents/export",
        getExportParams(),
        "Parents",
        "parents-list"
      );
      toast.success(`Excel ডাউনলোড সম্পন্ন (${toBnNumber(result.total)} জন)`);
    } catch (err) {
      toast.error(err.message || "Excel ডাউনলোড ব্যর্থ হয়েছে");
    } finally {
      setExporting(false);
    }
  };

  const handleExportPDF = async () => {
    setExporting(true);
    try {
      await downloadBackendPdf("/v1/parents/export", getExportParams(), {
        title: "অভিভাবকের তালিকা (Guardian Directory)",
        subtitle:
          selectedIds.length > 0
            ? `নির্বাচিত অভিভাবক: ${toBnNumber(selectedIds.length)} জন`
            : `ফিল্টার: ${FILTER_LABELS[filterMode] || "সকল অভিভাবক"}`,
        madrasa: currentMadrasa,
        summaryItems: [
          { label: "মোট অভিভাবক", value: toBnNumber(stats.total) },
          { label: "সন্তান যুক্ত", value: toBnNumber(stats.withChildren) },
          { label: "একাধিক সন্তান", value: toBnNumber(stats.multiChildren) },
          { label: "পোর্টাল অ্যাকাউন্ট", value: toBnNumber(stats.withAccount) },
        ],
      });
    } catch (err) {
      toast.error(err.message || "PDF তৈরি করা যায়নি");
    } finally {
      setExporting(false);
    }
  };

  // Create / Update / Delete handlers
  const handleSaveNew = async (formData) => {
    setActionBusy(true);
    try {
      const payload = {
        ...formData,
        address: formData.address || formData.presentAddress || formData.permanentAddress || "",
      };
      const res = await axiosInstance.post("/v1/parents", payload);
      if (res.data?.success) {
        setShowAddModal(false);
        toast.success("নতুন অভিভাবক সফলভাবে যুক্ত হয়েছে!");
        fetchParents();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "অভিভাবক যুক্ত করা যায়নি");
    } finally {
      setActionBusy(false);
    }
  };

  const handleUpdate = async (formData) => {
    const pid = formData.id || formData._id;
    setActionBusy(true);
    try {
      const payload = {
        ...formData,
        address: formData.address || formData.presentAddress || formData.permanentAddress || "",
      };
      const res = await axiosInstance.put(`/v1/parents/${pid}`, payload);
      if (res.data?.success) {
        setEditParent(null);
        toast.success("অভিভাবকের তথ্য আপডেট হয়েছে!");
        fetchParents();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "তথ্য আপডেট করা যায়নি");
    } finally {
      setActionBusy(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const pid = deleteTarget.id || deleteTarget._id;
    setActionBusy(true);
    try {
      const res = await axiosInstance.delete(`/v1/parents/${pid}`);
      if (res.data?.success) {
        setDeleteTarget(null);
        setSelectedIds((prev) => prev.filter((id) => id !== pid));
        toast.success("অভিভাবকের রেকর্ড মুছে ফেলা হয়েছে");
        fetchParents();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "রেকর্ড মুছা যায়নি");
    } finally {
      setActionBusy(false);
    }
  };

  // Selection helpers
  const pageIds = parents.map((p) => p.id || p._id);
  const allOnPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));

  const toggleSelectAll = () => {
    if (allOnPageSelected) {
      setSelectedIds((prev) => prev.filter((id) => !pageIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const toggleSelectOne = (pid) => {
    setSelectedIds((prev) =>
      prev.includes(pid) ? prev.filter((id) => id !== pid) : [...prev, pid]
    );
  };

  const statCards = [
    {
      key: "all",
      label: "মোট অভিভাবক",
      value: stats.total,
      icon: Users,
      topBorder: "border-t-[#123628]",
      iconBg: "bg-[#e7f3ee]",
      iconColor: "text-[#123628]",
      activeRing: filterMode === "all",
    },
    {
      key: "with_children",
      label: "সন্তান যুক্ত",
      value: stats.withChildren,
      icon: UserCheck,
      topBorder: "border-t-[#1C7D5A]",
      iconBg: "bg-[#e7f8ef]",
      iconColor: "text-[#1C7D5A]",
      activeRing: filterMode === "with_children",
    },
    {
      key: "multi_children",
      label: "একাধিক সন্তান",
      value: stats.multiChildren,
      icon: GraduationCap,
      topBorder: "border-t-[#EAB33C]",
      iconBg: "bg-[#fef7e6]",
      iconColor: "text-[#1e293b]",
      activeRing: filterMode === "multi_children",
    },
    {
      key: "with_account",
      label: "পোর্টাল অ্যাকাউন্ট",
      value: stats.withAccount,
      icon: ShieldCheck,
      topBorder: "border-t-[#F59E0B]",
      iconBg: "bg-[#fff6e0]",
      iconColor: "text-[#d97706]",
      activeRing: filterMode === "with_account",
    },
  ];

  return (
    <div className="space-y-5 animate-in fade-in duration-300 pb-6">
      {/* Hero Banner */}
      <section className="relative overflow-hidden rounded-[8px] bg-gradient-to-br from-[#0f3829] via-[#175c43] to-[#1C7D5A] px-6 py-7 sm:px-8 sm:py-8 shadow-[0_14px_30px_-14px_rgba(18,54,40,0.45)]">
        <div className="pointer-events-none absolute -top-20 -right-12 h-64 w-64 rounded-full bg-white/8 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-[#EAB33C]/15 blur-3xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/15 text-[11px] font-bold text-white/90 backdrop-blur-xs">
              <Contact className="w-3.5 h-3.5 text-[#EAB33C]" />
              অভিভাবক মডিউল
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              অভিভাবক ব্যবস্থাপনা
            </h1>
            <p className="text-xs sm:text-sm text-emerald-50/85 max-w-xl leading-relaxed">
              পরিবারের তথ্য, সংযুক্ত শিক্ষার্থী, NID ডকুমেন্ট ও পোর্টাল অ্যাকাউন্ট — সবকিছু এক জায়গায়, নিরাপদ ও দ্রুত।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => navigate("/admin/admission/create")}
              className="px-5 py-2.5 rounded-lg bg-white text-[#123628] hover:bg-emerald-50 text-sm font-extrabold shadow-xs transition-all inline-flex items-center gap-2 cursor-pointer"
            >
              <GraduationCap className="w-4 h-4 text-[#1C7D5A]" />
              নতুন ভর্তি
            </button>
            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="px-5 py-2.5 rounded-lg bg-[#EAB33C] hover:bg-[#dca229] text-white text-sm font-extrabold transition-all inline-flex items-center gap-2 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              নতুন অভিভাবক
            </button>
          </div>
        </div>
      </section>

      {/* 4 KPI Summary Cards */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => handleStatClick(card.key)}
              className={`text-left bg-white rounded-xl border border-slate-100 border-t-[3px] ${card.topBorder} px-5 py-4 shadow-[0_6px_18px_-10px_rgba(15,23,42,0.12)] hover:shadow-md transition-all cursor-pointer ${
                card.activeRing && card.key !== "all" ? "ring-2 ring-[#1C7D5A]/30" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-slate-500">{card.label}</p>
                  <p className="text-2xl sm:text-3xl font-black text-[#0f172a] mt-2 leading-none">
                    {toBnNumber(card.value)}
                  </p>
                </div>
                <div className={`w-9 h-9 rounded-lg ${card.iconBg} flex items-center justify-center shrink-0`}>
                  <Icon className={`w-4.5 h-4.5 ${card.iconColor}`} />
                </div>
              </div>
            </button>
          );
        })}
      </section>

      {/* Search + Export + Filter Toolbar */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-sm">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="অভিভাবকের নাম বা মোবাইল নম্বর লিখুন..."
            className="w-full pl-10 pr-8 py-2.5 bg-white border border-slate-200 rounded-full text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15 transition-all"
          />
          {searchInput && (
            <button
              type="button"
              onClick={() => setSearchInput("")}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2.5 self-end sm:self-auto">
          <ExportMenu
            label="ডাউনলোড"
            pdfLabel="PDF ডাউনলোড"
            excelLabel="Excel ডাউনলোড"
            csvLabel="CSV ডাউনলোড"
            preparingLabel="তৈরি হচ্ছে..."
            disabled={loading || exporting}
            pdfLoading={exporting}
            onExportPDF={handleExportPDF}
            onExportExcel={handleExportExcel}
            onExportCSV={handleExportCSV}
          />
          <button
            type="button"
            onClick={() => {
              setDraftFilterMode(filterMode);
              setIsFilterOpen(true);
            }}
            className="px-5 py-2.5 rounded-lg bg-[#1C7D5A] hover:bg-[#166649] text-white text-sm font-bold inline-flex items-center gap-2 shadow-xs transition-all cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
            <span>ফিল্টার</span>
            {activeFilterCount > 0 && (
              <span className="ml-0.5 px-1.5 py-0.5 text-[10px] font-black rounded-full bg-[#EAB33C] text-[#123628]">
                {toBnNumber(activeFilterCount)}
              </span>
            )}
          </button>
        </div>
      </section>

      {/* Active filter pills */}
      {activeFilterCount > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-slate-500">সক্রিয় ফিল্টার:</span>
          <span className="px-2.5 py-1 rounded-full bg-[#e8f5f0] text-[#123628] font-bold">
            ধরন: {FILTER_LABELS[filterMode] || filterMode}
          </span>
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1 text-rose-600 hover:text-rose-700 font-bold cursor-pointer ml-1"
          >
            <RotateCcw className="w-3 h-3" /> সব রিসেট
          </button>
        </div>
      )}

      {/* Bulk selection strip */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#e8f5f0] border border-[#1C7D5A]/25">
          <span className="text-xs sm:text-sm font-bold text-[#123628]">
            {toBnNumber(selectedIds.length)} জন অভিভাবক নির্বাচিত হয়েছে
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportPDF}
              className="px-3 py-1.5 rounded-lg bg-white border border-[#1C7D5A]/30 text-[#123628] text-xs font-bold hover:bg-emerald-50 cursor-pointer"
            >
              PDF ডাউনলোড
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
            >
              CSV ডাউনলোড
            </button>
            <button
              type="button"
              onClick={() => setSelectedIds([])}
              className="px-2.5 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
            >
              বাতিল
            </button>
          </div>
        </div>
      )}

      {/* Main Paginated Parents Table */}
      <section className="bg-white rounded-[8px] border border-slate-100 shadow-[0_8px_24px_-14px_rgba(15,23,42,0.12)] overflow-visible">
        <div className="overflow-x-auto rounded-t-[8px]">
          <table className="w-full min-w-[820px]">
            <thead>
              <tr className="bg-[#f4f7f5] border-b border-slate-100 text-[#475569] text-xs font-extrabold">
                <th className="w-12 px-4 py-3.5 text-center">
                  <input
                    type="checkbox"
                    checked={allOnPageSelected}
                    onChange={toggleSelectAll}
                    aria-label="Select all on page"
                    className="w-4 h-4 rounded-full accent-[#1C7D5A] border-slate-300 cursor-pointer"
                  />
                </th>
                <th className="px-4 py-3.5 text-left">অভিভাবক (পিতা)</th>
                <th className="px-4 py-3.5 text-left">মাতার নাম</th>
                <th className="px-4 py-3.5 text-left">মোবাইল</th>
                <th className="px-4 py-3.5 text-center">সন্তান</th>
                <th className="px-4 py-3.5 text-left">ঠিকানা</th>
                <th className="px-4 py-3.5 text-center">পোর্টাল</th>
                <th className="w-20 px-4 py-3.5 text-center">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={`skeleton-${idx}`} className="animate-pulse">
                    <td className="px-4 py-4 text-center">
                      <div className="w-4 h-4 rounded-full bg-slate-200 mx-auto" />
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-slate-200 shrink-0" />
                        <div className="space-y-1.5">
                          <div className="h-3.5 w-32 bg-slate-200 rounded" />
                          <div className="h-2.5 w-20 bg-slate-100 rounded" />
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4"><div className="h-3 w-24 bg-slate-200 rounded" /></td>
                    <td className="px-4 py-4"><div className="h-3 w-28 bg-slate-200 rounded" /></td>
                    <td className="px-4 py-4"><div className="h-6 w-12 bg-slate-200 rounded-md mx-auto" /></td>
                    <td className="px-4 py-4"><div className="h-3 w-36 bg-slate-200 rounded" /></td>
                    <td className="px-4 py-4"><div className="h-6 w-16 bg-slate-200 rounded-full mx-auto" /></td>
                    <td className="px-4 py-4"><div className="h-6 w-6 bg-slate-100 rounded-full mx-auto" /></td>
                  </tr>
                ))
              ) : parents.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center">
                    <div className="w-14 h-14 mx-auto rounded-full bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center mb-3">
                      <Users className="w-7 h-7" />
                    </div>
                    <p className="text-sm font-bold text-slate-700">কোনো অভিভাবক পাওয়া যায়নি</p>
                    <p className="text-xs text-slate-400 mt-1">
                      ফিল্টার পরিবর্তন করুন অথবা নতুন অভিভাবক যুক্ত করুন।
                    </p>
                  </td>
                </tr>
              ) : (
                parents.map((parent, idx) => {
                  const pid = parent.id || parent._id;
                  const displayName = parent.fatherName || parent.motherName || "—";
                  const occupation = parent.fatherOccupation || parent.motherOccupation || "তথ্য নেই";
                  const address = parent.presentAddress || parent.address || "—";
                  const hasAccount = Boolean(parent.userId);
                  const openUp = parents.length >= 4 && idx >= parents.length - 2;
                  const isChecked = selectedIds.includes(pid);

                  return (
                    <tr
                      key={pid}
                      className={`hover:bg-[#f7faf8] transition-colors ${isChecked ? "bg-[#f0f9f5]" : ""}`}
                    >
                      <td className="px-4 py-3.5 text-center">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() => toggleSelectOne(pid)}
                          aria-label={`Select ${displayName}`}
                          className="w-4 h-4 rounded-full accent-[#1C7D5A] border-slate-300 cursor-pointer"
                        />
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 shadow-xs ${getAvatarTone(pid)}`}
                          >
                            {getStudentInitials(displayName)}
                          </div>
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => setViewParent(parent)}
                              className="text-sm font-bold text-slate-800 hover:text-[#1C7D5A] transition-colors text-left cursor-pointer truncate block max-w-[200px]"
                            >
                              {displayName}
                            </button>
                            <p className="text-[11px] font-semibold text-slate-400 truncate max-w-[200px]">
                              {occupation}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap text-sm font-semibold text-slate-700">
                        {parent.motherName || "—"}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <p className="text-xs sm:text-sm font-semibold text-slate-700 font-outfit">
                          {parent.contact || "—"}
                        </p>
                        {parent.motherContact && (
                          <p className="text-[11px] font-medium text-slate-400 font-outfit">
                            মাতা: {parent.motherContact}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap text-center">
                        <button
                          type="button"
                          onClick={() => setViewParent(parent)}
                          className="inline-flex items-center justify-center min-w-[44px] px-2.5 py-1 rounded-md bg-[#e8f5f0] text-[#123628] text-xs font-extrabold hover:bg-[#d5eee3] transition-colors cursor-pointer"
                          title="সংযুক্ত শিক্ষার্থী দেখুন"
                        >
                          {toBnNumber(parent.childrenCount || 0)} জন
                        </button>
                      </td>

                      <td className="px-4 py-3.5 text-xs sm:text-sm font-medium text-slate-600 max-w-[220px] truncate" title={address}>
                        {address}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap text-center">
                        <span
                          className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-extrabold ${
                            hasAccount
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200/70"
                              : "bg-slate-100 text-slate-500 border border-slate-200/70"
                          }`}
                        >
                          {hasAccount ? "সক্রিয়" : "নেই"}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap text-center relative">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMenuId(openMenuId === pid ? null : pid);
                          }}
                          aria-label="Actions"
                          className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-[#123628] hover:bg-slate-100 transition-colors cursor-pointer"
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>

                        {openMenuId === pid && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className={`absolute right-4 ${
                              openUp ? "bottom-12" : "top-12"
                            } z-50 w-44 rounded-xl bg-white border border-slate-100 shadow-[0_14px_34px_-10px_rgba(15,23,42,0.22)] py-1.5 text-left animate-in fade-in zoom-in-95 duration-150`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setViewParent(parent);
                              }}
                              className="w-full px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-[#f4f7f5] flex items-center gap-2.5 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5 text-slate-500" />
                              বিস্তারিত ও সন্তান
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setEditParent(parent);
                              }}
                              className="w-full px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-[#f4f7f5] flex items-center gap-2.5 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5 text-slate-500" />
                              এডিট
                            </button>

                            <div className="my-1 border-t border-slate-100" />

                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setDeleteTarget(parent);
                              }}
                              className="w-full px-3.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5 text-rose-500" />
                              মুছুন
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Server-Side Pagination Bar */}
        <ServerPagination
          page={page}
          limit={limit}
          total={total}
          totalPages={totalPages}
          onPageChange={setPage}
          onLimitChange={(nextLimit) => {
            setLimit(nextLimit);
            setPage(1);
          }}
          itemLabel="জন অভিভাবক"
        />
      </section>

      {/* Filter Modal */}
      {isFilterOpen && (
        <div
          className="fixed inset-0 z-[120] bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setIsFilterOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-100 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
          >
            <div className="px-5 py-4 bg-[#f4f7f5] border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-[#1C7D5A]" />
                <h2 className="text-base font-extrabold text-[#123628]">অভিভাবক ফিল্টার</h2>
              </div>
              <button
                type="button"
                onClick={() => setIsFilterOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <label className="block text-xs font-bold text-slate-600 mb-1.5">
                তালিকার ধরন নির্বাচন করুন
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {Object.entries(FILTER_LABELS).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setDraftFilterMode(key)}
                    className={`px-3.5 py-2.5 rounded-xl border text-xs font-extrabold transition-all cursor-pointer text-left ${
                      draftFilterMode === key
                        ? "bg-[#e8f5f0] border-[#1C7D5A] text-[#123628]"
                        : "bg-white border-slate-200 text-slate-600 hover:border-[#1C7D5A]/40"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setDraftFilterMode("all");
                  setFilterMode("all");
                  setIsFilterOpen(false);
                }}
                className="px-4 py-2 text-xs font-bold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                রিসেট
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsFilterOpen(false)}
                  className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-700 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFilterMode(draftFilterMode);
                    setIsFilterOpen(false);
                  }}
                  className="px-5 py-2 rounded-lg bg-[#1C7D5A] hover:bg-[#166649] text-white text-xs font-extrabold cursor-pointer"
                >
                  প্রয়োগ করুন
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add Parent Modal */}
      {showAddModal && (
        <ParentFormModal
          title="নতুন অভিভাবক যুক্ত করুন"
          saving={actionBusy}
          onClose={() => setShowAddModal(false)}
          onSave={handleSaveNew}
        />
      )}

      {/* Edit Parent Modal */}
      {editParent && (
        <ParentFormModal
          key={editParent.id || editParent._id}
          title="অভিভাবকের তথ্য সম্পাদনা"
          parent={editParent}
          saving={actionBusy}
          onClose={() => setEditParent(null)}
          onSave={handleUpdate}
        />
      )}

      {/* View Parent + Linked Students Modal */}
      {viewParent && (
        <ParentViewModal
          key={viewParent.id || viewParent._id}
          parent={viewParent}
          onClose={() => setViewParent(null)}
          onOpenStudent={(sid) => {
            setViewParent(null);
            navigate(`/admin/student/profile/${sid}`);
          }}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div
          className="fixed inset-0 z-[130] bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => !actionBusy && setDeleteTarget(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-2xl shadow-2xl p-6 text-center space-y-4 animate-in zoom-in-95 duration-150"
          >
            <div className="w-12 h-12 mx-auto rounded-full bg-rose-100 text-rose-600 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-extrabold text-slate-900">অভিভাবকের রেকর্ড মুছুন</h3>
              <p className="text-sm text-slate-500 mt-1">
                আপনি কি নিশ্চিতভাবে <strong>{deleteTarget.fatherName || deleteTarget.motherName}</strong>-এর রেকর্ড মুছে ফেলতে চান?
              </p>
            </div>
            <div className="flex justify-center gap-3 pt-2">
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => setDeleteTarget(null)}
                className="px-5 py-2 rounded-lg border border-slate-200 text-sm font-bold text-slate-700 cursor-pointer disabled:opacity-50"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={handleConfirmDelete}
                className="px-5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
              >
                {actionBusy && <Loader2 className="w-4 h-4 animate-spin" />}
                মুছে ফেলুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

const ParentFormModal = ({ parent = null, onClose, onSave, title, saving }) => {
  const [formData, setFormData] = useState({
    id: parent?.id || parent?._id || null,
    fatherName: parent?.fatherName || "",
    motherName: parent?.motherName || "",
    fatherOccupation: parent?.fatherOccupation || "",
    motherOccupation: parent?.motherOccupation || "",
    contact: parent?.contact || "",
    motherContact: parent?.motherContact || "",
    email: parent?.email || "",
    address: parent?.address || parent?.presentAddress || "",
    presentAddress: parent?.presentAddress || parent?.address || "",
    permanentAddress: parent?.permanentAddress || parent?.address || "",
    localGuardianName: parent?.localGuardianName || "",
    localGuardianOccupation: parent?.localGuardianOccupation || "",
    localGuardianRelation: parent?.localGuardianRelation || "",
    fatherPhoto: parent?.fatherPhoto || "",
    motherPhoto: parent?.motherPhoto || "",
    guardianNID: parent?.guardianNID || "",
  });
  const [loadingDetail, setLoadingDetail] = useState(Boolean(parent));

  // Fetch full parent record (including off-page NID images) when editing
  useEffect(() => {
    const pid = parent?.id || parent?._id;
    if (!pid) return;
    let active = true;
    axiosInstance
      .get(`/v1/parents/${pid}`)
      .then((res) => {
        if (!active || !res.data?.success) return;
        const p = res.data.data;
        setFormData({
          id: p.id || p._id,
          fatherName: p.fatherName || "",
          motherName: p.motherName || "",
          fatherOccupation: p.fatherOccupation || "",
          motherOccupation: p.motherOccupation || "",
          contact: p.contact || "",
          motherContact: p.motherContact || "",
          email: p.email || "",
          address: p.address || p.presentAddress || "",
          presentAddress: p.presentAddress || p.address || "",
          permanentAddress: p.permanentAddress || p.address || "",
          localGuardianName: p.localGuardianName || "",
          localGuardianOccupation: p.localGuardianOccupation || "",
          localGuardianRelation: p.localGuardianRelation || "",
          fatherPhoto: p.fatherPhoto || "",
          motherPhoto: p.motherPhoto || "",
          guardianNID: p.guardianNID || "",
        });
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingDetail(false);
      });
    return () => {
      active = false;
    };
  }, [parent]);

  const handleNidUpload = async (file, field) => {
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, {
        maxWidth: 960,
        maxHeight: 640,
        quality: 0.75,
      });
      setFormData((prev) => ({ ...prev, [field]: compressed }));
      toast.success("ডকুমেন্ট যুক্ত হয়েছে");
    } catch (err) {
      toast.error(err.message || "ডকুমেন্ট আপলোড করা যায়নি");
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.fatherName.trim()) return toast.error("পিতার নাম লিখুন");
    if (!formData.contact.trim()) return toast.error("পিতার মোবাইল নম্বর লিখুন");
    if (!formData.presentAddress.trim() && !formData.address.trim()) {
      return toast.error("বর্তমান ঠিকানা লিখুন");
    }
    onSave({
      ...formData,
      address: formData.presentAddress.trim() || formData.address.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px] z-[200] flex items-center justify-center p-4"
      onClick={() => !saving && onClose()}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] animate-in zoom-in-95 duration-150"
      >
        <div className="px-6 py-4 bg-[#f4f7f5] border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center">
              <Contact className="w-4.5 h-4.5" />
            </div>
            <h2 className="text-base sm:text-lg font-extrabold text-[#123628]">{title}</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-5 overflow-y-auto">
          {loadingDetail ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-slate-500">
              <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A]" />
              <p className="text-xs font-bold">তথ্য লোড হচ্ছে...</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                    পিতার নাম <span className="text-rose-500">*</span>
                  </label>
                  <input
                    required
                    value={formData.fatherName}
                    onChange={(e) => setFormData((p) => ({ ...p, fatherName: e.target.value }))}
                    placeholder="পিতার নাম লিখুন"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                    পিতার পেশা
                  </label>
                  <input
                    value={formData.fatherOccupation}
                    onChange={(e) => setFormData((p) => ({ ...p, fatherOccupation: e.target.value }))}
                    placeholder="পিতার পেশা"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                    মোবাইল নম্বর (পিতা) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    required
                    type="tel"
                    value={formData.contact}
                    onChange={(e) => setFormData((p) => ({ ...p, contact: e.target.value }))}
                    placeholder="01XXXXXXXXX"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A] font-outfit"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                    মাতার নাম
                  </label>
                  <input
                    value={formData.motherName}
                    onChange={(e) => setFormData((p) => ({ ...p, motherName: e.target.value }))}
                    placeholder="মাতার নাম লিখুন"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                    মাতার পেশা
                  </label>
                  <input
                    value={formData.motherOccupation}
                    onChange={(e) => setFormData((p) => ({ ...p, motherOccupation: e.target.value }))}
                    placeholder="মাতার পেশা"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                    মোবাইল নম্বর (মাতা)
                  </label>
                  <input
                    type="tel"
                    value={formData.motherContact}
                    onChange={(e) => setFormData((p) => ({ ...p, motherContact: e.target.value }))}
                    placeholder="01XXXXXXXXX"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A] font-outfit"
                  />
                </div>

                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                    স্থানীয় অভিভাবক
                  </label>
                  <input
                    value={formData.localGuardianName}
                    onChange={(e) => setFormData((p) => ({ ...p, localGuardianName: e.target.value }))}
                    placeholder="স্থানীয় অভিভাবকের নাম"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                    স্থানীয় অভিভাবকের পেশা
                  </label>
                  <input
                    value={formData.localGuardianOccupation}
                    onChange={(e) => setFormData((p) => ({ ...p, localGuardianOccupation: e.target.value }))}
                    placeholder="পেশা"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                    সম্পর্ক
                  </label>
                  <input
                    value={formData.localGuardianRelation}
                    onChange={(e) => setFormData((p) => ({ ...p, localGuardianRelation: e.target.value }))}
                    placeholder="শিক্ষার্থীর সাথে সম্পর্ক"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                    বর্তমান ঠিকানা <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={formData.presentAddress}
                    onChange={(e) =>
                      setFormData((p) => ({
                        ...p,
                        presentAddress: e.target.value,
                        address: e.target.value,
                      }))
                    }
                    placeholder="বর্তমান ঠিকানা লিখুন"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A] resize-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-extrabold text-slate-700 mb-1.5">
                    স্থায়ী ঠিকানা
                  </label>
                  <textarea
                    rows={2}
                    value={formData.permanentAddress}
                    onChange={(e) => setFormData((p) => ({ ...p, permanentAddress: e.target.value }))}
                    placeholder="স্থায়ী ঠিকানা লিখুন"
                    className="w-full px-3.5 py-2 text-sm rounded-lg border border-slate-200 bg-[#fbfcfb] focus:bg-white focus:outline-none focus:border-[#1C7D5A] resize-none"
                  />
                </div>
              </div>

              {/* 3 NID Upload Tiles */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 p-4 rounded-xl bg-[#f8fbf9] border border-[#1C7D5A]/15">
                {[
                  { key: "fatherPhoto", label: "পিতার এনআইডি কার্ড", Icon: ImagePlus },
                  { key: "motherPhoto", label: "মাতার এনআইডি কার্ড", Icon: ImagePlus },
                  { key: "guardianNID", label: "অভিভাবকের এনআইডি", Icon: UserCheck },
                ].map((tile) => {
                  const TileIcon = tile.Icon;
                  const imgVal = formData[tile.key];
                  return (
                    <div key={tile.key} className="flex flex-col items-center gap-2">
                      <label className="relative w-24 h-24 rounded-2xl bg-white border-2 border-dashed border-[#1C7D5A]/30 hover:border-[#1C7D5A] flex items-center justify-center cursor-pointer transition-all overflow-visible group">
                        {imgVal ? (
                          <img
                            src={imgVal}
                            alt={tile.label}
                            className="w-full h-full object-cover rounded-2xl"
                          />
                        ) : (
                          <TileIcon className="w-8 h-8 text-[#1C7D5A]" />
                        )}
                        <span className="absolute -bottom-1.5 -right-1.5 w-7 h-7 rounded-full bg-[#1C7D5A] text-white shadow flex items-center justify-center">
                          {imgVal ? <Check className="w-3.5 h-3.5" /> : <Upload className="w-3.5 h-3.5" />}
                        </span>
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            handleNidUpload(e.target.files?.[0], tile.key);
                            e.target.value = "";
                          }}
                        />
                      </label>
                      <span className="text-[11px] font-extrabold text-[#123628] text-center">
                        {tile.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="px-5 py-2 rounded-lg border border-slate-200 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
          >
            বাতিল
          </button>
          <button
            type="submit"
            disabled={saving || loadingDetail}
            className="px-6 py-2 rounded-lg bg-[#1C7D5A] hover:bg-[#166649] text-white text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            সংরক্ষণ করুন
          </button>
        </div>
      </form>
    </div>
  );
};

const ParentViewModal = ({ parent, onClose, onOpenStudent }) => {
  const pid = parent.id || parent._id;
  const [linkedStudents, setLinkedStudents] = useState([]);
  const [nidImages, setNidImages] = useState({
    fatherPhoto: "",
    motherPhoto: "",
    guardianNID: "",
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    Promise.all([
      axiosInstance.get(`/v1/parents/${pid}/students`).catch(() => ({ data: { success: false, data: [] } })),
      axiosInstance.get(`/v1/parents/${pid}`).catch(() => ({ data: { success: false, data: null } })),
    ])
      .then(([stuRes, detailRes]) => {
        if (!active) return;
        if (stuRes.data?.success) setLinkedStudents(stuRes.data.data || []);
        if (detailRes.data?.success && detailRes.data.data) {
          const d = detailRes.data.data;
          setNidImages({
            fatherPhoto: d.fatherPhoto || "",
            motherPhoto: d.motherPhoto || "",
            guardianNID: d.guardianNID || "",
          });
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [pid]);

  const displayName = parent.fatherName || parent.motherName || "—";
  const hasNid = nidImages.fatherPhoto || nidImages.motherPhoto || nidImages.guardianNID;

  return (
    <div
      className="fixed inset-0 bg-slate-900/50 backdrop-blur-[2px] z-[200] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col animate-in zoom-in-95 duration-150"
      >
        {/* Top Banner */}
        <div className="bg-gradient-to-br from-[#0f3829] via-[#175c43] to-[#1C7D5A] px-6 py-5 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div
              className={`w-14 h-14 rounded-2xl flex items-center justify-center text-lg font-black shrink-0 border-2 border-white/25 ${getAvatarTone(pid)}`}
            >
              {getStudentInitials(displayName)}
            </div>
            <div className="min-w-0">
              <h2 className="text-lg sm:text-xl font-extrabold text-white truncate">{displayName}</h2>
              <p className="text-xs text-emerald-50/85 flex items-center gap-1.5 mt-0.5">
                <Briefcase className="w-3.5 h-3.5 text-[#EAB33C]" />
                {parent.fatherOccupation || parent.motherOccupation || "পেশা উল্লেখ নেই"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-white/15 hover:bg-white text-white hover:text-[#123628] transition-colors cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6 overflow-y-auto">
          {/* Contact & Address */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-xl bg-[#f8fbf9] border border-slate-100 space-y-2.5">
              <p className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
                যোগাযোগের তথ্য
              </p>
              <div className="flex items-center gap-2.5 text-sm font-bold text-slate-700 font-outfit">
                <Phone className="w-4 h-4 text-[#1C7D5A] shrink-0" />
                {parent.contact || "—"}
              </div>
              {parent.motherContact && (
                <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-600 font-outfit">
                  <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                  মাতা: {parent.motherContact}
                </div>
              )}
              {parent.email && (
                <div className="flex items-center gap-2.5 text-xs font-semibold text-slate-600">
                  <Mail className="w-3.5 h-3.5 text-[#1C7D5A] shrink-0" />
                  {parent.email}
                </div>
              )}
            </div>

            <div className="p-4 rounded-xl bg-[#f8fbf9] border border-slate-100 space-y-2">
              <p className="text-[11px] font-extrabold text-slate-400 uppercase tracking-wider">
                ঠিকানা
              </p>
              <div className="flex items-start gap-2.5 text-xs sm:text-sm font-semibold text-slate-600">
                <MapPin className="w-4 h-4 text-[#1C7D5A] shrink-0 mt-0.5" />
                <span>{parent.presentAddress || parent.address || "—"}</span>
              </div>
              {parent.localGuardianName && (
                <p className="text-xs font-semibold text-slate-500 pt-1 border-t border-slate-200/70">
                  স্থানীয় অভিভাবক: {parent.localGuardianName}
                  {parent.localGuardianRelation ? ` (${parent.localGuardianRelation})` : ""}
                </p>
              )}
            </div>
          </div>

          {/* Linked Students */}
          <div className="space-y-3">
            <h3 className="text-xs font-extrabold text-[#123628] flex items-center gap-2">
              <Users className="w-4 h-4 text-[#1C7D5A]" />
              সংযুক্ত শিক্ষার্থী ({toBnNumber(linkedStudents.length)} জন)
            </h3>

            {loading ? (
              <div className="flex items-center gap-2 text-xs font-bold text-slate-500 py-3">
                <Loader2 className="w-4 h-4 animate-spin text-[#1C7D5A]" />
                তথ্য লোড হচ্ছে...
              </div>
            ) : linkedStudents.length === 0 ? (
              <div className="p-4 rounded-xl bg-slate-50 text-center text-xs font-semibold text-slate-500">
                এই অভিভাবকের সাথে কোনো শিক্ষার্থী যুক্ত নেই।
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {linkedStudents.map((stu) => {
                  const sid = stu.id || stu._id;
                  const sName = stu.fullName || stu.firstName || "শিক্ষার্থী";
                  return (
                    <button
                      key={sid}
                      type="button"
                      onClick={() => onOpenStudent(sid)}
                      className="flex items-center gap-3 p-3 rounded-xl border border-slate-200 hover:border-[#1C7D5A] hover:bg-[#f4f9f6] text-left transition-all cursor-pointer"
                    >
                      {stu.photo ? (
                        <img
                          src={stu.photo}
                          alt={sName}
                          className="w-10 h-10 rounded-full object-cover border border-emerald-200 shrink-0"
                        />
                      ) : (
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${getAvatarTone(sid)}`}
                        >
                          {getStudentInitials(sName)}
                        </div>
                      )}
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-800 truncate">{sName}</p>
                        <p className="text-[11px] font-semibold text-[#1C7D5A] truncate">
                          {stu.className || "—"}
                          {stu.sectionName ? ` (${stu.sectionName})` : ""} · রোল {stu.roll_number || "—"}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* NID Previews */}
          {!loading && hasNid && (
            <div className="space-y-3 pt-2 border-t border-slate-100">
              <h3 className="text-xs font-extrabold text-[#123628]">সংযুক্ত এনআইডি ডকুমেন্ট</h3>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { key: "fatherPhoto", label: "পিতার এনআইডি" },
                  { key: "motherPhoto", label: "মাতার এনআইডি" },
                  { key: "guardianNID", label: "অভিভাবকের এনআইডি" },
                ]
                  .filter((item) => nidImages[item.key])
                  .map((item) => (
                    <div key={item.key} className="space-y-1.5 text-center">
                      <img
                        src={nidImages[item.key]}
                        alt={item.label}
                        className="w-full h-24 object-cover rounded-xl border border-slate-200 bg-slate-50"
                      />
                      <p className="text-[11px] font-bold text-slate-600">{item.label}</p>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default ParentList;
