import { useState } from "react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { BarChart3, PieChart as PieIcon, Loader2 } from "lucide-react";
import { toBnNumber } from "../../../utils/admissionHelpers";
import { formatCurrency } from "./boardingConstants";

const RES_COLORS = {
  Residential: "#1C7D5A",
  "Non-Residential": "#3b82f6",
  Lillah: "#EAB33C",
};

const CAT_COLORS = {
  Fresh: "#16a34a",
  Dry: "#EAB33C",
  Fuel: "#e11d48",
};

const MealTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-lg px-3.5 py-2.5 text-xs space-y-1">
      <p className="font-extrabold text-[#123628] border-b border-slate-100 pb-1">{d.date}</p>
      <p className="font-bold text-[#d97706]">সকাল: {toBnNumber(d.breakfast)} জন</p>
      <p className="font-bold text-[#1C7D5A]">দুপুর: {toBnNumber(d.lunch)} জন</p>
      <p className="font-bold text-blue-600">রাত: {toBnNumber(d.dinner)} জন</p>
      <p className="font-extrabold text-slate-800 pt-0.5 border-t border-slate-100">
        মোট: {toBnNumber(d.totalMeals)} বেলা
      </p>
    </div>
  );
};

const BazarTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-lg px-3.5 py-2 text-xs">
      <p className="font-extrabold text-[#123628]">{d.date}</p>
      <p className="font-bold text-[#1C7D5A] mt-0.5">বাজার: {formatCurrency(d.bazarCost)}</p>
    </div>
  );
};

const DonutTooltip = ({ active, payload, total, isCurrency }) => {
  if (!active || !payload?.length) return null;
  const item = payload[0].payload;
  const pct = total > 0 ? Math.round((item.value / total) * 100) : 0;
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-lg px-3.5 py-2 text-xs">
      <p className="font-extrabold text-[#123628] flex items-center gap-1.5">
        <span className="w-2.5 h-2.5 rounded-sm inline-block" style={{ backgroundColor: item.color }} />
        {item.name}
      </p>
      <p className="font-bold text-slate-700 mt-0.5">
        {isCurrency ? formatCurrency(item.value) : `${toBnNumber(item.value)} জন`} ({toBnNumber(pct)}%)
      </p>
    </div>
  );
};

