import { Link } from "react-router-dom";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import {
  AlertTriangle,
  Activity,
  TrendingUp,
  UserPlus,
  CreditCard,
  CalendarDays,
  Bell,
  Clock,
  ChevronRight,
  Wallet,
  HeartHandshake,
  Banknote,
  TrendingDown,
} from "lucide-react";
import {
  SectionHeading,
  ChartTooltip,
  DashboardPagination,
} from "./DashboardHelpers";
import {
  formatBDT,
  formatBnNumber,
  formatBnDate,
  formatRelativeBn,
} from "./formatters";

const DuesAndActivitySection = ({
  duesAnalytics = {},
  activity = {},
  pagination = {},
  sectionLoading = {},
  onSectionPageChange,
  selectedYear,
  loading = false,
}) => {
  const monthlyDueTrend = duesAnalytics.monthlyDueTrend || [];
  const topDues = duesAnalytics.topDues || [];
  const maxTopDue = Number(duesAnalytics.maxTopDue || topDues[0]?.totalDue || 1);

  const recentAdmissions = activity.recentAdmissions || [];
  const recentPayments = activity.recentPayments || [];
  const upcomingExams = activity.upcomingExams || [];
  const notices = activity.notices || [];
  const recentLogs = activity.recentLogs || [];

  const getLogVisual = (kind) => {
    switch (kind) {
      case "fee":
        return {
          icon: Wallet,
          cls: "bg-[#e8f5f0] text-[#1C7D5A] dark:bg-[#1C7D5A]/20 dark:text-[#156346]",
        };
      case "income":
        return {
          icon: TrendingUp,
          cls: "bg-[#123628]/8 text-[#123628] dark:bg-[#1C7D5A]/25 dark:text-[#e8f5f0]",
        };
      case "expense":
        return {
          icon: TrendingDown,
          cls: "bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400",
        };
      case "admission":
        return {
          icon: UserPlus,
          cls: "bg-[#e8f5f0] text-[#1C7D5A] dark:bg-[#1C7D5A]/20 dark:text-[#156346]",
        };
      case "donation":
        return {
          icon: HeartHandshake,
          cls: "bg-[#fef8eb] text-[#c99327] dark:bg-[#EAB33C]/15 dark:text-[#EAB33C]",
        };
      case "salary":
        return {
          icon: Banknote,
          cls: "bg-[#fef8eb] text-[#9a6e14] dark:bg-[#EAB33C]/15 dark:text-[#EAB33C]",
        };
      default:
        return {
          icon: Activity,
          cls: "bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300",
        };
    }
  };

  return (
    <div className="space-y-6">
      {/* Section 3: Dues & Outstanding Analytics */}
      <section className="space-y-4">
        <SectionHeading
          icon={AlertTriangle}
          title="বকেয়া বিশ্লেষণ"
          subtitle="মাসিক বকেয়া প্রবণতা ও সর্বোচ্চ বকেয়া শিক্ষার্থীদের তালিকা"
          accent="amber"
        />

        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Monthly Due Trend Chart */}
          <div className="xl:col-span-8 bg-surface border border-border rounded-2xl shadow-xs p-5">
            <div className="flex items-center justify-between gap-3 mb-3">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#fef8eb] dark:bg-[#EAB33C]/15 text-[#c99327] dark:text-[#EAB33C] flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#123628] dark:text-fg-main">
                    মাসিক বকেয়া ট্রেন্ড
                  </h3>
                  <p className="text-xs text-fg-muted">
                    {formatBnNumber(selectedYear)} সালের নির্ধারিত বিল ও অবশিষ্ট বকেয়া
                  </p>
                </div>
              </div>

              <Link
                to="/admin/accounting/report/due-fees"
                className="text-xs font-bold text-[#1C7D5A] hover:text-[#123628] dark:text-[#156346] hover:underline inline-flex items-center gap-0.5"
              >
                বিস্তারিত <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* Inline Legend */}
            <div className="flex items-center gap-4 mb-3 text-[11px] font-semibold text-fg-muted">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#1C7D5A]" />
                মোট বিল
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2.5 h-2.5 rounded-xs bg-[#EAB33C]" />
                বকেয়া
              </span>
            </div>

            {loading ? (
              <div className="h-56 rounded-xl bg-slate-100 dark:bg-slate-800/50 animate-pulse" />
            ) : (
              <div className="h-56 w-full">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <AreaChart data={monthlyDueTrend} margin={{ top: 10, right: 8, left: -12, bottom: 0 }}>
                    <defs>
                      <linearGradient id="dueGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#EAB33C" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#EAB33C" stopOpacity={0.02} />
                      </linearGradient>
                      <linearGradient id="billedGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#1C7D5A" stopOpacity={0.24} />
                        <stop offset="95%" stopColor="#1C7D5A" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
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
                      tickFormatter={(v) =>
                        v >= 1000 ? `${formatBnNumber(Math.round(v / 1000))}k` : formatBnNumber(v)
                      }
                      tick={{ fill: "#94a3b8", fontSize: 11 }}
                    />
                    <Tooltip content={<ChartTooltip currency />} />
                    <Area
                      type="monotone"
                      dataKey="billed"
                      name="মোট বিল"
                      stroke="#1C7D5A"
                      strokeWidth={2}
                      fill="url(#billedGrad)"
                    />
                    <Area
                      type="monotone"
                      dataKey="due"
                      name="বকেয়া"
                      stroke="#EAB33C"
                      strokeWidth={2.5}
                      fill="url(#dueGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Top Defaulters */}
          <div className="xl:col-span-4 bg-surface border border-border rounded-2xl shadow-xs p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-[#fef8eb] dark:bg-[#EAB33C]/15 text-[#c99327] dark:text-[#EAB33C] flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#123628] dark:text-fg-main">
                      বকেয়া শীর্ষ তালিকা
                    </h3>
                    <p className="text-xs text-fg-muted">সর্বোচ্চ বকেয়া থাকা শিক্ষার্থী</p>
                  </div>
                </div>
                <Link
                  to="/admin/accounting/report/due-fees"
                  className="text-xs font-bold text-[#1C7D5A] hover:text-[#123628] dark:text-[#156346] hover:underline inline-flex items-center gap-0.5"
                >
                  সব দেখুন <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>

              {loading ? (
                <div className="space-y-3">
                  {[1, 2, 3, 4].map((i) => (
                    <div key={i} className="h-10 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
                  ))}
                </div>
              ) : topDues.length === 0 ? (
                <div className="py-10 text-center text-xs text-fg-muted border border-dashed border-border rounded-xl">
                  কোনো শিক্ষার্থীর বকেয়া নেই
                </div>
              ) : (
                <div
                  className={`space-y-3 transition-opacity ${
                    sectionLoading.topDues ? "opacity-60" : "opacity-100"
                  }`}
                >
                  {topDues.map((st, idx) => {
                    const rankOffset =
                      (Number(pagination.topDues?.page || 1) - 1) *
                      Number(pagination.topDues?.limit || topDues.length || 5);
                    const rank = rankOffset + idx;
                    const pct = Math.max(8, Math.round((Number(st.totalDue || 0) / maxTopDue) * 100));
                    return (
                      <Link
                        key={st._id || st.id}
                        to={`/admin/student/profile/${st._id || st.id}`}
                        className="block group"
                      >
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-extrabold shrink-0 ${rank === 0
                                ? "bg-[#123628] text-[#EAB33C]"
                                : rank < 3
                                  ? "bg-[#EAB33C] text-[#123628]"
                                  : "bg-slate-100 dark:bg-slate-800 text-fg-muted"
                                }`}
                            >
                              {formatBnNumber(rank + 1)}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#123628] dark:text-fg-main group-hover:text-[#1C7D5A] truncate">
                                {st.name}
                              </p>
                              <p className="text-[10px] text-fg-muted truncate">{st.class_name}</p>
                            </div>
                          </div>
                          <span className="text-xs font-extrabold text-[#c99327] dark:text-[#EAB33C] shrink-0">
                            {formatBDT(st.totalDue)}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#EAB33C] to-[#c99327] transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </Link>
                    );
                  })}
                </div>
              )}
            </div>
            <DashboardPagination
              pagination={pagination.topDues}
              loading={Boolean(sectionLoading.topDues)}
              compact
              onPageChange={(nextPage) => onSectionPageChange?.("topDues", nextPage)}
            />
          </div>
        </div>
      </section>

      {/* Section 4: Recent Activity */}
      <section className="space-y-4">
        <SectionHeading
          icon={Activity}
          title="সাম্প্রতিক কার্যক্রম"
          subtitle="নতুন ভর্তি, ফি পেমেন্ট, পরীক্ষা, নোটিশ ও সর্বশেষ লেনদেনের লাইভ বিবরণ"
          accent="emerald"
        />

        {/* Row 1: Recent Admissions (6 cols) + Recent Payments (6 cols) */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
          {/* Recent Admissions */}
          <div className="xl:col-span-6 bg-surface border border-border rounded-2xl shadow-xs p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A] dark:text-[#156346] flex items-center justify-center shrink-0">
                  <UserPlus className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#123628] dark:text-fg-main">
                    সাম্প্রতিক ভর্তি
                  </h3>
                  <p className="text-xs text-fg-muted">সর্বশেষ ভর্তি হওয়া শিক্ষার্থীগণ</p>
                </div>
              </div>
              <Link
                to="/admin/student/list"
                className="text-xs font-bold text-[#1C7D5A] hover:text-[#123628] dark:text-[#156346] hover:underline inline-flex items-center gap-0.5"
              >
                সব দেখুন <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-12 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : recentAdmissions.length === 0 ? (
              <div className="py-10 text-center text-xs text-fg-muted border border-dashed border-border rounded-xl">
                কোনো সাম্প্রতিক ভর্তি পাওয়া যায়নি
              </div>
            ) : (
              <div
                className={`divide-y divide-border/70 transition-opacity ${
                  sectionLoading.recentAdmissions ? "opacity-60" : "opacity-100"
                }`}
              >
                {recentAdmissions.map((st) => {
                  const statusLower = String(st.status || "active").toLowerCase();
                  const statusLabel =
                    statusLower === "active"
                      ? "সক্রিয়"
                      : statusLower === "pending"
                        ? "অপেক্ষমান"
                        : statusLower === "inactive"
                          ? "নিষ্ক্রিয়"
                          : statusLower === "passed"
                            ? "উত্তীর্ণ"
                            : statusLower === "transferred"
                              ? "স্থানান্তরিত"
                              : statusLower === "suspended"
                                ? "স্থগিত"
                                : "অনুমোদিত";
                  return (
                    <Link
                      key={st._id || st.id}
                      to={`/admin/student/profile/${st._id || st.id}`}
                      className="flex items-center justify-between gap-3 py-2.5 hover:bg-[#e8f5f0]/40 dark:hover:bg-background/60 px-2 -mx-2 rounded-xl transition-colors group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {st.photo ? (
                          <img
                            src={st.photo}
                            alt={st.name}
                            className="w-9 h-9 rounded-full object-cover border border-[#1C7D5A]/25 shrink-0"
                          />
                        ) : (
                          <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#1C7D5A] to-[#123628] text-white flex items-center justify-center text-xs font-extrabold shrink-0">
                            {st.name?.charAt(0) || "শ"}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-[#123628] dark:text-fg-main group-hover:text-[#1C7D5A] truncate">
                            {st.name}
                          </p>
                          <p className="text-[11px] text-fg-muted truncate">
                            {st.className}
                            {st.sectionName ? ` (${st.sectionName})` : ""} •{" "}
                            {formatBnDate(st.admissionDate || st.created_at)}
                          </p>
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold shrink-0 border ${statusLower === "pending"
                          ? "bg-[#fef8eb] text-[#9a6e14] border-[#EAB33C]/40 dark:bg-[#EAB33C]/15 dark:text-[#EAB33C]"
                          : statusLower === "inactive" || statusLower === "suspended"
                            ? "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/30 dark:text-rose-400"
                            : "bg-[#e8f5f0] text-[#1C7D5A] border-[#1C7D5A]/25 dark:bg-[#1C7D5A]/20 dark:text-[#6ee7b7]"
                          }`}
                      >
                        {statusLabel}
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
            <DashboardPagination
              pagination={pagination.recentAdmissions}
              loading={Boolean(sectionLoading.recentAdmissions)}
              onPageChange={(nextPage) =>
                onSectionPageChange?.("recentAdmissions", nextPage)
              }
            />
          </div>

          {/* Recent Payments */}
          <div className="xl:col-span-6 bg-surface border border-border rounded-2xl shadow-xs p-5">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#fef8eb] dark:bg-[#EAB33C]/15 text-[#c99327] dark:text-[#EAB33C] flex items-center justify-center shrink-0">
                  <CreditCard className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#123628] dark:text-fg-main">
                    সাম্প্রতিক পেমেন্ট
                  </h3>
                  <p className="text-xs text-fg-muted">সর্বশেষ আদায়কৃত ফি ও আয় রসিদ</p>
                </div>
              </div>
              <Link
                to="/admin/accounting/report/free-collection"
                className="text-xs font-bold text-[#1C7D5A] hover:text-[#123628] dark:text-[#156346] hover:underline inline-flex items-center gap-0.5"
              >
                সব দেখুন <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <div key={i} className="h-10 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : recentPayments.length === 0 ? (
              <div className="py-10 text-center text-xs text-fg-muted border border-dashed border-border rounded-xl">
                কোনো সাম্প্রতিক পেমেন্ট পাওয়া যায়নি
              </div>
            ) : (
              <div
                className={`overflow-x-auto transition-opacity ${
                  sectionLoading.recentPayments ? "opacity-60" : "opacity-100"
                }`}
              >
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-border bg-[#f8faf9] dark:bg-slate-800/40 text-[11px] font-bold text-[#123628] dark:text-fg-muted">
                      <th className="py-2 pl-2 pr-2 rounded-l-lg">শিক্ষার্থী / বিবরণ</th>
                      <th className="py-2 px-2">তারিখ</th>
                      <th className="py-2 px-2 text-right">পরিমাণ</th>
                      <th className="py-2 pl-2 pr-2 text-right rounded-r-lg">অবস্থা</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/70">
                    {recentPayments.map((pay) => (
                      <tr key={pay._id || pay.id} className="hover:bg-[#e8f5f0]/35 dark:hover:bg-background/60 transition-colors">
                        <td className="py-2.5 pr-2 pl-2">
                          <p className="text-xs font-bold text-[#123628] dark:text-fg-main truncate max-w-44">
                            {pay.student_name}
                          </p>
                          <p className="text-[10px] text-fg-muted truncate max-w-44">
                            {pay.class_name} • {pay.fee_heads}
                          </p>
                        </td>
                        <td className="py-2.5 px-2 text-[11px] text-fg-muted whitespace-nowrap">
                          {formatBnDate(pay.date)}
                        </td>
                        <td className="py-2.5 px-2 text-xs font-extrabold text-[#123628] dark:text-fg-main text-right whitespace-nowrap">
                          {formatBDT(pay.amount)}
                        </td>
                        <td className="py-2.5 pl-2 pr-2 text-right whitespace-nowrap">
                          <span className="px-2 py-0.5 rounded-full bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A] dark:text-[#6ee7b7] border border-[#1C7D5A]/25 text-[10px] font-bold">
                            {pay.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
            <DashboardPagination
              pagination={pagination.recentPayments}
              loading={Boolean(sectionLoading.recentPayments)}
              onPageChange={(nextPage) =>
                onSectionPageChange?.("recentPayments", nextPage)
              }
            />
          </div>
        </div>

        {/* Row 2: 3 Columns — Upcoming Exams (4) + Latest Notices (4) + Live Audit Log (4) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Upcoming Exams */}
          <div className="bg-surface border border-border rounded-2xl shadow-xs p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#fef8eb] dark:bg-[#EAB33C]/15 text-[#c99327] dark:text-[#EAB33C] flex items-center justify-center shrink-0">
                    <CalendarDays className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-bold text-[#123628] dark:text-fg-main">
                    আসন্ন পরীক্ষা
                  </h3>
                </div>
                <Link
                  to="/admin/exam/schedule"
                  className="text-[11px] font-bold text-[#1C7D5A] hover:text-[#123628] dark:text-[#156346] hover:underline"
                >
                  রুটিন
                </Link>
              </div>

              {loading ? (
                <div className="h-28 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
              ) : upcomingExams.length === 0 ? (
                <div className="py-8 px-4 rounded-xl border border-dashed border-border text-center">
                  <CalendarDays className="w-6 h-6 text-fg-muted/50 mx-auto mb-1.5" />
                  <p className="text-xs font-medium text-fg-muted">কোনো আসন্ন পরীক্ষার সময়সূচি নেই</p>
                </div>
              ) : (
                <div
                  className={`space-y-2.5 transition-opacity ${
                    sectionLoading.upcomingExams ? "opacity-60" : "opacity-100"
                  }`}
                >
                  {upcomingExams.map((ex) => (
                    <div
                      key={ex._id || ex.id}
                      className="p-3 rounded-xl bg-[#f8faf9] dark:bg-background border border-border hover:border-[#1C7D5A]/30 transition-colors flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#123628] dark:text-fg-main truncate">
                          {ex.title}
                        </p>
                        <p className="text-[10px] text-fg-muted mt-0.5">
                          {ex.className} • শুরু: {formatBnDate(ex.startDate)}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${ex.status === "Ongoing"
                          ? "bg-[#e8f5f0] text-[#1C7D5A] dark:bg-[#1C7D5A]/20 dark:text-[#6ee7b7]"
                          : "bg-[#fef8eb] text-[#9a6e14] dark:bg-[#EAB33C]/15 dark:text-[#EAB33C]"
                          }`}
                      >
                        {ex.status === "Ongoing" ? "চলমান" : "নির্ধারিত"}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <DashboardPagination
              pagination={pagination.upcomingExams}
              loading={Boolean(sectionLoading.upcomingExams)}
              compact
              onPageChange={(nextPage) =>
                onSectionPageChange?.("upcomingExams", nextPage)
              }
            />
          </div>

          {/* Latest Notices */}
          <div className="bg-surface border border-border rounded-2xl shadow-xs p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A] dark:text-[#156346] flex items-center justify-center shrink-0">
                    <Bell className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-bold text-[#123628] dark:text-fg-main">
                    সর্বশেষ নোটিশ ও অনুষ্ঠান
                  </h3>
                </div>
                <div className="flex items-center gap-3">
                  <Link
                    to="/admin/events"
                    className="text-[11px] font-bold text-[#1C7D5A] hover:text-[#123628] dark:text-[#156346] hover:underline"
                  >
                    নোটিশ ও অনুষ্ঠান
                  </Link>
                  <Link
                    to="/admin/sms-portal"
                    className="text-[11px] font-bold text-[#1C7D5A] hover:text-[#123628] dark:text-[#156346] hover:underline"
                  >
                    বার্তা পাঠান
                  </Link>
                </div>
              </div>

              {loading ? (
                <div className="h-28 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
              ) : notices.length === 0 ? (
                <div className="py-8 px-4 rounded-xl border border-dashed border-border text-center">
                  <Bell className="w-6 h-6 text-fg-muted/50 mx-auto mb-1.5" />
                  <p className="text-xs font-medium text-fg-muted">কোনো সাম্প্রতিক নোটিশ নেই</p>
                </div>
              ) : (
                <div
                  className={`space-y-2.5 transition-opacity ${
                    sectionLoading.notices ? "opacity-60" : "opacity-100"
                  }`}
                >
                  {notices.map((n) => (
                    <div
                      key={n.id || n._id}
                      className="p-3 rounded-xl bg-[#f8faf9] dark:bg-background border border-border hover:border-[#1C7D5A]/30 transition-colors flex items-start justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#123628] dark:text-fg-main line-clamp-1">
                          {n.title}
                        </p>
                        <p className="text-[10px] text-fg-muted mt-0.5 flex items-center gap-1">
                          <Clock className="w-3 h-3 text-[#1C7D5A]" /> {formatBnDate(n.date)}
                        </p>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${n.priority === "high"
                          ? "bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400"
                          : "bg-[#e8f5f0] text-[#1C7D5A] dark:bg-[#1C7D5A]/20 dark:text-[#6ee7b7]"
                          }`}
                      >
                        {n.type}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <DashboardPagination
              pagination={pagination.notices}
              loading={Boolean(sectionLoading.notices)}
              compact
              onPageChange={(nextPage) => onSectionPageChange?.("notices", nextPage)}
            />
          </div>

          {/* Live Audit / Activity Log */}
          <div className="bg-surface border border-border rounded-2xl shadow-xs p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between gap-2 mb-4">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[#123628]/8 dark:bg-[#1C7D5A]/25 text-[#123628] dark:text-[#e8f5f0] flex items-center justify-center shrink-0">
                    <Activity className="w-4 h-4" />
                  </div>
                  <h3 className="text-sm font-bold text-[#123628] dark:text-fg-main">
                    লাইভ অ্যাক্টিভিটি
                  </h3>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A] dark:text-[#156346] text-[10px] font-bold border border-[#1C7D5A]/20">
                  সাম্প্রতিক
                </span>
              </div>

              {loading ? (
                <div className="h-28 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
              ) : recentLogs.length === 0 ? (
                <div className="py-8 px-4 rounded-xl border border-dashed border-border text-center">
                  <Activity className="w-6 h-6 text-fg-muted/50 mx-auto mb-1.5" />
                  <p className="text-xs font-medium text-fg-muted">কোনো সাম্প্রতিক লগ নেই</p>
                </div>
              ) : (
                <div
                  className={`space-y-3 transition-opacity ${
                    sectionLoading.recentLogs ? "opacity-60" : "opacity-100"
                  }`}
                >
                  {recentLogs.map((log) => {
                    const { icon: LogIcon, cls } = getLogVisual(log.kind);
                    return (
                      <div key={log.id} className="flex items-start gap-2.5">
                        <div className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${cls}`}>
                          <LogIcon className="w-3.5 h-3.5" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[#123628] dark:text-fg-main leading-snug line-clamp-1">
                            {log.title}
                          </p>
                          <div className="flex items-center gap-2 text-[10px] text-fg-muted mt-0.5">
                            {log.amount ? (
                              <span className="font-bold text-[#1C7D5A] dark:text-[#EAB33C]">
                                {formatBDT(log.amount)}
                              </span>
                            ) : null}
                            <span>{formatRelativeBn(log.timestamp)}</span>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
            <DashboardPagination
              pagination={pagination.recentLogs}
              loading={Boolean(sectionLoading.recentLogs)}
              compact
              onPageChange={(nextPage) =>
                onSectionPageChange?.("recentLogs", nextPage)
              }
            />
          </div>
        </div>
      </section>
    </div>
  );
};

export default DuesAndActivitySection;
