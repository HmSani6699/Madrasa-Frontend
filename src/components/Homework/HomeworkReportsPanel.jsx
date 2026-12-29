import { useState, useEffect, useCallback, useRef } from "react";
import {
  BookOpen,
  Users,
  Search,
  Loader2,
  X,
  CheckCircle2,
  Clock,
  Award,
  BarChart3,
  AlertCircle,
  RotateCcw,
  Filter,
  ChevronDown,
  CalendarDays,
} from "lucide-react";
import XLSX from "xlsx-js-style";
import { toast } from "react-hot-toast";
import axiosInstance from "../../api/axiosInstance";
import ServerPagination from "../ServerPagination";
import ExportMenu from "../ExportMenu";
import {
  toBnNumber,
  downloadBackendCsv,
  getStudentInitials,
  getAvatarTone,
} from "../../utils/admissionHelpers";
import { printHtmlReport } from "../../utils/reportExport";

const HomeworkReportsPanel = ({
  classes = [],
  subjects = [],
  teachers = [],
  refreshToken = 0,
}) => {
  const [reportType, setReportType] = useState("subject"); // 'subject' | 'student'

  // Server-side filters
  const [classId, setClassId] = useState("");
  const [sectionId, setSectionId] = useState("");
  const [sectionOptions, setSectionOptions] = useState([]);
  const [subjectId, setSubjectId] = useState("");
  const [teacherId, setTeacherId] = useState("");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState("assignments_desc");
  const [searchInput, setSearchInput] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  // Filter dropdown modal state (draft values applied on submit -> backend query)
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const filterMenuRef = useRef(null);
  const [draftFilters, setDraftFilters] = useState({
    classId: "",
    sectionId: "",
    subjectId: "",
    teacherId: "",
    dateFrom: "",
    dateTo: "",
    sortBy: "assignments_desc",
    search: "",
  });

  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(15);

  const [loading, setLoading] = useState(true);
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({});
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: 15,
    totalPages: 1,
  });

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

  // Load sections from backend when draft filter class changes (zero frontend filtering)
  useEffect(() => {
    if (!draftFilters.classId) {
      setSectionOptions([]);
      return;
    }
    let cancelled = false;
    axiosInstance
      .get("/v1/homework/options", { params: { class_id: draftFilters.classId } })
      .then((res) => {
        if (!cancelled && res.data?.success) {
          setSectionOptions(res.data.data?.sections || []);
        }
      })
      .catch(() => {
        if (!cancelled) setSectionOptions([]);
      });
    return () => {
      cancelled = true;
    };
  }, [draftFilters.classId]);

  const buildParams = useCallback(
    (extra = {}) => ({
      reportType,
      class_id: classId || undefined,
      section_id: sectionId || undefined,
      subject_id: subjectId || undefined,
      teacher_id: teacherId || undefined,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
      search: searchQuery || undefined,
      sortBy: sortBy || undefined,
      page,
      limit,
      ...extra,
    }),
    [reportType, classId, sectionId, subjectId, teacherId, dateFrom, dateTo, searchQuery, sortBy, page, limit]
  );

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axiosInstance.get("/v1/homework/reports/overview", {
        params: buildParams(),
      });
      if (res.data?.success) {
        setRows(res.data.data || []);
        setSummary(res.data.summary || {});
        setPagination(res.data.pagination || { total: 0, page, limit, totalPages: 1 });
      }
    } catch (err) {
      console.error("Homework report fetch error:", err);
      toast.error(err.response?.data?.message || "রিপোর্ট লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  }, [buildParams, page, limit]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport, refreshToken]);

  const toggleFilterMenu = () => {
    if (!isFilterOpen) {
      setDraftFilters({
        classId,
        sectionId,
        subjectId,
        teacherId,
        dateFrom,
        dateTo,
        sortBy,
        search: searchInput,
      });
    }
    setIsFilterOpen((prev) => !prev);
  };

  const applyDraftFilters = () => {
    setClassId(draftFilters.classId);
    setSectionId(draftFilters.sectionId);
    setSubjectId(draftFilters.subjectId);
    setTeacherId(draftFilters.teacherId);
    setDateFrom(draftFilters.dateFrom);
    setDateTo(draftFilters.dateTo);
    setSortBy(
      draftFilters.sortBy ||
      (reportType === "subject" ? "assignments_desc" : "roll_asc")
    );
    setSearchInput(draftFilters.search);
    setSearchQuery(draftFilters.search.trim());
    setPage(1);
    setIsFilterOpen(false);
  };

  const resetFilters = () => {
    const defaultSort = reportType === "subject" ? "assignments_desc" : "roll_asc";
    setClassId("");
    setSectionId("");
    setSubjectId("");
    setTeacherId("");
    setDateFrom("");
    setDateTo("");
    setSearchInput("");
    setSearchQuery("");
    setSortBy(defaultSort);
    setDraftFilters({
      classId: "",
      sectionId: "",
      subjectId: "",
      teacherId: "",
      dateFrom: "",
      dateTo: "",
      sortBy: defaultSort,
      search: "",
    });
    setPage(1);
    setIsFilterOpen(false);
  };

  const handleReportTypeChange = (nextType) => {
    if (nextType === reportType) return;
    const defaultSort = nextType === "subject" ? "assignments_desc" : "roll_asc";
    setReportType(nextType);
    setSortBy(defaultSort);
    setDraftFilters((prev) => ({ ...prev, sortBy: defaultSort }));
    setPage(1);
  };

  const handleExportCsv = async () => {
    try {
      await downloadBackendCsv(
        "/v1/homework/export",
        buildParams({ type: reportType }),
        `homework-${reportType}-report`
      );
      toast.success("CSV রিপোর্ট ডাউনলোড হয়েছে");
    } catch (err) {
      console.error("Homework report CSV export error:", err);
      toast.error(err.response?.data?.message || "CSV ডাউনলোড করতে সমস্যা হয়েছে");
    }
  };

  const handleExportExcel = async () => {
    try {
      const res = await axiosInstance.get("/v1/homework/export", {
        params: buildParams({ type: reportType, format: "json" }),
      });
      const exportRows = res.data?.data || [];
      if (exportRows.length === 0) {
        toast.error("এক্সপোর্ট করার মতো কোনো তথ্য নেই");
        return;
      }

      const sheetData =
        reportType === "subject"
          ? exportRows.map((r) => ({
            শ্রেণি: r.class_name,
            বিষয়: r.subject_name,
            শিক্ষক: r.teacher_name,
            "মোট কাজ": r.totalAssignments,
            সক্রিয়: r.activeCount,
            মেয়াদোত্তীর্ণ: r.expiredCount,
            জমা: r.completedCount,
            মূল্যায়িত: r.checkedCount,
            বিলম্বে: r.lateCount,
            "জমার হার (%)": r.submissionRate,
          }))
          : exportRows.map((r) => ({
            রোল: r.roll_number || "—",
            "শিক্ষার্থীর নাম": r.student_name,
            আইডি: r.student_code,
            শ্রেণি: r.class_name,
            শাখা: r.section_name || "—",
            "মোট কাজ": r.totalAssigned,
            যথাসময়ে: r.onTime,
            বিলম্বে: r.late,
            অসম্পূর্ণ: r.incomplete,
            বাকি: r.missing,
            "সম্পন্ন (%)": r.completionRate,
            "গড় নম্বর (%)": r.avgScorePct ?? "—",
          }));

      const ws = XLSX.utils.json_to_sheet(sheetData);
      const wb = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(wb, ws, reportType === "subject" ? "SubjectReport" : "StudentReport");
      XLSX.writeFile(
        wb,
        `homework-${reportType}-report-${new Date().toISOString().slice(0, 10)}.xlsx`
      );
      toast.success("Excel রিপোর্ট ডাউনলোড হয়েছে");
    } catch (err) {
      console.error("Homework report Excel export error:", err);
      toast.error(err.response?.data?.message || "Excel তৈরি করতে সমস্যা হয়েছে");
    }
  };

  const handlePrintPdf = async () => {
    try {
      const res = await axiosInstance.get("/v1/homework/export", {
        params: buildParams({ type: reportType, format: "json" }),
      });
      const exportRows = res.data?.data || [];
      if (exportRows.length === 0) {
        toast.error("প্রিন্ট করার মতো কোনো তথ্য নেই");
        return;
      }

      const columns =
        reportType === "subject"
          ? [
            { label: "শ্রেণি", align: "left" },
            { label: "বিষয়", align: "left" },
            { label: "শিক্ষক", align: "left" },
            { label: "মোট কাজ", align: "center" },
            { label: "সক্রিয় / শেষ", align: "center" },
            { label: "জমা", align: "center" },
            { label: "জমার হার", align: "center" },
          ]
          : [
            { label: "রোল", align: "center" },
            { label: "শিক্ষার্থী", align: "left" },
            { label: "শ্রেণি", align: "left" },
            { label: "মোট কাজ", align: "center" },
            { label: "সম্পন্ন", align: "center" },
            { label: "বিলম্বে", align: "center" },
            { label: "বাকি", align: "center" },
            { label: "গড় নম্বর", align: "center" },
          ];

      const bodyRows = exportRows.map((r) =>
        reportType === "subject"
          ? [
            r.class_name,
            r.subject_name,
            r.teacher_name,
            toBnNumber(r.totalAssignments),
            `${toBnNumber(r.activeCount)} / ${toBnNumber(r.expiredCount)}`,
            toBnNumber(r.completedCount),
            `${toBnNumber(r.submissionRate)}%`,
          ]
          : [
            toBnNumber(r.roll_number || "—"),
            r.student_name,
            `${r.class_name}${r.section_name ? ` (${r.section_name})` : ""}`,
            toBnNumber(r.totalAssigned),
            toBnNumber(r.completed),
            toBnNumber(r.late),
            toBnNumber(r.missing),
            r.avgScorePct !== null && r.avgScorePct !== undefined
              ? `${toBnNumber(r.avgScorePct)}%`
              : "—",
          ]
      );

      printHtmlReport({
        title:
          reportType === "subject"
            ? "বাড়ির কাজের শ্রেণি ও বিষয়ভিত্তিক রিপোর্ট"
            : "বাড়ির কাজের শিক্ষার্থীভিত্তিক রিপোর্ট",
        columns,
        rows: bodyRows,
        signatureLabel: "স্বাক্ষর (শিক্ষা সচিব / মুহতামিম)",
      });
    } catch (err) {
      console.error("Homework report print error:", err);
      toast.error(err.response?.data?.message || "প্রিন্ট রিপোর্ট তৈরি করতে সমস্যা হয়েছে");
    }
  };

  const activeFilterCount = [
    classId,
    sectionId,
    subjectId,
    teacherId,
    dateFrom,
    dateTo,
    searchQuery,
  ].filter(Boolean).length;

  return (
    <div className="space-y-4">
      {/* Sub-tabs + Export */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex items-center p-1 rounded-full bg-[#f1f4f2] border border-slate-200/70 w-fit">
          <button
            type="button"
            onClick={() => handleReportTypeChange("subject")}
            className={`px-4 py-1.5 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 transition-all cursor-pointer ${reportType === "subject"
              ? "bg-white text-[#123628] shadow-xs"
              : "text-slate-500 hover:text-slate-700"
              }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            বিষয় ও শ্রেণিভিত্তিক
          </button>
          <button
            type="button"
            onClick={() => handleReportTypeChange("student")}
            className={`px-4 py-1.5 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 transition-all cursor-pointer ${reportType === "student"
              ? "bg-white text-[#123628] shadow-xs"
              : "text-slate-500 hover:text-slate-700"
              }`}
          >
            <Users className="w-3.5 h-3.5" />
            শিক্ষার্থীভিত্তিক
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={resetFilters}
              className="px-3 py-2 rounded-[8px] bg-white border border-slate-200 text-xs font-bold text-slate-600 hover:border-[#1C7D5A] hover:text-[#1C7D5A] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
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

          {/* Brand Base-Color Filter Button + Dropdown Modal */}
          <div className="relative" ref={filterMenuRef}>
            <button
              type="button"
              onClick={toggleFilterMenu}
              aria-expanded={isFilterOpen}
              aria-haspopup="true"
              className="px-4 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold inline-flex items-center gap-2 shadow-xs transition-colors cursor-pointer"
            >
              <Filter className="w-3.5 h-3.5" />
              <span>ফিল্টার</span>
              {activeFilterCount > 0 && (
                <span className="min-w-5 h-5 px-1.5 rounded-full bg-[#F2B83B] text-[#123628] text-[10px] font-black inline-flex items-center justify-center">
                  {toBnNumber(activeFilterCount)}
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
                    রিপোর্ট ফিল্টার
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
                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-[11px] font-extrabold text-slate-600">অনুসন্ধান</label>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={draftFilters.search}
                        onChange={(e) =>
                          setDraftFilters((prev) => ({
                            ...prev,
                            search: e.target.value,
                          }))
                        }
                        placeholder={
                          reportType === "subject"
                            ? "শ্রেণি, বিষয় বা শিক্ষক খুঁজুন..."
                            : "শিক্ষার্থীর নাম, রোল বা আইডি খুঁজুন..."
                        }
                        className="w-full pl-8 pr-7 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white"
                      />
                      {draftFilters.search && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraftFilters((prev) => ({ ...prev, search: "" }))
                          }
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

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
                      {sectionOptions.map((s) => (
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
                    <label className="text-[11px] font-extrabold text-slate-600">শিক্ষক</label>
                    <select
                      value={draftFilters.teacherId}
                      onChange={(e) =>
                        setDraftFilters((prev) => ({
                          ...prev,
                          teacherId: e.target.value,
                        }))
                      }
                      className="w-full px-3 py-2 rounded-[8px] bg-slate-50 border border-slate-200 text-xs font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
                    >
                      <option value="">সব শিক্ষক</option>
                      {teachers.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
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
                      {reportType === "subject" ? (
                        <>
                          <option value="assignments_desc">বেশি কাজ আগে</option>
                          <option value="rate_desc">বেশি জমার হার</option>
                          <option value="rate_asc">কম জমার হার</option>
                          <option value="subject_asc">বিষয়ের নাম (ক-হ)</option>
                        </>
                      ) : (
                        <>
                          <option value="roll_asc">রোল অনুযায়ী</option>
                          <option value="completed_desc">বেশি সম্পন্ন আগে</option>
                          <option value="score_desc">বেশি গড় নম্বর</option>
                          <option value="name_asc">নাম অনুযায়ী</option>
                        </>
                      )}
                    </select>
                  </div>

                  <div className="space-y-1 sm:col-span-2">
                    <label className="text-[11px] font-extrabold text-slate-600 inline-flex items-center gap-1">
                      <CalendarDays className="w-3.5 h-3.5 text-[#1C7D5A]" />
                      তারিখ সীমা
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
      </div>




      {/* Real SQL KPI Summary Cards */}
      {reportType === "subject" ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="p-4 bg-white rounded-[8px] border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500">মোট বাড়ির কাজ</p>
              <p className="text-2xl font-black text-slate-900 mt-0.5">
                {toBnNumber(summary.totalAssignments || 0)}
              </p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-[#eaf4f0] text-[#1C7D5A] flex items-center justify-center">
              <BarChart3 className="w-4 h-4" />
            </div>
          </div>
          <div className="p-4 bg-white rounded-[8px] border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500">সক্রিয় কাজ</p>
              <p className="text-2xl font-black text-emerald-700 mt-0.5">
                {toBnNumber(summary.activeCount || 0)}
              </p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-[#e7f8ef] text-[#16a34a] flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="p-4 bg-white rounded-[8px] border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500">মেয়াদোত্তীর্ণ</p>
              <p className="text-2xl font-black text-rose-600 mt-0.5">
                {toBnNumber(summary.expiredCount || 0)}
              </p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-[#feecec] text-[#e11d48] flex items-center justify-center">
              <AlertCircle className="w-4 h-4" />
            </div>
          </div>
          <div className="p-4 bg-white rounded-[8px] border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500">গড় জমার হার</p>
              <p className="text-2xl font-black text-[#123628] mt-0.5">
                {toBnNumber(summary.avgSubmissionRate || 0)}%
              </p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-[#fef6e4] text-[#d97706] flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="p-4 bg-white rounded-[8px] border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500">মোট শিক্ষার্থী</p>
              <p className="text-2xl font-black text-slate-900 mt-0.5">
                {toBnNumber(summary.totalStudents || 0)}
              </p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-[#eaf4f0] text-[#1C7D5A] flex items-center justify-center">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="p-4 bg-white rounded-[8px] border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500">মোট সম্পন্ন জমা</p>
              <p className="text-2xl font-black text-emerald-700 mt-0.5">
                {toBnNumber(summary.totalCompleted || 0)}
              </p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-[#e7f8ef] text-[#16a34a] flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div className="p-4 bg-white rounded-[8px] border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500">বিলম্বে জমা</p>
              <p className="text-2xl font-black text-amber-600 mt-0.5">
                {toBnNumber(summary.totalLate || 0)}
              </p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-[#fef6e4] text-[#d97706] flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div className="p-4 bg-white rounded-[8px] border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex items-center justify-between">
            <div>
              <p className="text-xs font-bold text-slate-500">গড় নম্বর</p>
              <p className="text-2xl font-black text-[#123628] mt-0.5">
                {summary.avgScorePct !== null && summary.avgScorePct !== undefined
                  ? `${toBnNumber(summary.avgScorePct)}%`
                  : "—"}
              </p>
            </div>
            <div className="w-9 h-9 rounded-xl bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center">
              <Award className="w-4 h-4" />
            </div>
          </div>
        </div>
      )}

      {/* Report Table */}
      <div className="rounded-xl border border-slate-100 bg-white overflow-hidden">
        {loading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-slate-400">
            <Loader2 className="w-7 h-7 animate-spin text-[#1C7D5A]" />
            <p className="text-xs font-bold">রিপোর্ট তৈরি হচ্ছে...</p>
          </div>
        ) : rows.length === 0 ? (
          <div className="py-14 text-center space-y-2">
            <p className="text-sm font-extrabold text-slate-600">কোনো রিপোর্ট তথ্য পাওয়া যায়নি</p>
            <p className="text-xs font-medium text-slate-400">
              নির্বাচিত ফিল্টারে কোনো বাড়ির কাজ বা শিক্ষার্থী রেকর্ড নেই।
            </p>
          </div>
        ) : reportType === "subject" ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px]">
              <thead className="bg-[#f8faf9]">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-extrabold text-slate-600">শ্রেণি ও বিষয়</th>
                  <th className="px-4 py-3 text-left text-xs font-extrabold text-slate-600">শিক্ষক</th>
                  <th className="px-4 py-3 text-center text-xs font-extrabold text-slate-600">মোট কাজ</th>
                  <th className="px-4 py-3 text-center text-xs font-extrabold text-slate-600">সক্রিয় / মেয়াদোত্তীর্ণ</th>
                  <th className="px-4 py-3 text-center text-xs font-extrabold text-slate-600">জমা / মূল্যায়িত</th>
                  <th className="px-4 py-3 text-center text-xs font-extrabold text-slate-600">গড় নম্বর</th>
                  <th className="px-4 py-3 text-left text-xs font-extrabold text-slate-600 w-44">জমার হার</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((item, idx) => (
                  <tr
                    key={`${item.class_id}-${item.subject_id}-${item.teacher_id || 0}-${idx}`}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <p className="text-sm font-extrabold text-slate-800">{item.subject_name}</p>
                      <span className="inline-block mt-0.5 px-2 py-0.5 rounded-full bg-[#eaf4f0] text-[#1C7D5A] text-[10px] font-bold">
                        {item.class_name}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs font-bold text-slate-600">
                      {item.teacher_name}
                    </td>
                    <td className="px-4 py-3 text-center text-sm font-black text-slate-800">
                      {toBnNumber(item.totalAssignments)}
                    </td>
                    <td className="px-4 py-3 text-center text-xs font-extrabold">
                      <span className="text-emerald-700">{toBnNumber(item.activeCount)}</span>
                      <span className="text-slate-300 mx-1">/</span>
                      <span className="text-rose-600">{toBnNumber(item.expiredCount)}</span>
                    </td>
                    <td className="px-4 py-3 text-center text-xs font-extrabold">
                      <span className="text-emerald-700">{toBnNumber(item.completedCount)}</span>
                      <span className="text-slate-300 mx-1">/</span>
                      <span className="text-[#1C7D5A]">{toBnNumber(item.checkedCount)}</span>
                    </td>
                    <td className="px-4 py-3 text-center text-xs font-extrabold text-slate-700">
                      {item.avgScorePct !== null && item.avgScorePct !== undefined
                        ? `${toBnNumber(item.avgScorePct)}%`
                        : "—"}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="flex-1 h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${item.submissionRate >= 80
                              ? "bg-emerald-500"
                              : item.submissionRate >= 50
                                ? "bg-[#1C7D5A]"
                                : "bg-amber-500"
                              }`}
                            style={{ width: `${item.submissionRate}%` }}
                          />
                        </div>
                        <span className="text-xs font-black text-slate-700 w-11 text-right">
                          {toBnNumber(item.submissionRate)}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px]">
              <thead className="bg-[#f8faf9]">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-extrabold text-slate-600">শিক্ষার্থী</th>
                  <th className="px-4 py-3 text-left text-xs font-extrabold text-slate-600">শ্রেণি ও শাখা</th>
                  <th className="px-4 py-3 text-center text-xs font-extrabold text-slate-600">মোট কাজ</th>
                  <th className="px-4 py-3 text-center text-xs font-extrabold text-slate-600">যথাসময়ে</th>
                  <th className="px-4 py-3 text-center text-xs font-extrabold text-slate-600">বিলম্বে</th>
                  <th className="px-4 py-3 text-center text-xs font-extrabold text-slate-600">বাকি</th>
                  <th className="px-4 py-3 text-center text-xs font-extrabold text-slate-600">সম্পন্ন হার</th>
                  <th className="px-4 py-3 text-center text-xs font-extrabold text-slate-600">গড় নম্বর</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((stu) => (
                  <tr key={stu.student_id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5">
                        {stu.photo ? (
                          <img
                            src={stu.photo}
                            alt={stu.student_name}
                            className="w-8 h-8 rounded-full object-cover border border-slate-200"
                          />
                        ) : (
                          <div
                            className={`w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-extrabold shrink-0 ${getAvatarTone(
                              stu.student_id
                            )}`}
                          >
                            {getStudentInitials(stu.student_name)}
                          </div>
                        )}
                        <div>
                          <p className="text-sm font-extrabold text-slate-800">{stu.student_name}</p>
                          <p className="text-[11px] font-semibold text-slate-500">
                            রোল: {stu.roll_number ? toBnNumber(stu.roll_number) : "—"} •{" "}
                            {stu.student_code}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs font-bold text-slate-600">
                      {stu.class_name}
                      {stu.section_name ? ` (${stu.section_name})` : ""}
                    </td>
                    <td className="px-4 py-3 text-center text-sm font-black text-slate-800">
                      {toBnNumber(stu.totalAssigned)}
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-extrabold">
                        {toBnNumber(stu.onTime)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="px-2.5 py-0.5 rounded-full bg-amber-50 text-amber-700 text-xs font-extrabold">
                        {toBnNumber(stu.late)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span className="px-2.5 py-0.5 rounded-full bg-rose-50 text-rose-700 text-xs font-extrabold">
                        {toBnNumber(stu.missing)}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center text-xs font-black text-[#1C7D5A]">
                      {toBnNumber(stu.completionRate)}%
                    </td>
                    <td className="px-4 py-3 text-center text-xs font-extrabold text-slate-700">
                      {stu.avgScorePct !== null && stu.avgScorePct !== undefined
                        ? `${toBnNumber(stu.avgScorePct)}%`
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <ServerPagination
          page={pagination.page}
          limit={pagination.limit}
          total={pagination.total}
          totalPages={pagination.totalPages}
          onPageChange={(p) => setPage(p)}
          onLimitChange={(l) => {
            setLimit(l);
            setPage(1);
          }}
          limitOptions={[10, 15, 25, 50]}
          itemLabel={reportType === "subject" ? "টি বিষয় গ্রুপ" : "জন শিক্ষার্থী"}
        />
      </div>
    </div>
  );
};

export default HomeworkReportsPanel;
