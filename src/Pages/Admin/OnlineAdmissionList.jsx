import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Search,
  SlidersHorizontal,
  FileText,
  CheckCircle2,
  Clock,
  XCircle,
  MoreHorizontal,
  Eye,
  UserPlus,
  X,
  RotateCcw,
  Loader2,
  Users,
  Phone,
  Ban,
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
  ONLINE_STATUS_META,
  useDebouncedValue,
} from "../../utils/admissionHelpers";

const DEFAULT_FILTERS = {
  status: "all",
  class_id: "all",
  academicYear: "all",
};

const BLANK_FORM_DATA = {
  academicYear: String(new Date().getFullYear()),
  admissionDate: "",
  position: "",
  students: [{ firstName: "", gender: "", dateOfBirth: "", bloodGroup: "", class_id: "", section_id: "" }],
  guardian: {},
};

const OnlineAdmissionList = () => {
  const navigate = useNavigate();
  const { currentMadrasa } = useAuth();

  const [searchInput, setSearchInput] = useState("");
  const debouncedSearch = useDebouncedValue(searchInput, 350);
  const [filters, setFilters] = useState(DEFAULT_FILTERS);
  const [draftFilters, setDraftFilters] = useState(DEFAULT_FILTERS);
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  // Server-side pagination state
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [applications, setApplications] = useState([]);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [stats, setStats] = useState({ total: 0, approved: 0, pending: 0, rejected: 0, cancelled: 0 });
  const [loading, setLoading] = useState(true);

  const [classes, setClasses] = useState([]);
  const [selectedIds, setSelectedIds] = useState([]);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [downloadingBlankForm, setDownloadingBlankForm] = useState(false);
  const blankFormRef = useRef(null);

  // On-demand detail modal (loads full payload_json + NIDs only when clicked!)
  const [detailApp, setDetailApp] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [statusUpdating, setStatusUpdating] = useState(false);

  const reqSeqRef = useRef(0);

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
      if (sourceFilters.status !== "all") params.status = sourceFilters.status;
      if (sourceFilters.class_id !== "all") params.class_id = sourceFilters.class_id;
      if (sourceFilters.academicYear !== "all") params.academicYear = sourceFilters.academicYear;
      return params;
    },
    [debouncedSearch, filters]
  );

  const fetchApplications = useCallback(async () => {
    const reqId = ++reqSeqRef.current;
    setLoading(true);
    try {
      const res = await axiosInstance.get("/v1/online-admission", {
        params: {
          ...buildFilterParams(filters),
          page,
          limit,
        },
      });
      if (reqId !== reqSeqRef.current) return;
      if (res.data?.success) {
        setApplications(res.data.data || []);
        setTotal(Number(res.data.total || 0));
        setTotalPages(Math.max(1, Number(res.data.totalPages || 1)));
        if (res.data.stats) setStats(res.data.stats);
        setSelectedIds([]);
      }
    } catch (err) {
      if (reqId !== reqSeqRef.current) return;
      toast.error(err.response?.data?.message || "অনলাইন আবেদন তালিকা লোড করা যায়নি");
    } finally {
      if (reqId === reqSeqRef.current) setLoading(false);
    }
  }, [buildFilterParams, filters, page, limit]);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch]);

  const openDetailModal = async (appId) => {
    setDetailLoading(true);
    setDetailApp({ id: appId });
    try {
      const res = await axiosInstance.get(`/v1/online-admission/${appId}`);
      if (res.data?.success) {
        setDetailApp(res.data.data);
      } else {
        setDetailApp(null);
        toast.error("বিস্তারিত তথ্য পাওয়া যায়নি");
      }
    } catch {
      setDetailApp(null);
      toast.error("বিস্তারিত তথ্য লোড করা যায়নি");
    } finally {
      setDetailLoading(false);
    }
  };

  const handleApproveAndEnroll = async (appId) => {
    try {
      const res = await axiosInstance.get(`/v1/online-admission/${appId}`);
      if (res.data?.success) {
        navigate("/admin/admission/create", {
          state: { preFill: true, applicationData: res.data.data },
        });
      }
    } catch {
      toast.error("আবেদনের তথ্য লোড করা যায়নি");
    }
  };

  const handleUpdateStatus = async (appId, status) => {
    setStatusUpdating(true);
    try {
      const res = await axiosInstance.put(`/v1/online-admission/${appId}/status`, { status });
      if (res.data?.success) {
        toast.success(
          status === "rejected"
            ? "আবেদন প্রত্যাখ্যান করা হয়েছে"
            : status === "cancelled"
              ? "আবেদন বাতিল করা হয়েছে"
              : "আবেদনের স্ট্যাটাস আপডেট হয়েছে"
        );
        setDetailApp(null);
        fetchApplications();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "স্ট্যাটাস আপডেট ব্যর্থ হয়েছে");
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleStatClick = (statusKey) => {
    setFilters((prev) => ({
      ...prev,
      status: prev.status === statusKey ? "all" : statusKey,
    }));
    setPage(1);
  };

  const activeFilterCount = Object.values(filters).filter((v) => v !== "all").length;
  const allOnPageSelected =
    applications.length > 0 && applications.every((a) => selectedIds.includes(a.id || a._id));

  const getExportParams = () => {
    const params = buildFilterParams(filters);
    if (selectedIds.length > 0) params.ids = selectedIds.join(",");
    return params;
  };

  const handleExportCSV = async () => {
    setExporting(true);
    try {
      await downloadBackendCsv("/v1/online-admission/export", getExportParams(), "online-admissions");
      toast.success("CSV ফাইল ডাউনলোড হয়েছে");
    } catch {
      toast.error("CSV ডাউনলোড ব্যর্থ হয়েছে");
    } finally {
      setExporting(false);
    }
  };

  const handleExportExcel = async () => {
    setExporting(true);
    try {
      await downloadBackendExcel(
        "/v1/online-admission/export",
        getExportParams(),
        "OnlineAdmissions",
        "online-admissions"
      );
      toast.success("Excel ফাইল ডাউনলোড হয়েছে");
    } catch {
      toast.error("Excel ডাউনলোড ব্যর্থ হয়েছে");
    } finally {
      setExporting(false);
    }
  };

  const handleExportPDF = async () => {
    setExporting(true);
    try {
      await downloadBackendPdf("/v1/online-admission/export", getExportParams(), {
        title: "অনলাইন ভর্তি আবেদন তালিকা",
        madrasa: currentMadrasa,
      });
    } catch {
      toast.error("PDF তৈরি ব্যর্থ হয়েছে");
    } finally {
      setExporting(false);
    }
  };

  const handleDownloadBlankForm = async () => {
    if (!blankFormRef.current) return;
    setDownloadingBlankForm(true);
    try {
      const dataUrl = await toPng(blankFormRef.current, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: "#ffffff",
      });
      const pdf = new jsPDF("p", "mm", "a4");
      pdf.addImage(dataUrl, "PNG", 0, 0, pdf.internal.pageSize.getWidth(), pdf.internal.pageSize.getHeight());
      pdf.save("admission-form-blank.pdf");
      toast.success("খালি ভর্তি ফর্ম ডাউনলোড হয়েছে");
    } catch {
      toast.error("ভর্তি ফর্ম তৈরি করা যায়নি");
    } finally {
      setDownloadingBlankForm(false);
    }
  };

  const statCards = [
    {
      key: "all",
      label: "মোট আবেদন",
      value: stats.total,
      icon: FileText,
      topBorder: "border-t-[#123628]",
      iconBg: "bg-[#e7f3ee]",
      iconColor: "text-[#123628]",
    },
    {
      key: "approved",
      label: "অনুমোদিত",
      value: stats.approved,
      icon: CheckCircle2,
      topBorder: "border-t-[#1C7D5A]",
      iconBg: "bg-[#e7f8ef]",
      iconColor: "text-[#1C7D5A]",
    },
    {
      key: "pending",
      label: "অপেক্ষমাণ",
      value: stats.pending,
      icon: Clock,
      topBorder: "border-t-[#EAB33C]",
      iconBg: "bg-[#fef7e6]",
      iconColor: "text-[#b45309]",
    },
    {
      key: "rejected",
      label: "বাতিল / প্রত্যাখ্যাত",
      value: (stats.rejected || 0) + (stats.cancelled || 0),
      icon: XCircle,
      topBorder: "border-t-[#F59E0B]",
      iconBg: "bg-[#fff4ed]",
      iconColor: "text-[#d97706]",
    },
  ];

  const classesMap = Object.fromEntries(classes.map((c) => [String(c._id || c.id), c.name]));

  return (
    <div className="min-h-[calc(100vh-110px)] space-y-5 animate-in fade-in duration-300">
      {/* Top Bar (Matching Screen 6) */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3">
        <button
          type="button"
          onClick={() => navigate("/admin/student/list")}
          className="inline-flex items-center gap-2 text-[#123628] hover:text-[#1C7D5A] text-base sm:text-lg font-extrabold cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5 text-[#1C7D5A]" />
          <span>অনলাইন ভর্তি আবেদন</span>
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={downloadingBlankForm}
            onClick={handleDownloadBlankForm}
            className="px-4 py-2 rounded-lg bg-white border border-slate-200 text-[#123628] hover:bg-emerald-50 text-sm font-extrabold shadow-xs inline-flex items-center gap-2 cursor-pointer disabled:opacity-60"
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
            className="px-5 py-2 rounded-lg bg-[#EAB33C] hover:bg-[#dca229] text-white text-sm font-extrabold shadow-xs inline-flex items-center gap-2 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            নতুন ভর্তি
          </button>
        </div>
      </div>

      {/* 4 KPI Summary Cards (Strictly Backend SQL Aggregates) */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {statCards.map((card) => {
          const Icon = card.icon;
          const isSelected = filters.status === card.key && card.key !== "all";
          return (
            <button
              key={card.key}
              type="button"
              onClick={() => handleStatClick(card.key)}
              className={`text-left bg-white rounded-xl border border-slate-100 border-t-[3px] ${card.topBorder} px-5 py-4 shadow-[0_6px_18px_-10px_rgba(15,23,42,0.12)] hover:shadow-md transition-all cursor-pointer ${isSelected ? "ring-2 ring-[#1C7D5A]/30" : ""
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

      {/* Toolbar */}
      <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:max-w-sm">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search by Name, Phone or Application..."
            className="w-full pl-10 pr-8 py-2.5 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 placeholder:text-slate-400 focus:outline-none focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15"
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
              setDraftFilters(filters);
              setIsFilterOpen(true);
            }}
            className="px-5 py-2.5 rounded-lg bg-[#1C7D5A] hover:bg-[#166649] text-white text-sm font-bold inline-flex items-center gap-2 shadow-xs cursor-pointer"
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

      {/* Paginated Applications Table */}
      <section className="bg-white rounded-2xl border border-slate-100 shadow-[0_8px_24px_-14px_rgba(15,23,42,0.12)] overflow-visible">
        <div className="overflow-x-auto rounded-t-2xl">
          <table className="w-full min-w-[820px]">
            <thead>
              <tr className="bg-[#f4f7f5] border-b border-slate-100 text-[#475569] text-xs font-extrabold">
                <th className="w-12 px-4 py-3.5 text-center">
                  <input
                    type="checkbox"
                    checked={allOnPageSelected}
                    onChange={() =>
                      setSelectedIds(allOnPageSelected ? [] : applications.map((a) => a.id || a._id))
                    }
                    className="w-4 h-4 rounded-full accent-[#1C7D5A] cursor-pointer"
                  />
                </th>
                <th className="px-4 py-3.5 text-left">শিক্ষার্থী</th>
                <th className="px-4 py-3.5 text-left">ক্লাস</th>
                <th className="px-4 py-3.5 text-center">আবেদন নং</th>
                <th className="px-4 py-3.5 text-left">অভিভাবক</th>
                <th className="px-4 py-3.5 text-left">মোবাইল</th>
                <th className="px-4 py-3.5 text-center">স্ট্যাটাস</th>
                <th className="w-20 px-4 py-3.5 text-center">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={`sk-${idx}`} className="animate-pulse">
                    <td className="px-4 py-4"><div className="w-4 h-4 rounded-full bg-slate-200 mx-auto" /></td>
                    <td className="px-4 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-slate-200" />
                        <div className="space-y-1.5">
                          <div className="h-3.5 w-32 bg-slate-200 rounded" />
                          <div className="h-2.5 w-20 bg-slate-100 rounded" />
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-4"><div className="h-3 w-20 bg-slate-200 rounded" /></td>
                    <td className="px-4 py-4"><div className="h-6 w-16 bg-slate-200 rounded-md mx-auto" /></td>
                    <td className="px-4 py-4"><div className="h-3 w-24 bg-slate-200 rounded" /></td>
                    <td className="px-4 py-4"><div className="h-3 w-24 bg-slate-200 rounded" /></td>
                    <td className="px-4 py-4"><div className="h-6 w-16 bg-slate-200 rounded-full mx-auto" /></td>
                    <td className="px-4 py-4"><div className="h-6 w-6 bg-slate-100 rounded-full mx-auto" /></td>
                  </tr>
                ))
              ) : applications.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-16 text-center">
                    <div className="w-14 h-14 mx-auto rounded-full bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center mb-3">
                      <FileText className="w-7 h-7" />
                    </div>
                    <p className="text-sm font-bold text-slate-700">কোনো অনলাইন আবেদন পাওয়া যায়নি</p>
                  </td>
                </tr>
              ) : (
                applications.map((app, idx) => {
                  const id = app.id || app._id;
                  const meta = ONLINE_STATUS_META[app.status] || ONLINE_STATUS_META.pending;
                  const isChecked = selectedIds.includes(id);
                  const openUp = applications.length >= 4 && idx >= applications.length - 2;

                  return (
                    <tr
                      key={id}
                      className={`hover:bg-[#f7faf8] transition-colors ${isChecked ? "bg-[#f0f9f5]" : ""}`}
                    >
                      <td className="px-4 py-3.5 text-center">
                        <input
                          type="checkbox"
                          checked={isChecked}
                          onChange={() =>
                            setSelectedIds((prev) =>
                              prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
                            )
                          }
                          className="w-4 h-4 rounded-full accent-[#1C7D5A] cursor-pointer"
                        />
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-3">
                          <div
                            className={`w-10 h-10 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 ${getAvatarTone(id)}`}
                          >
                            {getStudentInitials(app.student_name)}
                          </div>
                          <div>
                            <button
                              type="button"
                              onClick={() => openDetailModal(id)}
                              className="text-sm font-bold text-slate-800 hover:text-[#1C7D5A] cursor-pointer"
                            >
                              {app.student_name || "—"}
                            </button>
                            <p className="text-[11px] font-semibold text-slate-400">
                              সেশন {app.academic_year || "—"} ·{" "}
                              {app.created_at ? new Date(app.created_at).toLocaleDateString("bn-BD") : ""}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-sm font-semibold text-slate-700">
                        {app.desired_class_name || classesMap[String(app.desired_class_id)] || "—"}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-center">
                        <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-md bg-[#e8f5f0] text-[#123628] text-xs font-extrabold font-outfit">
                          {app.application_no || `#${id}`}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-sm font-semibold text-slate-700">
                        {app.guardian_name || "—"}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-xs sm:text-sm font-semibold text-slate-600 font-outfit">
                        {app.guardian_phone || "—"}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-center">
                        <span className={`inline-flex px-3 py-1 rounded-full text-[11px] font-extrabold ${meta.badgeClass}`}>
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-center relative">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMenuId(openMenuId === id ? null : id);
                          }}
                          className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-[#123628] hover:bg-slate-100 cursor-pointer"
                        >
                          <MoreHorizontal className="w-4 h-4" />
                        </button>
                        {openMenuId === id && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className={`absolute right-4 ${openUp ? "bottom-12" : "top-12"
                              } z-50 w-48 rounded-xl bg-white border border-slate-100 shadow-xl py-1.5 text-left animate-in fade-in zoom-in-95 duration-150`}
                          >
                            <button
                              type="button"
                              onClick={() => {
                                setOpenMenuId(null);
                                openDetailModal(id);
                              }}
                              className="w-full px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-[#f4f7f5] flex items-center gap-2.5 cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5 text-slate-500" />
                              বিস্তারিত দেখুন
                            </button>
                            {app.status !== "approved" && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  handleApproveAndEnroll(id);
                                }}
                                className="w-full px-3.5 py-2 text-xs font-bold text-[#1C7D5A] hover:bg-emerald-50 flex items-center gap-2.5 cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" />
                                অনুমোদন ও ভর্তি
                              </button>
                            )}
                            <div className="my-1 border-t border-slate-100" />
                            {app.status !== "rejected" && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  handleUpdateStatus(id, "rejected");
                                }}
                                className="w-full px-3.5 py-2 text-xs font-bold text-[#d97706] hover:bg-amber-50 flex items-center gap-2.5 cursor-pointer"
                              >
                                <Ban className="w-3.5 h-3.5" />
                                প্রত্যাখ্যান করুন
                              </button>
                            )}
                            {app.status !== "cancelled" && (
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenMenuId(null);
                                  handleUpdateStatus(id, "cancelled");
                                }}
                                className="w-full px-3.5 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 flex items-center gap-2.5 cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" />
                                বাতিল করুন
                              </button>
                            )}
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
          onLimitChange={(nextLimit) => {
            setLimit(nextLimit);
            setPage(1);
          }}
          itemLabel="টি আবেদন"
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
            className="w-full max-w-sm bg-white rounded-2xl border border-slate-100 shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
          >
            <div className="px-5 py-4 bg-[#f4f7f5] border-b border-slate-100 flex items-center justify-between">
              <h2 className="text-base font-extrabold text-[#123628]">আবেদন ফিল্টার</h2>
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
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                >
                  <option value="all">সকল স্ট্যাটাস</option>
                  <option value="pending">অপেক্ষমাণ</option>
                  <option value="approved">অনুমোদিত</option>
                  <option value="rejected">প্রত্যাখ্যাত</option>
                  <option value="cancelled">বাতিল</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">আবেদিত ক্লাস</label>
                <select
                  value={draftFilters.class_id}
                  onChange={(e) => setDraftFilters((p) => ({ ...p, class_id: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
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
                <label className="block text-xs font-bold text-slate-600 mb-1.5">সেশন</label>
                <select
                  value={draftFilters.academicYear}
                  onChange={(e) => setDraftFilters((p) => ({ ...p, academicYear: e.target.value }))}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg"
                >
                  <option value="all">সকল সেশন</option>
                  {ACADEMIC_YEAR_OPTIONS.map((yr) => (
                    <option key={yr.value} value={yr.value}>
                      {yr.label} ({yr.value})
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
              <button
                type="button"
                onClick={() => {
                  setDraftFilters(DEFAULT_FILTERS);
                  setFilters(DEFAULT_FILTERS);
                  setPage(1);
                  setIsFilterOpen(false);
                }}
                className="text-xs font-bold text-slate-600 hover:text-rose-600 inline-flex items-center gap-1 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> রিসেট
              </button>
              <div className="flex gap-2">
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
                  className="px-5 py-2 rounded-lg bg-[#1C7D5A] text-white text-xs font-extrabold cursor-pointer"
                >
                  প্রয়োগ করুন
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Detail Modal (Loads heavy payload_json on demand only!) */}
      {detailApp && (
        <div
          className="fixed inset-0 z-[130] bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setDetailApp(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl shadow-2xl"
          >
            <div className="sticky top-0 bg-white border-b border-slate-100 px-6 py-4 flex items-center justify-between z-10">
              <div>
                <h2 className="text-lg font-extrabold text-[#123628]">আবেদনের বিস্তারিত</h2>
                <p className="text-xs font-semibold text-slate-500">
                  আবেদন নং: {detailApp.application_no || `#${detailApp.id}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailApp(null)}
                className="p-2 rounded-lg text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {detailLoading ? (
              <div className="py-16 flex flex-col items-center justify-center gap-3">
                <Loader2 className="w-7 h-7 animate-spin text-[#1C7D5A]" />
                <p className="text-xs font-bold text-slate-500">বিস্তারিত তথ্য লোড হচ্ছে...</p>
              </div>
            ) : (
              <div className="p-6 space-y-6">
                {/* Guardian Card */}
                <div className="p-5 rounded-xl bg-[#f7faf8] border border-slate-100 space-y-3">
                  <h3 className="text-sm font-extrabold text-[#123628] flex items-center gap-2">
                    <Users className="w-4 h-4 text-[#1C7D5A]" /> অভিভাবকের তথ্য
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs sm:text-sm">
                    <div>
                      <span className="text-slate-400 font-bold block text-[11px]">পিতার নাম</span>
                      <span className="font-bold text-slate-800">
                        {detailApp.guardian?.fatherName || detailApp.guardian_name || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-bold block text-[11px]">মাতার নাম</span>
                      <span className="font-bold text-slate-800">
                        {detailApp.guardian?.motherName || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-bold block text-[11px]">মোবাইল (পিতা)</span>
                      <span className="font-bold text-slate-800 inline-flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5 text-[#1C7D5A]" />
                        {detailApp.guardian?.fatherContact || detailApp.guardian_phone || "—"}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-400 font-bold block text-[11px]">ঠিকানা</span>
                      <span className="font-bold text-slate-800">
                        {detailApp.guardian?.presentAddress ||
                          (typeof detailApp.guardian?.address === "string" ? detailApp.guardian.address : "—")}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Students */}
                <div className="space-y-2.5">
                  <h3 className="text-sm font-extrabold text-[#123628]">শিক্ষার্থীদের তথ্য</h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(detailApp.students || []).map((st, i) => (
                      <div key={i} className="p-4 rounded-xl bg-slate-50 border border-slate-100 flex items-center gap-3">
                        {st.photo ? (
                          <img src={st.photo} alt={st.name || st.firstName} className="w-11 h-11 rounded-full object-cover" />
                        ) : (
                          <div className={`w-11 h-11 rounded-full flex items-center justify-center text-xs font-extrabold ${getAvatarTone(i)}`}>
                            {getStudentInitials(st.name || st.firstName || detailApp.student_name)}
                          </div>
                        )}
                        <div>
                          <p className="text-sm font-bold text-slate-800">
                            {st.name || st.firstName || detailApp.student_name}
                          </p>
                          <p className="text-xs font-semibold text-slate-500">
                            ক্লাস: {classesMap[String(st.appliedClass || st.class_id || detailApp.desired_class_id)] || detailApp.desired_class_name || "—"}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Actions */}
                <div className="flex flex-wrap justify-end gap-3 pt-4 border-t border-slate-100">
                  <button
                    type="button"
                    disabled={statusUpdating}
                    onClick={() => handleUpdateStatus(detailApp.id, "rejected")}
                    className="px-4 py-2.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-600 text-xs sm:text-sm font-extrabold hover:bg-rose-100 cursor-pointer"
                  >
                    প্রত্যাখ্যান করুন
                  </button>
                  <button
                    type="button"
                    disabled={statusUpdating}
                    onClick={() =>
                      navigate("/admin/admission/create", {
                        state: { preFill: true, applicationData: detailApp },
                      })
                    }
                    className="px-6 py-2.5 rounded-lg bg-[#1C7D5A] hover:bg-[#166649] text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2 cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    অনুমোদন ও ভর্তি করুন
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Hidden printable blank admission form */}
      <div className="fixed -left-[9999px] top-0 pointer-events-none" aria-hidden="true">
        <AdmissionFormPdfTemplate
          ref={blankFormRef}
          formData={BLANK_FORM_DATA}
          madrasa={currentMadrasa}
          classes={classes}
          sections={[]}
        />
      </div>
    </div>
  );
};

export default OnlineAdmissionList;
