import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  Search,
  SlidersHorizontal,
  Users,
  UserCheck,
  ArrowLeftRight,
  Archive,
  MoreHorizontal,
  Eye,
  QrCode,
  Pencil,
  Trash2,
  X,
  RotateCcw,
  FileText,
  Download,
  UserPlus,
  Loader2,
  CheckCircle2,
  AlertTriangle,
} from "lucide-react";
import { toPng } from "html-to-image";
import { jsPDF } from "jspdf";
import { toast } from "react-hot-toast";
import axiosInstance from "../../api/axiosInstance";
import { useAuth } from "../../context/AuthContext";
import ExportMenu from "../../components/ExportMenu";
import ServerPagination from "../../components/ServerPagination";
import AdmissionFormPdfTemplate from "../../components/AdmissionFormPdfTemplate";
import {
  toBnNumber,
  getStudentInitials,
  getAvatarTone,
  downloadBackendCsv,
  downloadBackendExcel,
  downloadBackendPdf,
  ACADEMIC_YEAR_OPTIONS,
  STUDENT_STATUS_META,
  useDebouncedValue,
} from "../../utils/admissionHelpers";

const DEFAULT_FILTERS = {
  academicYear: "all",
  class_id: "all",
  section_id: "all",
  gender: "all",
  status: "all",
  residential_type: "all",
};

const BLANK_FORM_DATA = {
  academicYear: String(new Date().getFullYear()),
  admissionDate: "",
  position: "",
  students: [{ firstName: "", gender: "", dateOfBirth: "", bloodGroup: "", class_id: "", section_id: "" }],
  guardian: {},
};

const buildStudentFormData = (st, fallbackRow = {}) => {
  const g = st.guardian || {};
  const admIso = st.admissionDate
    ? new Date(st.admissionDate).toISOString().split("T")[0]
    : "";
  const dobIso = st.dateOfBirth
    ? new Date(st.dateOfBirth).toISOString().split("T")[0]
    : "";
  const resType =
    st.residentialType ||
    st.boarding?.residential_type ||
    (st.hostel?.required ? "Residential" : "Non-Residential");

  return {
    academicYear: st.academicYear || fallbackRow.academicYear || "",
    admissionDate: admIso,
    position: st.position || "Existing",
    admissionExamName: st.admissionExamName || "",
    admissionExamResult: st.admissionExamResult || "",
    students: [
      {
        student_id: st.student_id || fallbackRow.student_id || "",
        firstName: st.fullName || st.firstName || fallbackRow.fullName || fallbackRow.firstName || "",
        gender: st.gender || fallbackRow.gender || "",
        dateOfBirth: dobIso,
        bloodGroup: st.bloodGroup || "",
        class_id: st.class_id || fallbackRow.class_id || "",
        section_id: st.section_id || fallbackRow.section_id || "",
        class: st.className || st.class?.name || fallbackRow.className || "",
        section: st.sectionName || st.section?.name || fallbackRow.sectionName || "",
        photo: st.photo || fallbackRow.photo || "",
        residentialType: resType,
        boarding: st.boarding || {
          enrolled: resType !== "Non-Residential",
          residential_type: resType,
        },
        transport: st.transport || {},
        note: st.note || "",
        fees: st.fees || {},
      },
    ],
    guardian: {
      fatherName: g.fatherName || fallbackRow.guardianName || "",
      fatherOccupation: g.fatherOccupation || "",
      motherName: g.motherName || "",
      motherOccupation: g.motherOccupation || "",
      contact: g.contact || fallbackRow.guardianPhone || "",
      motherContact: g.motherContact || "",
      email: g.email || "",
      localGuardianName: g.localGuardianName || "",
      localGuardianOccupation: g.localGuardianOccupation || "",
      localGuardianRelation: g.localGuardianRelation || "",
      presentAddress: g.presentAddress || g.address || st.presentAddress || "",
      permanentAddress: g.permanentAddress || g.address || st.permanentAddress || "",
      address: g.address || "",
    },
  };
};

