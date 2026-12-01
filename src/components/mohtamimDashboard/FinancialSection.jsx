import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ResponsiveContainer,
  ComposedChart,
  BarChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  AlertCircle,
  BarChart3,
  Landmark,
  Layers,
  Clock,
  ChevronRight,
} from "lucide-react";
import {
  SectionHeading,
  KpiCard,
  ChartTooltip,
} from "./DashboardHelpers";
import { formatBDT, formatBnNumber } from "./formatters";

const FinancialSection = ({
  financial = {},
  selectedYear,
  availableYears = [],
  onYearChange,
  loading = false,
}) => {
  const [classChartMode, setClassChartMode] = useState("both"); // "both" | "collected"

  const kpis = financial.kpis || {};
  const monthlyData = financial.monthlyIncomeExpense || [];
  const yearly = financial.yearlySummary || {};
  const accounts = financial.accounts || [];
  const accountSummary = financial.accountSummary || {};
  const classFeeCollection = financial.classFeeCollection || [];
  const dueSummary = financial.dueSummary || {};

  const totalClassFeeCollected = classFeeCollection.reduce(
    (sum, item) => sum + Number(item.collected || 0),
    0
  );

  const formatAxisTick = (val) => {
    if (val >= 100000) return `${formatBnNumber((val / 100000).toFixed(1))}L`;
    if (val >= 1000) return `${formatBnNumber(Math.round(val / 1000))}k`;
    return formatBnNumber(val);
  };

  return (
    <section className="space-y-4">
      <SectionHeading
        icon={Wallet}
        title="আর্থিক চিত্র"
        subtitle="সকল আয়, ব্যয়, শ্রেণি ভিত্তিক ফি আদায় ও বকেয়ার পূর্ণাঙ্গ সারসংক্ষেপ"
        accent="emerald"
      />

      {/* Row 1: 4 Financial KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          title="সর্বমোট আয় (সংগ্রহ)"
          value={formatBDT(kpis.totalCollection)}
          subtitle={`নিট উদ্বৃত্ত: ${formatBDT(kpis.netBalance)}`}
          badgeText="আদায় হার"
          icon={Wallet}
          tone="amber"
          progressPercent={kpis.collectionRate ?? 0}
          progressLabel={`মাসিক আদায় হার: ${formatBnNumber(kpis.collectionRate ?? 0)}%`}
          loading={loading}
        />

        <KpiCard
          title="চলতি মাসের আয়"
          value={formatBDT(kpis.thisMonthIncome)}
          subtitle={`সর্বমোট আয়: ${formatBDT(kpis.totalCollection)}`}
          badgeText="মাসিক আয়"
          icon={TrendingUp}
          tone="emerald"
          trendPercent={kpis.incomeChangePercent ?? 0}
          trendLabel="গত মাসের তুলনায়"
          loading={loading}
        />

        <KpiCard
          title="সর্বমোট ব্যয়"
          value={formatBDT(kpis.totalExpense)}
          subtitle={`চলতি মাসে ব্যয়: ${formatBDT(kpis.thisMonthExpense)}`}
          badgeText="মোট খরচ"
          icon={TrendingDown}
          tone="rose"
          trendPercent={kpis.expenseChangePercent ?? 0}
          trendLabel="গত মাসের তুলনায়"
          loading={loading}
        />

        <KpiCard
          title="মোট বকেয়া পাওনা"
          value={formatBDT(kpis.totalDue)}
          subtitle={`বকেয়া শিক্ষার্থী: ${formatBnNumber(kpis.dueStudentsCount ?? 0)} জন`}
          badgeText="বকেয়া"
          icon={AlertCircle}
          tone="amber"
          footerPill={{
            label: "বকেয়া তালিকা",
            value: `${formatBnNumber(kpis.dueStudentsCount ?? 0)} জন`,
          }}
          loading={loading}
        />
      </div>

      {/* Row 2: Annual Income vs Expense (8 cols) + Account Summary (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left: Annual Income vs Expense */}
        <div className="xl:col-span-8 bg-surface border border-border rounded-2xl shadow-xs p-5 flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A] flex items-center justify-center shrink-0">
                  <BarChart3 className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-fg-main">মাসিক আয় বনাম ব্যয়</h3>
                  <p className="text-xs text-fg-muted">
                    {formatBnNumber(selectedYear)} সালের ১২ মাসের আয়, ব্যয় ও নিট ব্যালেন্স
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-center">
                <select
                  value={selectedYear}
                  onChange={(e) => onYearChange(Number(e.target.value))}
                  className="px-3 py-1.5 rounded-xl bg-background border border-border text-xs font-bold text-fg-main outline-none focus:border-[#1C7D5A] cursor-pointer"
                >
                  {(availableYears.length ? availableYears : [selectedYear]).map((yr) => (
                    <option key={yr} value={yr}>
                      {formatBnNumber(yr)} সাল
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Summary Pills */}
            <div className="flex flex-wrap items-center gap-2 mb-4">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-800/50 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                <span className="w-2 h-2 rounded-full bg-[#1C7D5A]" />
                মোট আয়: {formatBDT(yearly.yearTotalIncome)}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-800/50 text-xs font-bold text-rose-700 dark:text-rose-300">
                <span className="w-2 h-2 rounded-full bg-rose-600" />
                মোট ব্যয়: {formatBDT(yearly.yearTotalExpense)}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-50 dark:bg-amber-950/30 border border-amber-200/70 dark:border-amber-800/50 text-xs font-bold text-amber-700 dark:text-amber-300">
                <span className="w-2 h-2 rounded-full bg-[#EAB33C]" />
                নিট উদ্বৃত্ত: {formatBDT(yearly.yearNetBalance)}
              </span>
            </div>

            {loading ? (
              <div className="h-64 rounded-xl bg-slate-100 dark:bg-slate-800/50 animate-pulse" />
            ) : (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <ComposedChart data={monthlyData} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" strokeOpacity={0.6} />
                    <XAxis
                      dataKey="month"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#64748b", fontSize: 11, fontWeight: 600 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={formatAxisTick}
                      tick={{ fill: "#94a3b8", fontSize: 11 }}
                    />
                    <Tooltip content={<ChartTooltip currency />} />
                    <Bar
                      dataKey="income"
                      name="আয়"
                      fill="#1C7D5A"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={20}
                    />
                    <Bar
                      dataKey="expense"
                      name="ব্যয়"
                      fill="#E11D48"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={20}
                    />
                    <Line
                      type="monotone"
                      dataKey="net"
                      name="নিট"
                      stroke="#EAB33C"
                      strokeWidth={2.5}
                      dot={{ r: 3, fill: "#EAB33C" }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Bottom 3 Highlights */}
          <div className="grid grid-cols-3 gap-3 pt-4 mt-4 border-t border-border">
            <div>
              <p className="text-[11px] text-fg-muted font-medium">সর্বোচ্চ আয় ({yearly.peakIncomeMonth || "-"})</p>
              <p className="text-sm font-bold text-[#1C7D5A] mt-0.5">{formatBDT(yearly.peakIncomeAmount)}</p>
            </div>
            <div>
              <p className="text-[11px] text-fg-muted font-medium">সর্বোচ্চ ব্যয় ({yearly.peakExpenseMonth || "-"})</p>
              <p className="text-sm font-bold text-rose-600 mt-0.5">{formatBDT(yearly.peakExpenseAmount)}</p>
            </div>
            <div>
              <p className="text-[11px] text-fg-muted font-medium">গড় মাসিক উদ্বৃত্ত</p>
              <p className="text-sm font-bold text-amber-600 mt-0.5">{formatBDT(yearly.avgMonthlyNet)}</p>
            </div>
          </div>
        </div>

        {/* Right: Account Summary */}
        <div className="xl:col-span-4 bg-surface border border-border rounded-2xl shadow-xs p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 flex items-center justify-center shrink-0">
                  <Landmark className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-fg-main">অ্যাকাউন্ট সামারি</h3>
                  <p className="text-xs text-fg-muted">ক্যাশ, ব্যাংক ও হিসাব বিবরণী</p>
                </div>
              </div>
              <Link
                to="/admin/accounting/report/accounts"
                className="text-xs font-bold text-[#1C7D5A] hover:underline inline-flex items-center gap-0.5"
              >
                লেজার <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/25 border border-emerald-100 dark:border-emerald-900/40">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-lg bg-[#1C7D5A] text-white flex items-center justify-center">
                    <TrendingUp className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-bold text-fg-main">মোট আদায়</span>
                </div>
                <span className="text-sm font-extrabold text-[#1C7D5A]">
                  {formatBDT(accountSummary.totalIncome)}
                </span>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-rose-50/70 dark:bg-rose-950/25 border border-rose-100 dark:border-rose-900/40">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-lg bg-rose-600 text-white flex items-center justify-center">
                    <TrendingDown className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-bold text-fg-main">মোট খরচ</span>
                </div>
                <span className="text-sm font-extrabold text-rose-600">
                  {formatBDT(accountSummary.totalExpense)}
                </span>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-amber-50/70 dark:bg-amber-950/25 border border-amber-100 dark:border-amber-900/40">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-lg bg-amber-500 text-white flex items-center justify-center">
                    <AlertCircle className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-bold text-fg-main">মোট বকেয়া</span>
                </div>
                <span className="text-sm font-extrabold text-amber-600">
                  {formatBDT(accountSummary.totalDue)}
                </span>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-teal-50/70 dark:bg-teal-950/25 border border-teal-100 dark:border-teal-900/40">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-lg bg-teal-600 text-white flex items-center justify-center">
                    <Wallet className="w-4 h-4" />
                  </span>
                  <div>
                    <span className="text-xs font-bold text-fg-main block">বর্তমান ব্যালেন্স</span>
                    <span className="text-[10px] text-fg-muted">
                      {formatBnNumber(accounts.length)}টি সক্রিয় অ্যাকাউন্ট
                    </span>
                  </div>
                </div>
                <span className="text-sm font-extrabold text-teal-700 dark:text-teal-300">
                  {formatBDT(accountSummary.currentBalance)}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-border space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-fg-muted font-medium">আয় বনাম ব্যয় অনুপাত</span>
              <span className="font-bold text-fg-main">{formatBnNumber(accountSummary.expenseRatio ?? 0)}%</span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#1C7D5A] to-rose-500 transition-all duration-700"
                style={{ width: `${Math.min(100, Number(accountSummary.expenseRatio || 0))}%` }}
              />
            </div>
            {accounts.length > 0 && (
              <div className="flex flex-wrap gap-1.5 pt-1">
                {accounts.slice(0, 3).map((acc) => (
                  <span
                    key={acc._id}
                    className="px-2 py-0.5 rounded-md bg-background border border-border text-[10px] font-semibold text-fg-muted"
                  >
                    {acc.name}: <strong className="text-fg-main">{formatBDT(acc.balance)}</strong>
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Row 3: Class-wise Fee Collection (8 cols) + Total Pending Dues Card (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8 bg-surface border border-border rounded-2xl shadow-xs p-5 flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A] flex items-center justify-center shrink-0">
                  <Layers className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-fg-main">
                    শ্রেণি অনুযায়ী ফি আদায় ({formatBnNumber(selectedYear)})
                  </h3>
                  <p className="text-xs text-fg-muted">
                    প্রতিটি শ্রেণির আদায়কৃত ফি ও বকেয়ার তুলনামূলক চিত্র
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center p-0.5 rounded-xl bg-background border border-border self-start sm:self-center">
                <button
                  type="button"
                  onClick={() => setClassChartMode("both")}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    classChartMode === "both" ? "bg-[#1C7D5A] text-white" : "text-fg-muted hover:text-fg-main"
                  }`}
                >
                  আদায় ও বকেয়া
                </button>
                <button
                  type="button"
                  onClick={() => setClassChartMode("collected")}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                    classChartMode === "collected" ? "bg-[#1C7D5A] text-white" : "text-fg-muted hover:text-fg-main"
                  }`}
                >
                  শুধু আদায়
                </button>
              </div>
            </div>

            {loading ? (
              <div className="h-56 rounded-xl bg-slate-100 dark:bg-slate-800/50 animate-pulse" />
            ) : classFeeCollection.length === 0 ? (
              <div className="h-56 rounded-xl border border-dashed border-border flex items-center justify-center text-xs text-fg-muted">
                এখনো কোনো শ্রেণি ভিত্তিক ফি তথ্য পাওয়া যায়নি
              </div>
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <BarChart data={classFeeCollection} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" strokeOpacity={0.6} />
                    <XAxis
                      dataKey="className"
                      axisLine={false}
                      tickLine={false}
                      tick={{ fill: "#64748b", fontSize: 11, fontWeight: 600 }}
                    />
                    <YAxis
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={formatAxisTick}
                      tick={{ fill: "#94a3b8", fontSize: 11 }}
                    />
                    <Tooltip content={<ChartTooltip currency />} />
                    <Bar
                      dataKey="collected"
                      name="আদায়কৃত ফি"
                      fill="#1C7D5A"
                      radius={[6, 6, 0, 0]}
                      maxBarSize={28}
                    />
                    {classChartMode === "both" && (
                      <Bar
                        dataKey="due"
                        name="বকেয়া"
                        fill="#EAB33C"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={28}
                      />
                    )}
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          <div className="mt-4 px-4 py-2.5 rounded-xl bg-background border border-border flex items-center justify-between text-xs">
            <span className="font-semibold text-fg-muted">
              মোট আদায়কৃত ফি ({formatBnNumber(selectedYear)})
            </span>
            <span className="font-extrabold text-[#1C7D5A] text-sm">
              {formatBDT(totalClassFeeCollected)}
            </span>
          </div>
        </div>

        {/* Right: Highlight Pending Due Card */}
        <div className="xl:col-span-4 rounded-2xl border border-amber-200/80 dark:border-amber-800/40 bg-gradient-to-br from-amber-50/90 via-amber-50/40 to-surface dark:from-amber-950/30 dark:via-slate-900 dark:to-surface shadow-xs p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-100 dark:bg-amber-900/50 text-amber-600 flex items-center justify-center shrink-0">
                  <Clock className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-fg-main">মোট বকেয়া ও বাকি আদায়</h3>
                  <p className="text-xs text-fg-muted">টিউশন, বোর্ডিং ও পরিবহনসহ</p>
                </div>
              </div>
            </div>

            {loading ? (
              <div className="h-10 w-36 bg-amber-200/60 rounded-lg animate-pulse my-3" />
            ) : (
              <div className="my-2">
                <h4 className="text-3xl sm:text-4xl font-extrabold text-amber-600 dark:text-amber-400 tracking-tight">
                  {formatBDT(dueSummary.totalDue)}
                </h4>
                <p className="text-xs text-fg-muted mt-1">
                  টিউশন {formatBDT(dueSummary.tuitionDue)} • বোর্ডিং {formatBDT(dueSummary.boardingDue)} • পরিবহন{" "}
                  {formatBDT(dueSummary.transportDue)}
                </p>
              </div>
            )}
          </div>

          <div className="space-y-3 mt-5">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-surface/90 border border-border rounded-xl p-3">
                <p className="text-[11px] text-fg-muted font-medium">বকেয়া শিক্ষার্থী</p>
                <p className="text-base font-extrabold text-fg-main mt-0.5">
                  {formatBnNumber(dueSummary.dueStudentsCount ?? 0)} জন
                </p>
              </div>
              <div className="bg-surface/90 border border-border rounded-xl p-3">
                <p className="text-[11px] text-fg-muted font-medium">গড় বকেয়া / ছাত্র</p>
                <p className="text-base font-extrabold text-fg-main mt-0.5">
                  {formatBDT(dueSummary.avgDuePerStudent)}
                </p>
              </div>
            </div>

            <Link
              to="/admin/accounting/report/due-fees"
              className="w-full py-2.5 px-4 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-colors shadow-xs"
            >
              বকেয়া রিপোর্ট দেখুন <ChevronRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};

export default FinancialSection;
