import { useState, useEffect, useCallback, useMemo } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import {
  FileBarChart2,
  Printer,
  Loader2,
  CalendarRange,
  FileText,
  Download,
  Search,
  Users,
  CalendarCheck,
  AlertTriangle,
  Award,
} from "lucide-react";
import { toast } from "react-hot-toast";
import hifzService from "../../../services/hifzService";
import { useAuth } from "../../../context/AuthContext";
import HifzSubPageShell, { useHifzBootstrap } from "../../../components/Hifz/HifzSubPageShell";
import {
  toBnNumber,
  useDebouncedValue,
  downloadBackendCsv,
} from "../../../utils/admissionHelpers";
import { getCurrentMonthStr, formatBanglaMonthYear } from "./hifzUtils";
import { printStudentMonthKhata, printBlankKhataForm } from "./hifzPrintUtils";

const HifzMonthlyReportPage = ({ basePath = "/admin/hifz", embedded = false }) => {
  const { currentMadrasa } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { hifzClasses, loading: loadingInit, refreshing, refetch } = useHifzBootstrap();

  const [sections, setSections] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState(searchParams.get("class_id") || "");
  const [selectedSectionId, setSelectedSectionId] = useState(searchParams.get("section_id") || "");
  const [selectedMonth, setSelectedMonth] = useState(
    searchParams.get("month") || getCurrentMonthStr()
  );
  const [search, setSearch] = useState("");
  const debouncedSearch = useDebouncedValue(search, 300);
  const [sortBy, setSortBy] = useState("roll_asc");
  const [page, setPage] = useState(1);

  const [report, setReport] = useState(null);
  const [loadingReport, setLoadingReport] = useState(false);
  const [printingClass, setPrintingClass] = useState(false);
  const [printingStudentId, setPrintingStudentId] = useState("");
  const [exportingCsv, setExportingCsv] = useState(false);

  // Auto-select first Hifz class from bootstrap
  useEffect(() => {
    if (hifzClasses.length === 0) return;
    if (selectedClassId && hifzClasses.some((c) => String(c.id) === String(selectedClassId))) {
      return;
    }
    const urlClass = searchParams.get("class_id");
    if (urlClass && hifzClasses.some((c) => String(c.id) === String(urlClass))) {
      setSelectedClassId(String(urlClass));
    } else {
      setSelectedClassId(String(hifzClasses[0].id));
    }
  }, [hifzClasses, selectedClassId, searchParams]);

  // Backend-filtered sections
  useEffect(() => {
    if (!selectedClassId) {
      setSections([]);
      return;
    }
    let active = true;
    hifzService
      .getOptions(selectedClassId)
      .then((res) => {
        if (active && res?.success) setSections(res.data?.sections || []);
      })
      .catch(() => {
        if (active) setSections([]);
      });
    return () => {
      active = false;
    };
  }, [selectedClassId]);

  const selectedClassName = useMemo(
    () => hifzClasses.find((c) => String(c.id) === String(selectedClassId))?.name || "",
    [hifzClasses, selectedClassId]
  );

  const fetchReport = useCallback(async () => {
    if (!selectedClassId || !selectedMonth) return;
    try {
      setLoadingReport(true);
      const res = await hifzService.getMonthlyReport({
        class_id: selectedClassId,
        section_id: selectedSectionId || undefined,
        month: selectedMonth,
        search: debouncedSearch || undefined,
        sortBy,
        page,
        limit: 25,
      });
      if (res?.success && res?.data) {
        setReport(res.data);
      }
    } catch (err) {
      toast.error(err?.response?.data?.message || "মাসিক রিপোর্ট লোড করা যায়নি");
    } finally {
      setLoadingReport(false);
    }
  }, [selectedClassId, selectedSectionId, selectedMonth, debouncedSearch, sortBy, page]);

  useEffect(() => {
    if (!selectedClassId) return;
    fetchReport();
    const params = { class_id: selectedClassId, month: selectedMonth };
    if (selectedSectionId) params.section_id = selectedSectionId;
    setSearchParams(params, { replace: true });
  }, [selectedClassId, selectedSectionId, selectedMonth, fetchReport, setSearchParams]);

  const handlePrintFullClass = async () => {
    if (!selectedClassId) return;
    try {
      setPrintingClass(true);
      const res = await hifzService.getPrintData({
        class_id: selectedClassId,
        section_id: selectedSectionId || undefined,
        month: selectedMonth,
      });
      if (res?.success) {
        if ((res.data?.students || []).length === 0) {
          toast.error("প্রিন্ট করার জন্য কোনো শিক্ষার্থী নেই");
          return;
        }
        printStudentMonthKhata({ madrasa: currentMadrasa, printData: res.data });
      }
    } catch (err) {
      toast.error(err.message || "পুরো ক্লাসের খাতা প্রিন্ট করা যায়নি");
    } finally {
      setPrintingClass(false);
    }
  };

  const handlePrintOneStudent = async (studentId) => {
    try {
      setPrintingStudentId(studentId);
      const res = await hifzService.getPrintData({
        student_id: studentId,
        month: selectedMonth,
      });
      if (res?.success) {
        printStudentMonthKhata({ madrasa: currentMadrasa, printData: res.data });
      }
    } catch (err) {
      toast.error(err.message || "খাতা প্রিন্ট করা যায়নি");
    } finally {
      setPrintingStudentId("");
    }
  };

  const handleExportCsv = async () => {
    if (!selectedClassId) return;
    try {
      setExportingCsv(true);
      await downloadBackendCsv(
        hifzService.exportMonthlyReportUrl,
        {
          class_id: selectedClassId,
          section_id: selectedSectionId || undefined,
          month: selectedMonth,
          search: debouncedSearch || undefined,
          sortBy,
        },
        `hifz-report-${selectedMonth}.csv`
      );
    } catch {
      toast.error("CSV এক্সপোর্ট ব্যর্থ হয়েছে");
    } finally {
      setExportingCsv(false);
    }
  };

  const handlePrintBlank = () => {
    try {
      printBlankKhataForm({ madrasa: currentMadrasa, className: selectedClassName });
    } catch (err) {
      toast.error(err.message);
    }
  };

  const weeks = report?.weeks || [];
  const rows = report?.rows || [];
  const summary = report?.summary || {};
  const pagination = report?.pagination || { total: 0, page: 1, limit: 25, totalPages: 1 };
  const zeroDash = (n) => (n > 0 ? toBnNumber(n) : "—");

  return (
    <HifzSubPageShell
      basePath={basePath}
      title="মাসিক রিপোর্ট ও প্রিন্ট"
      subtitle="মাসভিত্তিক উপস্থিতি, সবক, ভুল-লোকমার হিসাব দেখুন ও খাতা প্রিন্ট করুন।"
      icon={FileBarChart2}
      embedded={embedded}
      onRefresh={() => {
        refetch(true);
        fetchReport();
      }}
      refreshing={refreshing || loadingReport}
      actions={
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={exportingCsv || rows.length === 0}
            className="px-3.5 py-2 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {exportingCsv ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
            CSV এক্সপোর্ট
          </button>
          <button
            type="button"
            onClick={handlePrintBlank}
            className="px-3.5 py-2 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FileText className="w-3.5 h-3.5" />
            ফাঁকা ফর্ম
          </button>
          <button
            type="button"
            onClick={handlePrintFullClass}
            disabled={printingClass || rows.length === 0}
            className="px-4 py-2 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {printingClass ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Printer className="w-3.5 h-3.5" />}
            পুরো ক্লাস প্রিন্ট
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        {/* Monthly Summary KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-500">মোট শিক্ষার্থী</p>
              <p className="text-2xl font-black text-slate-900 mt-1">
                {toBnNumber(summary.totalStudents || 0)}
              </p>
            </div>
            <span className="w-9 h-9 rounded-xl bg-[#eaf4f0] text-[#1C7D5A] flex items-center justify-center">
              <Users className="w-4 h-4" />
            </span>
          </div>
          <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-500">মোট উপস্থিত দিন</p>
              <p className="text-2xl font-black text-[#16a34a] mt-1">
                {toBnNumber(summary.totalPresentDays || 0)}
              </p>
            </div>
            <span className="w-9 h-9 rounded-xl bg-[#e7f8ef] text-[#16a34a] flex items-center justify-center">
              <CalendarCheck className="w-4 h-4" />
            </span>
          </div>
          <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-500">মোট ভুল (সাত সবক+আমুখতা)</p>
              <p className="text-2xl font-black text-[#e11d48] mt-1">
                {toBnNumber(summary.totalMistakes || 0)}
              </p>
            </div>
            <span className="w-9 h-9 rounded-xl bg-[#feecec] text-[#e11d48] flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </span>
          </div>
          <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex items-center justify-between">
            <div>
              <p className="text-[11px] font-bold text-slate-500">শনিবার মোট লোকমা</p>
              <p className="text-2xl font-black text-[#d97706] mt-1">
                {toBnNumber(summary.totalLokma || 0)}
              </p>
            </div>
            <span className="w-9 h-9 rounded-xl bg-[#fef6e4] text-[#d97706] flex items-center justify-center">
              <Award className="w-4 h-4" />
            </span>
          </div>
        </div>

        {/* Filter Bar */}
        <div className="bg-white rounded-2xl border border-slate-100 p-4 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
            <div className="md:col-span-3">
              <label className="block text-[11px] font-bold text-slate-500 mb-1">ক্লাস</label>
              <select
                value={selectedClassId}
                onChange={(e) => {
                  setSelectedClassId(e.target.value);
                  setSelectedSectionId("");
                  setPage(1);
                }}
                className="w-full px-3 py-2 text-xs font-bold rounded-[8px] border border-slate-200 bg-slate-50 text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
              >
                {hifzClasses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] font-bold text-slate-500 mb-1">সেকশন</label>
              <select
                value={selectedSectionId}
                onChange={(e) => {
                  setSelectedSectionId(e.target.value);
                  setPage(1);
                }}
                className="w-full px-3 py-2 text-xs font-bold rounded-[8px] border border-slate-200 bg-slate-50 text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
              >
                <option value="">সব সেকশন</option>
                {sections.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] font-bold text-slate-500 mb-1">মাস</label>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => {
                  if (!e.target.value) return;
                  setSelectedMonth(e.target.value);
                  setPage(1);
                }}
                className="w-full px-2.5 py-2 text-xs font-bold rounded-[8px] border border-slate-200 bg-slate-50 text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
              />
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] font-bold text-slate-500 mb-1">ক্রমবিন্যাস</label>
              <select
                value={sortBy}
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPage(1);
                }}
                className="w-full px-2.5 py-2 text-xs font-bold rounded-[8px] border border-slate-200 bg-slate-50 text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
              >
                <option value="roll_asc">রোল অনুযায়ী</option>
                <option value="name_asc">নাম অনুযায়ী</option>
                <option value="present_desc">বেশি উপস্থিতি</option>
                <option value="mistakes_desc">বেশি ভুল</option>
              </select>
            </div>

            <div className="md:col-span-3">
              <label className="block text-[11px] font-bold text-slate-500 mb-1">খুঁজুন</label>
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                  placeholder="শিক্ষার্থীর নাম বা রোল..."
                  className="w-full pl-8 pr-2.5 py-2 text-xs font-semibold rounded-[8px] border border-slate-200 bg-slate-50 text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
              </div>
            </div>
          </div>

          {weeks.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 pt-2.5 border-t border-slate-100 text-xs">
              <span className="font-bold text-slate-500">
                {formatBanglaMonthYear(selectedMonth)} মাসে {toBnNumber(weeks.length)}টি সপ্তাহ:
              </span>
              {weeks.map((w) => (
                <button
                  key={w.weekStart}
                  type="button"
                  onClick={() =>
                    navigate(`${basePath}/weekly-khata?class_id=${selectedClassId}&week_start=${w.weekStart}`)
                  }
                  className="px-2.5 py-1 rounded-[6px] border border-slate-200 bg-slate-50 hover:border-[#1C7D5A] hover:bg-[#e8f5f0] hover:text-[#123628] font-bold text-slate-700 transition-colors cursor-pointer"
                >
                  {w.ordinalBn}: {w.shortRangeBn}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Report Table */}
        <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
          {loadingInit || loadingReport ? (
            <div className="py-16 flex items-center justify-center gap-2 text-slate-500 text-xs font-bold">
              <Loader2 className="w-5 h-5 animate-spin text-[#1C7D5A]" />
              <span>মাসিক রিপোর্ট তৈরি হচ্ছে...</span>
            </div>
          ) : rows.length === 0 ? (
            <div className="py-16 text-center text-sm font-bold text-slate-500">
              এই ক্লাস/সেকশনে কোনো শিক্ষার্থী পাওয়া যায়নি।
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[880px]">
                  <thead className="bg-[#f4f8f6]">
                    <tr className="text-[11px] font-extrabold text-[#123628]">
                      <th className="px-4 py-3 text-center w-14">রোল</th>
                      <th className="px-4 py-3 text-left">শিক্ষার্থী</th>
                      <th className="px-3 py-3 text-center">উপস্থিত</th>
                      <th className="px-3 py-3 text-center">অনুপস্থিত</th>
                      <th className="px-3 py-3 text-center">ছুটি</th>
                      <th className="px-3 py-3 text-center">সবক নিয়েছে</th>
                      <th className="px-3 py-3 text-center">সাত সবক ভুল</th>
                      <th className="px-3 py-3 text-center">আমুখতা ভুল</th>
                      <th className="px-3 py-3 text-center">শনিবার লোকমা</th>
                      <th className="px-4 py-3 text-left">সর্বশেষ সবক</th>
                      <th className="px-4 py-3 text-center w-24">অ্যাকশন</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-xs">
                    {rows.map((r, idx) => (
                      <tr key={r.student_id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-4 py-3 text-center font-bold text-slate-500">
                          {toBnNumber(r.roll_number || (page - 1) * pagination.limit + idx + 1)}
                        </td>
                        <td className="px-4 py-3 font-extrabold text-slate-800 whitespace-nowrap">
                          {r.name}
                        </td>
                        <td className="px-3 py-3 text-center font-bold text-[#16a34a]">
                          {zeroDash(r.presentDays)}
                        </td>
                        <td className="px-3 py-3 text-center font-bold text-[#e11d48]">
                          {zeroDash(r.absentDays)}
                        </td>
                        <td className="px-3 py-3 text-center font-bold text-[#d97706]">
                          {zeroDash(r.leaveDays)}
                        </td>
                        <td className="px-3 py-3 text-center font-bold text-slate-700">
                          {zeroDash(r.sabakDays)}
                        </td>
                        <td className={`px-3 py-3 text-center font-extrabold ${r.satSabakMistakes > 0 ? "text-rose-600" : "text-slate-400"}`}>
                          {zeroDash(r.satSabakMistakes)}
                        </td>
                        <td className={`px-3 py-3 text-center font-extrabold ${r.amukhtaMistakes > 0 ? "text-rose-600" : "text-slate-400"}`}>
                          {zeroDash(r.amukhtaMistakes)}
                        </td>
                        <td className={`px-3 py-3 text-center font-extrabold ${r.saturdayLokma > 0 ? "text-amber-600" : "text-slate-400"}`}>
                          {zeroDash(r.saturdayLokma)}
                        </td>
                        <td className="px-4 py-3 font-semibold text-slate-700 whitespace-nowrap">
                          {r.latestSabak
                            ? `পারা ${r.latestSabak.para || "-"}, পৃ. ${r.latestSabak.page || "-"}`
                            : "—"}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                navigate(
                                  `${basePath}/weekly-khata?class_id=${selectedClassId}&student_id=${r.student_id}&week_start=${
                                    weeks[0]?.weekStart || `${selectedMonth}-01`
                                  }`
                                )
                              }
                              className="p-1.5 rounded-[6px] border border-slate-200 bg-slate-50 hover:border-[#1C7D5A] hover:text-[#1C7D5A] text-slate-600 cursor-pointer"
                              title="সাপ্তাহিক খাতা"
                            >
                              <CalendarRange className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handlePrintOneStudent(r.student_id)}
                              disabled={printingStudentId === r.student_id}
                              className="p-1.5 rounded-[6px] border border-slate-200 bg-slate-50 hover:border-[#1C7D5A] hover:text-[#1C7D5A] text-slate-600 cursor-pointer"
                              title="মাসিক খাতা প্রিন্ট"
                            >
                              {printingStudentId === r.student_id ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              ) : (
                                <Printer className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {pagination.totalPages > 1 && (
                <div className="px-5 py-3 border-t border-slate-100 bg-[#f8faf9] flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-500">
                    মোট {toBnNumber(pagination.total)} জন শিক্ষার্থী
                  </span>
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      disabled={page <= 1}
                      onClick={() => setPage((p) => Math.max(1, p - 1))}
                      className="px-3 py-1.5 rounded-[6px] border border-slate-200 bg-white font-bold text-slate-700 disabled:opacity-40 cursor-pointer"
                    >
                      আগের পৃষ্ঠা
                    </button>
                    <span className="font-extrabold text-[#123628]">
                      {toBnNumber(page)} / {toBnNumber(pagination.totalPages)}
                    </span>
                    <button
                      type="button"
                      disabled={page >= pagination.totalPages}
                      onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
                      className="px-3 py-1.5 rounded-[6px] border border-slate-200 bg-white font-bold text-slate-700 disabled:opacity-40 cursor-pointer"
                    >
                      পরের পৃষ্ঠা
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </HifzSubPageShell>
  );
};

export default HifzMonthlyReportPage;
