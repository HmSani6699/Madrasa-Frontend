import { useState } from "react";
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
import { BarChart3, PieChart as PieIcon, Loader2 } from "lucide-react";
import { toBnNumber } from "../../../utils/admissionHelpers";
import { formatCurrency } from "./transportConstants";

const MONTH_BN = {
  "01": "জানু",
  "02": "ফেব্রু",
  "03": "মার্চ",
  "04": "এপ্রিল",
  "05": "মে",
  "06": "জুন",
  "07": "জুলাই",
  "08": "আগস্ট",
  "09": "সেপ্টে",
  "10": "অক্টো",
  "11": "নভে",
  "12": "ডিসে",
};

const CAT_COLORS = {
  Fuel: "#EAB33C",
  Maintenance: "#e11d48",
  "Driver Allowance": "#3b82f6",
  "Toll & Parking": "#8b5cf6",
  "Insurance & Tax": "#0d9488",
  Other: "#64748b",
};

const TRIP_COLORS = {
  Both: "#1C7D5A",
  Pickup: "#3b82f6",
  Drop: "#EAB33C",
};

const MonthlyTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-lg px-3.5 py-2.5 text-xs space-y-1">
      <p className="font-extrabold text-[#123628] border-b border-slate-100 pb-1">
        {MONTH_BN[d.label] || d.label} ({d.month})
      </p>
      <p className="font-bold text-[#1C7D5A]">আদায়: {formatCurrency(d.collected)}</p>
      <p className="font-bold text-rose-600">খরচ: {formatCurrency(d.expense)}</p>
    </div>
  );
};

const RouteTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  const d = payload[0].payload;
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-lg px-3.5 py-2 text-xs space-y-0.5">
      <p className="font-extrabold text-[#123628]">{d.fullName}</p>
      <p className="font-bold text-[#1C7D5A]">ছাত্র: {toBnNumber(d.students)} জন</p>
      <p className="font-bold text-slate-500">আসন ক্ষমতা: {toBnNumber(d.capacity)} টি</p>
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

