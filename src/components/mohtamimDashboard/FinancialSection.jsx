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
  DashboardPagination,
} from "./DashboardHelpers";
import { formatBDT, formatBnNumber } from "./formatters";

const FinancialSection = ({
  financial = {},
  pagination = {},
  sectionLoading = {},
  onSectionPageChange,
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

  // Strictly from backend API (zero frontend aggregation)
  const totalClassFeeCollected = Number(financial.totalClassFeeCollected ?? 0);
  const activeAccountsCount = Number(accountSummary.activeAccountsCount ?? accounts.length ?? 0);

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
          tone="emerald"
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
          tone="teal"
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
                <div className="w-9 h-9 rounded-xl bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A] dark:text-[#1C7D5A] flex items-center justify-center shrink-0">
                  <BarChart3 className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#123628] dark:text-fg-main">
                    মাসিক আয় বনাম ব্যয়
                  </h3>

                </div>
              </div>

              <div className="flex items-center gap-2 self-start sm:self-center">
                <select
                  value={selectedYear}
                  onChange={(e) => onYearChange(Number(e.target.value))}
                  className="px-3 py-1.5 rounded-xl bg-[#f8faf9] dark:bg-background border border-[#1C7D5A]/20 text-xs font-bold text-[#123628] dark:text-fg-main outline-none focus:border-[#1C7D5A] cursor-pointer"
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
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 border border-[#1C7D5A]/25 text-xs font-bold text-[#1C7D5A] dark:text-[#1C7D5A]">
                <span className="w-2 h-2 rounded-full bg-[#1C7D5A]" />
                মোট আয়: {formatBDT(yearly.yearTotalIncome)}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-50 dark:bg-rose-950/30 border border-rose-200/70 dark:border-rose-800/50 text-xs font-bold text-rose-700 dark:text-rose-700">
                <span className="w-2 h-2 rounded-full bg-rose-600" />
                মোট ব্যয়: {formatBDT(yearly.yearTotalExpense)}
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#fef8eb] dark:bg-[#EAB33C]/15 border border-[#EAB33C]/40 text-xs font-bold text-[#9a6e14] dark:text-[#EAB33C]">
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
                      dot={{ r: 3, fill: "#EAB33C", strokeWidth: 0 }}
                      activeDot={{ r: 5, fill: "#123628", stroke: "#EAB33C", strokeWidth: 2 }}
                    />
                  </ComposedChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Bottom 3 Highlights */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-4 mt-4 border-t border-border">
            <div className="rounded-xl bg-[#f8faf9] dark:bg-background border border-border px-3.5 py-2.5">
              <p className="text-[11px] text-fg-muted font-medium">
                সর্বোচ্চ আয় ({yearly.peakIncomeMonth || "-"})
              </p>
              <p className="text-sm font-extrabold text-[#1C7D5A] dark:text-[#6ee7b7] mt-0.5">
                {formatBDT(yearly.peakIncomeAmount)}
              </p>
            </div>
            <div className="rounded-xl bg-[#f8faf9] dark:bg-background border border-border px-3.5 py-2.5">
              <p className="text-[11px] text-fg-muted font-medium">
                সর্বোচ্চ ব্যয় ({yearly.peakExpenseMonth || "-"})
              </p>
              <p className="text-sm font-extrabold text-rose-600 dark:text-rose-400 mt-0.5">
                {formatBDT(yearly.peakExpenseAmount)}
              </p>
            </div>
            <div className="rounded-xl bg-[#fef8eb]/65 dark:bg-background border border-[#EAB33C]/25 px-3.5 py-2.5">
              <p className="text-[11px] text-fg-muted font-medium">গড় মাসিক উদ্বৃত্ত</p>
              <p className="text-sm font-extrabold text-[#c99327] dark:text-[#EAB33C] mt-0.5">
                {formatBDT(yearly.avgMonthlyNet)}
              </p>
            </div>
          </div>
        </div>

        {/* Right: Account Summary */}
        <div className="xl:col-span-4 bg-surface border border-border rounded-2xl shadow-xs p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#fef8eb] dark:bg-[#EAB33C]/15 text-[#c99327] dark:text-[#EAB33C] flex items-center justify-center shrink-0">
                  <Landmark className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#123628] dark:text-fg-main">
                    অ্যাকাউন্ট সামারি
                  </h3>
                  <p className="text-xs text-fg-muted">ক্যাশ, ব্যাংক ও হিসাব বিবরণী</p>
                </div>
              </div>
              <Link
                to="/admin/accounting/report/accounts"
                className="text-xs font-bold text-[#1C7D5A] hover:text-[#123628] dark:text-[#6ee7b7] hover:underline inline-flex items-center gap-0.5"
              >
                লেজার <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between p-3 rounded-xl bg-[#e8f5f0]/75 dark:bg-[#1C7D5A]/15 border border-[#1C7D5A]/20">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-lg bg-[#1C7D5A] text-white flex items-center justify-center shadow-2xs">
                    <TrendingUp className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-bold text-[#123628] dark:text-fg-main">মোট আদায়</span>
                </div>
                <span className="text-sm font-extrabold text-[#1C7D5A] dark:text-[#6ee7b7]">
                  {formatBDT(accountSummary.totalIncome)}
                </span>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-rose-50/75 dark:bg-rose-950/25 border border-rose-200/70 dark:border-rose-900/40">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-lg bg-rose-600 text-white flex items-center justify-center shadow-2xs">
                    <TrendingDown className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-bold text-fg-main">মোট খরচ</span>
                </div>
                <span className="text-sm font-extrabold text-rose-600 dark:text-rose-400">
                  {formatBDT(accountSummary.totalExpense)}
                </span>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-[#fef8eb] dark:bg-[#EAB33C]/12 border border-[#EAB33C]/35">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-lg bg-[#EAB33C] text-[#123628] flex items-center justify-center shadow-2xs">
                    <AlertCircle className="w-4 h-4" />
                  </span>
                  <span className="text-xs font-bold text-[#123628] dark:text-fg-main">মোট বকেয়া</span>
                </div>
                <span className="text-sm font-extrabold text-[#c99327] dark:text-[#EAB33C]">
                  {formatBDT(accountSummary.totalDue)}
                </span>
              </div>

              <div className="flex items-center justify-between p-3 rounded-xl bg-[#123628]/6 dark:bg-[#123628]/50 border border-[#123628]/15 dark:border-[#1C7D5A]/30">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-lg bg-[#123628] text-[#EAB33C] flex items-center justify-center shadow-2xs">
                    <Wallet className="w-4 h-4" />
                  </span>
                  <div>
                    <span className="text-xs font-bold text-[#123628] dark:text-fg-main block">
                      বর্তমান ব্যালেন্স
                    </span>
                    <span className="text-[10px] text-fg-muted">
                      {formatBnNumber(activeAccountsCount)}টি সক্রিয় অ্যাকাউন্ট
                    </span>
                  </div>
                </div>
                <span className="text-sm font-extrabold text-[#123628] dark:text-[#EAB33C]">
                  {formatBDT(accountSummary.currentBalance)}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-border space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-fg-muted font-medium">আয় বনাম ব্যয় অনুপাত</span>
              <span className="font-bold text-[#123628] dark:text-fg-main">
                {formatBnNumber(accountSummary.expenseRatio ?? 0)}%
              </span>
            </div>
            <div className="h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#1C7D5A] via-[#EAB33C] to-rose-500 transition-all duration-700"
                style={{ width: `${Math.min(100, Number(accountSummary.expenseRatio || 0))}%` }}
              />
            </div>
            {accounts.length > 0 && (
              <div
                className={`flex flex-wrap gap-1.5 pt-1 transition-opacity ${
                  sectionLoading.accounts ? "opacity-60" : "opacity-100"
                }`}
              >
                {accounts.map((acc) => (
                  <span
                    key={acc._id || acc.id}
                    className="px-2 py-0.5 rounded-md bg-[#f8faf9] dark:bg-background border border-border text-[10px] font-semibold text-fg-muted"
                  >
                    {acc.name}:{" "}
                    <strong className="text-[#123628] dark:text-fg-main">
                      {formatBDT(acc.balance)}
                    </strong>
                  </span>
                ))}
              </div>
            )}
            <DashboardPagination
              pagination={pagination.accounts}
              loading={Boolean(sectionLoading.accounts)}
              compact
              onPageChange={(nextPage) => onSectionPageChange?.("accounts", nextPage)}
            />
          </div>
        </div>
      </div>

      {/* Row 3: Class-wise Fee Collection (8 cols) + Total Pending Dues Card (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8 bg-surface border border-border rounded-2xl shadow-xs p-5 flex flex-col justify-between">
          <div>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A] dark:text-[#156346] flex items-center justify-center shrink-0">
                  <Layers className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#123628] dark:text-fg-main">
                    শ্রেণি অনুযায়ী ফি আদায় ({formatBnNumber(selectedYear)})
                  </h3>

                </div>
              </div>

              <div className="inline-flex items-center p-0.5 rounded-xl bg-[#f8faf9] dark:bg-background border border-border self-start sm:self-center">
                <button
                  type="button"
                  onClick={() => setClassChartMode("both")}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${classChartMode === "both"
                    ? "bg-[#1C7D5A] text-white shadow-2xs"
                    : "text-fg-muted hover:text-[#123628] dark:hover:text-fg-main"
                    }`}
                >
                  আদায় ও বকেয়া
                </button>
                <button
                  type="button"
                  onClick={() => setClassChartMode("collected")}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${classChartMode === "collected"
                    ? "bg-[#1C7D5A] text-white shadow-2xs"
                    : "text-fg-muted hover:text-[#123628] dark:hover:text-fg-main"
                    }`}
                >
                  শুধু আদায়
                </button>
              </div>
            </div>

            {/* Inline Chart Legend */}
            <div className="flex items-center gap-4 mb-3 text-[11px] font-semibold text-fg-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#1C7D5A]" />
                আদায়কৃত ফি
              </span>
              {classChartMode === "both" && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-[#EAB33C]" />
                  বকেয়া
                </span>
              )}
            </div>

            {loading ? (
              <div className="h-56 rounded-xl bg-slate-100 dark:bg-slate-800/50 animate-pulse" />
            ) : classFeeCollection.length === 0 ? (
              <div className="h-56 rounded-xl border border-dashed border-border flex items-center justify-center text-xs text-fg-muted">
                এখনো কোনো শ্রেণি ভিত্তিক ফি তথ্য পাওয়া যায়নি
              </div>
            ) : (
              <div
                className={`h-56 w-full transition-opacity ${
                  sectionLoading.classFeeCollection ? "opacity-60" : "opacity-100"
                }`}
              >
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

          <div className="mt-4 px-4 py-2.5 rounded-xl bg-[#e8f5f0]/65 dark:bg-[#1C7D5A]/15 border border-[#1C7D5A]/20 flex items-center justify-between text-xs">
            <span className="font-semibold text-[#123628] dark:text-fg-muted">
              মোট আদায়কৃত ফি ({formatBnNumber(selectedYear)})
            </span>
            <span className="font-extrabold text-[#1C7D5A] dark:text-[#6ee7b7] text-sm">
              {formatBDT(totalClassFeeCollected)}
            </span>
          </div>
          <DashboardPagination
            pagination={pagination.classFeeCollection}
            loading={Boolean(sectionLoading.classFeeCollection)}
            onPageChange={(nextPage) =>
              onSectionPageChange?.("classFeeCollection", nextPage)
            }
          />
        </div>

        {/* Right: Highlight Pending Due Card */}
        <div className="xl:col-span-4 rounded-2xl border border-[#EAB33C]/40    shadow-xs p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#EAB33C]/25 dark:bg-[#EAB33C]/20 text-[#9a6e14] dark:text-[#EAB33C] flex items-center justify-center shrink-0">
                  <Clock className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#123628] dark:text-fg-main">
                    মোট বকেয়া ও বাকি আদায়
                  </h3>
                  <p className="text-xs text-fg-muted">টিউশন, বোর্ডিং ও পরিবহনসহ</p>
                </div>
              </div>
            </div>

            {loading ? (
              <div className="h-10 w-36 bg-[#EAB33C]/25 rounded-lg animate-pulse my-3" />
            ) : (
              <div className="my-2">
                <h4 className="text-3xl sm:text-4xl font-extrabold text-[#c99327] dark:text-[#EAB33C] tracking-tight">
                  {formatBDT(dueSummary.totalDue)}
                </h4>
                <p className="text-xs text-fg-muted mt-1.5 leading-relaxed">
                  টিউশন {formatBDT(dueSummary.tuitionDue)} • বোর্ডিং {formatBDT(dueSummary.boardingDue)} • পরিবহন{" "}
                  {formatBDT(dueSummary.transportDue)}
                </p>
              </div>
            )}
          </div>

          <div className="space-y-3 mt-5">
            <div className="grid grid-cols-2 gap-2.5">
              <div className="bg-surface/95 border border-[#EAB33C]/25 rounded-xl p-3">
                <p className="text-[11px] text-fg-muted font-medium">বকেয়া শিক্ষার্থী</p>
                <p className="text-base font-extrabold text-[#123628] dark:text-fg-main mt-0.5">
                  {formatBnNumber(dueSummary.dueStudentsCount ?? 0)} জন
                </p>
              </div>
              <div className="bg-surface/95 border border-[#EAB33C]/25 rounded-xl p-3">
                <p className="text-[11px] text-fg-muted font-medium">গড় বকেয়া / ছাত্র</p>
                <p className="text-base font-extrabold text-[#123628] dark:text-fg-main mt-0.5">
                  {formatBDT(dueSummary.avgDuePerStudent)}
                </p>
              </div>
            </div>

            <Link
              to="/admin/accounting/report/due-fees"
              className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#123628] to-[#1C7D5A] hover:from-[#1C7D5A] hover:to-[#123628] text-white text-xs font-bold flex items-center justify-center gap-1.5 transition-all shadow-sm"
            >
              <span>বকেয়া রিপোর্ট দেখুন</span>
              <ChevronRight className="w-4 h-4 text-[#EAB33C]" />
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
};

export default FinancialSection;
