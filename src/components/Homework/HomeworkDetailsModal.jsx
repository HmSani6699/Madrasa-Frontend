import {
  X,
  BookOpen,
  CalendarDays,
  User,
  ClipboardCheck,
  ExternalLink,
  SquarePen,
  CheckCircle2,
  Clock,
  AlertCircle,
} from "lucide-react";
import { toBnNumber } from "../../utils/admissionHelpers";

const formatDateBn = (dateStr) => {
  if (!dateStr) return "—";
  const [y, m, d] = String(dateStr).slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return dateStr;
  return new Date(y, m - 1, d).toLocaleDateString("bn-BD", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
};

const HomeworkDetailsModal = ({ homework, onClose, onEvaluate, onEdit }) => {
  if (!homework) return null;

  const isActive = homework.status === "active";

  return (
    <div className="fixed inset-0 z-[100] bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 sm:p-6">
      <div className="bg-white rounded-2xl w-full max-w-2xl shadow-2xl border border-slate-100 overflow-hidden flex flex-col max-h-[90vh] animate-in fade-in zoom-in-95 duration-200">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#0e3f2d] via-[#176448] to-[#267a59] text-white flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center">
              <BookOpen className="w-5 h-5 text-[#F2B83B]" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold tracking-tight">বাড়ির কাজের বিস্তারিত</h2>
              <p className="text-xs font-medium text-white/80">
                {homework.class_name}
                {homework.section_name ? ` • ${homework.section_name}` : " • সব শাখা"} •{" "}
                {homework.subject_name}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <h3 className="text-xl font-black text-slate-900">{homework.title}</h3>
              <p className="text-xs font-semibold text-slate-500 flex items-center gap-1.5">
                <User className="w-3.5 h-3.5 text-[#1C7D5A]" />
                দায়িত্বপ্রাপ্ত শিক্ষক: {homework.teacher_name || "নির্ধারিত নয়"}
              </p>
            </div>
            <span
              className={`px-3 py-1 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 border ${
                isActive
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200/70"
                  : "bg-rose-50 text-rose-700 border-rose-200/70"
              }`}
            >
              {isActive ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
              {isActive ? "সক্রিয়" : "মেয়াদোত্তীর্ণ"}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-[#f8faf9] border border-slate-100">
            <p className="text-[11px] font-extrabold text-slate-400 uppercase mb-1.5">
              নির্দেশনা ও বিবরণ
            </p>
            <p className="text-sm font-medium text-slate-700 whitespace-pre-line leading-relaxed">
              {homework.description || "কোনো অতিরিক্ত বিবরণ দেওয়া হয়নি।"}
            </p>
            {homework.attachment_url && (
              <a
                href={homework.attachment_url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-1.5 text-xs font-extrabold text-[#1C7D5A] hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                সংযুক্ত ফাইল / লিংক দেখুন
              </a>
            )}
          </div>

          {/* Dates & Marks */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
              <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
                <CalendarDays className="w-3.5 h-3.5 text-[#1C7D5A]" />
                প্রদানের তারিখ
              </span>
              <p className="text-sm font-extrabold text-slate-800 mt-1">
                {formatDateBn(homework.assigned_date)}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
              <span className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-amber-600" />
                জমার শেষ তারিখ
              </span>
              <p
                className={`text-sm font-extrabold mt-1 ${
                  isActive ? "text-slate-800" : "text-rose-600"
                }`}
              >
                {formatDateBn(homework.due_date)}
              </p>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100 col-span-2 sm:col-span-1">
              <span className="text-[11px] font-bold text-slate-400">পূর্ণমান</span>
              <p className="text-sm font-extrabold text-slate-800 mt-1">
                {homework.max_marks !== null && homework.max_marks !== undefined
                  ? `${toBnNumber(homework.max_marks)} নম্বর`
                  : "নির্ধারিত নয়"}
              </p>
            </div>
          </div>

          {/* Real Submission Progress Breakdown */}
          <div className="p-4 rounded-xl border border-slate-100 bg-white space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-extrabold text-slate-700">
                শিক্ষার্থীদের জমার অগ্রগতি
              </span>
              <span className="text-sm font-black text-[#1C7D5A]">
                {toBnNumber(homework.completionRate || 0)}%
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-slate-100 overflow-hidden">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#1C7D5A] to-[#2ea87b] transition-all duration-300"
                style={{ width: `${homework.completionRate || 0}%` }}
              />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center pt-1">
              <div className="p-2 rounded-lg bg-[#e8f5f0]">
                <p className="text-base font-black text-[#1C7D5A]">
                  {toBnNumber(homework.checkedCount || 0)}
                </p>
                <p className="text-[10px] font-bold text-slate-600">মূল্যায়িত</p>
              </div>
              <div className="p-2 rounded-lg bg-emerald-50">
                <p className="text-base font-black text-emerald-700">
                  {toBnNumber(homework.submittedCount || 0)}
                </p>
                <p className="text-[10px] font-bold text-slate-600">জমা দিয়েছে</p>
              </div>
              <div className="p-2 rounded-lg bg-amber-50">
                <p className="text-base font-black text-amber-700">
                  {toBnNumber(homework.lateCount || 0)}
                </p>
                <p className="text-[10px] font-bold text-slate-600">বিলম্বে</p>
              </div>
              <div className="p-2 rounded-lg bg-orange-50">
                <p className="text-base font-black text-orange-700">
                  {toBnNumber(homework.incompleteCount || 0)}
                </p>
                <p className="text-[10px] font-bold text-slate-600">অসম্পূর্ণ</p>
              </div>
              <div className="p-2 rounded-lg bg-rose-50 col-span-2 sm:col-span-1">
                <p className="text-base font-black text-rose-700">
                  {toBnNumber(homework.pendingCount || 0)}
                </p>
                <p className="text-[10px] font-bold text-slate-600">বাকি</p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-[#f4f8f6] border-t border-slate-100 flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => {
              onClose();
              onEdit?.(homework);
            }}
            className="px-4 py-2 rounded-[8px] bg-white border border-slate-200 text-slate-700 text-xs font-extrabold hover:border-[#1C7D5A] hover:text-[#1C7D5A] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <SquarePen className="w-3.5 h-3.5" />
            সম্পাদনা
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onEvaluate?.(homework);
            }}
            className="px-4 py-2 rounded-[8px] bg-[#F2B83B] hover:bg-[#e5aa2b] text-[#123628] text-xs font-extrabold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
          >
            <ClipboardCheck className="w-3.5 h-3.5" />
            মূল্যায়ন করুন
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-extrabold transition-colors cursor-pointer"
          >
            বন্ধ করুন
          </button>
        </div>
      </div>
    </div>
  );
};

export default HomeworkDetailsModal;