const BoardingAnalyticsCharts = ({ analytics, loading }) => {
  const [trendMode, setTrendMode] = useState("meals"); // "meals" | "bazar"
  const [donutMode, setDonutMode] = useState("students"); // "students" | "category"

  const dailyTrend = analytics?.dailyTrend || [];
  const hasMealData = dailyTrend.some((d) => d.totalMeals > 0);
  const hasBazarData = dailyTrend.some((d) => d.bazarCost > 0);

  const studentDist = (analytics?.studentDistribution || []).map((d) => ({
    ...d,
    color: RES_COLORS[d.key] || "#64748b",
  }));
  const catDist = (analytics?.bazarByCategory || []).map((d) => ({
    ...d,
    color: CAT_COLORS[d.key] || "#64748b",
  }));

  const activeDonut = donutMode === "students" ? studentDist : catDist;
  const donutTotal = activeDonut.reduce((acc, i) => acc + Number(i.value || 0), 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Left 8-col Trend Chart */}
      <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center">
              <BarChart3 className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {trendMode === "meals" ? "গত ৭ দিনের মিল প্রবণতা" : "গত ৭ দিনের বাজার খরচ"}
              </h3>
              <p className="text-[11px] font-semibold text-slate-400">
                {trendMode === "meals" ? "সকাল, দুপুর ও রাতের দৈনিক মিল" : "দৈনিক মোট কাঁচা, শুকনো ও জ্বালানি খরচ"}
              </p>
            </div>
          </div>

          <div className="inline-flex bg-[#f1f4f2] p-0.5 rounded-full border border-slate-200/70">
            <button
              type="button"
              onClick={() => setTrendMode("meals")}
              className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                trendMode === "meals" ? "bg-white text-[#123628] shadow-xs" : "text-slate-500"
              }`}
            >
              মিল
            </button>
            <button
              type="button"
              onClick={() => setTrendMode("bazar")}
              className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all cursor-pointer ${
                trendMode === "bazar" ? "bg-white text-[#123628] shadow-xs" : "text-slate-500"
              }`}
            >
              বাজার খরচ
            </button>
          </div>
        </div>

        <div className="h-[250px] w-full">
          {loading ? (
            <div className="h-full flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A]" />
            </div>
          ) : trendMode === "meals" ? (
            !hasMealData ? (
              <div className="h-full flex items-center justify-center text-xs font-semibold text-slate-400">
                গত ৭ দিনে কোনো মিলের রেকর্ড পাওয়া যায়নি
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={dailyTrend} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef2f6" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748b", fontWeight: 600 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748b", fontWeight: 600 }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <Tooltip content={<MealTooltip />} cursor={{ fill: "#f4f8f6" }} />
                  <Bar dataKey="breakfast" name="সকাল" fill="#EAB33C" radius={[4, 4, 0, 0]} maxBarSize={18} />
                  <Bar dataKey="lunch" name="দুপুর" fill="#1C7D5A" radius={[4, 4, 0, 0]} maxBarSize={18} />
                  <Bar dataKey="dinner" name="রাত" fill="#3b82f6" radius={[4, 4, 0, 0]} maxBarSize={18} />
                </BarChart>
              </ResponsiveContainer>
            )
          ) : !hasBazarData ? (
            <div className="h-full flex items-center justify-center text-xs font-semibold text-slate-400">
              গত ৭ দিনে কোনো বাজার খরচের রেকর্ড পাওয়া যায়নি
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={dailyTrend} margin={{ top: 6, right: 8, left: -4, bottom: 0 }}>
                <defs>
                  <linearGradient id="bazarFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#1C7D5A" stopOpacity={0.28} />
                    <stop offset="95%" stopColor="#1C7D5A" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef2f6" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748b", fontWeight: 600 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b", fontWeight: 600 }} axisLine={false} tickLine={false} />
                <Tooltip content={<BazarTooltip />} />
                <Area type="monotone" dataKey="bazarCost" stroke="#1C7D5A" strokeWidth={2.5} fill="url(#bazarFill)" />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>

        {trendMode === "meals" && hasMealData && (
          <div className="flex items-center justify-center gap-5 mt-3 text-[11px] font-bold text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#EAB33C]" /> সকাল
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-[#1C7D5A]" /> দুপুর
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-blue-500" /> রাত
            </span>
          </div>
        )}
      </div>

      {/* Right 4-col Donut Chart */}
      <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] p-5 flex flex-col">
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-8 h-8 rounded-xl bg-[#fef6e4] text-[#d97706] flex items-center justify-center shrink-0">
              <PieIcon className="w-4 h-4" />
            </span>
            <h3 className="text-sm font-extrabold text-slate-900 truncate">
              {donutMode === "students" ? "ছাত্রের ধরন" : "বাজারের খাত"}
            </h3>
          </div>

          <div className="inline-flex bg-[#f1f4f2] p-0.5 rounded-full border border-slate-200/70 shrink-0">
            <button
              type="button"
              onClick={() => setDonutMode("students")}
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer ${
                donutMode === "students" ? "bg-white text-[#123628] shadow-xs" : "text-slate-500"
              }`}
            >
              ছাত্র
            </button>
            <button
              type="button"
              onClick={() => setDonutMode("category")}
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer ${
                donutMode === "category" ? "bg-white text-[#123628] shadow-xs" : "text-slate-500"
              }`}
            >
              খাত
            </button>
          </div>
        </div>

        <div className="h-[195px] w-full relative flex-1 min-h-[195px]">
          {loading ? (
            <div className="h-full flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A]" />
            </div>
          ) : donutTotal === 0 ? (
            <div className="h-full flex items-center justify-center text-xs font-semibold text-slate-400">
              কোনো তথ্য নেই
            </div>
          ) : (
            <>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={activeDonut}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius="56%"
                    outerRadius="82%"
                    paddingAngle={3}
                    strokeWidth={0}
                  >
                    {activeDonut.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip content={<DonutTooltip total={donutTotal} isCurrency={donutMode === "category"} />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[10px] font-bold text-slate-400">মোট</span>
                <span className="text-lg font-black text-[#123628]">
                  {donutMode === "category" ? formatCurrency(donutTotal) : toBnNumber(donutTotal)}
                </span>
              </div>
            </>
          )}
        </div>

        {activeDonut.length > 0 && donutTotal > 0 && (
          <div className="space-y-1.5 mt-2 pt-2.5 border-t border-slate-100">
            {activeDonut.map((item) => (
              <div key={item.key} className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600">
                  <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                  {item.name}
                </span>
                <span className="font-extrabold text-slate-800">
                  {donutMode === "category" ? formatCurrency(item.value) : `${toBnNumber(item.value)} জন`}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default BoardingAnalyticsCharts;
