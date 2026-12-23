import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  GraduationCap,
  CalendarDays,
  Award,
  Edit,
  RefreshCw,
  CheckCircle2,
  FileText,
  ArrowRight,
  Loader2,
} from "lucide-react";
import { toast } from "react-hot-toast";
import axiosInstance from "../../api/axiosInstance";
import { toBnNumber } from "../../utils/admissionHelpers";
import ExamAnalyticsSection from "../../components/Exam/ExamAnalyticsSection";
import { EXAM_STATUS_META, formatDateBn } from "../../components/Exam/examConstants";

const ExamManagementPage = () => {
  const navigate = useNavigate();
  const [refreshToken, setRefreshToken] = useState(0);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [exams, setExams] = useState([]);
  const [classes, setClasses] = useState([]);
  const [summary, setSummary] = useState({
    totalExams: 0,
    ongoingExams: 0,
    publishedExams: 0,
    totalSchedules: 0,
    activeGrades: 0,
    evaluatedEntries: 0,
  });

  const fetchBootstrap = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await axiosInstance.get("/v1/examination/bootstrap");
      if (res.data?.success && res.data?.data) {
        const d = res.data.data;
        setExams(d.exams || []);
        setClasses(d.classes || []);
        setSummary(d.summary || {});
      }
    } catch (err) {
      console.error("Examination bootstrap error:", err);
      toast.error("পরীক্ষার প্রাথমিক তথ্য লোড করা যায়নি");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchBootstrap();
  }, [fetchBootstrap]);

  const handleGlobalRefresh = () => {
    fetchBootstrap(true);
    setRefreshToken((prev) => prev + 1);
  };

  const recentExams = exams.slice(0, 6);

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      {/* ================= HERO BANNER ================= */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0e3f2d] via-[#176448] to-[#3a8d6b] px-6 py-7 sm:px-8 sm:py-8 shadow-[0_14px_30px_-14px_rgba(18,54,40,0.42)]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <div className="absolute -top-16 -right-12 w-64 h-64 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-20 left-1/3 w-72 h-72 rounded-full bg-[#F2B83B]/15 blur-3xl" />
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-2.5">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 border border-white/15 text-[11px] font-bold text-white/95 backdrop-blur-xs">
              <GraduationCap className="w-3.5 h-3.5 text-[#F2B83B]" />
              একাডেমিক ও মূল্যায়ন
            </span>
            <h1 className="text-2xl sm:text-[32px] font-extrabold text-white tracking-tight leading-tight">
              পরীক্ষা ও ফলাফল
            </h1>
            <p className="text-xs sm:text-sm font-medium text-white/80 max-w-xl">
              পরীক্ষার সারসংক্ষেপ ও বিশ্লেষণ দেখুন এবং কুইক অ্যাকশন থেকে প্রতিটি কাজের আলাদা পেজে প্রবেশ করুন।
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
              onClick={() => navigate("/admin/exam/marks")}
              className="px-5 py-2.5 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-sm font-extrabold inline-flex items-center gap-2 shadow-sm transition-colors cursor-pointer"
            >
              <Edit className="w-4 h-4" />
              নম্বর এন্ট্রি
            </button>
          </div>
        </div>
      </div>

      {/* ================= KPI STAT CARDS ================= */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">মোট পরীক্ষা</span>
            <span className="w-9 h-9 rounded-xl bg-[#eaf4f0] text-[#1C7D5A] flex items-center justify-center">
              <FileText className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline justify-between">
            <p className="text-2xl sm:text-[28px] font-black text-slate-900 leading-none">
              {loading ? "—" : toBnNumber(summary.totalExams || 0)}
            </p>

          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">সময়সূচি এন্ট্রি</span>
            <span className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <CalendarDays className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl sm:text-[28px] font-black text-slate-900 leading-none">
            {loading ? "—" : toBnNumber(summary.totalSchedules || 0)}
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">প্রকাশিত ফলাফল</span>
            <span className="w-9 h-9 rounded-xl bg-[#e7f8ef] text-[#16a34a] flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <div className="flex items-baseline justify-between">
            <p className="text-2xl sm:text-[28px] font-black text-slate-900 leading-none">
              {loading ? "—" : toBnNumber(summary.publishedExams || 0)}
            </p>

          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col justify-between gap-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">সক্রিয় গ্রেড স্কেল</span>
            <span className="w-9 h-9 rounded-xl bg-[#fef6e4] text-[#d97706] flex items-center justify-center">
              <Award className="w-4 h-4" />
            </span>
          </div>
          <p className="text-2xl sm:text-[28px] font-black text-slate-900 leading-none">
            {loading ? "—" : toBnNumber(summary.activeGrades || 0)}
          </p>
        </div>
      </div>

      {/* ================= QUICK ACTIONS (SEPARATE PAGES) & CHARTS ================= */}
      <ExamAnalyticsSection
        exams={exams}
        classes={classes}
        refreshToken={refreshToken}
      />

      {/* ================= COMPACT RECENT EXAMS OVERVIEW ================= */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm sm:text-[15px] font-extrabold text-slate-900">সাম্প্রতিক পরীক্ষা সমূহ</h2>
            <p className="text-[11px] font-semibold text-slate-400">
              বিস্তারিত ব্যবস্থাপনা, রুটিন বা ফলাফল দেখতে সংশ্লিষ্ট পেজে যান
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate("/admin/exam/terms")}
            className="px-3.5 py-2 rounded-[8px] bg-[#e8f5f0] hover:bg-[#d8ede4] text-[#123628] text-xs font-extrabold inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
          >
            সব পরীক্ষা দেখুন
            <ArrowRight className="w-3.5 h-3.5 text-[#1C7D5A]" />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full">
            <thead className="bg-[#f8faf9]">
              <tr className="text-[11px] font-extrabold text-slate-500">
                <th className="px-5 py-3 text-left">পরীক্ষার নাম</th>
                <th className="px-4 py-3 text-center">শিক্ষাবর্ষ</th>
                <th className="px-4 py-3 text-center">সময়সীমা</th>
                <th className="px-4 py-3 text-center">অবস্থা</th>
                <th className="px-5 py-3 text-right">দ্রুত অ্যাকশন</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan="5" className="py-12 text-center">
                    <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A] mx-auto" />
                  </td>
                </tr>
              ) : recentExams.length === 0 ? (
                <tr>
                  <td colSpan="5" className="py-12 text-center">
                    <p className="text-sm font-bold text-slate-600">এখনো কোনো পরীক্ষা তৈরি করা হয়নি</p>
                    <button
                      type="button"
                      onClick={() => navigate("/admin/exam/terms?new=1")}
                      className="mt-3 px-4 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold cursor-pointer"
                    >
                      প্রথম পরীক্ষা তৈরি করুন
                    </button>
                  </td>
                </tr>
              ) : (
                recentExams.map((ex) => {
                  const meta = EXAM_STATUS_META[ex.status] || EXAM_STATUS_META.upcoming;
                  return (
                    <tr key={ex.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="px-5 py-3.5 text-sm font-extrabold text-slate-800 whitespace-nowrap">
                        {ex.name}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className="inline-flex px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-[11px] font-bold">
                          {toBnNumber(ex.academic_year)}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-center text-xs font-semibold text-slate-600 whitespace-nowrap">
                        {ex.start_date || ex.end_date
                          ? `${formatDateBn(ex.start_date)} — ${formatDateBn(ex.end_date)}`
                          : "নির্ধারিত নয়"}
                      </td>
                      <td className="px-4 py-3.5 text-center">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-extrabold ${meta.badge}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${meta.dot}`} />
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => navigate("/admin/exam/schedules")}
                            className="px-2.5 py-1 rounded-[6px] bg-slate-50 hover:bg-[#e8f5f0] border border-slate-200/80 text-[11px] font-bold text-slate-700 hover:text-[#123628] transition-colors cursor-pointer"
                          >
                            রুটিন
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate("/admin/exam/marks")}
                            className="px-2.5 py-1 rounded-[6px] bg-slate-50 hover:bg-[#e8f5f0] border border-slate-200/80 text-[11px] font-bold text-slate-700 hover:text-[#123628] transition-colors cursor-pointer"
                          >
                            মার্কস
                          </button>
                          <button
                            type="button"
                            onClick={() => navigate("/admin/exam/tabulation")}
                            className="px-2.5 py-1 rounded-[6px] bg-[#e8f5f0] hover:bg-[#d8ede4] text-[11px] font-extrabold text-[#123628] transition-colors cursor-pointer"
                          >
                            ফলাফল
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
      </div>
    </div>
  );
};

export default ExamManagementPage;
