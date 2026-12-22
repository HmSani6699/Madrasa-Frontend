import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Search,
  SlidersHorizontal,
  Users,
  UserCheck,
  UserPlus,
  UserX,
  GraduationCap,
  Briefcase,
  Award,
  MoreHorizontal,
  Eye,
  Pencil,
  Trash2,
  QrCode,
  Banknote,
  X,
  RotateCcw,
  Loader2,
  AlertTriangle,
  Plus,
  Power,
  Building2,
} from "lucide-react";
import { toast } from "react-hot-toast";
import axiosInstance from "../../api/axiosInstance";
import { useAuth } from "../../context/AuthContext";
import ExportMenu from "../../components/ExportMenu";
import ServerPagination from "../../components/ServerPagination";
import StaffFormModal from "../../components/Staff/StaffFormModal";
import StaffDetailModal from "../../components/Staff/StaffDetailModal";
import DesignationModal from "../../components/Staff/DesignationModal";
import {
  toBnNumber,
  getStudentInitials,
  getAvatarTone,
  downloadBackendCsv,
  downloadBackendExcel,
  downloadBackendPdf,
  useDebouncedValue,
} from "../../utils/admissionHelpers";

const DEFAULT_FILTERS = {
  status: "all",
  role: "all",
  department: "all",
  designation_id: "all",
};

const ROLE_LABELS = {
  teacher: "শিক্ষক",
  talimat: "তালিমাত",
  accountant: "হিসাবরক্ষক",
  mohtamim: "মুহতামিম",
  admin: "অ্যাডমিন",
  staff: "স্টাফ",
};

const ROLE_BADGE_CLASS = {
  teacher: "bg-emerald-50 text-emerald-700 border border-emerald-200/70",
  talimat: "bg-sky-50 text-sky-700 border border-sky-200/70",
  accountant: "bg-amber-50 text-amber-800 border border-amber-200/70",
  mohtamim: "bg-indigo-50 text-indigo-700 border border-indigo-200/70",
  admin: "bg-purple-50 text-purple-700 border border-purple-200/70",
  staff: "bg-slate-100 text-slate-600 border border-slate-200/70",
};

const DEPARTMENT_OPTIONS = [
  "Academic",
  "Arabic",
  "Hifz",
  "Administration",
  "Boarding",
  "Kitchen",
  "Maintenance",
  "IT",
];

