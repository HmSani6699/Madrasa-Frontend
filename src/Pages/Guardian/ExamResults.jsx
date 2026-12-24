import { useState, useEffect, useCallback } from "react";
import { Award, Printer, Trophy, TrendingUp, Users, AlertTriangle } from "lucide-react";
import { toast } from "react-hot-toast";
import { useAuth } from "../../context/AuthContext";
import guardianService from "../../services/guardianService";
import ChildSelectorBar from "../../components/Guardian/ChildSelectorBar";
import PrintLetterhead from "../../components/PrintLetterhead";
import { toBnNumber } from "../../utils/admissionHelpers";

const GuardianExamResults = ({ embedded = false }) => {
  const { activeChild, currentMadrasa } = useAuth();
  const [exams, setExams] = useState([]);
  const [results, setResults] = useState([]);
  const [summary, setSummary] = useState(null);
  const [examTrend, setExamTrend] = useState([]);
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
            <p className="text-[11px] font-bold text-[#1C7D5A] mt-1">
              শতকরা {toBnNumber(summary.pct)}%
            </p>
          </div>

          <div className="bg-white border border-slate-100 rounded-2xl p-4 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)]">
            <p className="text-xs font-bold text-slate-500">গড় জিপিএ (GPA)</p>
            <p className="text-2xl font-black text-[#d97706] mt-1">
              {toBnNumber(summary.avgGpa)}
            </p>
            <p className="text-[11px] font-semibold text-slate-400 mt-1 flex items-center gap-1">
              {summary.failedCount > 0 ? (
                <>
                  <AlertTriangle className="w-3.5 h-3.5 text-rose-500" />
                  <span className="text-rose-600 font-bold">
                    {toBnNumber(summary.failedCount)} বিষয়ে অনুত্তীর্ণ
                  </span>
                </>
              ) : (
                "সকল বিষয়ে উত্তীর্ণ"
              )}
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
            <p className="text-[11px] font-semibold text-slate-400 mt-1">
              {summary.totalStudents
                ? `মোট ${toBnNumber(summary.totalStudents)} শিক্ষার্থীর মধ্যে`
                : "একটি পরীক্ষা নির্বাচন করুন"}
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
            <p className="text-[11px] font-semibold text-slate-400 mt-1">
              শ্রেণি সর্বোচ্চ: {toBnNumber(summary.classHighestTotal || 0)}
            </p>
          </div>
        </div>
      )}

      {/* Results Table with Class Highest/Average Benchmark */}
      <div className="bg-white border border-slate-100 rounded-2xl shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] overflow-hidden">
        {loading ? (
          <div className="p-6 space-y-3">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="h-12 rounded-xl bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : results.length === 0 ? (
          <div className="py-16 text-center text-xs font-semibold text-slate-400">
            এই শিক্ষার্থীর জন্য এখনো কোনো পরীক্ষার ফলাফল প্রকাশিত হয়নি।
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-[#f4f8f6] text-xs font-extrabold text-slate-600 border-b border-slate-100">
                <tr>
                  <th className="px-4 py-3 text-left">পরীক্ষা</th>
                  <th className="px-4 py-3 text-left">বিষয়</th>
                  <th className="px-4 py-3 text-center">প্রাপ্ত / পূর্ণমান</th>
                  <th className="px-4 py-3 text-center print:hidden">শ্রেণি গড় / সর্বোচ্চ</th>
                  <th className="px-4 py-3 text-center">গ্রেড</th>
                  <th className="px-4 py-3 text-center">জিপিএ</th>
                  <th className="px-4 py-3 text-left">মন্তব্য</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {results.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="px-4 py-3 text-xs font-bold text-[#1C7D5A] whitespace-nowrap">
                      {r.examName}
                    </td>
                    <td className="px-4 py-3 font-extrabold text-slate-900">
                      {r.subjectName}
                    </td>
                    <td className="px-4 py-3 text-center font-black text-slate-900 whitespace-nowrap">
                      {r.isAbsent ? (
                        <span className="text-rose-600">অনুপস্থিত</span>
                      ) : (
                        <>
                          {toBnNumber(r.marks_obtained)}
                          <span className="text-xs font-semibold text-slate-400">
                            /{toBnNumber(r.total_marks)}
                          </span>
                        </>
                      )}
                    </td>
                    <td className="px-4 py-3 text-center text-xs font-semibold text-slate-500 print:hidden whitespace-nowrap">
                      {r.classAvg !== null ? toBnNumber(r.classAvg) : "—"} /{" "}
                      <span className="font-extrabold text-slate-800">
                        {r.classHighest !== null ? toBnNumber(r.classHighest) : "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center">
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          String(r.grade).toUpperCase() === "F" || r.isAbsent
                            ? "bg-rose-50 text-rose-600"
                            : "bg-emerald-50 text-[#1C7D5A]"
                        }`}
                      >
                        {r.grade}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-center font-bold text-slate-800">
                      {r.gpa !== null && r.gpa !== undefined
                        ? toBnNumber(Number(r.gpa).toFixed(2))
                        : "—"}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-500">{r.remarks || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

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
