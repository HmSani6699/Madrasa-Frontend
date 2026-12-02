import { useState } from "react";
import { Link } from "react-router-dom";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import {
  Users,
  UserCheck,
  UserX,
  GraduationCap,
  CalendarCheck,
  PieChart as PieChartIcon,
} from "lucide-react";
import { SectionHeading, KpiCard, ChartTooltip } from "./DashboardHelpers";
import { formatBnNumber } from "./formatters";

const AcademicSection = ({ academic = {}, loading = false }) => {
  const [ratioMode, setRatioMode] = useState("gender"); // "gender" | "residential"

  const kpis = academic.kpis || {};
  const classAttendance = academic.classAttendance || [];
  const ratio = academic.studentRatio || {};

  const genderSlices = [
    { name: "ছাত্র", value: Number(ratio.gender?.male || 0), color: "#1C7D5A" },
    { name: "ছাত্রী", value: Number(ratio.gender?.female || 0), color: "#EAB33C" },
    ...(Number(ratio.gender?.other || 0) > 0
      ? [{ name: "অন্যান্য", value: Number(ratio.gender?.other || 0), color: "#123628" }]
      : []),
  ];

  const residentialSlices = [
    { name: "আবাসিক", value: Number(ratio.residential?.residential || 0), color: "#1C7D5A" },
    { name: "অনাবাসিক", value: Number(ratio.residential?.nonResidential || 0), color: "#EAB33C" },
    ...(Number(ratio.residential?.lillah || 0) > 0
      ? [{ name: "লিল্লাহ", value: Number(ratio.residential?.lillah || 0), color: "#123628" }]
      : []),
  ];

  const activeSlices = ratioMode === "gender" ? genderSlices : residentialSlices;
  const nonZeroSlices = activeSlices.filter((s) => s.value > 0);
  const ratioTotal = Number(ratio.total || 0);

  return (
    <section className="space-y-4">
      <SectionHeading
        icon={Users}
        title="শিক্ষার্থী ও হাজিরা"
        subtitle="আজকের উপস্থিতি, শ্রেণি ভিত্তিক হাজিরা ও শিক্ষার্থীর অনুপাত"
        accent="emerald"
      />

      {/* 4 Student & Attendance KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          title="মোট শিক্ষার্থী"
          value={formatBnNumber(kpis.totalStudents ?? 0)}
          subtitle={`সক্রিয় শ্রেণি: ${formatBnNumber(kpis.totalClasses ?? 0)}টি • বিষয়: ${formatBnNumber(kpis.totalSubjects ?? 0)}টি`}
          badgeText="সক্রিয়"
          icon={Users}
          tone="teal"
          progressPercent={100}
          progressLabel={`বোর্ডিং / আবাসিক: ${formatBnNumber(kpis.boardingStudents ?? 0)} জন`}
          loading={loading}
        />

        <KpiCard
          title="আজ উপস্থিত"
          value={formatBnNumber(kpis.presentToday ?? 0)}
          subtitle={
            kpis.markedStudentsToday > 0
              ? `হাজিরা নেওয়া হয়েছে: ${formatBnNumber(kpis.markedStudentsToday)} জনের`
              : "আজকের হাজিরা এখনো নেওয়া হয়নি"
          }
          badgeText={`${formatBnNumber(kpis.presentRateToday ?? 0)}%`}
          icon={UserCheck}
          tone="emerald"
          progressPercent={kpis.presentRateToday ?? 0}
          progressLabel={`উপস্থিতির হার: ${formatBnNumber(kpis.presentRateToday ?? 0)}%`}
          loading={loading}
        />

        <KpiCard
          title="আজ অনুপস্থিত"
          value={formatBnNumber(kpis.absentToday ?? 0)}
          subtitle={`ছুটিতে: ${formatBnNumber(kpis.leaveToday ?? 0)} জন • বিলম্ব: ${formatBnNumber(kpis.lateToday ?? 0)} জন`}
          badgeText={`${formatBnNumber(kpis.absentRateToday ?? 0)}%`}
          icon={UserX}
          tone="rose"
          progressPercent={kpis.absentRateToday ?? 0}
          progressLabel={`অনুপস্থিতির হার: ${formatBnNumber(kpis.absentRateToday ?? 0)}%`}
          loading={loading}
        />

        <KpiCard
          title="শিক্ষক ও স্টাফ"
          value={formatBnNumber(kpis.totalStaff ?? 0)}
          subtitle="মোট নিবন্ধিত ও সক্রিয় কর্মী"
          badgeText="স্টাফ"
          icon={GraduationCap}
          tone="amber"
          footerPill={{
            label: "আজকের উপস্থিত স্টাফ",
            value: `${formatBnNumber(kpis.staffPresentToday ?? 0)} / ${formatBnNumber(kpis.totalStaff ?? 0)}`,
          }}
          loading={loading}
        />
      </div>

      {/* Row 2: Class-wise Attendance (8 cols) + Student Ratio Donut (4 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        <div className="xl:col-span-8 bg-surface border border-border rounded-2xl shadow-xs p-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A] dark:text-[#6ee7b7] flex items-center justify-center shrink-0">
                <CalendarCheck className="w-4.5 h-4.5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#123628] dark:text-fg-main">
                  শ্রেণি ভিত্তিক হাজিরা ও শিক্ষার্থী
                </h3>
                <p className="text-xs text-fg-muted">সকল শ্রেণির মোট শিক্ষার্থী ও আজকের উপস্থিতি</p>
              </div>
            </div>

            <Link
              to="/admin/attendance/student"
              className="px-3.5 py-1.5 rounded-full bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 border border-[#1C7D5A]/25 text-xs font-bold text-[#1C7D5A] dark:text-[#6ee7b7] hover:bg-[#1C7D5A] hover:text-white transition-colors self-start sm:self-center"
            >
              আজকের হাজিরা নিন
            </Link>
          </div>

          {/* Inline Legend */}
          <div className="flex flex-wrap items-center gap-4 mb-3 text-[11px] font-semibold text-fg-muted">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#123628] dark:bg-[#94a3b8]" />
              মোট শিক্ষার্থী
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#1C7D5A]" />
              আজ উপস্থিত
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#E11D48]" />
              অনুপস্থিত
            </span>
          </div>

          {loading ? (
            <div className="h-60 rounded-xl bg-slate-100 dark:bg-slate-800/50 animate-pulse" />
          ) : classAttendance.length === 0 ? (
            <div className="h-60 rounded-xl border border-dashed border-border flex items-center justify-center text-xs text-fg-muted">
              কোনো শ্রেণি বা শিক্ষার্থী পাওয়া যায়নি
            </div>
          ) : (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={classAttendance} margin={{ top: 10, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" strokeOpacity={0.6} />
                  <XAxis
                    dataKey="className"
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#64748b", fontSize: 11, fontWeight: 600 }}
                  />
                  <YAxis
                    allowDecimals={false}
                    axisLine={false}
                    tickLine={false}
                    tick={{ fill: "#94a3b8", fontSize: 11 }}
                    tickFormatter={formatBnNumber}
                  />
                  <Tooltip content={<ChartTooltip currency={false} />} />
                  <Bar
                    dataKey="totalStudents"
                    name="মোট শিক্ষার্থী"
                    fill="#123628"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={22}
                  />
                  <Bar
                    dataKey="present"
                    name="আজ উপস্থিত"
                    fill="#1C7D5A"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={22}
                  />
                  <Bar
                    dataKey="absent"
                    name="অনুপস্থিত"
                    fill="#E11D48"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={22}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Right: Student Ratio Donut */}
        <div className="xl:col-span-4 bg-surface border border-border rounded-2xl shadow-xs p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-[#fef8eb] dark:bg-[#EAB33C]/15 text-[#c99327] dark:text-[#EAB33C] flex items-center justify-center shrink-0">
                  <PieChartIcon className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#123628] dark:text-fg-main">
                    শিক্ষার্থী অনুপাত
                  </h3>
                  <p className="text-xs text-fg-muted">মোট শিক্ষার্থীর শ্রেণিবিন্যাস</p>
                </div>
              </div>

              <div className="inline-flex p-0.5 rounded-lg bg-[#f8faf9] dark:bg-background border border-border">
                <button
                  type="button"
                  onClick={() => setRatioMode("gender")}
                  className={`px-2 py-1 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                    ratioMode === "gender" ? "bg-[#1C7D5A] text-white" : "text-fg-muted hover:text-[#123628]"
                  }`}
                >
                  লিঙ্গ
                </button>
                <button
                  type="button"
                  onClick={() => setRatioMode("residential")}
                  className={`px-2 py-1 rounded-md text-[10px] font-bold transition-colors cursor-pointer ${
                    ratioMode === "residential" ? "bg-[#1C7D5A] text-white" : "text-fg-muted hover:text-[#123628]"
                  }`}
                >
                  আবাসিক
                </button>
              </div>
            </div>

            {loading ? (
              <div className="h-44 rounded-xl bg-slate-100 dark:bg-slate-800/50 animate-pulse my-2" />
            ) : (
              <div className="relative h-44 w-full flex items-center justify-center">
                <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                  <PieChart>
                    <Pie
                      data={
                        nonZeroSlices.length > 0
                          ? nonZeroSlices
                          : [{ name: "কোনো তথ্য নেই", value: 1, color: "#e2e8f0" }]
                      }
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={74}
                      paddingAngle={nonZeroSlices.length > 1 ? 3 : 0}
                      cornerRadius={5}
                      stroke="none"
                    >
                      {(nonZeroSlices.length > 0
                        ? nonZeroSlices
                        : [{ name: "Empty", value: 1, color: "#e2e8f0" }]
                      ).map((slice, idx) => (
                        <Cell key={idx} fill={slice.color} />
                      ))}
                    </Pie>
                    {nonZeroSlices.length > 0 && <Tooltip content={<ChartTooltip currency={false} />} />}
                  </PieChart>
                </ResponsiveContainer>

                <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
                  <span className="text-2xl font-extrabold text-[#123628] dark:text-fg-main leading-none">
                    {formatBnNumber(ratioTotal)}
                  </span>
                  <span className="text-[11px] text-fg-muted font-semibold mt-1">মোট জন</span>
                </div>
              </div>
            )}
          </div>

          <div className={`grid gap-2.5 mt-2 ${activeSlices.length >= 3 ? "grid-cols-3" : "grid-cols-2"}`}>
            {activeSlices.slice(0, 3).map((slice, i) => {
              const pct = ratioTotal > 0 ? Math.round((slice.value / ratioTotal) * 100) : 0;
              return (
                <div
                  key={i}
                  className="rounded-xl bg-[#f8faf9] dark:bg-background border border-border p-3 text-center"
                >
                  <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-fg-muted">
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: slice.color }} />
                    <span className="truncate">{slice.name}</span>
                  </div>
                  <p className="text-lg font-extrabold text-[#123628] dark:text-fg-main mt-0.5">
                    {formatBnNumber(slice.value)}
                  </p>
                  <p className="text-[10px] font-bold text-[#1C7D5A] dark:text-[#EAB33C]">
                    {formatBnNumber(pct)}%
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
};

export default AcademicSection;
