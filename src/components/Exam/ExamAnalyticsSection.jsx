import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import {
  Plus,
  FileEdit,
  Trophy,
  CalendarDays,
  Award,
  TrendingUp,
  GraduationCap,
  Loader2,
  BarChart3,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import axiosInstance from "../../api/axiosInstance";
import { toBnNumber } from "../../utils/admissionHelpers";

const GRADE_COLORS = {
  "A+": "#16a34a",
  A: "#0d9488",
  "A-": "#0ea5e9",
  B: "#eab308",
  C: "#f97316",
  D: "#8b5cf6",
  F: "#ef4444",
  AB: "#94a3b8",
  "N/A": "#cbd5e1",
};

const getGradeColor = (label, idx = 0) => {
  if (GRADE_COLORS[label]) return GRADE_COLORS[label];
  const fallback = ["#1C7D5A", "#0ea5e9", "#eab308", "#f97316", "#8b5cf6", "#ef4444"];
  return fallback[idx % fallback.length];
};

const SubjectTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-lg px-3.5 py-2.5 text-xs">
      <p className="font-extrabold text-[#123628] mb-1">{item.subject}</p>
      <p className="font-bold text-[#1C7D5A]">গড় নম্বর: {toBnNumber(item.average)}%</p>
      <p className="font-semibold text-slate-500 mt-0.5">শিক্ষার্থী: {toBnNumber(item.students)} জন</p>
    </div>
  );
};

const GradeTooltip = ({ active, payload, total }) => {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  const share = total > 0 ? Math.round((item.value / total) * 100) : 0;
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-lg px-3.5 py-2 text-xs">
      <p className="font-extrabold text-[#123628] flex items-center gap-1.5">
        <span
          className="w-2.5 h-2.5 rounded-sm inline-block"
          style={{ backgroundColor: item.color }}
        />
        গ্রেড {item.name}
      </p>
      <p className="font-bold text-slate-700 mt-0.5">
        {toBnNumber(item.value)} টি ({toBnNumber(share)}%)
      </p>
    </div>
  );
};

