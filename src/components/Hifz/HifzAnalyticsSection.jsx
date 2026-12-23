import { useNavigate } from "react-router-dom";
import {
  ClipboardEdit,
  CalendarRange,
  FileBarChart2,
  Printer,
  Settings,
  TrendingUp,
  AlertTriangle,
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
import { toBnNumber } from "../../utils/admissionHelpers";

const MISTAKE_COLORS = {
  "সাত সবক": "#eab308",
  "আমুখতা": "#f97316",
  "শনিবার লোকমা": "#ef4444",
  "সবক": "#1C7D5A",
};

const TrendTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-lg px-3.5 py-2.5 text-xs">
      <p className="font-extrabold text-[#123628] mb-1">তারিখ: {item.shortDateBn}</p>
      <p className="font-bold text-[#1C7D5A]">মোট এন্ট্রি: {toBnNumber(item.entries)} জন</p>
      <p className="font-semibold text-emerald-600 mt-0.5">উপস্থিত: {toBnNumber(item.present)} জন</p>
      <p className="font-semibold text-rose-600 mt-0.5">মোট ভুল: {toBnNumber(item.mistakes)} টি</p>
    </div>
  );
};

const MistakeTooltip = ({ active, payload, total }) => {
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
        {item.name}
      </p>
      <p className="font-bold text-slate-700 mt-0.5">
        {toBnNumber(item.value)} টি ({toBnNumber(share)}%)
      </p>
    </div>
  );
};

