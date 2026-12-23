import { useState, useEffect } from "react";
import { X, Loader2, RotateCcw, CalendarPlus, AlertTriangle } from "lucide-react";
import { toast } from "react-hot-toast";
import libraryService from "../../../services/libraryService";
import { toBnNumber } from "../../../utils/admissionHelpers";

const getTodayStr = () => new Date().toISOString().slice(0, 10);

const addDays = (dateStr, days = 7) => {
  const base = dateStr ? new Date(`${dateStr}T00:00:00Z`) : new Date();
  if (Number.isNaN(base.getTime())) return getTodayStr();
  base.setUTCDate(base.getUTCDate() + days);
  return base.toISOString().slice(0, 10);
};

const ReturnRenewModal = ({ issue, mode = "return", onClose, onDone }) => {
  const [returnDate, setReturnDate] = useState(getTodayStr);
  const [fineAmount, setFineAmount] = useState(0);
  const [conditionNote, setConditionNote] = useState("");
  const [newDueDate, setNewDueDate] = useState("");
  const [remarks, setRemarks] = useState("");
  const [markLost, setMarkLost] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!issue) return;
    setReturnDate(getTodayStr());
    setFineAmount(0);
    setConditionNote("");
    setNewDueDate(addDays(issue.due_date || getTodayStr(), 7));
    setRemarks(issue.remarks || "");
    setMarkLost(mode === "lost");
  }, [issue, mode]);

  if (!issue) return null;

  const isRenew = mode === "renew";

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      if (isRenew) {
        const res = await libraryService.renewBook(issue.id, {
          due_date: newDueDate,
          remarks: remarks.trim() || undefined,
        });
        if (res?.success) toast.success(res.message || "মেয়াদ বাড়ানো হয়েছে");
      } else {
        const res = await libraryService.returnBook(issue.id, {
          return_date: returnDate,
          fine_amount: Number(fineAmount || 0),
          condition_note: conditionNote.trim() || undefined,
          remarks: remarks.trim() || undefined,
          mark_lost: markLost,
        });
        if (res?.success) {
          toast.success(
            res.message || (markLost ? "হারানো হিসেবে চিহ্নিত হয়েছে" : "বই ফেরত নেওয়া হয়েছে")
          );
        }
      }
      onDone?.();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || "কার্যক্রম সম্পন্ন করা যায়নি");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[100] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-md shadow-[0_28px_60px_-16px_rgba(15,23,42,0.3)] overflow-hidden animate-in fade-in zoom-in-95 duration-200">
        <div className="px-6 py-4 bg-[#f4f8f6] border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                isRenew
                  ? "bg-blue-50 text-blue-600"
                  : markLost
                  ? "bg-rose-50 text-rose-600"
                  : "bg-[#e8f5f0] text-[#1C7D5A]"
              }`}
            >
              {isRenew ? (
                <CalendarPlus className="w-4 h-4" />
              ) : markLost ? (
                <AlertTriangle className="w-4 h-4" />
              ) : (
                <RotateCcw className="w-4 h-4" />
              )}
            </div>
            <h2 className="text-base font-extrabold text-[#123628]">
              {isRenew ? "মেয়াদ বৃদ্ধি করুন" : markLost ? "বই হারানো হিসেবে চিহ্নিত" : "বই ফেরত নিন"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-rose-500 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="p-3.5 rounded-[8px] bg-slate-50 border border-slate-200/80 space-y-1 text-xs">
            <p className="font-extrabold text-slate-800 text-sm">{issue.book_title}</p>
            <p className="font-semibold text-slate-600">
              গ্রহীতা: {issue.borrower_name}
              {issue.borrower_meta ? ` (${issue.borrower_meta})` : ""}
            </p>
            <p className="text-slate-500 font-medium">
              ইস্যু: {issue.issue_date} • নির্ধারিত ফেরত: {issue.due_date}
            </p>
            {issue.days_overdue > 0 && (
              <p className="font-bold text-rose-600 pt-0.5">
                মেয়াদোত্তীর্ণ: {toBnNumber(issue.days_overdue)} দিন
              </p>
            )}
          </div>

          {isRenew ? (
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 block">
                নতুন ফেরতের তারিখ <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                value={newDueDate}
                onChange={(e) => setNewDueDate(e.target.value)}
                className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold outline-none focus:border-[#1C7D5A] focus:bg-white"
              />
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-600 block">ফেরতের তারিখ</label>
                  <input
                    type="date"
                    required
                    value={returnDate}
                    onChange={(e) => setReturnDate(e.target.value)}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-600 block">জরিমানা (৳)</label>
                  <input
                    type="number"
                    min={0}
                    step="any"
                    value={fineAmount}
                    onChange={(e) => setFineAmount(e.target.value)}
                    className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-bold outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-600 block">বইয়ের অবস্থা (ঐচ্ছিক)</label>
                <input
                  type="text"
                  placeholder="যেমন: ভালো / মলাট ক্ষতিগ্রস্ত"
                  value={conditionNote}
                  onChange={(e) => setConditionNote(e.target.value)}
                  className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm outline-none focus:border-[#1C7D5A] focus:bg-white"
                />
              </div>

              <label className="flex items-center gap-2.5 p-3 rounded-[8px] bg-rose-50/60 border border-rose-200/70 cursor-pointer">
                <input
                  type="checkbox"
                  checked={markLost}
                  onChange={(e) => setMarkLost(e.target.checked)}
                  className="w-4 h-4 accent-rose-600 rounded"
                />
                <span className="text-xs font-bold text-rose-700">
                  বইটি হারিয়ে গেছে (মোট কপি থেকে ১টি কমবে)
                </span>
              </label>
            </>
          )}

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-600 block">মন্তব্য (ঐচ্ছিক)</label>
            <input
              type="text"
              placeholder="অতিরিক্ত নোট..."
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm outline-none focus:border-[#1C7D5A] focus:bg-white"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold rounded-[8px] cursor-pointer"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={submitting}
              className={`h-10 px-6 text-white text-sm font-extrabold rounded-[8px] inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer ${
                markLost && !isRenew ? "bg-rose-600 hover:bg-rose-700" : "bg-[#1C7D5A] hover:bg-[#16674a]"
              }`}
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              {isRenew ? "মেয়াদ আপডেট" : markLost ? "হারানো নিশ্চিত করুন" : "ফেরত নিশ্চিত করুন"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ReturnRenewModal;