const TransportAnalyticsCharts = ({ analytics, loading }) => {
  const [barMode, setBarMode] = useState("finance"); // "finance" | "routes"
  const [donutMode, setDonutMode] = useState("trip"); // "trip" | "expense"

  const monthlyTrend = (analytics?.monthlyTrend || []).map((m) => ({
    ...m,
    labelBn: MONTH_BN[m.label] || m.label,
  }));
  const routeOccupancy = analytics?.routeOccupancy || [];

  const hasFinanceData = monthlyTrend.some((d) => d.collected > 0 || d.expense > 0);
  const hasRouteData = routeOccupancy.some((d) => d.students > 0 || d.capacity > 0);

  const tripDist = (analytics?.tripTypeDistribution || []).map((d) => ({
    ...d,
    color: TRIP_COLORS[d.key] || "#64748b",
  }));
  const expDist = (analytics?.expenseByCategory || []).map((d) => ({
    ...d,
    color: CAT_COLORS[d.key] || "#64748b",
  }));

  const activeDonut = donutMode === "trip" ? tripDist : expDist;
  const donutTotal = activeDonut.reduce((acc, i) => acc + Number(i.value || 0), 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
      {/* Left 8-col Chart */}
      <div className="lg:col-span-8 bg-white rounded-2xl border border-slate-100 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <div className="flex items-center gap-2">
            <span className="w-8 h-8 rounded-xl bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center">
              <BarChart3 className="w-4 h-4" />
            </span>
            <div>
              <h3 className="text-sm font-extrabold text-slate-900">
                {barMode === "finance" ? "গত ৬ মাসের আয় ও খরচ" : "রুটভিত্তিক ছাত্র ও আসন সংখ্যা"}
              </h3>
              <p className="text-[11px] font-semibold text-slate-400">
                {barMode === "finance" ? "মাসিক ফি আদায় বনাম পরিবহন খরচ" : "প্রতিটি রুটের আসন ও বর্তমান যাত্রী"}
              </p>
            </div>
          </div>

          <div className="inline-flex bg-[#f1f4f2] p-0.5 rounded-full border border-slate-200/70">
            <button
              type="button"
              onClick={() => setBarMode("finance")}
              className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                barMode === "finance" ? "bg-white text-[#123628] shadow-xs" : "text-slate-500"
              }`}
            >
              আয়-ব্যয়
            </button>
            <button
              type="button"
              onClick={() => setBarMode("routes")}
              className={`px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer ${
                barMode === "routes" ? "bg-white text-[#123628] shadow-xs" : "text-slate-500"
              }`}
            >
              রুট আসন
            </button>
          </div>
        </div>

        <div className="h-[250px] w-full">
          {loading ? (
            <div className="h-full flex items-center justify-center">
              <Loader2 className="w-6 h-6 animate-spin text-[#1C7D5A]" />
            </div>
          ) : barMode === "finance" ? (
            !hasFinanceData ? (
              <div className="h-full flex items-center justify-center text-xs font-semibold text-slate-400">
                গত ৬ মাসে কোনো আয় বা খরচের তথ্য পাওয়া যায়নি
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlyTrend} margin={{ top: 6, right: 8, left: -4, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef2f6" />
                  <XAxis dataKey="labelBn" tick={{ fontSize: 11, fill: "#64748b", fontWeight: 600 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: "#64748b", fontWeight: 600 }} axisLine={false} tickLine={false} />
                  <Tooltip content={<MonthlyTooltip />} cursor={{ fill: "#f4f8f6" }} />
                  <Bar dataKey="collected" name="আদায়" fill="#1C7D5A" radius={[5, 5, 0, 0]} maxBarSize={26} />
                  <Bar dataKey="expense" name="খরচ" fill="#EAB33C" radius={[5, 5, 0, 0]} maxBarSize={26} />
                </BarChart>
              </ResponsiveContainer>
            )
          ) : !hasRouteData ? (
            <div className="h-full flex items-center justify-center text-xs font-semibold text-slate-400">
              এখনো কোনো রুট বা আসনের তথ্য পাওয়া যায়নি
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={routeOccupancy} margin={{ top: 6, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#eef2f6" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#64748b", fontWeight: 600 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: "#64748b", fontWeight: 600 }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip content={<RouteTooltip />} cursor={{ fill: "#f4f8f6" }} />
                <Bar dataKey="students" name="ছাত্র" fill="#1C7D5A" radius={[5, 5, 0, 0]} maxBarSize={26} />
                <Bar dataKey="capacity" name="আসন" fill="#cbd5e1" radius={[5, 5, 0, 0]} maxBarSize={26} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {(barMode === "finance" ? hasFinanceData : hasRouteData) && (
          <div className="flex items-center justify-center gap-5 mt-3 text-[11px] font-bold text-slate-600">
            {barMode === "finance" ? (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#1C7D5A]" /> আদায়
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#EAB33C]" /> খরচ
                </span>
              </>
            ) : (
              <>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-[#1C7D5A]" /> ছাত্র
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-sm bg-slate-300" /> আসন ক্ষমতা
                </span>
              </>
            )}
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
              {donutMode === "trip" ? "ট্রিপ ধরন" : "খরচের খাত"}
            </h3>
          </div>

          <div className="inline-flex bg-[#f1f4f2] p-0.5 rounded-full border border-slate-200/70 shrink-0">
            <button
              type="button"
              onClick={() => setDonutMode("trip")}
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer ${
                donutMode === "trip" ? "bg-white text-[#123628] shadow-xs" : "text-slate-500"
              }`}
            >
              ট্রিপ
            </button>
            <button
              type="button"
              onClick={() => setDonutMode("expense")}
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold cursor-pointer ${
                donutMode === "expense" ? "bg-white text-[#123628] shadow-xs" : "text-slate-500"
              }`}
            >
              খরচ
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
                  <Tooltip content={<DonutTooltip total={donutTotal} isCurrency={donutMode === "expense"} />} />
                </PieChart>
              </ResponsiveContainer>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-[10px] font-bold text-slate-400">মোট</span>
                <span className="text-lg font-black text-[#123628]">
                  {donutMode === "expense" ? formatCurrency(donutTotal) : toBnNumber(donutTotal)}
                </span>
              </div>
            </>
          )}
        </div>

        {activeDonut.length > 0 && donutTotal > 0 && (
          <div className="space-y-1.5 mt-2 pt-2.5 border-t border-slate-100 max-h-28 overflow-y-auto">
            {activeDonut.map((item) => (
              <div key={item.key} className="flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1.5 font-semibold text-slate-600 truncate">
                  <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                  {item.name}
                </span>
                <span className="font-extrabold text-slate-800 shrink-0 ml-2">
                  {donutMode === "expense" ? formatCurrency(item.value) : `${toBnNumber(item.value)} জন`}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default TransportAnalyticsCharts;