const HifzAnalyticsSection = ({
  basePath = "/admin/hifz",
  canManageSettings = true,
  dailyTrend = [],
  mistakeBreakdown = {},
  trendDays = 7,
  onTrendDaysChange,
  loading = false,
  selectedDate = "",
}) => {
  const navigate = useNavigate();

  const quickActions = [
    {
      key: "daily",
      label: "দৈনিক এন্ট্রি",
      icon: ClipboardEdit,
      path: `${basePath}/daily-entry${selectedDate ? `?date=${selectedDate}` : ""}`,
    },
    {
      key: "weekly",
      label: "সাপ্তাহিক খাতা",
      icon: CalendarRange,
      path: `${basePath}/weekly-khata${selectedDate ? `?date=${selectedDate}` : ""}`,
    },
    {
      key: "monthly",
      label: "মাসিক রিপোর্ট",
      icon: FileBarChart2,
      path: `${basePath}/monthly-report${selectedDate ? `?month=${selectedDate.slice(0, 7)}` : ""}`,
    },
    {
      key: "print",
      label: "খাতা প্রিন্ট",
      icon: Printer,
      path: `${basePath}/monthly-report${selectedDate ? `?month=${selectedDate.slice(0, 7)}` : ""}`,
    },
    ...(canManageSettings
      ? [
          {
            key: "settings",
            label: "ক্লাস সেটিংস",
            icon: Settings,
            path: `${basePath}/settings`,
          },
        ]
      : []),
  ];

  const mistakeChartData = [
    { name: "সাত সবক", value: Number(mistakeBreakdown.satSabak || 0) },
    { name: "আমুখতা", value: Number(mistakeBreakdown.amukhta || 0) },
    { name: "শনিবার লোকমা", value: Number(mistakeBreakdown.lokma || 0) },
    { name: "সবক", value: Number(mistakeBreakdown.sabak || 0) },
  ]
    .filter((item) => item.value > 0)
    .map((item) => ({
      ...item,
      color: MISTAKE_COLORS[item.name] || "#1C7D5A",
    }));

  const totalMistakes = mistakeChartData.reduce((s, item) => s + item.value, 0);

  return (
    <div className="space-y-4">
      {/* ================= QUICK ACTION SHORTCUT CARDS ================= */}
      <div
        className={`grid grid-cols-2 sm:grid-cols-3 ${
          quickActions.length >= 5 ? "lg:grid-cols-5" : "lg:grid-cols-4"
        } gap-3`}
      >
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
        {/* LEFT: Daily Entry Trend Bar Chart */}
        <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-100 p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div className="flex items-center gap-2 min-w-0">
              <span className="w-8 h-8 rounded-lg bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center shrink-0">
                <TrendingUp className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-[15px] font-extrabold text-slate-900 truncate">
                  দৈনিক এন্ট্রির প্রবণতা (গত {toBnNumber(trendDays)} দিন)
                </h2>
                <p className="text-[11px] font-semibold text-slate-400">
                  সবক, সাত সবক ও আমুখতা লিখিত শিক্ষার্থীর সংখ্যা
                </p>
              </div>
            </div>

            {onTrendDaysChange && (
              <div className="inline-flex bg-[#f1f4f2] p-1 rounded-full border border-slate-200/70 shrink-0">
                {[7, 14].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => onTrendDaysChange(d)}
                    className={`px-3 py-1 rounded-full text-[11px] font-extrabold transition-all cursor-pointer ${
                      trendDays === d
                        ? "bg-white text-[#123628] shadow-xs"
                        : "text-slate-500 hover:text-slate-700"
                    }`}
                  >
                    {toBnNumber(d)} দিন
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="h-[250px] w-full flex items-center justify-center">
            {loading ? (
              <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A]" />
            ) : dailyTrend.every((d) => d.entries === 0) ? (
              <div className="text-center">
                <div className="w-11 h-11 rounded-2xl bg-[#f4f8f6] text-slate-400 flex items-center justify-center mx-auto mb-2">
                  <BarChart3 className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-slate-500">
                  গত {toBnNumber(trendDays)} দিনে কোনো এন্ট্রি পাওয়া যায়নি
                </p>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={dailyTrend}
                  margin={{ top: 10, right: 12, left: -12, bottom: 8 }}
                >
                  <defs>
                    <linearGradient id="hifzEmeraldBar" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#1C7D5A" stopOpacity={1} />
                      <stop offset="100%" stopColor="#3a8d6b" stopOpacity={0.85} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#edf2f0" />
                  <XAxis
                    dataKey="label"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#64748b", fontSize: 11, fontWeight: 700 }}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => toBnNumber(v)}
                    tick={{ fill: "#94a3b8", fontSize: 11, fontWeight: 600 }}
                  />
                  <Tooltip content={<TrendTooltip />} cursor={{ fill: "#e8f5f0", opacity: 0.45 }} />
                  <Bar
                    dataKey="entries"
                    fill="url(#hifzEmeraldBar)"
                    radius={[8, 8, 2, 2]}
                    maxBarSize={38}
                  />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        {/* RIGHT: Mistake Breakdown Donut Chart */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-100 p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] flex flex-col">
          <div className="flex items-center gap-2 mb-2">
            <span className="w-8 h-8 rounded-lg bg-[#fef6e4] text-[#d97706] flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4" />
            </span>
            <div>
              <h2 className="text-sm sm:text-[15px] font-extrabold text-slate-900">
                মাসিক ভুল ও লোকমা বিশ্লেষণ
              </h2>
              <p className="text-[11px] font-semibold text-slate-400">
                চলতি মাসের সাত সবক, আমুখতা ও লোকমা
              </p>
            </div>
          </div>

          <div className="flex-1 flex flex-col items-center justify-center min-h-[250px]">
            {loading ? (
              <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A]" />
            ) : mistakeChartData.length === 0 ? (
              <div className="text-center">
                <div className="w-11 h-11 rounded-2xl bg-[#f4f8f6] text-slate-400 flex items-center justify-center mx-auto mb-2">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <p className="text-xs font-bold text-slate-500">এ মাসে কোনো ভুল বা লোকমা নেই</p>
              </div>
            ) : (
              <>
                <div className="relative w-full h-[190px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={mistakeChartData}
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
                        {mistakeChartData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip content={<MistakeTooltip total={totalMistakes} />} />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                    <span className="text-xl font-black text-[#123628] leading-none">
                      {toBnNumber(totalMistakes)}
                    </span>
                    <span className="text-[10px] font-bold text-slate-400 mt-1">মোট ভুল</span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 mt-2">
                  {mistakeChartData.map((g) => (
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

export default HifzAnalyticsSection;
