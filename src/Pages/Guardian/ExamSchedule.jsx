import { useState, useEffect, useCallback } from "react";
import { Calendar, Clock, MapPin, Printer, ClipboardCheck } from "lucide-react";
import { toast } from "react-hot-toast";
import { useAuth } from "../../context/AuthContext";
import guardianService from "../../services/guardianService";
import ChildSelectorBar from "../../components/Guardian/ChildSelectorBar";
import PrintLetterhead from "../../components/PrintLetterhead";
import { toBnNumber } from "../../utils/admissionHelpers";

const GuardianExamSchedule = ({ embedded = false }) => {
  const { activeChild, currentMadrasa } = useAuth();
  const [exams, setExams] = useState([]);
  const [schedules, setSchedules] = useState([]);
  const [selectedExam, setSelectedExam] = useState("all");
  const [loading, setLoading] = useState(true);

  const fetchSchedule = useCallback(async () => {
    if (!activeChild?.id) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await guardianService.getExamSchedule({
        studentId: activeChild.id,
        examId: selectedExam,
      });
      if (res?.success) {
        setExams(res.data.exams || []);
        setSchedules(res.data.schedules || []);
      }
    } catch (err) {
      console.error("Failed to fetch exam schedule:", err);
      toast.error("পরীক্ষার সময়সূচী লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  }, [activeChild?.id, selectedExam]);

  useEffect(() => {
    fetchSchedule();
  }, [fetchSchedule]);

  const activeExamObj = exams.find((e) => String(e.id) === String(selectedExam));

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      <PrintLetterhead
        title="পরীক্ষার সময়সূচী"
        subtitle={activeExamObj ? `পরীক্ষা: ${activeExamObj.name}` : "সকল পরীক্ষা"}
        metaItems={
          activeChild
            ? [
                { label: "শিক্ষার্থী", value: activeChild.name },
                { label: "শ্রেণি", value: activeChild.class || "—" },
                ...(activeChild.roll ? [{ label: "রোল", value: activeChild.roll }] : []),
              ]
            : []
        }
      />

      <div className="print:hidden flex flex-wrap items-center justify-between gap-3">
        {!embedded ? (
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center">
              <ClipboardCheck className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900">পরীক্ষার সময়সূচী</h1>
              <p className="text-xs font-semibold text-slate-500">
                {currentMadrasa?.name || "মাদ্রাসা"}
              </p>
            </div>
          </div>
        ) : (
          <span className="text-xs font-bold text-slate-500">
            মোট {toBnNumber(schedules.length)}টি পরীক্ষার তারিখ নির্ধারিত
          </span>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {exams.length > 0 && (
            <select
              value={selectedExam}
              onChange={(e) => setSelectedExam(e.target.value)}
              className="px-3 py-2 rounded-[8px] border border-slate-200 bg-slate-50 focus:border-[#1C7D5A] focus:bg-white text-xs font-bold text-slate-800 outline-none cursor-pointer"
            >
              <option value="all">সকল পরীক্ষা</option>
              {exams.map((ex) => (
                <option key={ex.id} value={ex.id}>
                  {ex.name}
                </option>
              ))}
            </select>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-bold transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            প্রিন্ট
          </button>
        </div>
      </div>

      {!embedded && <ChildSelectorBar compact />}

      <div className="bg-white border border-slate-100 rounded-2xl shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : schedules.length === 0 ? (
          <div className="py-16 text-center text-xs font-semibold text-slate-400">
            এই শ্রেণির জন্য এখনো কোনো পরীক্ষার সময়সূচী প্রকাশিত হয়নি।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#f4f8f6] text-xs font-extrabold text-slate-600 border-b border-slate-100">
                <tr>
                  <th className="px-4 py-3 text-left">পরীক্ষা</th>
                  <th className="px-4 py-3 text-left">বিষয়</th>
                  <th className="px-4 py-3 text-left">তারিখ</th>
                  <th className="px-4 py-3 text-left">সময়</th>
                  <th className="px-4 py-3 text-center">কক্ষ</th>
                  <th className="px-4 py-3 text-right">পূর্ণমান / পাস</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {schedules.map((sch) => (
                  <tr key={sch.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3 text-xs font-bold text-[#1C7D5A] whitespace-nowrap">
                      {sch.examName}
                    </td>
                    <td className="px-4 py-3 font-extrabold text-slate-900">
                      {sch.subjectName}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-700 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-[#1C7D5A]" />
                        {sch.exam_date
                          ? new Date(sch.exam_date).toLocaleDateString("bn-BD", {
                              day: "2-digit",
                              month: "short",
                              year: "numeric",
                            })
                          : "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-slate-600 whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-slate-400" />
                        {sch.start_time} - {sch.end_time}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center text-xs font-bold text-slate-700">
                      {sch.room_no ? (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-[#d97706]" />
                          {sch.room_no}
                        </span>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-4 py-3 text-right text-xs font-extrabold text-slate-800 whitespace-nowrap">
                      {toBnNumber(sch.full_marks)} / {toBnNumber(sch.pass_marks)}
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

export default GuardianExamSchedule;