const EmployeeList = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { currentMadrasa } = useAuth();

  // Active inner tab: "staff" | "designations"
  const initialTab = searchParams.get("tab") === "designations" ? "designations" : "staff";
  const [activeTab, setActiveTab] = useState(initialTab);

  // Staff search & server-side filters
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 350);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [draftFilters, setDraftFilters] = useState(DEFAULT_FILTERS);
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  // Staff server-side pagination state
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [staffList, setStaffList] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [stats, setStats] = useState({
    total: 0,
    active: 0,
    inactive: 0,
    teachers: 0,
    otherStaff: 0,
  });
  const [loading, setLoading] = useState(true);

  // Designations reference dropdown (cached for modals & filter)
  const [allDesignations, setAllDesignations] = useState([]);

  // Designation tab server-side pagination state
  const [desigSearchInput, setDesigSearchInput] = useState("");
  const debouncedDesigSearch = useDebouncedValue(desigSearchInput, 300);
  const [desigPage, setDesigPage] = useState(1);
  const [desigLimit, setDesigLimit] = useState(10);
  const [desigRows, setDesigRows] = useState([]);
  const [desigTotal, setDesigTotal] = useState(0);
  const [desigTotalPages, setDesigTotalPages] = useState(1);
  const [desigLoading, setDesigLoading] = useState(false);

  // Selection, menus & modals
  const [selectedIds, setSelectedIds] = useState([]);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [staffModalOpen, setStaffModalOpen] = useState(false);
  const [editingStaff, setEditingStaff] = useState(null);
  const [viewingStaff, setViewingStaff] = useState(null);
  const [desigModalOpen, setDesigModalOpen] = useState(false);
  const [editingDesig, setEditingDesig] = useState(null);
  const [confirmAction, setConfirmAction] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);

  const staffReqSeqRef = useRef(0);
  const desigReqSeqRef = useRef(0);

  // Sync tab param cleanly
  const switchTab = (nextTab) => {
    setActiveTab(nextTab);
    setOpenMenuId(null);
    const nextParams = new URLSearchParams(searchParams);
    if (nextTab === "designations") nextParams.set("tab", "designations");
    else nextParams.delete("tab");
    setSearchParams(nextParams, { replace: true });
  };

  // Close row action dropdown when clicking outside
  useEffect(() => {
    const closeMenu = () => setOpenMenuId(null);
    const onKey = (e) => {
      if (e.key === "Escape") setOpenMenuId(null);
    };
    window.addEventListener("click", closeMenu);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("click", closeMenu);
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  // Load designations dropdown list once (small lookup table)
  const fetchAllDesignations = useCallback(async () => {
    try {
      const res = await axiosInstance.get("/v1/designations", { params: { status: "active" } });
      if (res.data?.success) {
        setAllDesignations(res.data.data || []);
      }
    } catch {
      // silent fallback
    }
  }, []);

  useEffect(() => {
    fetchAllDesignations();
  }, [fetchAllDesignations]);

  // Fetch paginated staff + aggregate KPI stats from backend
  const fetchStaff = useCallback(async () => {
    const seq = ++staffReqSeqRef.current;
    setLoading(true);
    try {
      const params = {
        page,
        limit,
        includeStats: "true",
        ...(filters.status !== "all" ? { status: filters.status } : {}),
        ...(filters.role !== "all" ? { role: filters.role } : {}),
        ...(filters.department !== "all" ? { department: filters.department } : {}),
        ...(filters.designation_id !== "all" ? { designation_id: filters.designation_id } : {}),
        ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
      };
      const res = await axiosInstance.get("/v1/staff", { params });
      if (seq !== staffReqSeqRef.current) return;
      if (res.data?.success) {
        setStaffList(res.data.data || []);
        setTotal(Number(res.data.total || 0));
        setTotalPages(Math.max(1, Number(res.data.totalPages || 1)));
        if (res.data.stats) setStats(res.data.stats);
        setSelectedIds([]);
      }
    } catch (err) {
      if (seq !== staffReqSeqRef.current) return;
      console.error("Failed to fetch staff:", err);
      toast.error(err.response?.data?.message || "স্টাফ তালিকা লোড করা যায়নি");
    } finally {
      if (seq === staffReqSeqRef.current) setLoading(false);
    }
  }, [page, limit, filters, debouncedSearch]);

  useEffect(() => {
    fetchStaff();
  }, [fetchStaff]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  // Fetch paginated designations (lazy — only when Designations tab is active!)
  const fetchDesignationsTab = useCallback(async () => {
    const seq = ++desigReqSeqRef.current;
    setDesigLoading(true);
    try {
      const params = {
        page: desigPage,
        limit: desigLimit,
        includeStats: "true",
        ...(debouncedDesigSearch.trim() ? { search: debouncedDesigSearch.trim() } : {}),
      };
      const res = await axiosInstance.get("/v1/designations", { params });
      if (seq !== desigReqSeqRef.current) return;
      if (res.data?.success) {
        setDesigRows(res.data.data || []);
        setDesigTotal(Number(res.data.total || 0));
        setDesigTotalPages(Math.max(1, Number(res.data.totalPages || 1)));
      }
    } catch (err) {
      if (seq !== desigReqSeqRef.current) return;
      toast.error(err.response?.data?.message || "পদবীর তালিকা লোড করা যায়নি");
    } finally {
      if (seq === desigReqSeqRef.current) setDesigLoading(false);
    }
  }, [desigPage, desigLimit, debouncedDesigSearch]);

  useEffect(() => {
    if (activeTab === "designations") {
      fetchDesignationsTab();
    }
  }, [activeTab, fetchDesignationsTab]);

  useEffect(() => {
    setDesigPage(1);
  }, [debouncedDesigSearch]);

  const activeFilterCount = Object.values(filters).filter((v) => v !== "all").length;

  const handleStatClick = (key) => {
    switchTab("staff");
    if (key === "all") {
      setFilters(DEFAULT_FILTERS);
    } else if (key === "active" || key === "inactive") {
      setFilters((p) => ({
        ...p,
        status: p.status === key ? "all" : key,
      }));
    } else if (key === "teacher") {
      setFilters((p) => ({
        ...p,
        role: p.role === "teacher" ? "all" : "teacher",
      }));
    }
    setPage(1);
  };

  const resetFilters = () => {
    setFilters(DEFAULT_FILTERS);
    setDraftFilters(DEFAULT_FILTERS);
    setSearchInput("");
    setPage(1);
  };

  const getExportParams = () => ({
    ...(filters.status !== "all" ? { status: filters.status } : {}),
    ...(filters.role !== "all" ? { role: filters.role } : {}),
    ...(filters.department !== "all" ? { department: filters.department } : {}),
    ...(filters.designation_id !== "all" ? { designation_id: filters.designation_id } : {}),
    ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
    ...(selectedIds.length > 0 ? { ids: selectedIds.join(",") } : {}),
  });

  const handleExportCSV = async () => {
    setExporting(true);
    try {
      await downloadBackendCsv("/v1/staff/export", getExportParams(), "staff-list");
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
        "/v1/staff/export",
        getExportParams(),
        "Staff List",
        "staff-list"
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
      await downloadBackendPdf("/v1/staff/export", getExportParams(), {
        title: "শিক্ষক ও স্টাফ তালিকা (Staff Directory)",
        subtitle:
          selectedIds.length > 0
            ? `নির্বাচিত স্টাফ: ${toBnNumber(selectedIds.length)} জন`
            : `মোট স্টাফ: ${toBnNumber(total)} জন`,
        madrasa: currentMadrasa,
        summaryItems: [
          { label: "মোট স্টাফ", value: toBnNumber(stats.total) },
          { label: "সক্রিয়", value: toBnNumber(stats.active) },
          { label: "শিক্ষক", value: toBnNumber(stats.teachers) },
          { label: "নিষ্ক্রিয়", value: toBnNumber(stats.inactive) },
        ],
      });
    } catch (err) {
      toast.error(err.message || "PDF তৈরি করা যায়নি");
    } finally {
      setExporting(false);
    }
  };

  // Designation CRUD
  const handleSaveDesignation = async (payload) => {
    setActionBusy(true);
    try {
      const res = payload.id
        ? await axiosInstance.put(`/v1/designations/${payload.id}`, payload)
        : await axiosInstance.post("/v1/designations", payload);
      if (res.data?.success) {
        toast.success(
          res.data.message || (payload.id ? "পদবী আপডেট হয়েছে!" : "নতুন পদবী যুক্ত হয়েছে!")
        );
        setDesigModalOpen(false);
        setEditingDesig(null);
        fetchAllDesignations();
        if (activeTab === "designations") fetchDesignationsTab();
        if (payload.id) fetchStaff();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "পদবী সংরক্ষণ করা যায়নি");
    } finally {
      setActionBusy(false);
    }
  };

  // Confirmed mutations (Staff delete, status toggle, bulk status, Designation delete)
  const executeConfirmedAction = async () => {
    if (!confirmAction) return;
    setActionBusy(true);
    try {
      if (confirmAction.type === "staff-delete") {
        const res = await axiosInstance.delete(`/v1/staff/${confirmAction.staff.id || confirmAction.staff._id}`);
        toast.success(res.data?.message || "স্টাফ রেকর্ড মুছে ফেলা হয়েছে");
        fetchStaff();
        if (activeTab === "designations") fetchDesignationsTab();
      } else if (confirmAction.type === "staff-status") {
        const res = await axiosInstance.patch(
          `/v1/staff/${confirmAction.staff.id || confirmAction.staff._id}/status`,
          { status: confirmAction.targetStatus }
        );
        toast.success(res.data?.message || "স্ট্যাটাস আপডেট হয়েছে");
        fetchStaff();
      } else if (confirmAction.type === "bulk-status") {
        const res = await axiosInstance.patch("/v1/staff/bulk-status", {
          ids: confirmAction.ids,
          status: confirmAction.targetStatus,
        });
        toast.success(res.data?.message || "স্ট্যাটাস আপডেট হয়েছে");
        fetchStaff();
      } else if (confirmAction.type === "desig-delete") {
        const res = await axiosInstance.delete(
          `/v1/designations/${confirmAction.desig.id || confirmAction.desig._id}`
        );
        toast.success(res.data?.message || "পদবী মুছে ফেলা হয়েছে");
        fetchAllDesignations();
        fetchDesignationsTab();
      }
      setConfirmAction(null);
    } catch (err) {
      toast.error(err.response?.data?.message || "অপারেশন সম্পন্ন করা যায়নি");
    } finally {
      setActionBusy(false);
    }
  };

  // Selection helpers
  const pageIds = staffList.map((s) => s.id || s._id);
  const allOnPageSelected = pageIds.length > 0 && pageIds.every((id) => selectedIds.includes(id));

  const toggleSelectAll = () => {
    if (allOnPageSelected) setSelectedIds([]);
    else setSelectedIds(pageIds);
  };
  const toggleSelectOne = (sid) => {
    setSelectedIds((prev) => (prev.includes(sid) ? prev.filter((x) => x !== sid) : [...prev, sid]));
  };

  const statCards = [
    {
      key: "all",
      label: "মোট স্টাফ",
      value: stats.total,
      icon: Users,
      topBorder: "border-t-[#123628]",
      iconBg: "bg-[#e7f3ee]",
      iconColor: "text-[#123628]",
      activeRing: activeTab === "staff" && filters.status === "all" && filters.role === "all",
    },
    {
      key: "active",
      label: "সক্রিয়",
      value: stats.active,
      icon: UserCheck,
      topBorder: "border-t-[#1C7D5A]",
      iconBg: "bg-[#e7f8ef]",
      iconColor: "text-[#1C7D5A]",
      activeRing: activeTab === "staff" && filters.status === "active",
    },
    {
      key: "teacher",
      label: "শিক্ষক",
      value: stats.teachers,
      icon: GraduationCap,
      topBorder: "border-t-[#EAB33C]",
      iconBg: "bg-[#fef7e6]",
      iconColor: "text-[#1e293b]",
      activeRing: activeTab === "staff" && filters.role === "teacher",
    },
    {
      key: "inactive",
      label: "নিষ্ক্রিয়",
      value: stats.inactive,
      icon: UserX,
      topBorder: "border-t-[#F59E0B]",
      iconBg: "bg-[#fff6e0]",
      iconColor: "text-[#d97706]",
      activeRing: activeTab === "staff" && filters.status === "inactive",
    },
  ];

  return (
    <div className="space-y-5 animate-in fade-in duration-300 pb-6">
      {/* Hero Banner (Exact match to StudentList & ParentList) */}
      <section className="relative overflow-hidden rounded-[8px] bg-gradient-to-br from-[#0f3829] via-[#175c43] to-[#1C7D5A] px-6 py-7 sm:px-8 sm:py-8 shadow-[0_14px_30px_-14px_rgba(18,54,40,0.45)]">
        <div className="pointer-events-none absolute -top-20 -right-12 h-64 w-64 rounded-full bg-white/8 blur-2xl" />
        <div className="pointer-events-none absolute -bottom-24 left-1/3 h-56 w-56 rounded-full bg-[#EAB33C]/15 blur-3xl" />

        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/15 text-[11px] font-bold text-white/90 backdrop-blur-xs">
              <Briefcase className="w-3.5 h-3.5 text-[#EAB33C]" />
              শিক্ষক ও স্টাফ মডিউল
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              শিক্ষক ও স্টাফ ব্যবস্থাপনা
            </h1>
            <p className="text-xs sm:text-sm text-emerald-50/85 max-w-xl leading-relaxed">
              স্টাফ তালিকা, নতুন নিয়োগ ও পদবী ব্যবস্থাপনা — সবকিছু এক জায়গায়, নিরাপদ ও দ্রুত।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setEditingDesig(null);
                setDesigModalOpen(true);
              }}
              className="px-5 py-2.5 rounded-lg bg-white text-[#123628] hover:bg-emerald-50 text-sm font-extrabold shadow-xs transition-all inline-flex items-center gap-2 cursor-pointer"
            >
              <Award className="w-4 h-4 text-[#1C7D5A]" />
              পদবী যোগ করুন
            </button>
            <button
              type="button"
              onClick={() => {
                setEditingStaff(null);
                setStaffModalOpen(true);
              }}
              className="px-5 py-2.5 rounded-lg bg-[#EAB33C] hover:bg-[#dca229] text-white text-sm font-extrabold transition-all inline-flex items-center gap-2 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              নতুন স্টাফ যোগ করুন
            </button>
          </div>
        </div>
      </section>

      {/* 4 KPI Summary Cards (Server-side aggregate query) */}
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

      {/* Inner Switcher Tabs + Contextual Toolbar */}
      <section className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 flex-1">
          {/* Unified Hub Tabs */}
          <div className="inline-flex items-center p-1 bg-white rounded-full border border-slate-200/80 shadow-xs self-start shrink-0">
            <button
              type="button"
              onClick={() => switchTab("staff")}
              className={`px-4 py-2 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === "staff"
                  ? "bg-[#1C7D5A] text-white shadow-xs"
                  : "text-slate-600 hover:text-[#123628]"
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              স্টাফ তালিকা
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                  activeTab === "staff" ? "bg-white/20 text-white" : "bg-slate-100 text-slate-500"
                }`}
              >
                {toBnNumber(stats.total)}
              </span>
            </button>
            <button
              type="button"
              onClick={() => switchTab("designations")}
              className={`px-4 py-2 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === "designations"
                  ? "bg-[#1C7D5A] text-white shadow-xs"
                  : "text-slate-600 hover:text-[#123628]"
              }`}
            >
              <Award className="w-3.5 h-3.5" />
              পদবী সমূহ
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-black ${
                  activeTab === "designations"
                    ? "bg-white/20 text-white"
                    : "bg-slate-100 text-slate-500"
                }`}
              >
                {toBnNumber(allDesignations.length)}
              </span>
            </button>
          </div>

          {/* Search Bar */}
          {activeTab === "staff" ? (
            <div className="relative w-full sm:max-w-xs">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="নাম, আইডি বা মোবাইল নম্বর..."
                className="w-full pl-10 pr-8 py-2.5 bg-white border border-slate-200 rounded-full text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15 transition-all"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ) : (
            <div className="relative w-full sm:max-w-xs">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
              <input
                type="text"
                value={desigSearchInput}
                onChange={(e) => setDesigSearchInput(e.target.value)}
                placeholder="পদবীর নাম বা কোড লিখুন..."
                className="w-full pl-10 pr-8 py-2.5 bg-white border border-slate-200 rounded-full text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15 transition-all"
              />
              {desigSearchInput && (
                <button
                  type="button"
                  onClick={() => setDesigSearchInput("")}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          )}
        </div>

        {/* Right Toolbar Actions */}
        {activeTab === "staff" ? (
          <div className="flex items-center gap-2.5 self-end lg:self-auto">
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
                setDraftFilters(filters);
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
        ) : (
          <button
            type="button"
            onClick={() => {
              setEditingDesig(null);
              setDesigModalOpen(true);
            }}
            className="px-5 py-2.5 rounded-lg bg-[#1C7D5A] hover:bg-[#166649] text-white text-sm font-bold inline-flex items-center gap-2 shadow-xs transition-all self-end lg:self-auto cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>নতুন পদবী</span>
          </button>
        )}
      </section>

      {/* Active Filter Pills (Staff Tab) */}
      {activeTab === "staff" && activeFilterCount > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-slate-500">সক্রিয় ফিল্টার:</span>
          {filters.status !== "all" && (
            <span className="px-2.5 py-1 rounded-full bg-[#e8f5f0] text-[#123628] font-bold">
              স্ট্যাটাস: {filters.status === "active" ? "সক্রিয়" : "নিষ্ক্রিয়"}
            </span>
          )}
          {filters.role !== "all" && (
            <span className="px-2.5 py-1 rounded-full bg-[#e8f5f0] text-[#123628] font-bold">
              ভূমিকা: {ROLE_LABELS[filters.role] || filters.role}
            </span>
          )}
          {filters.department !== "all" && (
            <span className="px-2.5 py-1 rounded-full bg-[#e8f5f0] text-[#123628] font-bold">
              বিভাগ: {filters.department}
            </span>
          )}
          {filters.designation_id !== "all" && (
            <span className="px-2.5 py-1 rounded-full bg-[#e8f5f0] text-[#123628] font-bold">
              পদবী:{" "}
              {allDesignations.find((d) => String(d.id || d._id) === String(filters.designation_id))?.name ||
                filters.designation_id}
            </span>
          )}
          <button
            type="button"
            onClick={resetFilters}
            className="inline-flex items-center gap-1 text-rose-600 hover:text-rose-700 font-bold cursor-pointer ml-1"
          >
            <RotateCcw className="w-3 h-3" /> সব রিসেট
          </button>
        </div>
      )}

      {/* Bulk Selection Strip (Staff Tab) */}
      {activeTab === "staff" && selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#e8f5f0] border border-[#1C7D5A]/25">
          <span className="text-xs sm:text-sm font-bold text-[#123628]">
            {toBnNumber(selectedIds.length)} জন স্টাফ নির্বাচিত হয়েছে
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setConfirmAction({
                  type: "bulk-status",
                  ids: selectedIds,
                  targetStatus: "active",
                  title: "নির্বাচিত স্টাফ সক্রিয় করুন",
                  description: `${toBnNumber(selectedIds.length)} জন স্টাফকে সক্রিয় করতে চান?`,
                  confirmLabel: "সক্রিয় করুন",
                  tone: "green",
                })
              }
              className="px-3 py-1.5 rounded-lg bg-white border border-emerald-200 text-emerald-700 text-xs font-bold hover:bg-emerald-50 cursor-pointer"
            >
              সক্রিয় করুন
            </button>
            <button
              type="button"
              onClick={() =>
                setConfirmAction({
                  type: "bulk-status",
                  ids: selectedIds,
                  targetStatus: "inactive",
                  title: "নির্বাচিত স্টাফ নিষ্ক্রিয় করুন",
                  description: `${toBnNumber(selectedIds.length)} জন স্টাফকে নিষ্ক্রিয় করতে চান?`,
                  confirmLabel: "নিষ্ক্রিয় করুন",
                  tone: "amber",
                })
              }
              className="px-3 py-1.5 rounded-lg bg-white border border-amber-200 text-amber-700 text-xs font-bold hover:bg-amber-50 cursor-pointer"
            >
              নিষ্ক্রিয় করুন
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

      {/* TAB 1: Staff Table */}
      {activeTab === "staff" && (
        <section className="bg-white rounded-[8px] border border-slate-100 shadow-[0_8px_24px_-14px_rgba(15,23,42,0.12)] overflow-visible">
          <div className="overflow-x-auto rounded-t-[8px]">
            <table className="w-full min-w-[840px]">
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
                  <th className="px-4 py-3.5 text-left">শিক্ষক / স্টাফ</th>
                  <th className="px-4 py-3.5 text-left">ভূমিকা ও বিভাগ</th>
                  <th className="px-4 py-3.5 text-left">মোবাইল</th>
                  <th className="px-4 py-3.5 text-right">নির্ধারিত বেতন</th>
                  <th className="px-4 py-3.5 text-center">স্ট্যাটাস</th>
                  <th className="w-20 px-4 py-3.5 text-center">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  Array.from({ length: 5 }).map((_, idx) => (
                    <tr key={`staff-skel-${idx}`} className="animate-pulse">
                      <td className="px-4 py-4 text-center"><div className="w-4 h-4 rounded-full bg-slate-200 mx-auto" /></td>
                      <td className="px-4 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-full bg-slate-200 shrink-0" />
                          <div className="space-y-1.5">
                            <div className="h-3.5 w-32 bg-slate-200 rounded" />
                            <div className="h-2.5 w-24 bg-slate-100 rounded" />
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4"><div className="h-5 w-20 bg-slate-200 rounded-md" /></td>
                      <td className="px-4 py-4"><div className="h-3 w-28 bg-slate-200 rounded" /></td>
                      <td className="px-4 py-4"><div className="h-3 w-20 bg-slate-200 rounded ml-auto" /></td>
                      <td className="px-4 py-4"><div className="h-6 w-16 bg-slate-200 rounded-full mx-auto" /></td>
                      <td className="px-4 py-4"><div className="h-6 w-6 bg-slate-100 rounded-full mx-auto" /></td>
                    </tr>
                  ))
                ) : staffList.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-16 text-center">
                      <div className="w-14 h-14 mx-auto rounded-full bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center mb-3">
                        <Users className="w-7 h-7" />
                      </div>
                      <p className="text-sm font-bold text-slate-700">কোনো শিক্ষক বা স্টাফ পাওয়া যায়নি</p>
                      <p className="text-xs text-slate-400 mt-1">
                        ফিল্টার পরিবর্তন করুন অথবা নতুন স্টাফ যুক্ত করুন।
                      </p>
                    </td>
                  </tr>
                ) : (
                  staffList.map((emp, idx) => {
                    const sid = emp.id || emp._id;
                    const isActive = String(emp.status || "").toLowerCase() === "active";
                    const roleKey = String(emp.role || "staff").toLowerCase();
                    const openUp = staffList.length >= 4 && idx >= staffList.length - 2;
                    const isChecked = selectedIds.includes(sid);

                    return (
                      <tr
                        key={sid}
                        className={`hover:bg-[#f7faf8] transition-colors ${isChecked ? "bg-[#f0f9f5]" : ""}`}
                      >
                        <td className="px-4 py-3.5 text-center">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleSelectOne(sid)}
                            aria-label={`Select ${emp.name}`}
                            className="w-4 h-4 rounded-full accent-[#1C7D5A] border-slate-300 cursor-pointer"
                          />
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="flex items-center gap-3">
                            {emp.photo ? (
                              <img
                                src={emp.photo}
                                alt={emp.name}
                                loading="lazy"
                                className="w-10 h-10 rounded-full object-cover border border-amber-200 shrink-0"
                              />
                            ) : (
                              <div
                                className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 shadow-xs ${getAvatarTone(sid)}`}
                              >
                                {getStudentInitials(emp.name)}
                              </div>
                            )}
                            <div className="min-w-0">
                              <button
                                type="button"
                                onClick={() => setViewingStaff(emp)}
                                className="text-sm font-bold text-slate-800 hover:text-[#1C7D5A] transition-colors text-left cursor-pointer truncate block max-w-[210px]"
                              >
                                {emp.name}
                              </button>
                              <p className="text-[11px] font-semibold text-slate-400 truncate max-w-[210px]">
                                {emp.employeeID || "—"} · {emp.designation || "পদবী নেই"}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <div className="flex flex-col items-start gap-1">
                            <span
                              className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${
                                ROLE_BADGE_CLASS[roleKey] || ROLE_BADGE_CLASS.staff
                              }`}
                            >
                              {ROLE_LABELS[roleKey] || emp.role}
                            </span>
                            {emp.department && (
                              <span className="text-[11px] font-semibold text-slate-400 flex items-center gap-1">
                                <Building2 className="w-3 h-3" /> {emp.department}
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap">
                          <p className="text-xs sm:text-sm font-semibold text-slate-700 font-outfit">
                            {emp.phone || "—"}
                          </p>
                          {emp.email && (
                            <p className="text-[11px] font-medium text-slate-400 truncate max-w-[180px]">
                              {emp.email}
                            </p>
                          )}
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap text-right">
                          {emp.salarySetup ? (
                            <span className="text-xs sm:text-sm font-extrabold text-[#123628]">
                              ৳ {toBnNumber(Math.round(emp.salarySetup.gross_salary).toLocaleString("en-US"))}
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => navigate(`/admin/employee/salary?tab=setup&search=${encodeURIComponent(emp.employeeID || emp.name)}`)}
                              className="text-[11px] font-bold text-amber-700 bg-amber-50 border border-amber-200/80 px-2.5 py-0.5 rounded-full hover:bg-amber-100 cursor-pointer"
                            >
                              সেটআপ করুন
                            </button>
                          )}
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap text-center">
                          <span
                            className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-extrabold ${
                              isActive
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200/70"
                                : "bg-rose-50 text-rose-700 border border-rose-200/70"
                            }`}
                          >
                            {isActive ? "সক্রিয়" : "নিষ্ক্রিয়"}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 whitespace-nowrap text-center relative">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenMenuId(openMenuId === sid ? null : sid);
                            }}
                            aria-label="Actions"
                            className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-[#123628] hover:bg-slate-100 transition-colors cursor-pointer"
                          >
                            <MoreHorizontal className="w-4 h-4" />
                          </button>

                          {openMenuId === sid && (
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
                                  setViewingStaff(emp);
                                }}
                                className="w-full px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-[#f4f7f5] flex items-center gap-2.5 cursor-pointer"
                              >
                                <Eye className="w-3.5 h-3.5 text-slate-500" /> বিস্তারিত দেখুন
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setEditingStaff(emp);
                                  setStaffModalOpen(true);
                                }}
                                className="w-full px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-[#f4f7f5] flex items-center gap-2.5 cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5 text-slate-500" /> এডিট করুন
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  navigate(`/admin/card/employee?staffId=${sid}`);
                                }}
                                className="w-full px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-[#f4f7f5] flex items-center gap-2.5 cursor-pointer"
                              >
                                <QrCode className="w-3.5 h-3.5 text-slate-500" /> ID কার্ড
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  navigate(`/admin/employee/salary?search=${encodeURIComponent(emp.employeeID || emp.name)}`);
                                }}
                                className="w-full px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-[#f4f7f5] flex items-center gap-2.5 cursor-pointer"
                              >
                                <Banknote className="w-3.5 h-3.5 text-slate-500" /> বেতন প্রদান
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setConfirmAction({
                                    type: "staff-status",
                                    staff: emp,
                                    targetStatus: isActive ? "inactive" : "active",
                                    title: isActive ? "স্টাফ নিষ্ক্রিয় করুন" : "স্টাফ সক্রিয় করুন",
                                    description: `${emp.name}-এর অ্যাকাউন্ট ${isActive ? "নিষ্ক্রিয়" : "সক্রিয়"} করতে চান?`,
                                    confirmLabel: isActive ? "নিষ্ক্রিয় করুন" : "সক্রিয় করুন",
                                    tone: isActive ? "amber" : "green",
                                  });
                                }}
                                className="w-full px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-[#f4f7f5] flex items-center gap-2.5 cursor-pointer"
                              >
                                <Power className="w-3.5 h-3.5 text-slate-500" />
                                {isActive ? "নিষ্ক্রিয় করুন" : "সক্রিয় করুন"}
                              </button>
                              <div className="my-1 border-t border-slate-100" />
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setConfirmAction({
                                    type: "staff-delete",
                                    staff: emp,
                                    title: "স্টাফ রেকর্ড মুছে ফেলুন",
                                    description: `আপনি কি নিশ্চিতভাবে "${emp.name}"-এর রেকর্ড মুছে ফেলতে চান?`,
                                    confirmLabel: "মুছে ফেলুন",
                                    tone: "red",
                                  });
                                }}
                                className="w-full px-3.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5 text-rose-500" /> মুছুন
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

          <ServerPagination
            page={page}
            limit={limit}
            total={total}
            totalPages={totalPages}
            onPageChange={setPage}
            onLimitChange={(next) => {
              setLimit(next);
              setPage(1);
            }}
            itemLabel="জন স্টাফ"
          />
        </section>
      )}

      {/* TAB 2: Designations Table (Server-Side Paginated + Live Staff Counts) */}
      {activeTab === "designations" && (
        <section className="bg-white rounded-[8px] border border-slate-100 shadow-[0_8px_24px_-14px_rgba(15,23,42,0.12)] overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px]">
              <thead>
                <tr className="bg-[#f4f7f5] border-b border-slate-100 text-[#475569] text-xs font-extrabold">
                  <th className="w-16 px-4 py-3.5 text-center">ক্রমিক</th>
                  <th className="px-4 py-3.5 text-left">পদবীর নাম</th>
                  <th className="px-4 py-3.5 text-center">কোড</th>
                  <th className="px-4 py-3.5 text-left">বিভাগ</th>
                  <th className="px-4 py-3.5 text-center">যুক্ত স্টাফ</th>
                  <th className="px-4 py-3.5 text-center">স্ট্যাটাস</th>
                  <th className="w-28 px-4 py-3.5 text-center">অ্যাকশন</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {desigLoading ? (
                  Array.from({ length: 4 }).map((_, idx) => (
                    <tr key={`desig-skel-${idx}`} className="animate-pulse">
                      <td className="px-4 py-4"><div className="h-3 w-6 bg-slate-200 rounded mx-auto" /></td>
                      <td className="px-4 py-4"><div className="h-3.5 w-40 bg-slate-200 rounded" /></td>
                      <td className="px-4 py-4"><div className="h-5 w-16 bg-slate-200 rounded mx-auto" /></td>
                      <td className="px-4 py-4"><div className="h-3 w-24 bg-slate-200 rounded" /></td>
                      <td className="px-4 py-4"><div className="h-6 w-12 bg-slate-200 rounded-md mx-auto" /></td>
                      <td className="px-4 py-4"><div className="h-6 w-16 bg-slate-200 rounded-full mx-auto" /></td>
                      <td className="px-4 py-4"><div className="h-6 w-16 bg-slate-100 rounded mx-auto" /></td>
                    </tr>
                  ))
                ) : desigRows.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="py-16 text-center">
                      <div className="w-14 h-14 mx-auto rounded-full bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center mb-3">
                        <Award className="w-7 h-7" />
                      </div>
                      <p className="text-sm font-bold text-slate-700">কোনো পদবী পাওয়া যায়নি</p>
                      <p className="text-xs text-slate-400 mt-1">
                        উপরের "নতুন পদবী" বাটনে ক্লিক করে পদবী তৈরি করুন।
                      </p>
                    </td>
                  </tr>
                ) : (
                  desigRows.map((desg, idx) => {
                    const did = desg.id || desg._id;
                    const isActive = desg.status !== "inactive";
                    return (
                      <tr key={did} className="hover:bg-[#f7faf8] transition-colors">
                        <td className="px-4 py-3.5 text-center text-xs font-bold text-slate-500">
                          {toBnNumber((desigPage - 1) * desigLimit + idx + 1)}
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="text-sm font-bold text-slate-800">{desg.name || desg.title}</span>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span className="px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-600 text-xs font-bold">
                            {desg.code || "—"}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-sm font-semibold text-slate-600">
                          {desg.department || "সকল বিভাগ"}
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <button
                            type="button"
                            onClick={() => {
                              setFilters({ ...DEFAULT_FILTERS, designation_id: String(did) });
                              setPage(1);
                              switchTab("staff");
                            }}
                            className="inline-flex items-center justify-center min-w-[44px] px-2.5 py-1 rounded-md bg-[#e8f5f0] text-[#123628] text-xs font-extrabold hover:bg-[#d5eee3] transition-colors cursor-pointer"
                            title="এই পদবীর স্টাফদের দেখুন"
                          >
                            {toBnNumber(desg.employeeCount || 0)} জন
                          </button>
                        </td>
                        <td className="px-4 py-3.5 text-center">
                          <span
                            className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-extrabold ${
                              isActive
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200/70"
                                : "bg-slate-100 text-slate-500 border border-slate-200/70"
                            }`}
                          >
                            {isActive ? "সক্রিয়" : "নিষ্ক্রিয়"}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingDesig(desg);
                                setDesigModalOpen(true);
                              }}
                              className="p-2 rounded-lg text-[#1C7D5A] hover:bg-[#e8f5f0] transition-colors cursor-pointer"
                              title="এডিট"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmAction({
                                  type: "desig-delete",
                                  desig: desg,
                                  title: "পদবী মুছে ফেলুন",
                                  description:
                                    desg.employeeCount > 0
                                      ? `"${desg.name}" পদবীতে ${toBnNumber(desg.employeeCount)} জন স্টাফ যুক্ত আছেন। মুছে ফেললে তাদের পদবী খালি হয়ে যাবে। আপনি কি নিশ্চিত?`
                                      : `আপনি কি নিশ্চিতভাবে "${desg.name}" পদবীটি মুছে ফেলতে চান?`,
                                  confirmLabel: "মুছে ফেলুন",
                                  tone: "red",
                                })
                              }
                              className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 transition-colors cursor-pointer"
                              title="মুছুন"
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
            page={desigPage}
            limit={desigLimit}
            total={desigTotal}
            totalPages={desigTotalPages}
            onPageChange={setDesigPage}
            onLimitChange={(next) => {
              setDesigLimit(next);
              setDesigPage(1);
            }}
            itemLabel="টি পদবী"
          />
        </section>
      )}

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
                <h2 className="text-base font-extrabold text-[#123628]">স্টাফ ফিল্টার</h2>
              </div>
              <button
                type="button"
                onClick={() => setIsFilterOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">স্ট্যাটাস</label>
                <select
                  value={draftFilters.status}
                  onChange={(e) => setDraftFilters((p) => ({ ...p, status: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-sm font-medium bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#1C7D5A]"
                >
                  <option value="all">সকল স্ট্যাটাস</option>
                  <option value="active">সক্রিয়</option>
                  <option value="inactive">নিষ্ক্রিয়</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">ভূমিকা (Role)</label>
                <select
                  value={draftFilters.role}
                  onChange={(e) => setDraftFilters((p) => ({ ...p, role: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-sm font-medium bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#1C7D5A]"
                >
                  <option value="all">সকল ভূমিকা</option>
                  {Object.entries(ROLE_LABELS).map(([k, lbl]) => (
                    <option key={k} value={k}>{lbl}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">পদবী</label>
                <select
                  value={draftFilters.designation_id}
                  onChange={(e) => setDraftFilters((p) => ({ ...p, designation_id: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-sm font-medium bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#1C7D5A]"
                >
                  <option value="all">সকল পদবী</option>
                  {allDesignations.map((d) => (
                    <option key={d.id || d._id} value={String(d.id || d._id)}>
                      {d.name || d.title}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">বিভাগ</label>
                <select
                  value={draftFilters.department}
                  onChange={(e) => setDraftFilters((p) => ({ ...p, department: e.target.value }))}
                  className="w-full px-3.5 py-2.5 text-sm font-medium bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:border-[#1C7D5A]"
                >
                  <option value="all">সকল বিভাগ</option>
                  {DEPARTMENT_OPTIONS.map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setDraftFilters(DEFAULT_FILTERS);
                  setFilters(DEFAULT_FILTERS);
                  setPage(1);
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
                    setFilters(draftFilters);
                    setPage(1);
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

      {/* Add / Edit Staff Modal */}
      {staffModalOpen && (
        <StaffFormModal
          initialStaff={editingStaff}
          designations={allDesignations}
          onQuickAddDesignation={() => {
            setEditingDesig(null);
            setDesigModalOpen(true);
          }}
          onClose={() => {
            setStaffModalOpen(false);
            setEditingStaff(null);
          }}
          onSaved={() => {
            setStaffModalOpen(false);
            setEditingStaff(null);
            fetchStaff();
            if (activeTab === "designations") fetchDesignationsTab();
          }}
        />
      )}

      {/* Staff Profile View Modal */}
      {viewingStaff && (
        <StaffDetailModal
          staff={viewingStaff}
          onClose={() => setViewingStaff(null)}
          onEdit={(s) => {
            setViewingStaff(null);
            setEditingStaff(s);
            setStaffModalOpen(true);
          }}
          onGoIdCard={(s) => {
            setViewingStaff(null);
            navigate(`/admin/card/employee?staffId=${s.id || s._id}`);
          }}
          onGoSalary={(s) => {
            setViewingStaff(null);
            navigate(`/admin/employee/salary?search=${encodeURIComponent(s.employeeID || s.name)}`);
          }}
        />
      )}

      {/* Add / Edit Designation Modal */}
      {desigModalOpen && (
        <DesignationModal
          initialData={editingDesig}
          busy={actionBusy}
          onClose={() => {
            setDesigModalOpen(false);
            setEditingDesig(null);
          }}
          onSave={handleSaveDesignation}
        />
      )}

      {/* Confirm Action Modal */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-[140] bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => !actionBusy && setConfirmAction(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white rounded-2xl p-6 text-center shadow-2xl border border-slate-100 animate-in zoom-in-95 duration-150"
          >
            <div
              className={`w-14 h-14 mx-auto rounded-2xl flex items-center justify-center mb-4 ${
                confirmAction.tone === "red"
                  ? "bg-rose-50 text-rose-500"
                  : confirmAction.tone === "green"
                    ? "bg-emerald-50 text-[#1C7D5A]"
                    : "bg-amber-50 text-amber-600"
              }`}
            >
              <AlertTriangle className="w-7 h-7" />
            </div>
            <h3 className="text-base font-extrabold text-slate-900">{confirmAction.title}</h3>
            <p className="text-xs sm:text-sm text-slate-500 mt-2 leading-relaxed">
              {confirmAction.description}
            </p>
            <div className="flex items-center gap-3 mt-6">
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => setConfirmAction(null)}
                className="flex-1 py-2.5 rounded-xl bg-slate-100 text-slate-700 text-xs font-extrabold hover:bg-slate-200 cursor-pointer disabled:opacity-50"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={executeConfirmedAction}
                className={`flex-1 py-2.5 rounded-xl text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 ${
                  confirmAction.tone === "red"
                    ? "bg-rose-600 hover:bg-rose-700"
                    : confirmAction.tone === "green"
                      ? "bg-[#1C7D5A] hover:bg-[#166649]"
                      : "bg-amber-500 hover:bg-amber-600"
                }`}
              >
                {actionBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {confirmAction.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default EmployeeList;
