import { useState, useEffect, useCallback, useMemo, useRef } from "react";
import {
  Calendar,
  Clock,
  MapPin,
  Download,
  Printer,
  FileText,
  Loader2,
  ArrowLeft,
} from "lucide-react";
import { toPng } from "html-to-image";
import jsPDF from "jspdf";
import { toast } from "react-hot-toast";
import teacherService from "../../services/teacherService";
import PrintLetterhead from "../../components/PrintLetterhead";
import { printHtmlReport } from "../../utils/reportExport";

const TeacherExamSchedule = () => {
  const [schedules, setSchedules] = useState([]);
  const [examNames, setExamNames] = useState([]);
  const [classes, setClasses] = useState([]);

  const [selectedExam, setSelectedExam] = useState("all");
  const [selectedClass, setSelectedClass] = useState("all");
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const pdfCaptureRef = useRef(null);

  const fetchSchedule = useCallback(async () => {
    try {
      setLoading(true);
      const res = await teacherService.getExamSchedule({
        exam_id: selectedExam,
        class_id: selectedClass,
      });
      if (res?.success) {
        setSchedules(res.data.schedules || []);
        setExamNames(res.data.examNames || []);
        setClasses(res.data.classes || []);
      }
    } catch (err) {
      console.error("Failed to fetch exam schedules:", err);
      toast.error("পরীক্ষার সময়সূচী লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  }, [selectedExam, selectedClass]);

  useEffect(() => {
    fetchSchedule();
  }, [fetchSchedule]);

  const filterSubtitle = useMemo(() => {
    const examLabel =
      selectedExam === "all"
        ? "সকল পরীক্ষা"
        : examNames.find((e) => String(e.id) === String(selectedExam))?.name || "নির্বাচিত পরীক্ষা";
    const classLabel =
      selectedClass === "all"
        ? "সকল শ্রেণি"
        : classes.find((c) => String(c.id) === String(selectedClass))?.name || "নির্বাচিত শ্রেণি";
    return `পরীক্ষা: ${examLabel} • শ্রেণি: ${classLabel}`;
  }, [selectedExam, selectedClass, examNames, classes]);

  const handleDownloadPDF = async () => {
    if (!schedules.length) {
      toast.error("ডাউনলোড করার মতো কোনো সময়সূচী নেই");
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
        orientation: "landscape",
        unit: "px",
        format: "a4",
      });
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const imgProps = pdf.getImageProperties(dataUrl);
      const ratio = Math.min(pageWidth / imgProps.width, pageHeight / imgProps.height);

      pdf.addImage(dataUrl, "PNG", 0, 0, imgProps.width * ratio, imgProps.height * ratio);
      pdf.save("Exam_Routine.pdf");
      toast.success("পরীক্ষার সময়সূচী PDF ডাউনলোড হয়েছে");
    } catch (err) {
      console.error("Failed to generate exam schedule PDF:", err);
      printHtmlReport({
        title: "পরীক্ষার সময়সূচী",
        subtitle: filterSubtitle,
        signatureLabel: "স্বাক্ষর (পরীক্ষা নিয়ন্ত্রক / মুহতামিম)",
        columns: [
          { label: "পরীক্ষা", align: "left" },
          { label: "শ্রেণি", align: "left" },
          { label: "বিষয়", align: "left" },
          { label: "তারিখ", align: "center" },
          { label: "সময়", align: "center" },
          { label: "কক্ষ", align: "center" },
          { label: "পূর্ণমান / পাস", align: "center" },
        ],
        rows: schedules.map((s) => [
          s.examName || "—",
          s.className || "—",
          s.subjectName || "—",
          s.exam_date ? new Date(s.exam_date).toLocaleDateString("bn-BD") : "—",
          `${s.start_time} - ${s.end_time}`,
          s.room_no || "—",
          `${s.full_marks} / ${s.pass_marks}`,
        ]),
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-5 pb-10 animate-in fade-in duration-500">
      <PrintLetterhead title="পরীক্ষার সময়সূচী" subtitle={filterSubtitle} />

      {/* Header */}
      <div className="flex items-center justify-between print:hidden">
        <div className="flex items-center gap-3.5">
          <div className="w-11 h-11 rounded-xl bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A] flex items-center justify-center shrink-0">
            <ArrowLeft className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg md:text-xl font-bold text-fg-main">পরীক্ষার সময়সূচী</h1>
            {/* <p className="text-xs text-fg-muted">
              {currentMadrasa?.name || "মাদ্রাসা"} • নির্ধারিত পরীক্ষার রুটিন ও কক্ষ বিন্যাস
            </p> */}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedExam}
            onChange={(e) => setSelectedExam(e.target.value)}
            className="px-3 py-2 rounded-[8px] border border-border bg-background text-xs font-semibold text-fg-main outline-none focus:border-[#1C7D5A]"
          >
            <option value="all">সকল পরীক্ষা</option>
            {examNames.map((ex) => (
              <option key={ex.id} value={ex.id}>
                {ex.name}
              </option>
            ))}
          </select>

          <select
            value={selectedClass}
            onChange={(e) => setSelectedClass(e.target.value)}
            className="px-3 py-2 rounded-[8px] border border-border bg-background text-xs font-semibold text-fg-main outline-none focus:border-[#1C7D5A]"
          >
            <option value="all">সকল শ্রেণি</option>
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-[8px] border border-border bg-background hover:border-[#1C7D5A] text-xs font-bold text-fg-main cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            প্রিন্ট
          </button>

          <button
            type="button"
            onClick={handleDownloadPDF}
            disabled={exporting || loading || schedules.length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-[8px] bg-[#1C7D5A] hover:bg-[#123628] text-white text-xs font-bold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            PDF
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-surface border border-border rounded-[8px] shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-16 flex items-center justify-center gap-2 text-fg-muted text-sm">
            <Loader2 className="w-5 h-5 animate-spin text-[#1C7D5A]" />
            <span>পরীক্ষার সময়সূচী লোড হচ্ছে...</span>
          </div>
        ) : schedules.length === 0 ? (
          <div className="py-14 text-center text-xs text-fg-muted">
            নির্বাচিত পরীক্ষা বা শ্রেণির জন্য এখনো কোনো সময়সূচী যুক্ত করা হয়নি।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#e8f5f0]/60 dark:bg-[#123628]/40 text-xs font-bold text-fg-muted border-b border-border">
                <tr>
                  <th className="px-4 py-3 text-left">পরীক্ষা</th>
                  <th className="px-4 py-3 text-left">শ্রেণি</th>
                  <th className="px-4 py-3 text-left">বিষয়</th>
                  <th className="px-4 py-3 text-left">তারিখ</th>
                  <th className="px-4 py-3 text-left">সময়</th>
                  <th className="px-4 py-3 text-center">কক্ষ</th>
                  <th className="px-4 py-3 text-right">পূর্ণমান / পাস</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {schedules.map((sch) => (
                  <tr key={sch.id} className="hover:bg-background/60 transition-colors">
                    <td className="px-4 py-3 text-xs font-bold text-[#1C7D5A]">{sch.examName}</td>
                    <td className="px-4 py-3 text-xs font-semibold text-fg-main">{sch.className}</td>
                    <td className="px-4 py-3 font-bold text-fg-main">{sch.subjectName}</td>
                    <td className="px-4 py-3 text-xs text-fg-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#1C7D5A]" />
                        {sch.exam_date ? new Date(sch.exam_date).toLocaleDateString("bn-BD") : "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-fg-muted">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-[#EAB33C]" />
                        {sch.start_time} - {sch.end_time}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center text-xs font-semibold text-fg-main">
                      {sch.room_no ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-background border border-border">
                          <MapPin className="w-3 h-3 text-[#1C7D5A]" />
                          {sch.room_no}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-bold text-fg-main">
                      {sch.full_marks} / {sch.pass_marks}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Off-screen Printable Exam Routine for PDF */}
      <div
        aria-hidden="true"
        className="fixed -left-[9999px] top-0 pointer-events-none"
      >
        <div ref={pdfCaptureRef} className="w-[1060px] bg-white text-slate-900 p-8">
          <PrintLetterhead alwaysVisible title="পরীক্ষার সময়সূচী" subtitle={filterSubtitle} />

          <table className="w-full border-collapse border border-[#123628] text-xs mt-2">
            <thead>
              <tr className="bg-[#1C7D5A] text-white">
                <th className="p-2.5 border border-[#123628] text-left">পরীক্ষা</th>
                <th className="p-2.5 border border-[#123628] text-left">শ্রেণি</th>
                <th className="p-2.5 border border-[#123628] text-left">বিষয়</th>
                <th className="p-2.5 border border-[#123628] text-center">তারিখ</th>
                <th className="p-2.5 border border-[#123628] text-center">সময়</th>
                <th className="p-2.5 border border-[#123628] text-center">কক্ষ</th>
                <th className="p-2.5 border border-[#123628] text-center">পূর্ণমান / পাস</th>
              </tr>
            </thead>
            <tbody>
              {schedules.map((sch) => (
                <tr key={`pdf-${sch.id}`} className="border-b border-slate-200">
                  <td className="p-2 border border-slate-300 font-bold text-[#123628]">{sch.examName}</td>
                  <td className="p-2 border border-slate-300">{sch.className}</td>
                  <td className="p-2 border border-slate-300 font-bold">{sch.subjectName}</td>
                  <td className="p-2 border border-slate-300 text-center">
                    {sch.exam_date ? new Date(sch.exam_date).toLocaleDateString("bn-BD") : "—"}
                  </td>
                  <td className="p-2 border border-slate-300 text-center">
                    {sch.start_time} - {sch.end_time}
                  </td>
                  <td className="p-2 border border-slate-300 text-center">{sch.room_no || "—"}</td>
                  <td className="p-2 border border-slate-300 text-center font-bold">
                    {sch.full_marks} / {sch.pass_marks}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Instructions Card */}
      <div className="bg-surface border border-border rounded-2xl p-5 shadow-xs space-y-2.5">
        <h3 className="text-sm font-bold text-fg-main flex items-center gap-2">
          <FileText className="w-4 h-4 text-[#1C7D5A]" />
          পরীক্ষা পরিচালনা সংক্রান্ত নির্দেশনা
        </h3>
        <ul className="text-xs text-fg-muted space-y-1.5 list-disc pl-5">
          <li>পরীক্ষা শুরুর অন্তত ১৫ মিনিট পূর্বে পরীক্ষার হলে উপস্থিত থাকা আবশ্যক।</li>
          <li>পরীক্ষা শেষে উত্তরপত্র সংগ্রহ ও নম্বর এন্ট্রি নির্ধারিত সময়ের মধ্যে সম্পন্ন করুন।</li>
          <li>প্রবেশপত্র ও হাজিরা শিট যাচাই করে স্বাক্ষর সংগ্রহ করুন।</li>
        </ul>
      </div>
    </div>
  );
};

export default TeacherExamSchedule;
