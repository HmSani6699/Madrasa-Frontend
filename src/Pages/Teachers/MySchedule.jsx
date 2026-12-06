import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  Clock,
  MapPin,
  Download,
  BookOpen,
  X,
  Printer,
  Loader2,
  User,
  ArrowLeft,
} from "lucide-react";
import { toPng } from "html-to-image";
import jsPDF from "jspdf";
import { toast } from "react-hot-toast";
import teacherService from "../../services/teacherService";
import PrintLetterhead from "../../components/PrintLetterhead";
import { printHtmlReport } from "../../utils/reportExport";

const DAYS_ORDER = [
  { key: "Saturday", bn: "শনিবার" },
  { key: "Sunday", bn: "রবিবার" },
  { key: "Monday", bn: "সোমবার" },
  { key: "Tuesday", bn: "মঙ্গলবার" },
  { key: "Wednesday", bn: "বুধবার" },
  { key: "Thursday", bn: "বৃহস্পতিবার" },
  { key: "Friday", bn: "শুক্রবার" },
];

const MySchedule = () => {
  const [periods, setPeriods] = useState([]);
  const [teachers, setTeachers] = useState([]);
  const [selectedTeacherId, setSelectedTeacherId] = useState("");
  const [scope, setScope] = useState("mine");
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [selectedPeriod, setSelectedPeriod] = useState(null);
  const pdfCaptureRef = useRef(null);

  const fetchSchedule = useCallback(async () => {
    try {
      setLoading(true);
      const params = {};
      if (scope === "all") {
        params.scope = "all";
      } else if (selectedTeacherId) {
        params.teacher_id = selectedTeacherId;
      }
      const res = await teacherService.getSchedule(params);
      if (res?.success) {
        setPeriods(res.data.periods || []);
        if (res.data.teachers?.length) {
          setTeachers(res.data.teachers);
        }
      }
    } catch (err) {
      console.error("Failed to fetch teacher schedule:", err);
      toast.error("ক্লাস রুটিন লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  }, [scope, selectedTeacherId]);

  useEffect(() => {
    fetchSchedule();
  }, [fetchSchedule]);

  const groupedByDay = useMemo(() => {
    const map = new Map();
    DAYS_ORDER.forEach((d) => map.set(d.key, []));
    periods.forEach((p) => {
      if (!map.has(p.day)) map.set(p.day, []);
      map.get(p.day).push(p);
    });
    return map;
  }, [periods]);

  const todayKey = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][
    new Date().getDay()
  ];

  const selectedTeacherName = useMemo(() => {
    if (scope === "all") return "মাদ্রাসার সকল ক্লাস";
    if (selectedTeacherId) {
      return teachers.find((t) => String(t.id) === String(selectedTeacherId))?.name || "নির্বাচিত শিক্ষক";
    }
    return "আমার ক্লাস রুটিন";
  }, [scope, selectedTeacherId, teachers]);

  const handleDownloadPDF = async () => {
    if (!periods.length) {
      toast.error("ডাউনলোড করার মতো কোনো ক্লাস রুটিন নেই");
      return;
    }

    if (!pdfCaptureRef.current) return;

    try {
      setExporting(true);
      const dataUrl = await toPng(pdfCaptureRef.current, {
        pixelRatio: 2,
        backgroundColor: "#ffffff",
      });

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "px",
        format: "a4",
      });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgProps = pdf.getImageProperties(dataUrl);
      const ratio = Math.min(pageWidth / imgProps.width, pageHeight / imgProps.height);

      pdf.addImage(dataUrl, "PNG", 0, 0, imgProps.width * ratio, imgProps.height * ratio);
      pdf.save("My_Class_Routine.pdf");
      toast.success("ক্লাস রুটিন PDF ডাউনলোড হয়েছে");
    } catch (err) {
      console.error("Failed to generate routine PDF:", err);
      const rows = [];
      DAYS_ORDER.forEach((day) => {
        const dayPeriods = groupedByDay.get(day.key) || [];
        dayPeriods.forEach((p) => {
          rows.push([
            `${day.bn} (${day.key})`,
            `${p.startTime} - ${p.endTime}`,
            p.subjectName || "—",
            `${p.className || "—"}${p.sectionName ? ` (${p.sectionName})` : ""}`,
            p.teacherName || "—",
            p.roomNumber || "—",
          ]);
        });
      });
      printHtmlReport({
        title: "সাপ্তাহিক ক্লাস রুটিন",
        subtitle: `${selectedTeacherName} (${periods.length}টি পিরিয়ড)`,
        signatureLabel: "স্বাক্ষর (শিক্ষক / মুহতামিম)",
        columns: [
          { label: "বার", align: "left" },
          { label: "সময়", align: "center" },
          { label: "বিষয়", align: "left" },
          { label: "শ্রেণি ও শাখা", align: "left" },
          { label: "শিক্ষক", align: "left" },
          { label: "কক্ষ", align: "center" },
        ],
        rows,
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-5 pb-10 animate-in fade-in duration-500">
      <PrintLetterhead
        title="সাপ্তাহিক ক্লাস রুটিন"
        subtitle={`${selectedTeacherName} • মোট ${periods.length}টি পিরিয়ড`}
      />

      {/* Header */}
      <div className="flex items-center justify-between gap-4 print:hidden">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A] flex items-center justify-center shrink-0">
            <ArrowLeft className="w-5 h-5" />

          </div>
          <div>
            <h1 className="text-lg md:text-xl font-bold text-fg-main">আমার ক্লাস রুটিন</h1>
            <p className="text-xs text-fg-muted">
              সাপ্তাহিক পাঠদান সময়সূচী ({periods.length}টি পিরিয়ড)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {teachers.length > 0 && (
            <select
              value={selectedTeacherId}
              onChange={(e) => {
                setSelectedTeacherId(e.target.value);
                setScope("mine");
              }}
              className="px-3 py-2 rounded-full border border-border bg-background text-xs font-semibold text-fg-main outline-none focus:border-[#1C7D5A]"
            >
              <option value="">আমার রুটিন</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          )}

          <div className="flex bg-background p-1 rounded-full border border-border">
            <button
              type="button"
              onClick={() => setScope("mine")}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${scope === "mine" ? "bg-[#1C7D5A] text-white" : "text-fg-muted hover:text-fg-main"
                }`}
            >
              আমার রুটিন
            </button>
            <button
              type="button"
              onClick={() => setScope("all")}
              className={`px-3 py-1.5 rounded-full text-xs font-bold transition-colors cursor-pointer ${scope === "all" ? "bg-[#1C7D5A] text-white" : "text-fg-muted hover:text-fg-main"
                }`}
            >
              মাদ্রাসার সকল ক্লাস
            </button>
          </div>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[8px] border border-border bg-background hover:border-[#1C7D5A] text-xs font-bold text-fg-main transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            প্রিন্ট
          </button>

          <button
            type="button"
            onClick={handleDownloadPDF}
            disabled={exporting || loading || periods.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#123628] text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            PDF
          </button>
        </div>
      </div>

      {/* Routine List */}
      {loading ? (
        <div className="bg-surface border border-border rounded-2xl py-16 flex items-center justify-center gap-2 text-fg-muted text-sm">
          <Loader2 className="w-5 h-5 animate-spin text-[#1C7D5A]" />
          <span>ক্লাস রুটিন লোড হচ্ছে...</span>
        </div>
      ) : periods.length === 0 ? (
        <div className="bg-surface border border-border rounded-2xl py-14 text-center space-y-1.5">
          <p className="text-sm font-bold text-fg-main">কোনো ক্লাস রুটিন পাওয়া যায়নি</p>
          <p className="text-xs text-fg-muted">
            অ্যাডমিন প্যানেল থেকে ক্লাস রুটিন সেট করা হলে এখানে স্বয়ংক্রিয়ভাবে দেখাবে।
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {DAYS_ORDER.map((day) => {
            const dayPeriods = groupedByDay.get(day.key) || [];
            if (dayPeriods.length === 0) return null;
            const isToday = day.key === todayKey;

            return (
              <div
                key={day.key}
                className={`bg-surface border rounded-2xl p-4 md:p-5 shadow-xs ${isToday ? "border-[#1C7D5A]/60 ring-1 ring-[#1C7D5A]/20" : "border-border"
                  }`}
              >
                <div className="flex items-center justify-between mb-3 pb-2 border-b border-border">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-[#123628] dark:text-emerald-700">
                      {day.bn} ({day.key})
                    </h3>
                    {isToday && (
                      <span className="px-2 py-0.5 rounded-full bg-[#1C7D5A] text-white text-[10px] font-bold">
                        আজ
                      </span>
                    )}
                  </div>
                  <span className="text-[11px] font-semibold text-fg-muted">
                    {dayPeriods.length}টি পিরিয়ড
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {dayPeriods.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedPeriod({ ...p, dayBn: day.bn })}
                      className="p-3.5 rounded-xl bg-background border border-border hover:border-[#1C7D5A]/50 text-left space-y-1.5 transition-all cursor-pointer group"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-sm font-bold text-fg-main group-hover:text-[#1C7D5A] truncate transition-colors">
                          {p.subjectName}
                        </span>
                        <span className="px-2 py-0.5 rounded-md bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A] text-[10px] font-bold shrink-0 flex items-center gap-1">
                          <Clock className="w-3 h-3" />
                          {p.startTime} - {p.endTime}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-3 text-[11px] text-fg-muted">
                        <span className="flex items-center gap-1 font-medium">
                          <BookOpen className="w-3 h-3 text-[#1C7D5A]" />
                          {p.className}
                          {p.sectionName ? ` (${p.sectionName})` : ""}
                        </span>
                        {p.roomNumber && (
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-[#EAB33C]" />
                            কক্ষ {p.roomNumber}
                          </span>
                        )}
                      </div>

                      {scope === "all" && p.teacherName && (
                        <p className="text-[11px] text-fg-muted flex items-center gap-1">
                          <User className="w-3 h-3" />
                          {p.teacherName}
                        </p>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Off-screen Printable Routine for High-Resolution PDF */}
      <div
        aria-hidden="true"
        className="fixed -left-[9999px] top-0 pointer-events-none"
      >
        <div ref={pdfCaptureRef} className="w-[794px] bg-white text-slate-900 p-8">
          <PrintLetterhead
            alwaysVisible
            title="সাপ্তাহিক ক্লাস রুটিন"
            subtitle={`${selectedTeacherName} • মোট ${periods.length}টি পিরিয়ড`}
          />

          <table className="w-full border-collapse border border-[#123628] text-xs mt-2">
            <thead>
              <tr className="bg-[#1C7D5A] text-white">
                <th className="p-2.5 border border-[#123628] text-left w-32">বার</th>
                <th className="p-2.5 border border-[#123628] text-center w-32">সময়</th>
                <th className="p-2.5 border border-[#123628] text-left">বিষয়</th>
                <th className="p-2.5 border border-[#123628] text-left">শ্রেণি ও শাখা</th>
                {scope === "all" && <th className="p-2.5 border border-[#123628] text-left">শিক্ষক</th>}
                <th className="p-2.5 border border-[#123628] text-center w-20">কক্ষ</th>
              </tr>
            </thead>
            <tbody>
              {DAYS_ORDER.map((day) => {
                const dayPeriods = groupedByDay.get(day.key) || [];
                if (dayPeriods.length === 0) return null;
                return dayPeriods.map((p, idx) => (
                  <tr key={`${day.key}-pdf-${idx}`} className="border-b border-slate-200">
                    {idx === 0 && (
                      <td
                        rowSpan={dayPeriods.length}
                        className="p-2.5 border border-slate-300 font-bold text-[#123628] bg-[#e8f5f0]/40 align-middle"
                      >
                        {day.bn} ({day.key})
                      </td>
                    )}
                    <td className="p-2 border border-slate-300 text-center font-semibold">
                      {p.startTime} - {p.endTime}
                    </td>
                    <td className="p-2 border border-slate-300 font-bold">{p.subjectName}</td>
                    <td className="p-2 border border-slate-300">
                      {p.className}
                      {p.sectionName ? ` (${p.sectionName})` : ""}
                    </td>
                    {scope === "all" && (
                      <td className="p-2 border border-slate-300">{p.teacherName || "—"}</td>
                    )}
                    <td className="p-2 border border-slate-300 text-center">
                      {p.roomNumber || "—"}
                    </td>
                  </tr>
                ));
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Period Details Modal */}
      {selectedPeriod && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-surface border border-border rounded-2xl w-full max-w-md shadow-xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="bg-gradient-to-r from-[#123628] to-[#1C7D5A] p-5 text-white flex items-start justify-between">
              <div>
                <span className="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-white/15 text-[#EAB33C]">
                  {selectedPeriod.dayBn} • পিরিয়ড বিস্তারিত
                </span>
                <h2 className="text-xl font-bold mt-2">{selectedPeriod.subjectName}</h2>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPeriod(null)}
                className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <div className="p-3 rounded-xl bg-background border border-border flex items-center gap-3">
                <Clock className="w-4 h-4 text-[#1C7D5A]" />
                <div>
                  <p className="text-[10px] text-fg-muted font-semibold">সময়</p>
                  <p className="text-sm font-bold text-fg-main">
                    {selectedPeriod.startTime} - {selectedPeriod.endTime}
                  </p>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-background border border-border flex items-center gap-3">
                <BookOpen className="w-4 h-4 text-[#1C7D5A]" />
                <div>
                  <p className="text-[10px] text-fg-muted font-semibold">শ্রেণি ও শাখা</p>
                  <p className="text-sm font-bold text-fg-main">
                    {selectedPeriod.className}
                    {selectedPeriod.sectionName ? ` (${selectedPeriod.sectionName})` : ""}
                  </p>
                </div>
              </div>
              <div className="p-3 rounded-xl bg-background border border-border flex items-center gap-3">
                <MapPin className="w-4 h-4 text-[#EAB33C]" />
                <div>
                  <p className="text-[10px] text-fg-muted font-semibold">কক্ষ নম্বর</p>
                  <p className="text-sm font-bold text-fg-main">
                    {selectedPeriod.roomNumber || "নির্ধারিত নয়"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSelectedPeriod(null)}
                className="w-full py-2.5 rounded-xl bg-[#123628] hover:bg-[#1C7D5A] text-white text-xs font-bold transition-colors cursor-pointer"
              >
                বন্ধ করুন
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MySchedule;