const StudentList = () => {
  const navigate = useNavigate();
  const { currentMadrasa } = useAuth();

  // Search & server-side filters
  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 350);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [draftFilters, setDraftFilters] = useState(DEFAULT_FILTERS);
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  // Server-side pagination state
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [students, setStudents] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [summary, setSummary] = useState({ total: 0, active: 0, transferred: 0, archived: 0 });
  const [loading, setLoading] = useState(true);

  // Filter dropdown reference data (from backend)
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);

  // Row selection & action menu
  const [selectedIds, setSelectedIds] = useState([]);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [downloadingBlankForm, setDownloadingBlankForm] = useState(false);
  const blankFormRef = useRef(null);

  // Student admission form view & download modal
  const [formModal, setFormModal] = useState(null);
  const [downloadingStudentForm, setDownloadingStudentForm] = useState(false);
  const studentFormRef = useRef(null);

  // Confirmation modal for transfer / archive / restore / delete / bulk
  const [confirmAction, setConfirmAction] = useState(null);
  const [actionBusy, setActionBusy] = useState(false);

  // Track latest request ID to discard stale responses under rapid typing
  const reqSeqRef = useRef(0);

  // Load classes once for filter modal
  useEffect(() => {
    let active = true;
    axiosInstance
      .get("/v1/classes")
      .then((res) => {
        if (active && res.data?.success) setClasses(res.data.data || []);
      })
      .catch(() => { });
    return () => {
      active = false;
    };
  }, []);

  // Load sections for selected class inside filter modal (backend-filtered)
  useEffect(() => {
    if (!isFilterOpen || draftFilters.class_id === "all") {
      setSections([]);
      return;
    }
    let active = true;
    axiosInstance
      .get("/v1/sections", { params: { class_id: draftFilters.class_id } })
      .then((res) => {
        if (active && res.data?.success) setSections(res.data.data || []);
      })
      .catch(() => { });
    return () => {
      active = false;
    };
  }, [isFilterOpen, draftFilters.class_id]);

  // Close action menu on outside click / Escape
  useEffect(() => {
    if (!openMenuId) return;
    const onClick = () => setOpenMenuId(null);
    const onKey = (e) => {
      if (e.key === "Escape") setOpenMenuId(null);
    };
    window.addEventListener("click", onClick);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("click", onClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [openMenuId]);

  const buildFilterParams = useCallback(
    (sourceFilters = filters) => {
      const params = {};
      if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
      if (sourceFilters.academicYear !== "all") params.academicYear = sourceFilters.academicYear;
      if (sourceFilters.class_id !== "all") params.class_id = sourceFilters.class_id;
      if (sourceFilters.section_id !== "all") params.section_id = sourceFilters.section_id;
      if (sourceFilters.gender !== "all") params.gender = sourceFilters.gender;
      if (sourceFilters.status !== "all") params.status = sourceFilters.status;
      if (sourceFilters.residential_type !== "all") params.residential_type = sourceFilters.residential_type;
      return params;
    },
    [debouncedSearch, filters]
  );

  // Main server-side paginated query
  const fetchStudents = useCallback(async () => {
    const reqId = ++reqSeqRef.current;
    setLoading(true);
    try {
      const params = {
        ...buildFilterParams(filters),
        page,
        limit,
        includeSummary: "true",
      };
      const res = await axiosInstance.get("/v1/students", { params });
      if (reqId !== reqSeqRef.current) return;
      if (res.data?.success) {
        setStudents(res.data.data || []);
        setTotal(Number(res.data.total || 0));
        setTotalPages(Math.max(1, Number(res.data.totalPages || 1)));
        if (res.data.summary) setSummary(res.data.summary);
        setSelectedIds([]);
      }
    } catch (err) {
      if (reqId !== reqSeqRef.current) return;
      console.error("Failed to fetch students:", err);
      toast.error(err.response?.data?.message || "শিক্ষার্থী তালিকা লোড করা যায়নি");
    } finally {
      if (reqId === reqSeqRef.current) setLoading(false);
    }
  }, [buildFilterParams, filters, page, limit]);

  useEffect(() => {
    fetchStudents();
  }, [fetchStudents]);

  // Reset to page 1 when search changes
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const activeFilterCount = Object.values(filters).filter((v) => v !== "all").length;

  const openFilterModal = () => {
    setDraftFilters(filters);
    setIsFilterOpen(true);
  };

  const applyFilters = () => {
    setFilters(draftFilters);
    setPage(1);
    setIsFilterOpen(false);
  };

  const resetFilters = () => {
    setDraftFilters(DEFAULT_FILTERS);
    setFilters(DEFAULT_FILTERS);
    setPage(1);
    setIsFilterOpen(false);
  };

  const handleStatClick = (targetStatus) => {
    setFilters((prev) => ({
      ...prev,
      status: prev.status === targetStatus ? "all" : targetStatus,
    }));
    setPage(1);
  };

  const allOnPageSelected = students.length > 0 && students.every((s) => selectedIds.includes(s.id));
  const toggleSelectAll = () => {
    if (allOnPageSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(students.map((s) => s.id));
    }
  };
  const toggleSelectOne = (id) => {
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  // Server-side export handlers (PDF / Excel / CSV)
  const getExportParams = () => {
    const params = buildFilterParams(filters);
    if (selectedIds.length > 0) params.ids = selectedIds.join(",");
    return params;
  };

  const handleExportCSV = async () => {
    setExporting(true);
    try {
      await downloadBackendCsv("/v1/students/export", getExportParams(), "students-list");
      toast.success("CSV ফাইল ডাউনলোড হয়েছে");
    } catch (err) {
      toast.error(err.response?.data?.message || "CSV ডাউনলোড ব্যর্থ হয়েছে");
    } finally {
      setExporting(false);
    }
  };

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      const result = await downloadBackendExcel(
        "/v1/students/export",
        getExportParams(),
        "Students",
        "students-list"
      );
      if (result.truncated) {
        toast("সর্বোচ্চ ৫,০০০ রেকর্ড এক্সপোর্ট করা হয়েছে", { icon: "ℹ️" });
      } else {
        toast.success("Excel ফাইল ডাউনলোড হয়েছে");
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "Excel ডাউনলোড ব্যর্থ হয়েছে");
    } finally {
      setExporting(false);
    }
  };

  const handleExportPDF = async () => {
    setExporting(true);
    try {
      await downloadBackendPdf("/v1/students/export", getExportParams(), {
        title: "শিক্ষার্থী ব্যবস্থাপনা তালিকা",
        madrasa: currentMadrasa,
      });
    } catch (err) {
      toast.error(err.response?.data?.message || "PDF তৈরি ব্যর্থ হয়েছে");
    } finally {
      setExporting(false);
    }
  };

  // Download blank admission form PDF
  const handleDownloadBlankForm = async () => {
    if (!blankFormRef.current) {
      navigate("/admin/admission/create");
      return;
    }
    setDownloadingBlankForm(true);
    try {
      const dataUrl = await toPng(blankFormRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: "#ffffff",
      });
      const pdf = new jsPDF("p", "mm", "a4");
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      pdf.addImage(dataUrl, "PNG", 0, 0, pdfWidth, pdfHeight);
      pdf.save(`admission-form-blank.pdf`);
      toast.success("খালি ভর্তি ফর্ম ডাউনলোড হয়েছে");
    } catch {
      toast.error("ভর্তি ফর্ম তৈরি করা যায়নি");
    } finally {
      setDownloadingBlankForm(false);
    }
  };

  // Open student admission form view/download modal
  const handleOpenStudentForm = async (student) => {
    const sid = student.id;
    setFormModal({ student, formData: null, loading: true });
    try {
      const res = await axiosInstance.get(`/v1/students/${sid}`);
      const fullStudent = res.data?.success && res.data?.data ? res.data.data : student;
      setFormModal({
        student,
        formData: buildStudentFormData(fullStudent, student),
        loading: false,
      });
    } catch {
      setFormModal({
        student,
        formData: buildStudentFormData(student, student),
        loading: false,
      });
      toast.error("সম্পূর্ণ তথ্য লোড করা যায়নি, সংক্ষিপ্ত ফর্ম দেখানো হচ্ছে");
    }
  };

  // Download viewed student's admission form as PDF
  const handleDownloadStudentForm = async () => {
    if (!studentFormRef.current || !formModal?.formData) return;
    setDownloadingStudentForm(true);
    try {
      const dataUrl = await toPng(studentFormRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: "#ffffff",
      });
      const pdf = new jsPDF("p", "mm", "a4");
      const pdfWidth = pdf.internal.pageSize.getWidth();
      const pdfHeight = pdf.internal.pageSize.getHeight();
      pdf.addImage(dataUrl, "PNG", 0, 0, pdfWidth, pdfHeight);
      const fileSlug =
        formModal.formData.students?.[0]?.student_id ||
        formModal.student?.student_id ||
        formModal.student?.id ||
        "student";
      pdf.save(`admission-form-${fileSlug}.pdf`);
      toast.success("ভর্তি ফর্ম ডাউনলোড হয়েছে");
    } catch {
      toast.error("ভর্তি ফর্ম ডাউনলোড করা যায়নি");
    } finally {
      setDownloadingStudentForm(false);
    }
  };

  // Confirmed mutations (transfer / archive / activate / delete / bulk)
  const executeConfirmedAction = async () => {
    if (!confirmAction) return;
    setActionBusy(true);
    try {
      if (confirmAction.type === "delete") {
        await axiosInstance.delete(`/v1/students/${confirmAction.student.id}`);
        toast.success("শিক্ষার্থীর রেকর্ড মুছে ফেলা হয়েছে");
      } else if (confirmAction.type === "status") {
        const res = await axiosInstance.patch(`/v1/students/${confirmAction.student.id}/status`, {
          status: confirmAction.targetStatus,
        });
        toast.success(res.data?.message || "স্ট্যাটাস আপডেট হয়েছে");
      } else if (confirmAction.type === "bulk-status") {
        const res = await axiosInstance.patch("/v1/students/bulk-status", {
          ids: confirmAction.ids,
          status: confirmAction.targetStatus,
        });
        toast.success(res.data?.message || "স্ট্যাটাস আপডেট হয়েছে");
      }
      setConfirmAction(null);
      fetchStudents();
    } catch (err) {
      toast.error(err.response?.data?.message || "অপারেশন সম্পন্ন করা যায়নি");
    } finally {
      setActionBusy(false);
    }
  };

  const statCards = [
    {
      key: "all",
      label: "মোট শিক্ষার্থী",
      value: summary.total,
      icon: Users,
      topBorder: "border-t-[#123628]",
      iconBg: "bg-[#e7f3ee]",
      iconColor: "text-[#123628]",
      activeRing: filters.status === "all",
    },
    {
      key: "Active",
      label: "সক্রিয়",
      value: summary.active,
      icon: UserCheck,
      topBorder: "border-t-[#1C7D5A]",
      iconBg: "bg-[#e7f8ef]",
      iconColor: "text-[#1C7D5A]",
      activeRing: filters.status === "Active",
    },
    {
      key: "Transferred",
      label: "ট্রান্সফার",
      value: summary.transferred,
      icon: ArrowLeftRight,
      topBorder: "border-t-[#EAB33C]",
      iconBg: "bg-[#fef7e6]",
      iconColor: "text-[#1e293b]",
      activeRing: filters.status === "Transferred",
    },
    {
      key: "Archived",
      label: "আর্কাইভ",
      value: summary.archived,
      icon: Archive,
      topBorder: "border-t-[#F59E0B]",
      iconBg: "bg-[#fff6e0]",
      iconColor: "text-[#d97706]",
      activeRing: filters.status === "Archived",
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
              <Users className="w-3.5 h-3.5 text-[#EAB33C]" />
              শিক্ষার্থী মডিউল
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
              শিক্ষার্থী ব্যবস্থাপনা
            </h1>
            <p className="text-xs sm:text-sm text-emerald-50/85 max-w-xl leading-relaxed">
              ভর্তি, প্রোফাইল, ID কার্ড ও আর্কাইভ — সবকিছু এক প্ল্যাটফর্মে, নিরাপদ ও দ্রুত।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={downloadingBlankForm}
              onClick={handleDownloadBlankForm}
              className="px-5 py-2.5 rounded-lg bg-white text-[#123628] hover:bg-emerald-50 text-sm font-extrabold shadow-xs transition-all inline-flex items-center gap-2 cursor-pointer disabled:opacity-70"
            >
              {downloadingBlankForm ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FileText className="w-4 h-4 text-[#1C7D5A]" />
              )}
              ভর্তি ফরম
            </button>
            <button
              type="button"
              onClick={() => navigate("/admin/admission/create")}
              className="px-5 py-2.5 rounded-lg bg-[#EAB33C] hover:bg-[#dca229] text-white text-sm font-extrabold transition-all inline-flex items-center gap-2 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              নতুন ভর্তি
            </button>
          </div>
        </div>
      </section>

      {/* 4 KPI Summary Cards (Strictly from Backend Aggregate Query) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => handleStatClick(card.key)}
              className={`text-left bg-white rounded-xl border border-slate-100 border-t-[3px] ${card.topBorder} px-5 py-4 shadow-[0_6px_18px_-10px_rgba(15,23,42,0.12)] hover:shadow-md transition-all cursor-pointer ${card.activeRing && card.key !== "all" ? "ring-2 ring-[#1C7D5A]/30" : ""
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
            placeholder="Search by Name, Roll or Student ID..."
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
            onClick={openFilterModal}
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
          {filters.academicYear !== "all" && (
            <span className="px-2.5 py-1 rounded-full bg-[#e8f5f0] text-[#123628] font-bold">
              সেশন: {filters.academicYear}
            </span>
          )}
          {filters.class_id !== "all" && (
            <span className="px-2.5 py-1 rounded-full bg-[#e8f5f0] text-[#123628] font-bold">
              ক্লাস: {classes.find((c) => String(c._id || c.id) === String(filters.class_id))?.name || filters.class_id}
            </span>
          )}
          {filters.gender !== "all" && (
            <span className="px-2.5 py-1 rounded-full bg-[#e8f5f0] text-[#123628] font-bold">
              লিঙ্গ: {filters.gender === "Male" ? "ছাত্র" : filters.gender === "Female" ? "ছাত্রী" : "অন্যান্য"}
            </span>
          )}
          {filters.status !== "all" && (
            <span className="px-2.5 py-1 rounded-full bg-[#e8f5f0] text-[#123628] font-bold">
              স্ট্যাটাস: {STUDENT_STATUS_META[filters.status]?.label || filters.status}
            </span>
          )}
          {filters.residential_type !== "all" && (
            <span className="px-2.5 py-1 rounded-full bg-[#e8f5f0] text-[#123628] font-bold">
              ধরন:{" "}
              {filters.residential_type === "Residential"
                ? "আবাসিক"
                : filters.residential_type === "Lillah"
                  ? "লিল্লাহ"
                  : "অনাবাসিক"}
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

      {/* Bulk action strip */}
      {selectedIds.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#e8f5f0] border border-[#1C7D5A]/25">
          <span className="text-xs sm:text-sm font-bold text-[#123628]">
            {toBnNumber(selectedIds.length)} জন শিক্ষার্থী নির্বাচিত হয়েছে
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setConfirmAction({
                  type: "bulk-status",
                  ids: selectedIds,
                  targetStatus: "Transferred",
                  title: "নির্বাচিত শিক্ষার্থীদের ট্রান্সফার করুন",
                  description: `${toBnNumber(selectedIds.length)} জন শিক্ষার্থীর স্ট্যাটাস 'ট্রান্সফার' করতে চান?`,
                  confirmLabel: "ট্রান্সফার করুন",
                  tone: "amber",
                })
              }
              className="px-3 py-1.5 rounded-lg bg-white border border-amber-200 text-amber-700 text-xs font-bold hover:bg-amber-50 cursor-pointer"
            >
              ট্রান্সফার
            </button>
            <button
              type="button"
              onClick={() =>
                setConfirmAction({
                  type: "bulk-status",
                  ids: selectedIds,
                  targetStatus: "Archived",
                  title: "নির্বাচিত শিক্ষার্থীদের আর্কাইভ করুন",
                  description: `${toBnNumber(selectedIds.length)} জন শিক্ষার্থীকে আর্কাইভে পাঠাতে চান?`,
                  confirmLabel: "আর্কাইভ করুন",
                  tone: "amber",
                })
              }
              className="px-3 py-1.5 rounded-lg bg-white border border-orange-200 text-orange-700 text-xs font-bold hover:bg-orange-50 cursor-pointer"
            >
              আর্কাইভ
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

      {/* Main Paginated Student Table */}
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
                <th className="px-4 py-3.5 text-left">শিক্ষার্থী</th>
                <th className="px-4 py-3.5 text-left">ক্লাস</th>
                <th className="px-4 py-3.5 text-center">রোল</th>
                <th className="px-4 py-3.5 text-left">অভিভাবক</th>
                <th className="px-4 py-3.5 text-left">মোবাইল</th>
                <th className="px-4 py-3.5 text-center">স্ট্যাটাস</th>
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
                          <div className="h-2.5 w-24 bg-slate-100 rounded" />
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4"><div className="h-3 w-24 bg-slate-200 rounded" /></td>
                    <td className="px-4 py-4"><div className="h-6 w-12 bg-slate-200 rounded-md mx-auto" /></td>
                    <td className="px-4 py-4"><div className="h-3 w-24 bg-slate-200 rounded" /></td>
                    <td className="px-4 py-4"><div className="h-3 w-28 bg-slate-200 rounded" /></td>
                    <td className="px-4 py-4"><div className="h-6 w-16 bg-slate-200 rounded-full mx-auto" /></td>
                    <td className="px-4 py-4"><div className="h-6 w-6 bg-slate-100 rounded-full mx-auto" /></td>
                  </tr>
                ))
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center">
                    <div className="w-14 h-14 mx-auto rounded-full bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center mb-3">
                      <Users className="w-7 h-7" />
                    </div>
                    <p className="text-sm font-bold text-slate-700">কোনো শিক্ষার্থী পাওয়া যায়নি</p>
                    <p className="text-xs text-slate-400 mt-1">
                      ফিল্টার পরিবর্তন করুন অথবা নতুন শিক্ষার্থী ভর্তি করুন।
                    </p>
                  </td>
                </tr>
              ) : (
                students.map((student, idx) => {
                  const sid = student.id || student._id;
                  const statusMeta =
                    STUDENT_STATUS_META[student.admissionStatus] || STUDENT_STATUS_META.Active;
                  const displayName =
                    student.fullName || `${student.firstName || ""} ${student.lastName || ""}`.trim();
                  const genderBn =
                    student.gender === "Male" ? "ছাত্র" : student.gender === "Female" ? "ছাত্রী" : "অন্যান্য";
                  const classDisplay = student.sectionName
                    ? `${student.className || "—"} (${student.sectionName})`
                    : student.className || "—";
                  const openUp = students.length >= 4 && idx >= students.length - 2;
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
                          aria-label={`Select ${displayName}`}
                          className="w-4 h-4 rounded-full accent-[#1C7D5A] border-slate-300 cursor-pointer"
                        />
                      </td>

                      {/* Student Avatar + Name + Gender/Session */}
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          {student.photo ? (
                            <img
                              src={student.photo}
                              alt={displayName}
                              loading="lazy"
                              className="w-10 h-10 rounded-full object-cover border border-amber-200 shrink-0"
                            />
                          ) : (
                            <div
                              className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 shadow-xs ${getAvatarTone(sid)}`}
                            >
                              {getStudentInitials(displayName)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <button
                              type="button"
                              onClick={() => navigate(`/admin/student/profile/${sid}`)}
                              className="text-sm font-bold text-slate-800 hover:text-[#1C7D5A] transition-colors text-left cursor-pointer truncate block max-w-[200px]"
                            >
                              {displayName}
                            </button>
                            <p className="text-[11px] font-semibold text-slate-400">
                              {genderBn} · সেশন {student.academicYear || "—"}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap text-sm font-semibold text-slate-700">
                        {classDisplay}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap text-center">
                        <span className="inline-flex items-center justify-center min-w-[44px] px-2.5 py-1 rounded-md bg-[#e8f5f0] text-[#123628] text-xs font-extrabold">
                          {student.roll_number || "—"}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap text-sm font-semibold text-slate-700">
                        {student.guardianName || "—"}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap text-xs sm:text-sm font-semibold text-slate-600 font-outfit">
                        {student.guardianPhone || "—"}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap text-center">
                        <span
                          className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-extrabold ${statusMeta.badgeClass}`}
                        >
                          {statusMeta.label}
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
                            className={`absolute right-4 ${openUp ? "bottom-12" : "top-12"
                              } z-50 w-44 rounded-xl bg-white border border-slate-100 shadow-[0_14px_34px_-10px_rgba(15,23,42,0.22)] py-1.5 text-left animate-in fade-in zoom-in-95 duration-150`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                navigate(`/admin/student/profile/${sid}`);
                              }}
                              className="w-full px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-[#f4f7f5] flex items-center gap-2.5 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5 text-slate-500" />
                              প্রোফাইল
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                navigate(`/admin/card/student?studentId=${sid}`);
                              }}
                              className="w-full px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-[#f4f7f5] flex items-center gap-2.5 cursor-pointer"
                            >
                              <QrCode className="w-3.5 h-3.5 text-slate-500" />
                              ID কার্ড
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                handleOpenStudentForm(student);
                              }}
                              className="w-full px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-[#f4f7f5] flex items-center gap-2.5 cursor-pointer"
                            >
                              <FileText className="w-3.5 h-3.5 text-[#1C7D5A]" />
                              ভর্তি ফর্ম
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                navigate(`/admin/admission/create?edit=true&id=${sid}`);
                              }}
                              className="w-full px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-[#f4f7f5] flex items-center gap-2.5 cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5 text-slate-500" />
                              এডিট
                            </button>

                            <div className="my-1 border-t border-slate-100" />

                            {student.admissionStatus !== "Active" ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setConfirmAction({
                                    type: "status",
                                    student,
                                    targetStatus: "Active",
                                    title: "শিক্ষার্থী সক্রিয় করুন",
                                    description: `'${displayName}'-কে পুনরায় সক্রিয় তালিকায় ফিরিয়ে আনতে চান?`,
                                    confirmLabel: "সক্রিয় করুন",
                                    tone: "emerald",
                                  });
                                }}
                                className="w-full px-3.5 py-2 text-xs font-bold text-[#1C7D5A] hover:bg-emerald-50 flex items-center gap-2.5 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                সক্রিয় করুন
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setConfirmAction({
                                    type: "status",
                                    student,
                                    targetStatus: "Transferred",
                                    title: "শিক্ষার্থী ট্রান্সফার করুন",
                                    description: `'${displayName}'-এর স্ট্যাটাস 'ট্রান্সফার' হিসেবে পরিবর্তন করতে চান?`,
                                    confirmLabel: "ট্রান্সফার করুন",
                                    tone: "amber",
                                  });
                                }}
                                className="w-full px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-amber-50/70 flex items-center gap-2.5 cursor-pointer"
                              >
                                <ArrowLeftRight className="w-3.5 h-3.5 text-slate-600" />
                                ট্রান্সফার
                              </button>
                            )}

                            {student.admissionStatus !== "Archived" && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  setConfirmAction({
                                    type: "status",
                                    student,
                                    targetStatus: "Archived",
                                    title: "শিক্ষার্থী আর্কাইভ করুন",
                                    description: `'${displayName}'-কে আর্কাইভ তালিকায় সরিয়ে নিতে চান?`,
                                    confirmLabel: "আর্কাইভ করুন",
                                    tone: "amber",
                                  });
                                }}
                                className="w-full px-3.5 py-2 text-xs font-bold text-[#d97706] hover:bg-amber-50 flex items-center gap-2.5 cursor-pointer"
                              >
                                <Archive className="w-3.5 h-3.5 text-[#d97706]" />
                                আর্কাইভ
                              </button>
                            )}

                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                setConfirmAction({
                                  type: "delete",
                                  student,
                                  title: "শিক্ষার্থীর রেকর্ড মুছুন",
                                  description: `আপনি কি নিশ্চিতভাবে '${displayName}'-এর রেকর্ড মুছে ফেলতে চান?`,
                                  confirmLabel: "মুছে ফেলুন",
                                  tone: "rose",
                                });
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
          itemLabel="জন শিক্ষার্থী"
        />
      </section>

      {/* Compact Filter Modal */}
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
                <h2 className="text-base font-extrabold text-[#123628]">শিক্ষার্থী ফিল্টার</h2>
              </div>
              <button
                type="button"
                onClick={() => setIsFilterOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">সেশন / শিক্ষাবর্ষ</label>
                <select
                  value={draftFilters.academicYear}
                  onChange={(e) => setDraftFilters((p) => ({ ...p, academicYear: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1C7D5A]"
                >
                  <option value="all">সকল সেশন</option>
                  {ACADEMIC_YEAR_OPTIONS.map((yr) => (
                    <option key={yr.value} value={yr.value}>
                      {yr.label} ({yr.value})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">স্ট্যাটাস</label>
                <select
                  value={draftFilters.status}
                  onChange={(e) => setDraftFilters((p) => ({ ...p, status: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1C7D5A]"
                >
                  <option value="all">সকল স্ট্যাটাস</option>
                  <option value="Active">সক্রিয়</option>
                  <option value="Transferred">ট্রান্সফার</option>
                  <option value="Archived">আর্কাইভ</option>
                  <option value="Passed">উত্তীর্ণ</option>
                  <option value="Suspended">স্থগিত</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">ক্লাস / শ্রেণি</label>
                <select
                  value={draftFilters.class_id}
                  onChange={(e) =>
                    setDraftFilters((p) => ({ ...p, class_id: e.target.value, section_id: "all" }))
                  }
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1C7D5A]"
                >
                  <option value="all">সকল ক্লাস</option>
                  {classes.map((c) => (
                    <option key={c._id || c.id} value={c._id || c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">সেকশন / শাখা</label>
                <select
                  disabled={draftFilters.class_id === "all"}
                  value={draftFilters.section_id}
                  onChange={(e) => setDraftFilters((p) => ({ ...p, section_id: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1C7D5A] disabled:bg-slate-50 disabled:text-slate-400"
                >
                  <option value="all">সকল সেকশন</option>
                  {sections.map((sec) => (
                    <option key={sec._id || sec.id} value={sec._id || sec.id}>
                      {sec.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">লিঙ্গ</label>
                <select
                  value={draftFilters.gender}
                  onChange={(e) => setDraftFilters((p) => ({ ...p, gender: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1C7D5A]"
                >
                  <option value="all">সকল</option>
                  <option value="Male">ছাত্র (পুরুষ)</option>
                  <option value="Female">ছাত্রী (মহিলা)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">আবাসিক ধরন</label>
                <select
                  value={draftFilters.residential_type}
                  onChange={(e) => setDraftFilters((p) => ({ ...p, residential_type: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#1C7D5A]"
                >
                  <option value="all">সকল</option>
                  <option value="Residential">আবাসিক</option>
                  <option value="Non-Residential">অনাবাসিক</option>
                  <option value="Lillah">লিল্লাহ / ফ্রি</option>
                </select>
              </div>
            </div>

            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={resetFilters}
                className="px-3.5 py-2 text-xs font-bold text-slate-600 hover:text-rose-600 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                রিসেট করুন
              </button>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsFilterOpen(false)}
                  className="px-4 py-2 rounded-[8px] border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  বাতিল
                </button>
                <button
                  type="button"
                  onClick={applyFilters}
                  className="px-5 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#166649] text-white text-xs font-extrabold cursor-pointer"
                >
                  প্রয়োগ করুন
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {confirmAction && (
        <div
          className="fixed inset-0 z-[130] bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => !actionBusy && setConfirmAction(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm bg-white rounded-2xl shadow-2xl p-6 space-y-4 animate-in zoom-in-95 duration-150"
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${confirmAction.tone === "rose"
                  ? "bg-rose-100 text-rose-600"
                  : confirmAction.tone === "emerald"
                    ? "bg-emerald-100 text-[#1C7D5A]"
                    : "bg-amber-100 text-amber-600"
                  }`}
              >
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-extrabold text-slate-900">{confirmAction.title}</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{confirmAction.description}</p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={actionBusy}
                onClick={() => setConfirmAction(null)}
                className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                বাতিল
              </button>
              <button
                type="button"
                disabled={actionBusy}
                onClick={executeConfirmedAction}
                className={`px-4 py-2 rounded-lg text-xs font-extrabold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 ${confirmAction.tone === "rose"
                  ? "bg-rose-600 hover:bg-rose-700"
                  : confirmAction.tone === "emerald"
                    ? "bg-[#1C7D5A] hover:bg-[#166649]"
                    : "bg-[#d97706] hover:bg-[#b45309]"
                  }`}
              >
                {actionBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {confirmAction.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Student Admission Form View & Download Modal */}
      {formModal && (
        <div
          className="fixed inset-0 z-[130] bg-slate-900/60 backdrop-blur-[2px] flex items-center justify-center p-3 sm:p-5"
          onClick={() => !downloadingStudentForm && setFormModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[880px] max-h-[92vh] bg-white rounded-2xl shadow-2xl flex flex-col overflow-hidden animate-in zoom-in-95 duration-150"
          >
            <div className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-slate-100 bg-[#f8faf9]">
              <div className="min-w-0">
                <h3 className="text-base font-extrabold text-[#123628] truncate">
                  ভর্তি ফর্ম — {formModal.student?.fullName || formModal.student?.firstName || "শিক্ষার্থী"}
                </h3>
                <p className="text-[11px] font-semibold text-slate-500">
                  আইডি: {formModal.formData?.students?.[0]?.student_id || formModal.student?.student_id || "—"}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={formModal.loading || downloadingStudentForm || !formModal.formData}
                  onClick={handleDownloadStudentForm}
                  className="px-4 py-2 rounded-lg bg-[#1C7D5A] hover:bg-[#166649] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
                >
                  {downloadingStudentForm ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5" />
                  )}
                  PDF ডাউনলোড
                </button>
                <button
                  type="button"
                  disabled={downloadingStudentForm}
                  onClick={() => setFormModal(null)}
                  aria-label="Close"
                  className="w-8 h-8 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-slate-700 hover:bg-slate-50 inline-flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto bg-slate-100 p-4 sm:p-6">
              {formModal.loading ? (
                <div className="min-h-[380px] flex flex-col items-center justify-center gap-3 text-slate-500">
                  <Loader2 className="w-7 h-7 animate-spin text-[#1C7D5A]" />
                  <p className="text-xs font-bold">ভর্তি ফর্ম লোড হচ্ছে...</p>
                </div>
              ) : (
                <div className="mx-auto w-fit shadow-lg rounded-sm overflow-hidden">
                  <AdmissionFormPdfTemplate
                    formData={formModal.formData}
                    madrasa={currentMadrasa}
                    classes={classes}
                    sections={sections}
                  />
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Hidden printable blank admission form for "ভর্তি ফরম" hero button */}
      <div className="fixed -left-[9999px] top-0 pointer-events-none" aria-hidden="true">
        <AdmissionFormPdfTemplate
          ref={blankFormRef}
          formData={BLANK_FORM_DATA}
          madrasa={currentMadrasa}
          classes={classes}
          sections={sections}
        />
        {formModal?.formData && (
          <AdmissionFormPdfTemplate
            ref={studentFormRef}
            formData={formModal.formData}
            madrasa={currentMadrasa}
            classes={classes}
            sections={sections}
          />
        )}
      </div>
    </div>
  );
};

export default StudentList;