const ExamAnalyticsSection = ({
  exams = [],
  classes = [],
  refreshToken = 0,
}) => {
  const navigate = useNavigate();
  const [selectedExamId, setSelectedExamId] = useState("");
  const [selectedClassId, setSelectedClassId] = useState("");
  const [loading, setLoading] = useState(true);
  const [analytics, setAnalytics] = useState({
    exam: null,
    subjectAverages: [],
    gradeDistribution: [],
    summary: {
      totalEntries: 0,
      totalSubjectsShown: 0,
      overallAverage: 0,
      passRate: 0,
    },
  });

  const fetchAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const res = await axiosInstance.get("/v1/examination/analytics", {
        params: {
          exam_id: selectedExamId || undefined,
          class_id: selectedClassId || undefined,
          subjectLimit: 10,
        },
      });
      if (res.data?.success && res.data?.data) {
        setAnalytics(res.data.data);
      }
    } catch (err) {
      console.error("Exam analytics error:", err);
    } finally {
      setLoading(false);
    }
  }, [selectedExamId, selectedClassId]);

  useEffect(() => {
    fetchAnalytics();
  }, [fetchAnalytics, refreshToken]);

  const gradeChartData = (analytics.gradeDistribution || []).map((item, idx) => ({
    ...item,
    color: getGradeColor(item.name, idx),
  }));

  const totalGradeCount = gradeChartData.reduce((sum, g) => sum + g.value, 0);

  const quickActions = [
    { key: "create_exam", label: "পরীক্ষা তৈরি", icon: Plus, path: "/admin/exam/terms?new=1" },
    { key: "marks", label: "মার্কস এন্ট্রি", icon: FileEdit, path: "/admin/exam/marks" },
    { key: "tabulation", label: "ফলাফল প্রকাশ", icon: Trophy, path: "/admin/exam/tabulation" },
    { key: "schedules", label: "রুটিন", icon: CalendarDays, path: "/admin/exam/schedules" },
    { key: "grades", label: "গ্রেড স্কেল", icon: Award, path: "/admin/exam/grades" },
  ];

  return (
    <div className="space-y-4">
      {/* ================= 5 QUICK ACTION SHORTCUT CARDS ================= */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
        {quickActions.map((action) => {
          const Icon = action.icon;
          return (
            <button
              key={action.key}
              type="button"
              onClick={() => navigate(action.path)}
              className="group bg-white rounded-[8px] border border-slate-100 hover:border-[#1C7D5A]/40 px-4 py-3.5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.12)] hover:shadow-[0_12px_26px_-14px_rgba(28,125,90,0.24)] flex items-center gap-3 text-left transition-all cursor-pointer"
            >
              <span className="w-10 h-10 rounded-xl bg-[#e8f5f0] group-hover:bg-[#1C7D5A] text-[#1C7D5A] group-hover:text-white flex items-center justify-center shrink-0 transition-colors">
                <Icon className="w-5 h-5" />
              </span>
              <span className="text-sm font-extrabold text-slate-800 group-hover:text-[#123628] leading-snug">
                {action.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* ================= 2-COLUMN ANALYTICS CHARTS ================= */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* LEFT: Clean Spacious Subject-wise Average Bar Chart */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-100 p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center shrink-0">
                <TrendingUp className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-[15px] font-extrabold text-slate-900 truncate">
                  বিষয়ভিত্তিক গড় {analytics.exam ? `(${analytics.exam.name})` : "(সর্বশেষ পরীক্ষা)"}
                </h2>

              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">


              <select
                value={selectedClassId}
                onChange={(e) => setSelectedClassId(e.target.value)}
                className="px-2.5 py-1.5 rounded-[8px] bg-slate-50 border border-slate-200 text-[11px] font-bold text-slate-700 outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer max-w-[140px]"
              >
                <option value="">সব শ্রেণি</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="h-[250px] w-full flex items-center justify-center">
            {loading ? (
              <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A]" />
            ) : analytics.subjectAverages.length === 0 ? (
              <div className="text-center">
                <div className="w-11 h-11 rounded-2xl bg-[#f4f8f6] text-slate-400 flex items-center justify-center mx-auto mb-2">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-slate-500">এখনো কোনো নম্বর এন্ট্রি করা হয়নি</p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={analytics.subjectAverages}
                  margin={{ top: 10, right: 12, left: -12, bottom: 8 }}
                >
                  <defs>
                    <linearGradient id="examEmeraldBar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#1C7D5A" stopOpacity={1} />
                      <stop offset="100%" stopColor="#3a8d6b" stopOpacity={0.85} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf2f0" />
                  <XAxis
                    dataKey="shortName"
                    axisLine={false}
                    tickLine={false}
                    interval={0}
                    tick={{ fill: "#64748b", fontSize: 11, fontWeight: 700 }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `${toBnNumber(v)}`}
                    tick={{ fill: "#94a3b8", fontSize: 11, fontWeight: 600 }}
                  />
                  <Tooltip content={<SubjectTooltip />} cursor={{ fill: "#e8f5f0", opacity: 0.45 }} />
                  <Bar
                    dataKey="average"
                    fill="url(#examEmeraldBar)"
                    radius={[8, 8, 2, 2]}
                    maxBarSize={38}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* RIGHT: Grade Distribution Donut Chart */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-100 p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="flex items-center gap-2">
              <span className="w-8 h-8 rounded-lg bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center shrink-0">
                <GraduationCap className="w-4 h-4" />
              </span>
              <div>
                <h2 className="text-sm sm:text-[15px] font-extrabold text-slate-900">গ্রেড বিতরণ</h2>
                <p className="text-[11px] font-semibold text-slate-400">
                  পাসের হার: {toBnNumber(analytics.summary.passRate || 0)}%
                </p>
              </div>
            </div>
          </div>

          <div className="flex-1 flex flex-col items-center justify-center min-h-[250px]">
            {loading ? (
              <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A]" />
            ) : gradeChartData.length === 0 ? (
              <div className="text-center">
                <div className="w-11 h-11 rounded-2xl bg-[#f4f8f6] text-slate-400 flex items-center justify-center mx-auto mb-2">
                  <Award className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-slate-500">গ্রেড বিতরণের তথ্য নেই</p>
              </div>
            ) : (
              <>
                <div className="relative w-full h-[190px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={gradeChartData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius="56%"
                        outerRadius="86%"
                        paddingAngle={2.5}
                        stroke="#ffffff"
                        strokeWidth={2}
                      >
                        {gradeChartData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip content={<GradeTooltip total={totalGradeCount} />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-xl font-black text-[#123628] leading-none">
                      {toBnNumber(totalGradeCount)}
                    </span>
                    <span className="text-[10px] font-bold text-slate-400 mt-1">মোট এন্ট্রি</span>
                  </div>
                </div>

                {/* Clean Horizontal Legend */}
                <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 mt-2">
                  {gradeChartData.map((g) => (
                    <span
                      key={g.name}
                      className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-600"
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: g.color }}
                      />
                      <span>{g.name}</span>
                    </span>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ExamAnalyticsSection;
