import { useState, useEffect, useCallback, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import {
  BookOpen,
  Plus,
  RefreshCw,
  Search,
  CheckCircle2,
  Clock,
  ClipboardCheck,
  BarChart3,
  Eye,
  SquarePen,
  Trash2,
  X,
  Loader2,
  RotateCcw,
  CalendarDays,
  AlertCircle,
  Filter,
  ChevronDown,
} from "lucide-react";
import XLSX from "xlsx-js-style";
import { toast } from "react-hot-toast";
import axiosInstance from "../../api/axiosInstance";
import ServerPagination from "../../components/ServerPagination";
import ExportMenu from "../../components/ExportMenu";
import HomeworkFormModal from "../../components/Homework/HomeworkFormModal";
import HomeworkDetailsModal from "../../components/Homework/HomeworkDetailsModal";
import HomeworkEvaluationPanel from "../../components/Homework/HomeworkEvaluationPanel";
import HomeworkReportsPanel from "../../components/Homework/HomeworkReportsPanel";
import { toBnNumber, downloadBackendCsv } from "../../utils/admissionHelpers";
import { printHtmlReport } from "../../utils/reportExport";

const TAB_KEYS = ["list", "evaluation", "reports"];

const formatDateBn = (dateStr) => {
  if (!dateStr) return "—";
  const [y, m, d] = String(dateStr).slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  return new Date(y, m - 1, d).toLocaleDateString("bn-BD", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

const HomeworkManagementPage = ({ defaultTab = "list" }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = TAB_KEYS.includes(searchParams.get("tab"))
    ? searchParams.get("tab")
    : defaultTab;

  const [activeTab, setActiveTab] = useState(initialTab);
  const [refreshToken, setRefreshToken] = useState(0);

  // Dropdown metadata from backend bootstrap (single parallel load)
  const [todayDate, setTodayDate] = useState("");
  const [classes, setClasses] = useState([]);
  const [subjects, setSubjects] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [filterSectionOptions, setFilterSectionOptions] = useState([]);

  // Server-side list state (ZERO frontend filtering / sorting / slicing)
  const [homeworks, setHomeworks] = useState([]);
  const [summary, setSummary] = useState({
    totalHomework: 0,
    activeCount: 0,
    expiredCount: 0,
    dueTodayCount: 0,
    totalSubmitted: 0,
    totalChecked: 0,
  });
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 10,
    totalPages: 1,
  });
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Server-side filters
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [subjectId, setSubjectId] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);

  // Filter dropdown popover state (draft values applied on submit -> backend query)
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const filterMenuRef = useRef(null);
  const [draftFilters, setDraftFilters] = useState({
    classId: "",
    sectionId: "",
    subjectId: "",
    statusFilter: "",
    dateFrom: "",
    dateTo: "",
    sortBy: "newest",
  });

  // Modals & selected evaluation target
  const [formModalOpen, setFormModalOpen] = useState(false);
  const [formMode, setFormMode] = useState("add");
  const [editingHomework, setEditingHomework] = useState(null);
  const [viewHomework, setViewHomework] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [selectedEvalHomeworkId, setSelectedEvalHomeworkId] = useState("");

  // Sync tab with URL query param when navigating between legacy redirects
  useEffect(() => {
    const paramTab = searchParams.get("tab");
    if (paramTab && TAB_KEYS.includes(paramTab)) {
      setActiveTab(paramTab);
    }
  }, [searchParams]);

  const handleTabChange = (nextTab) => {
    setActiveTab(nextTab);
    setSearchParams(nextTab === "list" ? {} : { tab: nextTab }, { replace: true });
  };

  // Load bootstrap metadata once
  const fetchBootstrap = useCallback(async () => {
    try {
      const res = await axiosInstance.get("/v1/homework/bootstrap");
      if (res.data?.success && res.data?.data) {
        const d = res.data.data;
        setTodayDate(d.today || "");
        setClasses(d.classes || []);
        setSubjects(d.subjects || []);
        setTeachers(d.teachers || []);
      }
    } catch (err) {
      console.error("Homework bootstrap error:", err);
      toast.error("প্রাথমিক তথ্য লোড করতে সমস্যা হয়েছে");
    }
  }, []);

  useEffect(() => {
    fetchBootstrap();
  }, [fetchBootstrap]);

  // Close filter dropdown on outside click or Escape
  useEffect(() => {
    if (!isFilterOpen) return;
    const handleOutside = (e) => {
      if (filterMenuRef.current && !filterMenuRef.current.contains(e.target)) {
        setIsFilterOpen(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === "Escape") setIsFilterOpen(false);
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isFilterOpen]);

  // Load section options from backend when draft filter class changes (zero frontend filtering)
  useEffect(() => {
    if (!draftFilters.classId) {
      setFilterSectionOptions([]);
      return;
    }
    let cancelled = false;
    axiosInstance
      .get("/v1/homework/options", { params: { class_id: draftFilters.classId } })
      .then((res) => {
        if (!cancelled && res.data?.success) {
          setFilterSectionOptions(res.data.data?.sections || []);
        }
      })
      .catch(() => {
        if (!cancelled) setFilterSectionOptions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [draftFilters.classId]);

  // Debounce server-side search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setPage(1);
      setSearchQuery(searchInput.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [searchInput]);

  const buildListParams = useCallback(
    (extra = {}) => ({
      search: searchQuery || undefined,
      class_id: classId || undefined,
      section_id: sectionId || undefined,
      subject_id: subjectId || undefined,
      status: statusFilter || undefined,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      sortBy: sortBy || undefined,
      page,
      limit,
      ...extra,
    }),
    [searchQuery, classId, sectionId, subjectId, statusFilter, dateFrom, dateTo, sortBy, page, limit]
  );

  const fetchHomeworks = useCallback(
    async (silent = false) => {
      if (silent) setRefreshing(true);
      else setLoading(true);
      try {
        const res = await axiosInstance.get("/v1/homework", {
          params: buildListParams(),
        });
        if (res.data?.success) {
          setHomeworks(res.data.data || []);
          setSummary(res.data.summary || {});
          setPagination(res.data.pagination || { total: 0, page, limit, totalPages: 1 });
        }
      } catch (err) {
        console.error("Homework list fetch error:", err);
        toast.error(err.response?.data?.message || "বাড়ির কাজের তালিকা লোড করতে সমস্যা হয়েছে");
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [buildListParams, page, limit]
  );

  useEffect(() => {
    fetchHomeworks();
  }, [fetchHomeworks]);

  const handleGlobalRefresh = () => {
    fetchHomeworks(true);
    setRefreshToken((prev) => prev + 1);
  };

  const toggleFilterMenu = () => {
    if (!isFilterOpen) {
      setDraftFilters({
        classId,
        sectionId,
        subjectId,
        statusFilter,
        dateFrom,
        dateTo,
        sortBy,
      });
    }
    setIsFilterOpen((prev) => !prev);
  };

  const applyDraftFilters = () => {
    setClassId(draftFilters.classId);
    setSectionId(draftFilters.sectionId);
    setSubjectId(draftFilters.subjectId);
    setStatusFilter(draftFilters.statusFilter);
    setDateFrom(draftFilters.dateFrom);
    setDateTo(draftFilters.dateTo);
    setSortBy(draftFilters.sortBy || "newest");
    setPage(1);
    setIsFilterOpen(false);
  };

  const resetFilters = () => {
    setSearchInput("");
    setSearchQuery("");
    setClassId("");
    setSectionId("");
    setSubjectId("");
    setStatusFilter("");
    setDateFrom("");
    setDateTo("");
    setSortBy("newest");
    setDraftFilters({
      classId: "",
      sectionId: "",
      subjectId: "",
      statusFilter: "",
      dateFrom: "",
      dateTo: "",
      sortBy: "newest",
    });
    setPage(1);
    setIsFilterOpen(false);
  };

  const openAddModal = () => {
    setFormMode("add");
    setEditingHomework(null);
    setFormModalOpen(true);
  };

  const openEditModal = (hw) => {
    setFormMode("edit");
    setEditingHomework(hw);
    setFormModalOpen(true);
  };

  const openEvaluateTabFor = (hw) => {
    setSelectedEvalHomeworkId(String(hw.id));
    handleTabChange("evaluation");
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget?.id) return;
    setDeleting(true);
    try {
      const res = await axiosInstance.delete(`/v1/homework/${deleteTarget.id}`);
      if (res.data?.success) {
        toast.success(res.data.message || "বাড়ির কাজ সফলভাবে মুছে ফেলা হয়েছে");
        if (String(selectedEvalHomeworkId) === String(deleteTarget.id)) {
          setSelectedEvalHomeworkId("");
        }
        setDeleteTarget(null);
        fetchHomeworks(true);
        setRefreshToken((prev) => prev + 1);
      }
    } catch (err) {
      console.error("Delete homework error:", err);
      toast.error(err.response?.data?.message || "বাড়ির কাজ মুছতে সমস্যা হয়েছে");
    } finally {
      setDeleting(false);
    }
  };

  // Backend-driven Exports
  const handleExportCsv = async () => {
    try {
      await downloadBackendCsv(
        "/v1/homework/export",
        buildListParams({ type: "list" }),
        "homework-list"
      );
      toast.success("CSV তালিকা ডাউনলোড হয়েছে");
    } catch {
      toast.error("CSV ডাউনলোড করতে সমস্যা হয়েছে");
    }
  };

  const handleExportExcel = async () => {
    try {
      const res = await axiosInstance.get("/v1/homework/export", {
        params: buildListParams({ type: "list", format: "json" }),
      });
      const exportRows = res.data?.data || [];
      if (exportRows.length === 0) {
        toast.error("এক্সপোর্ট করার মতো কোনো তথ্য নেই");
        return;
      }
      const sheetData = exportRows.map((hw) => ({
        শিরোনাম: hw.title,
        শ্রেণি: hw.class_name,
        শাখা: hw.section_name || "সব শাখা",
        বিষয়: hw.subject_name,
        শিক্ষক: hw.teacher_name || "নির্ধারিত নয়",
        "প্রদানের তারিখ": hw.assigned_date,
        "জমার শেষ তারিখ": hw.due_date,
        অবস্থা: hw.status === "active" ? "সক্রিয়" : "মেয়াদোত্তীর্ণ",
        "মোট শিক্ষার্থী": hw.totalStudents,
        "জমা দিয়েছে": hw.completedCount,
        মূল্যায়িত: hw.checkedCount,
        "অগ্রগতি (%)": hw.completionRate,
      }));
      const ws = XLSX.utils.json_to_sheet(sheetData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, "HomeworkList");
      XLSX.writeFile(wb, `homework-list-${new Date().toISOString().slice(0, 10)}.xlsx`);
      toast.success("Excel তালিকা ডাউনলোড হয়েছে");
    } catch {
      toast.error("Excel তৈরি করতে সমস্যা হয়েছে");
    }
  };

  const handlePrintPdf = async () => {
    try {
      const res = await axiosInstance.get("/v1/homework/export", {
        params: buildListParams({ type: "list", format: "json" }),
      });
      const exportRows = res.data?.data || [];
      if (exportRows.length === 0) {
        toast.error("প্রিন্ট করার মতো কোনো তথ্য নেই");
        return;
      }
      printHtmlReport({
        title: "বাড়ির কাজের তালিকা",
        columns: [
          { label: "শিরোনাম", align: "left" },
          { label: "শ্রেণি ও শাখা", align: "left" },
          { label: "বিষয়", align: "left" },
          { label: "শিক্ষক", align: "left" },
          { label: "জমার শেষ তারিখ", align: "center" },
          { label: "অবস্থা", align: "center" },
          { label: "অগ্রগতি", align: "center" },
        ],
        rows: exportRows.map((hw) => [
          hw.title,
          `${hw.class_name}${hw.section_name ? ` (${hw.section_name})` : ""}`,
          hw.subject_name,
          hw.teacher_name || "নির্ধারিত নয়",
          formatDateBn(hw.due_date),
          hw.status === "active" ? "সক্রিয়" : "মেয়াদোত্তীর্ণ",
          `${toBnNumber(hw.completedCount)}/${toBnNumber(hw.totalStudents)} (${toBnNumber(hw.completionRate)}%)`,
        ]),
        signatureLabel: "স্বাক্ষর (শিক্ষা সচিব / মুহতামিম)",
      });
    } catch {
      toast.error("প্রিন্ট তালিকা তৈরি করতে সমস্যা হয়েছে");
    }
  };

  const activeDropdownFilterCount = [
    classId,
    sectionId,
    subjectId,
    statusFilter,
    dateFrom,
    dateTo,
  ].filter(Boolean).length;

  const hasActiveFilters = Boolean(searchQuery || activeDropdownFilterCount > 0 || sortBy !== "newest");

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      {/* ================= HERO BANNER ================= */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0e3f2d] via-[#176448] to-[#3a8d6b] px-6 py-7 sm:px-8 sm:py-8 shadow-[0_14px_30px_-14px_rgba(18,54,40,0.42)]">
        {/* Ambient Glow Layer */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <div className="absolute -top-16 -right-12 w-64 h-64 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-20 left-1/3 w-72 h-72 rounded-full bg-[#F2B83B]/15 blur-3xl" />
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/15 text-[11px] font-bold text-white/95 backdrop-blur-xs">
              <BookOpen className="w-3.5 h-3.5 text-[#F2B83B]" />
              একাডেমিক ব্যবস্থাপনা
            </span>
            <h1 className="text-2xl sm:text-[32px] font-extrabold text-white tracking-tight leading-tight">
              বাড়ির কাজ
            </h1>
            <p className="text-xs sm:text-sm font-medium text-white/80 max-w-xl">
              একই পাতা থেকে বাড়ির কাজ প্রদান,জমার অগ্রগতি ও বিস্তারিত রিপোর্ট পরিচালনা করুন।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleGlobalRefresh}
              disabled={refreshing}
              className="px-4 py-2.5 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-white text-sm font-bold inline-flex items-center gap-2 backdrop-blur-xs transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-4 h-4 ${refreshing ? "animate-spin" : ""}`} />
              রিফ্রেশ
            </button>
            <button
              type="button"
              onClick={openAddModal}
              className="px-5 py-2.5 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-sm font-extrabold inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              নতুন বাড়ির কাজ
            </button>
          </div>
        </div>
      </div>

      {/* ================= KPI STAT CARDS ================= */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">মোট বাড়ির কাজ</span>
            <span className="w-9 h-9 rounded-xl bg-[#eaf4f0] text-[#1C7D5A] flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </span>
          </div>
          <div>
            <p className="text-2xl sm:text-[28px] font-black text-slate-900 leading-none">
              {toBnNumber(summary.totalHomework || 0)}
            </p>

          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">সক্রিয় কাজ</span>
            <span className="w-9 h-9 rounded-xl bg-[#e7f8ef] text-[#16a34a] flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <div>
            <p className="text-2xl sm:text-[28px] font-black text-slate-900 leading-none">
              {toBnNumber(summary.activeCount || 0)}
            </p>

          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">আজ জমার শেষ দিন</span>
            <span className="w-9 h-9 rounded-xl bg-[#fef6e4] text-[#d97706] flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </span>
          </div>
          <div>
            <p className="text-2xl sm:text-[28px] font-black text-slate-900 leading-none">
              {toBnNumber(summary.dueTodayCount || 0)}
            </p>

          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">মোট জমা / মূল্যায়িত</span>
            <span className="w-9 h-9 rounded-xl bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center">
              <ClipboardCheck className="w-4 h-4" />
            </span>
          </div>
          <div>
            <p className="text-2xl sm:text-[28px] font-black text-slate-900 leading-none">
              {toBnNumber(summary.totalSubmitted || 0)}
            </p>

          </div>
        </div>
      </div>

      {/* ================= MAIN UNIFIED CARD ================= */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
        {/* Segmented Pill Tabs Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="inline-flex items-center p-1 rounded-full bg-[#f1f4f2] border border-slate-200/70 overflow-x-auto max-w-full">
            {[
              { id: "list", label: "বাড়ির কাজের তালিকা", icon: BookOpen },
              { id: "evaluation", label: "মূল্যায়ন ও জমা", icon: ClipboardCheck },
              { id: "reports", label: "রিপোর্ট ও বিশ্লেষণ", icon: BarChart3 },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleTabChange(tab.id)}
                  className={`px-4 py-2 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap transition-all cursor-pointer ${isActive
                    ? "bg-white text-[#123628] shadow-xs"
                    : "text-slate-500 hover:text-slate-700"
                    }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </div>

          {activeTab === "list" && (
            <div className="flex flex-wrap items-center gap-2">
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold text-slate-600 hover:border-[#1C7D5A] hover:text-[#1C7D5A] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  রিসেট
                </button>
              )}
              <ExportMenu
                label="এক্সপোর্ট"
                pdfLabel="প্রিন্ট / PDF"
                excelLabel="Excel (.xlsx)"
                csvLabel="CSV (.csv)"
                onExportCSV={handleExportCsv}
                onExportExcel={handleExportExcel}
                onExportPDF={handlePrintPdf}
              />

              <div className="relative flex items-center gap-2" ref={filterMenuRef}>
                <button
                  type="button"
                  onClick={toggleFilterMenu}
                  aria-expanded={isFilterOpen}
                  aria-haspopup="true"
                  className={`px-4 py-2.5 rounded-[8px] border text-xs font-extrabold inline-flex items-center gap-2 transition-all cursor-pointer ${isFilterOpen || activeDropdownFilterCount > 0 || sortBy !== "newest"
                    ? "bg-[#e8f5f0] border-[#1C7D5A]/40 text-[#123628]"
                    : "bg-white border-slate-200 text-slate-700 hover:border-[#1C7D5A] hover:text-[#1C7D5A]"
                    }`}
                >
                  <Filter className="w-3.5 h-3.5 text-[#1C7D5A]" />
                  <span>ফিল্টার</span>
                  {activeDropdownFilterCount > 0 && (
                    <span className="min-w-5 h-5 px-1.5 rounded-full bg-[#1C7D5A] text-white text-[10px] font-black inline-flex items-center justify-center">
                      {toBnNumber(activeDropdownFilterCount)}
                    </span>
                  )}
                  <ChevronDown
                    className={`w-3.5 h-3.5 transition-transform duration-200 ${isFilterOpen ? "rotate-180" : ""
                      }`}
                  />
                </button>

                {isFilterOpen && (
                  <div className="absolute right-0 top-full mt-2 z-50 w-[320px] sm:w-[400px] bg-white border border-slate-200 rounded-2xl shadow-2xl overflow-hidden animate-in fade-in zoom-in-95 duration-150">
                    <div className="px-4 py-3 bg-[#f4f8f6] border-b border-slate-100 flex items-center justify-between">
                      <span className="text-xs font-extrabold text-[#123628] inline-flex items-center gap-1.5">
                        <Filter className="w-3.5 h-3.5 text-[#1C7D5A]" />
                        ফিল্টার অপশন
                      </span>
                      <div className="flex items-center gap-2.5">
                        <button
                          type="button"
                          onClick={resetFilters}
                          className="text-[11px] font-extrabold text-[#1C7D5A] hover:underline cursor-pointer"
                        >
                          সব মুছুন
                        </button>
                        <button
                          type="button"
                          onClick={() => setIsFilterOpen(false)}
                          className="p-1 rounded-md text-slate-400 hover:bg-white hover:text-slate-600 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="p-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label className="text-[11px] font-extrabold text-slate-600">শ্রেণি</label>
                        <select
                          value={draftFilters.classId}
                          onChange={(e) =>
                            setDraftFilters((prev) => ({
                              ...prev,
                              classId: e.target.value,
                              sectionId: "",
                            }))
                          }
                          className="w-full px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
                        >
                          <option value="">সব শ্রেণি</option>
                          {classes.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-extrabold text-slate-600">শাখা</label>
                        <select
                          value={draftFilters.sectionId}
                          onChange={(e) =>
                            setDraftFilters((prev) => ({
                              ...prev,
                              sectionId: e.target.value,
                            }))
                          }
                          disabled={!draftFilters.classId}
                          className="w-full px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white disabled:opacity-50 cursor-pointer"
                        >
                          <option value="">সব শাখা</option>
                          {filterSectionOptions.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-extrabold text-slate-600">বিষয়</label>
                        <select
                          value={draftFilters.subjectId}
                          onChange={(e) =>
                            setDraftFilters((prev) => ({
                              ...prev,
                              subjectId: e.target.value,
                            }))
                          }
                          className="w-full px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
                        >
                          <option value="">সব বিষয়</option>
                          {subjects.map((sub) => (
                            <option key={sub.id} value={sub.id}>
                              {sub.name}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="text-[11px] font-extrabold text-slate-600">অবস্থা</label>
                        <select
                          value={draftFilters.statusFilter}
                          onChange={(e) =>
                            setDraftFilters((prev) => ({
                              ...prev,
                              statusFilter: e.target.value,
                            }))
                          }
                          className="w-full px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
                        >
                          <option value="">সব অবস্থা</option>
                          <option value="active">সক্রিয়</option>
                          <option value="due_today">আজ শেষ দিন</option>
                          <option value="expired">মেয়াদোত্তীর্ণ</option>
                        </select>
                      </div>

                      <div className="space-y-1 sm:col-span-2">
                        <label className="text-[11px] font-extrabold text-slate-600">সাজানোর ক্রম</label>
                        <select
                          value={draftFilters.sortBy}
                          onChange={(e) =>
                            setDraftFilters((prev) => ({
                              ...prev,
                              sortBy: e.target.value,
                            }))
                          }
                          className="w-full px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
                        >
                          <option value="newest">নতুন প্রদান আগে</option>
                          <option value="oldest">পুরাতন প্রদান আগে</option>
                          <option value="due_asc">জমার তারিখ (আসন্ন)</option>
                          <option value="due_desc">জমার তারিখ (দূরবর্তী)</option>
                          <option value="title_asc">শিরোনাম (ক-হ)</option>
                        </select>
                      </div>

                      <div className="space-y-1 sm:col-span-2">
                        <label className="text-[11px] font-extrabold text-slate-600 inline-flex items-center gap-1">
                          <CalendarDays className="w-3.5 h-3.5 text-[#1C7D5A]" />
                          প্রদানের তারিখ সীমা
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="date"
                            value={draftFilters.dateFrom}
                            onChange={(e) =>
                              setDraftFilters((prev) => ({
                                ...prev,
                                dateFrom: e.target.value,
                              }))
                            }
                            className="w-full px-2.5 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white"
                          />
                          <input
                            type="date"
                            value={draftFilters.dateTo}
                            onChange={(e) =>
                              setDraftFilters((prev) => ({
                                ...prev,
                                dateTo: e.target.value,
                              }))
                            }
                            className="w-full px-2.5 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="px-4 py-3 bg-[#f8faf9] border-t border-slate-100 flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setIsFilterOpen(false)}
                        className="px-3.5 py-1.5 rounded-[8px] bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                      >
                        বাতিল
                      </button>
                      <button
                        type="button"
                        onClick={applyDraftFilters}
                        className="px-4 py-1.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold shadow-xs transition-colors cursor-pointer"
                      >
                        প্রয়োগ করুন
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Tab Content */}
        <div className="p-5">
          {activeTab === "list" && (
            <div className="space-y-4">


              {/* Table */}
              <div className="rounded-xl border border-slate-100 overflow-hidden bg-white">
                {loading ? (
                  <div className="py-20 flex flex-col items-center justify-center gap-2 text-slate-400">
                    <Loader2 className="w-7 h-7 animate-spin text-[#1C7D5A]" />
                    <p className="text-xs font-bold">বাড়ির কাজের তালিকা লোড হচ্ছে...</p>
                  </div>
                ) : homeworks.length === 0 ? (
                  <div className="py-16 px-6 text-center space-y-3">
                    <div className="w-14 h-14 mx-auto rounded-2xl bg-[#eaf4f0] text-[#1C7D5A] flex items-center justify-center">
                      <BookOpen className="w-7 h-7" />
                    </div>
                    <p className="text-sm font-extrabold text-slate-700">
                      কোনো বাড়ির কাজ পাওয়া যায়নি
                    </p>
                    <p className="text-xs font-medium text-slate-500">
                      {hasActiveFilters
                        ? "ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন অথবা রিসেট করুন।"
                        : "প্রথম বাড়ির কাজ যুক্ত করতে উপরের “নতুন বাড়ির কাজ” বাটনে ক্লিক করুন।"}
                    </p>
                    {!hasActiveFilters && (
                      <button
                        type="button"
                        onClick={openAddModal}
                        className="mt-2 px-4 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        নতুন বাড়ির কাজ যুক্ত করুন
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[860px]">
                      <thead className="bg-[#f4f8f6]">
                        <tr className="whitespace-nowrap">
                          <th className="px-4 py-3 text-left text-xs font-extrabold text-slate-600 w-14">
                            ক্রম
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-extrabold text-slate-600">
                            বাড়ির কাজ ও বিষয়
                          </th>
                          <th className="px-4 py-3 text-left text-xs font-extrabold text-slate-600">
                            শিক্ষক
                          </th>
                          <th className="px-4 py-3 text-center text-xs font-extrabold text-slate-600">
                            তারিখ
                          </th>
                          <th className="px-4 py-3 text-center text-xs font-extrabold text-slate-600">
                            অবস্থা
                          </th>
                          <th className="px-4 py-3 text-center text-xs font-extrabold text-slate-600 w-40">
                            জমার অগ্রগতি
                          </th>
                          <th className="px-4 py-3 text-center text-xs font-extrabold text-slate-600 w-44">
                            অ্যাকশন
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {homeworks.map((hw, idx) => {
                          const serial = (pagination.page - 1) * pagination.limit + idx + 1;
                          const isActive = hw.status === "active";
                          return (
                            <tr
                              key={hw.id}
                              className="hover:bg-slate-50/70 whitespace-nowrap transition-colors"
                            >
                              <td className="px-4 py-3.5 text-xs font-extrabold text-slate-500">
                                {toBnNumber(serial)}
                              </td>
                              <td className="px-4 py-3.5">
                                <p className="text-sm font-extrabold text-slate-800 line-clamp-1">
                                  {hw.title}
                                </p>
                                <div className="flex flex-wrap items-center gap-1.5 mt-1">
                                  <span className="px-2 py-0.5 rounded-full bg-[#eaf4f0] text-[#1C7D5A] text-[10px] font-extrabold">
                                    {hw.class_name}
                                    {hw.section_name ? ` • ${hw.section_name}` : ""}
                                  </span>
                                  <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 text-[10px] font-bold">
                                    {hw.subject_name}
                                  </span>
                                  {hw.max_marks ? (
                                    <span className="px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 text-[10px] font-bold">
                                      পূর্ণমান: {toBnNumber(hw.max_marks)}
                                    </span>
                                  ) : null}
                                </div>
                              </td>
                              <td className="px-4 py-3.5 text-xs font-bold text-slate-600">
                                {hw.teacher_name || "নির্ধারিত নয়"}
                              </td>
                              <td className="px-4 py-3.5 text-center">
                                <div className="flex flex-col gap-0.5 text-[11px] font-bold">
                                  <span className="text-slate-500">
                                    প্রদান: {formatDateBn(hw.assigned_date)}
                                  </span>
                                  <span className={isActive ? "text-slate-700" : "text-rose-600"}>
                                    শেষ: {formatDateBn(hw.due_date)}
                                  </span>
                                </div>
                              </td>
                              <td className="px-4 py-3.5 text-center">
                                <span
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-extrabold border ${isActive
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200/70"
                                    : "bg-rose-50 text-rose-700 border-rose-200/70"
                                    }`}
                                >
                                  {isActive ? (
                                    <CheckCircle2 className="w-3 h-3" />
                                  ) : (
                                    <AlertCircle className="w-3 h-3" />
                                  )}
                                  {isActive ? "সক্রিয়" : "মেয়াদোত্তীর্ণ"}
                                </span>
                              </td>
                              <td className="px-4 py-3.5">
                                <div className="flex flex-col items-center gap-1">
                                  <span className="text-[11px] font-extrabold text-slate-700">
                                    {toBnNumber(hw.completedCount)} / {toBnNumber(hw.totalStudents)}{" "}
                                    <span className="text-[#1C7D5A]">
                                      ({toBnNumber(hw.completionRate)}%)
                                    </span>
                                  </span>
                                  <div className="w-28 h-1.5 rounded-full bg-slate-100 overflow-hidden">
                                    <div
                                      className={`h-full rounded-full ${hw.completionRate >= 80
                                        ? "bg-emerald-500"
                                        : isActive
                                          ? "bg-[#1C7D5A]"
                                          : "bg-slate-400"
                                        }`}
                                      style={{ width: `${hw.completionRate || 0}%` }}
                                    />
                                  </div>
                                </div>
                              </td>
                              <td className="px-4 py-3.5">
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => openEvaluateTabFor(hw)}
                                    title="মূল্যায়ন করুন"
                                    className="px-2.5 py-1.5 rounded-[8px] bg-[#eaf4f0] hover:bg-[#d8ede4] text-[#1C7D5A] text-[11px] font-extrabold inline-flex items-center gap-1 transition-colors cursor-pointer"
                                  >
                                    <ClipboardCheck className="w-3.5 h-3.5" />
                                    মূল্যায়ন
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setViewHomework(hw)}
                                    title="বিস্তারিত দেখুন"
                                    className="p-1.5 rounded-[8px] bg-slate-50 hover:bg-blue-50 text-slate-600 hover:text-blue-600 border border-slate-200/70 transition-colors cursor-pointer"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(hw)}
                                    title="সম্পাদনা করুন"
                                    className="p-1.5 rounded-[8px] bg-slate-50 hover:bg-[#e8f5f0] text-slate-600 hover:text-[#1C7D5A] border border-slate-200/70 transition-colors cursor-pointer"
                                  >
                                    <SquarePen className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDeleteTarget(hw)}
                                    title="মুছে ফেলুন"
                                    className="p-1.5 rounded-[8px] bg-slate-50 hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-slate-200/70 transition-colors cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}

                <ServerPagination
                  page={pagination.page}
                  limit={pagination.limit}
                  total={pagination.total}
                  totalPages={pagination.totalPages}
                  onPageChange={(nextPage) => setPage(nextPage)}
                  onLimitChange={(nextLimit) => {
                    setLimit(nextLimit);
                    setPage(1);
                  }}
                  limitOptions={[10, 20, 50]}
                  itemLabel="টি বাড়ির কাজ"
                />
              </div>
            </div>
          )}

          {activeTab === "evaluation" && (
            <HomeworkEvaluationPanel
              selectedHomeworkId={selectedEvalHomeworkId}
              onSelectHomeworkId={setSelectedEvalHomeworkId}
              refreshToken={refreshToken}
              onEvaluationsSaved={() => {
                fetchHomeworks(true);
                setRefreshToken((prev) => prev + 1);
              }}
            />
          )}

          {activeTab === "reports" && (
            <HomeworkReportsPanel
              classes={classes}
              subjects={subjects}
              teachers={teachers}
              refreshToken={refreshToken}
            />
          )}
        </div>
      </div>

      {/* Add / Edit Modal */}
      <HomeworkFormModal
        isOpen={formModalOpen}
        mode={formMode}
        initialData={editingHomework}
        classes={classes}
        teachers={teachers}
        defaultDate={todayDate}
        onClose={() => setFormModalOpen(false)}
        onSaved={() => {
          fetchHomeworks(true);
          setRefreshToken((prev) => prev + 1);
        }}
      />

      {/* Details Modal */}
      <HomeworkDetailsModal
        homework={viewHomework}
        onClose={() => setViewHomework(null)}
        onEdit={openEditModal}
        onEvaluate={openEvaluateTabFor}
      />

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-md shadow-2xl border border-slate-100 p-6 text-center space-y-5 animate-in fade-in zoom-in-95 duration-200">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center">
              <Trash2 className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-lg font-black text-slate-900">বাড়ির কাজ মুছে ফেলবেন?</h3>
              <p className="text-xs font-medium text-slate-500">
                <strong className="text-slate-700">{deleteTarget.title}</strong> এবং এর সাথে যুক্ত সকল মূল্যায়ন তথ্য স্থায়ীভাবে মুছে যাবে।
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
                className="flex-1 py-2.5 rounded-[8px] bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold transition-colors cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                onClick={handleDeleteConfirm}
                disabled={deleting}
                className="flex-1 py-2.5 rounded-[8px] bg-rose-600 hover:bg-rose-700 text-white text-sm font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors disabled:opacity-60 cursor-pointer"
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

export default HomeworkManagementPage;
