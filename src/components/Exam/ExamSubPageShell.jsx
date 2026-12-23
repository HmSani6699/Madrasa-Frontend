import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, RefreshCw } from "lucide-react";
import { toast } from "react-hot-toast";
import axiosInstance from "../../api/axiosInstance";

/**
 * Shared lightweight bootstrap hook for Exam sub-pages.
 */
export function useExamBootstrap() {
  const [exams, setExams] = useState([]);
  const [examNames, setExamNames] = useState([]);
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchBootstrap = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    try {
      const res = await axiosInstance.get("/v1/examination/bootstrap");
      if (res.data?.success && res.data?.data) {
        setExams(res.data.data.exams || []);
        setExamNames(res.data.data.examNames || []);
        setClasses(res.data.data.classes || []);
      }
    } catch {
      toast.error("পরীক্ষার প্রাথমিক তথ্য লোড করা যায়নি");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchBootstrap();
  }, [fetchBootstrap]);

  return {
    exams,
    examNames,
    classes,
    loading,
    refreshing,
    refetch: fetchBootstrap,
  };
}

/**
 * Consistent `madrasa-theme` header + card wrapper for dedicated Exam sub-pages.
 */
const ExamSubPageShell = ({
  title,
  subtitle,
  icon: Icon,
  onRefresh,
  refreshing = false,
  actions = null,
  children,
}) => {
  const navigate = useNavigate();

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      {/* Compact Emerald & Gold Page Header */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0e3f2d] via-[#176448] to-[#3a8d6b] px-5 py-5 sm:px-7 sm:py-6 shadow-[0_14px_30px_-14px_rgba(18,54,40,0.42)]">
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
          <div className="absolute -top-14 -right-10 w-52 h-52 rounded-full bg-white/10 blur-2xl" />
          <div className="absolute -bottom-16 left-1/3 w-60 h-60 rounded-full bg-[#F2B83B]/15 blur-3xl" />
        </div>

        <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <button
              type="button"
              onClick={() => navigate("/admin/exam")}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/12 hover:bg-white/20 border border-white/15 text-[11px] font-bold text-white/95 backdrop-blur-xs transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5 text-[#F2B83B]" />
              পরীক্ষা ও ফলাফল ড্যাশবোর্ড
            </button>

            <div className="flex items-center gap-3">
              {Icon && (
                <span className="w-10 h-10 rounded-xl bg-white/14 border border-white/20 flex items-center justify-center shrink-0">
                  <Icon className="w-5 h-5 text-[#F2B83B]" />
                </span>
              )}
              <div>
                <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight leading-tight">
                  {title}
                </h1>
                {subtitle && (
                  <p className="text-xs font-medium text-white/80 mt-0.5">{subtitle}</p>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onRefresh && (
              <button
                type="button"
                onClick={onRefresh}
                disabled={refreshing}
                className="px-4 py-2 rounded-[8px] bg-white/12 hover:bg-white/20 border border-white/20 text-white text-xs font-bold inline-flex items-center gap-1.5 backdrop-blur-xs transition-colors cursor-pointer disabled:opacity-60"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
                রিফ্রেশ
              </button>
            )}
            {actions}
          </div>
        </div>
      </div>

      {/* Main Content Card */}
      <div className="">
        {children}
      </div>
    </div>
  );
};

export default ExamSubPageShell;
