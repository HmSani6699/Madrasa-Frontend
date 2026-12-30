import { useState, useEffect, useCallback } from "react";
import { Award, Printer, Trophy, TrendingUp, Users, AlertTriangle } from "lucide-react";
import { toast } from "react-hot-toast";
import { useAuth } from "../../context/AuthContext";
import guardianService from "../../services/guardianService";
import ChildSelectorBar from "../../components/Guardian/ChildSelectorBar";
import PrintLetterhead from "../../components/PrintLetterhead";
import { toBnNumber, getAvatarTone, getStudentInitials } from "../../utils/admissionHelpers";
import { RESULT_STATUS_META, getGradeBadgeTone } from "../../components/Exam/examConstants";

const GuardianExamResults = ({ embedded = false }) => {
  const { activeChild, currentMadrasa } = useAuth();
  const [exams, setExams] = useState([]);
  const [results, setResults] = useState([]);
  const [summary, setSummary] = useState(null);
  const [examTrend, setExamTrend] = useState([]);
  const [classTabulation, setClassTabulation] = useState(null);
  const [selectedExam, setSelectedExam] = useState("all");
  const [loading, setLoading] = useState(true);

  const fetchResults = useCallback(async () => {
    if (!activeChild?.id) {
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const res = await guardianService.getExamResults(activeChild.id, selectedExam);
      if (res?.success) {
        setExams(res.data.exams || []);
        setResults(res.data.results || []);
        setSummary(res.data.summary || null);
        setExamTrend(res.data.examTrend || []);
        setClassTabulation(res.data.classTabulation || null);
      }
    } catch (err) {
      console.error("Failed to fetch exam results:", err);
      toast.error("পরীক্ষার ফলাফল লোড করতে সমস্যা হয়েছে");
    } finally {
      setLoading(false);
    }
  }, [activeChild?.id, selectedExam]);

  useEffect(() => {
    setSelectedExam("all");
  }, [activeChild?.id]);

  useEffect(() => {
    fetchResults();
  }, [fetchResults]);

  const activeExamObj = exams.find((e) => String(e.id) === String(selectedExam));

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      <PrintLetterhead
        title="পরীক্ষার ফলাফল ও মার্কশিট"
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

      {/* Toolbar */}
      <div className="print:hidden flex flex-wrap items-center justify-between gap-3">
        {!embedded ? (
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-lg font-extrabold text-slate-900">পরীক্ষার ফলাফল ও মার্কশিট</h1>
              <p className="text-xs font-semibold text-slate-500">
                {currentMadrasa?.name || "মাদ্রাসা"}
              </p>
            </div>
          </div>
        ) : (
          <div className="text-xs font-bold text-slate-500">
            {activeExamObj
              ? `${activeExamObj.name} (${activeExamObj.academicYear || ""})`
              : exams.length > 0
                ? `মোট ${toBnNumber(exams.length)}টি পরীক্ষার ফলাফল`
                : "পরীক্ষার ফলাফল বিশ্লেষণ"}
          </div>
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
                  {ex.name} ({toBnNumber(ex.pct)}%)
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
            মার্কশিট প্রিন্ট
          </button>
        </div>
      </div>

      {!embedded && <ChildSelectorBar compact />}

      {/* Summary KPIs with Real SQL Rank & Class Comparison */}
      {summary && results.length > 0 && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
            <p className="text-xs font-bold text-slate-500">মোট প্রাপ্ত নম্বর</p>
            <p className="text-2xl font-black text-[#123628] mt-1">
              {toBnNumber(summary.obtained)}
              <span className="text-sm font-bold text-slate-400">
                /{toBnNumber(summary.total)}
              </span>
            </p>

          </div>

          <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
            <p className="text-xs font-bold text-slate-500">গড় জিপিএ (GPA)</p>
            <p className="text-2xl font-black text-[#d97706] mt-1">
              {toBnNumber(summary.avgGpa)}
            </p>

          </div>

          <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
            <p className="text-xs font-bold text-slate-500 flex items-center gap-1">
              <Trophy className="w-3.5 h-3.5 text-[#EAB33C]" />
              শ্রেণি মেধাক্রম
            </p>
            <p className="text-2xl font-black text-slate-900 mt-1">
              {summary.rank ? `${toBnNumber(summary.rank)} তম` : "—"}
            </p>

          </div>

          <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
            <p className="text-xs font-bold text-slate-500 flex items-center gap-1">
              <Users className="w-3.5 h-3.5 text-blue-500" />
              শ্রেণির গড় বনাম সর্বোচ্চ
            </p>
            <p className="text-2xl font-black text-blue-600 mt-1">
              {summary.classAvgPct !== null ? `${toBnNumber(summary.classAvgPct)}%` : "—"}
            </p>

          </div>
        </div>
      )}



      {/* Class-wide Published Tabulation (Child Highlighted) */}
      {classTabulation && classTabulation.rows?.length > 0 && (
        <div className="print:hidden bg-white border border-slate-100 rounded-2xl shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-[#f4f8f6]/70">
            <div>
              <h3 className="text-sm font-extrabold text-[#123628] flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#EAB33C]" />
                শ্রেণির প্রকাশিত ফলাফল ও মেধাতালিকা
                {classTabulation.examName && (
                  <span className="text-xs font-bold text-[#1C7D5A]">({classTabulation.examName})</span>
                )}
              </h3>

            </div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
              <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700">
                উত্তীর্ণ: {toBnNumber(classTabulation.summary?.passedCount || 0)}
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white border border-slate-200 text-slate-700">
                পাসের হার: {toBnNumber(classTabulation.summary?.passRate || 0)}%
              </span>
              <span className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-700">
                গড় GPA: {toBnNumber(Number(classTabulation.summary?.averageGpa || 0).toFixed(2))}
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#f4f8f6] text-xs font-extrabold text-slate-600 border-b border-slate-100">
                <tr>
                  <th className="px-3 py-3 text-center whitespace-nowrap">মেধাক্রম</th>
                  <th className="px-3 py-3 text-left whitespace-nowrap">রোল</th>
                  <th className="px-3 py-3 text-left whitespace-nowrap min-w-[170px]">শিক্ষার্থী</th>
                  {(classTabulation.subjects || []).map((s) => (
                    <th key={s.id} className="px-3 py-3 text-center whitespace-nowrap">
                      <div>{s.name}</div>
                      <div className="text-[10px] font-normal text-slate-400">({toBnNumber(s.full_marks)})</div>
                    </th>
                  ))}
                  <th className="px-3 py-3 text-center whitespace-nowrap">মোট</th>
                  <th className="px-3 py-3 text-center whitespace-nowrap">GPA</th>
                  <th className="px-3 py-3 text-center whitespace-nowrap">ফলাফল</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {classTabulation.rows.map((row) => {
                  const isOwnChild =
                    Number(row.student_id) === Number(classTabulation.activeStudentId);
                  const statusMeta =
                    RESULT_STATUS_META[row.result_status] || RESULT_STATUS_META.pending;
                  return (
                    <tr
                      key={row.student_id}
                      className={
                        isOwnChild
                          ? "bg-[#e8f5f0]/80 border-l-4 border-l-[#1C7D5A]"
                          : "hover:bg-slate-50/70 transition-colors"
                      }
                    >
                      <td className="px-3 py-3 text-center whitespace-nowrap">
                        {row.merit_rank ? (
                          <span
                            className={`inline-flex w-7 h-7 rounded-full text-xs font-black items-center justify-center ${isOwnChild
                              ? "bg-[#F2B83B] text-[#123628]"
                              : "bg-[#e8f5f0] text-[#123628]"
                              }`}
                          >
                            {toBnNumber(row.merit_rank)}
                          </span>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-3 py-3 font-mono text-xs font-bold text-[#1C7D5A] whitespace-nowrap">
                        {row.roll_number ? `#${toBnNumber(row.roll_number)}` : "—"}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {row.photo ? (
                            <img
                              src={row.photo}
                              alt={row.student_name}
                              className="w-7 h-7 rounded-full object-cover shrink-0 border border-slate-200"
                            />
                          ) : (
                            <span
                              className={`w-7 h-7 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${getAvatarTone(row.student_id)}`}
                            >
                              {getStudentInitials(row.student_name)}
                            </span>
                          )}
                          <div>
                            <div className="flex items-center gap-1.5">
                              <p className="text-xs font-bold text-slate-900">{row.student_name}</p>
                              {isOwnChild && (
                                <span className="px-2 py-0.5 rounded-full bg-[#1C7D5A] text-white text-[10px] font-extrabold">
                                  আপনার সন্তান
                                </span>
                              )}
                            </div>
                            <p className="text-[10px] text-slate-500">{row.student_code}</p>
                          </div>
                        </div>
                      </td>
                      {(classTabulation.subjects || []).map((sub) => {
                        const cell = row.subject_marks?.[sub.id];
                        return (
                          <td key={sub.id} className="px-3 py-3 text-center text-xs whitespace-nowrap">
                            {!cell || cell.marks === null || cell.marks === undefined ? (
                              <span className="text-slate-400">—</span>
                            ) : cell.is_absent ? (
                              <span className="px-2 py-0.5 rounded bg-rose-50 text-rose-700 font-bold text-[10px]">
                                AB
                              </span>
                            ) : (
                              <span className={`font-bold ${!cell.is_failed ? "text-slate-900" : "text-rose-600"}`}>
                                {toBnNumber(cell.marks)}
                              </span>
                            )}
                          </td>
                        );
                      })}
                      <td className="px-3 py-3 text-center font-bold text-xs text-slate-900 whitespace-nowrap">
                        {toBnNumber(row.total_obtained)} / {toBnNumber(row.total_possible)}
                      </td>
                      <td className="px-3 py-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex px-2 py-0.5 rounded-full border text-[11px] font-bold ${getGradeBadgeTone(row.gpa)}`}
                        >
                          {toBnNumber(Number(row.gpa).toFixed(2))} ({row.overall_grade})
                        </span>
                      </td>
                      <td className="px-3 py-3 text-center whitespace-nowrap">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full border text-[10px] font-bold ${statusMeta.cls}`}
                        >
                          {statusMeta.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Exam Progress Trend */}
      {examTrend.length > 1 && (
        <div className="print:hidden bg-white border border-slate-100 rounded-2xl p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
          <h3 className="text-sm font-extrabold text-slate-900 mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-[#1C7D5A]" />
            ধারাবাহিক পরীক্ষার অগ্রগতি
          </h3>
          <div className="space-y-3">
            {examTrend.map((ex) => (
              <div key={ex.examId} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-slate-700">{ex.examName}</span>
                  <span className="text-[#123628]">
                    {toBnNumber(ex.obtained)}/{toBnNumber(ex.total)} ({toBnNumber(ex.pct)}%)
                  </span>
                </div>
                <div className="h-2.5 bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#123628] via-[#1C7D5A] to-[#3a8d6b]"
                    style={{ width: `${Math.min(100, Math.max(4, ex.pct))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default GuardianExamResults;
