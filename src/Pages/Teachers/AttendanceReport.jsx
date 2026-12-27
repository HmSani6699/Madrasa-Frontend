import { useState, useEffect, useCallback, useMemo } from "react";
import {
  Search,
  Printer,
  Download,
  Users,
  UserCheck,
  UserX,
  Clock,
  Loader2,
} from "lucide-react";
import { toast } from "react-hot-toast";
import teacherService from "../../services/teacherService";
import PrintLetterhead from "../../components/PrintLetterhead";
import { TeacherHero, TeacherKpiCard } from "../../components/Teacher/TeacherUI";

const getCurrentMonthStr = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
};

const TeacherAttendanceReport = () => {
  const [classes, setClasses] = useState([]);
  const [sections, setSections] = useState([]);
  const [selectedClassId, setSelectedClassId] = useState("all");
  const [selectedSectionId, setSelectedSectionId] = useState("all");
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthStr);
  const [searchQuery, setSearchQuery] = useState("");

  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState({
    totalStudents: 0,
    totalPresent: 0,
    totalAbsent: 0,
    totalLate: 0,
    avgRate: 0,
  });
  const [loading, setLoading] = useState(true);

  const filteredSections = useMemo(() => {
    if (selectedClassId === "all") return [];
    return sections.filter((s) => String(s.class_id || "") === String(selectedClassId));
  }, [sections, selectedClassId]);

  const fetchReport = useCallback(async () => {
    try {
      setLoading(true);
      const res = await teacherService.getMonthlyAttendanceReport({
        class_id: selectedClassId,
        section_id: selectedSectionId,
        month: selectedMonth,
        ...(searchQuery.trim() ? { search: searchQuery.trim() } : {}),
      });
      if (res?.success) {
        if (res.data.classes) setClasses(res.data.classes);
        if (res.data.sections) setSections(res.data.sections);
        setRows(res.data.rows || []);
        setSummary(
          res.data.summary || {
            totalStudents: 0,
            totalPresent: 0,
            totalAbsent: 0,
            totalLate: 0,
            avgRate: 0,
          }
        );
      }
    } catch (err) {
      console.error("Failed to fetch attendance report:", err);
      toast.error("উপস্থিতি রিপোর্ট লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  }, [selectedClassId, selectedSectionId, selectedMonth, searchQuery]);

  useEffect(() => {
    const timer = setTimeout(fetchReport, searchQuery ? 250 : 0);
    return () => clearTimeout(timer);
  }, [fetchReport, searchQuery]);

  const filteredRows = rows;

  const handleExportCSV = () => {
    if (!filteredRows.length) {
      toast.error("ডাউনলোড করার মতো কোনো তথ্য নেই");
      return;
    }
    const headers = ["Roll", "Student Name", "Class", "Section", "Marked Days", "Present", "Late", "Absent", "Leave", "Rate %"];
    const csvRows = [
      headers.join(","),
      ...filteredRows.map((r) =>
        [
          `"${r.roll}"`,
          `"${r.name}"`,
          `"${r.className}"`,
          `"${r.sectionName}"`,
          r.totalMarked,
          r.present,
          r.late,
          r.absent,
          r.leave,
          `${r.rate}%`,
        ].join(",")
      ),
    ];
    const blob = new Blob([csvRows.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `Attendance_Report_${selectedMonth}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 pb-10 animate-in fade-in duration-500">
      <PrintLetterhead
        title="মাসিক উপস্থিতি রিপোর্ট"
        subtitle={`মাস: ${selectedMonth} • শ্রেণি: ${
          selectedClassId === "all"
            ? "সকল শ্রেণি"
            : classes.find((c) => String(c._id) === String(selectedClassId))?.name || "নির্বাচিত"
        }${
          selectedSectionId !== "all"
            ? ` (${sections.find((s) => String(s._id) === String(selectedSectionId))?.name || ""})`
            : ""
        }`}
      />

      <TeacherHero
        eyebrow="শিক্ষক প্যানেল • উপস্থিতি রিপোর্ট"
        title="মাসিক উপস্থিতি রিপোর্ট"
        subtitle="শিক্ষার্থীভিত্তিক মাসিক উপস্থিতি, অনুপস্থিতি ও গড় উপস্থিতির হার"
        icon={UserCheck}
        actions={
          <>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] border border-white/20 bg-white/12 hover:bg-white/20 text-xs font-bold text-white backdrop-blur-xs cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              প্রিন্ট
            </button>
            <button
              type="button"
              onClick={handleExportCSV}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-xs font-extrabold shadow-sm cursor-pointer"
            >
              <Download className="w-4 h-4" />
              CSV ডাউনলোড
            </button>
          </>
        }
      />

      {/* Filters */}
      <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 print:hidden">
        <div>
          <label className="text-xs font-semibold text-fg-muted block mb-1">শ্রেণি</label>
          <select
            value={selectedClassId}
            onChange={(e) => {
              setSelectedClassId(e.target.value);
              setSelectedSectionId("all");
            }}
            className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-xs font-semibold text-fg-main outline-none focus:border-[#1C7D5A]"
          >
            <option value="all">সকল শ্রেণি</option>
            {classes.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs font-semibold text-fg-muted block mb-1">শাখা</label>
          <select
            value={selectedSectionId}
            onChange={(e) => setSelectedSectionId(e.target.value)}
            disabled={selectedClassId === "all"}
            className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-xs font-semibold text-fg-main outline-none focus:border-[#1C7D5A] disabled:opacity-50"
          >
            <option value="all">সকল শাখা</option>
            {filteredSections.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-xs font-semibold text-fg-muted block mb-1">মাস</label>
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => e.target.value && setSelectedMonth(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl border border-border bg-background text-xs font-semibold text-fg-main outline-none focus:border-[#1C7D5A]"
          />
        </div>

        <div>
          <label className="text-xs font-semibold text-fg-muted block mb-1">অনুসন্ধান</label>
          <div className="relative">
            <Search className="w-4 h-4 text-fg-muted absolute left-3 top-2.5" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="নাম বা রোল..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-border bg-background text-xs font-medium text-fg-main outline-none focus:border-[#1C7D5A]"
            />
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <TeacherKpiCard
          label="মোট শিক্ষার্থী"
          value={summary.totalStudents}
          icon={Users}
          iconCls="text-[#1C7D5A] bg-[#e8f5f0]"
          loading={loading}
        />
        <TeacherKpiCard
          label="মোট উপস্থিতি"
          value={summary.totalPresent}
          icon={UserCheck}
          iconCls="text-[#16a34a] bg-[#e7f8ef]"
          valueCls="text-emerald-600"
          loading={loading}
        />
        <TeacherKpiCard
          label="মোট অনুপস্থিতি"
          value={summary.totalAbsent}
          icon={UserX}
          iconCls="text-[#e11d48] bg-[#feecec]"
          valueCls="text-rose-600"
          loading={loading}
        />
        <TeacherKpiCard
          label="গড় উপস্থিতি হার"
          value={`${summary.avgRate}%`}
          icon={Clock}
          iconCls="text-[#d97706] bg-[#fef6e4]"
          valueCls="text-[#1C7D5A]"
          loading={loading}
        />
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-100 rounded-2xl shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        {loading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-fg-muted text-sm">
            <Loader2 className="w-5 h-5 animate-spin text-[#1C7D5A]" />
            <span>রিপোর্ট তৈরি হচ্ছে...</span>
          </div>
        ) : filteredRows.length === 0 ? (
          <div className="py-14 text-center text-xs text-fg-muted">
            নির্বাচিত ফিল্টারের জন্য কোনো উপস্থিতি তথ্য পাওয়া যায়নি।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#f4f8f6] text-xs font-extrabold text-slate-600 border-b border-slate-100">
                <tr>
                  <th className="px-4 py-3 text-left">রোল</th>
                  <th className="px-4 py-3 text-left">শিক্ষার্থীর নাম</th>
                  <th className="px-4 py-3 text-left">শ্রেণি / শাখা</th>
                  <th className="px-4 py-3 text-center">মোট কার্যদিবস</th>
                  <th className="px-4 py-3 text-center">উপস্থিত</th>
                  <th className="px-4 py-3 text-center">বিলম্বিত</th>
                  <th className="px-4 py-3 text-center">অনুপস্থিত</th>
                  <th className="px-4 py-3 text-center">ছুটি</th>
                  <th className="px-4 py-3 text-right">উপস্থিতির হার</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {filteredRows.map((row) => (
                  <tr key={row.id} className="hover:bg-background/60 transition-colors">
                    <td className="px-4 py-3 font-mono text-xs font-bold text-fg-muted">
                      #{row.roll}
                    </td>
                    <td className="px-4 py-3 font-bold text-fg-main">{row.name}</td>
                    <td className="px-4 py-3 text-xs text-fg-muted">
                      {row.className}
                      {row.sectionName ? ` (${row.sectionName})` : ""}
                    </td>
                    <td className="px-4 py-3 text-center font-semibold text-fg-main">
                      {row.totalMarked}
                    </td>
                    <td className="px-4 py-3 text-center font-bold text-emerald-600">
                      {row.present}
                    </td>
                    <td className="px-4 py-3 text-center font-bold text-amber-600">{row.late}</td>
                    <td className="px-4 py-3 text-center font-bold text-rose-600">{row.absent}</td>
                    <td className="px-4 py-3 text-center font-bold text-blue-600">{row.leave}</td>
                    <td className="px-4 py-3 text-right">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${row.rate >= 80
                          ? "bg-emerald-50 text-emerald-700"
                          : row.rate >= 60
                            ? "bg-amber-50 text-amber-700"
                            : "bg-rose-50 text-rose-700"
                          }`}
                      >
                        {row.rate}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default TeacherAttendanceReport;
