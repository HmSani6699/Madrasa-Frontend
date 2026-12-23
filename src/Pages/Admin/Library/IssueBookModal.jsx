import { useState, useEffect } from "react";
import { X, Search, Loader2, ArrowRightLeft, GraduationCap, Briefcase } from "lucide-react";
import { toast } from "react-hot-toast";
import libraryService from "../../../services/libraryService";
import useDebouncedValue from "../../../hooks/useDebouncedValue";
import { toBnNumber } from "../../../utils/admissionHelpers";

const getTodayStr = () => new Date().toISOString().slice(0, 10);
const getPlusDaysStr = (days = 7) => {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
};

const IssueBookModal = ({ isOpen, initialBook = null, onClose, onIssued }) => {
  const [selectedBook, setSelectedBook] = useState(null);
  const [bookSearch, setBookSearch] = useState("");
  const debouncedBookSearch = useDebouncedValue(bookSearch, 250);
  const [bookOptions, setBookOptions] = useState([]);
  const [bookLoading, setBookLoading] = useState(false);

  const [userType, setUserType] = useState("Student");
  const [selectedBorrower, setSelectedBorrower] = useState(null);
  const [borrowerSearch, setBorrowerSearch] = useState("");
  const debouncedBorrowerSearch = useDebouncedValue(borrowerSearch, 250);
  const [borrowerOptions, setBorrowerOptions] = useState([]);
  const [borrowerLoading, setBorrowerLoading] = useState(false);

  const [issueDate, setIssueDate] = useState(getTodayStr);
  const [dueDate, setDueDate] = useState(() => getPlusDaysStr(7));
  const [remarks, setRemarks] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedBook(initialBook || null);
    setBookSearch("");
    setUserType("Student");
    setSelectedBorrower(null);
    setBorrowerSearch("");
    setIssueDate(getTodayStr());
    setDueDate(getPlusDaysStr(7));
    setRemarks("");
  }, [isOpen, initialBook]);

  // Server-side book lookup
  useEffect(() => {
    if (!isOpen || selectedBook) return;
    let cancelled = false;
    setBookLoading(true);
    libraryService
      .getBooks({ search: debouncedBookSearch || undefined, availability: "available", limit: 15 })
      .then((res) => {
        if (!cancelled && res?.success) setBookOptions(res.data || []);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setBookLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, selectedBook, debouncedBookSearch]);

  // Server-side borrower lookup
  useEffect(() => {
    if (!isOpen || selectedBorrower) return;
    let cancelled = false;
    setBorrowerLoading(true);
    libraryService
      .searchBorrowers({ user_type: userType, search: debouncedBorrowerSearch || undefined, limit: 15 })
      .then((res) => {
        if (!cancelled && res?.success) setBorrowerOptions(res.data || []);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setBorrowerLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, userType, selectedBorrower, debouncedBorrowerSearch]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedBook) return toast.error("অনুগ্রহ করে বই নির্বাচন করুন");
    if (!selectedBorrower) return toast.error("অনুগ্রহ করে গ্রহীতা নির্বাচন করুন");
    if (!dueDate) return toast.error("ফেরতের তারিখ দিন");

    try {
      setSubmitting(true);
      const res = await libraryService.issueBook({
        book_id: selectedBook.id,
        user_type: userType,
        student_id: userType === "Student" ? selectedBorrower.id : null,
        staff_id: userType === "Staff" ? selectedBorrower.id : null,
        issue_date: issueDate,
        due_date: dueDate,
        remarks: remarks.trim() || undefined,
      });
      if (res?.success) {
        toast.success(res.message || "বই সফলভাবে ইস্যু হয়েছে");
        onIssued?.();
        onClose();
      }
    } catch (err) {
      toast.error(err.response?.data?.message || "বই ইস্যু করা যায়নি");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[100] flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-[0_28px_60px_-16px_rgba(15,23,42,0.3)] overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-200">
        <div className="px-6 py-4 bg-[#f4f8f6] border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center">
              <ArrowRightLeft className="w-4 h-4" />
            </div>
            <h2 className="text-base font-extrabold text-[#123628]">বই ইস্যু করুন</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-rose-500 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          {/* Book Picker */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600 block">
              বই নির্বাচন করুন <span className="text-rose-500">*</span>
            </label>
            {selectedBook ? (
              <div className="p-3 rounded-[8px] bg-[#e8f5f0] border border-[#1C7D5A]/40 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-[#123628] truncate">{selectedBook.title}</p>
                  <p className="text-[11px] font-semibold text-[#1C7D5A]">
                    {selectedBook.author} • উপলব্ধ: {toBnNumber(selectedBook.available_quantity)} কপি
                  </p>
                </div>
                {!initialBook && (
                  <button
                    type="button"
                    onClick={() => setSelectedBook(null)}
                    className="p-1 text-slate-500 hover:text-rose-600 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="বইয়ের নাম, লেখক বা ISBN খুঁজুন..."
                    value={bookSearch}
                    onChange={(e) => setBookSearch(e.target.value)}
                    className="w-full h-10 pl-9 pr-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>
                <div className="max-h-36 overflow-y-auto rounded-[8px] border border-slate-200 divide-y divide-slate-100">
                  {bookLoading ? (
                    <div className="py-4 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1C7D5A]" /> লোড হচ্ছে...
                    </div>
                  ) : bookOptions.length === 0 ? (
                    <div className="py-4 text-center text-xs text-slate-400">কোনো উপলব্ধ বই পাওয়া যায়নি</div>
                  ) : (
                    bookOptions.map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => setSelectedBook(b)}
                        className="w-full px-3 py-2 text-left hover:bg-[#f4f8f6] flex items-center justify-between gap-2 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-800 truncate">{b.title}</p>
                          <p className="text-[11px] text-slate-400 truncate">{b.author}</p>
                        </div>
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 shrink-0">
                          {toBnNumber(b.available_quantity)} কপি
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* User Type Toggle */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600 block">গ্রহীতার ধরন</label>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { id: "Student", label: "শিক্ষার্থী", icon: GraduationCap },
                { id: "Staff", label: "শিক্ষক / স্টাফ", icon: Briefcase },
              ].map((t) => {
                const Icon = t.icon;
                const active = userType === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      setUserType(t.id);
                      setSelectedBorrower(null);
                      setBorrowerSearch("");
                    }}
                    className={`h-10 rounded-[8px] border text-xs font-extrabold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                      active
                        ? "bg-[#e8f5f0] border-[#1C7D5A] text-[#123628]"
                        : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-white"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {t.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Borrower Search */}
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-600 block">
              {userType === "Student" ? "শিক্ষার্থী নির্বাচন করুন" : "শিক্ষক/স্টাফ নির্বাচন করুন"}{" "}
              <span className="text-rose-500">*</span>
            </label>
            {selectedBorrower ? (
              <div className="p-3 rounded-[8px] bg-[#e8f5f0] border border-[#1C7D5A]/40 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-sm font-extrabold text-[#123628] truncate">{selectedBorrower.name}</p>
                  {selectedBorrower.meta && (
                    <p className="text-[11px] font-semibold text-[#1C7D5A] truncate">{selectedBorrower.meta}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedBorrower(null)}
                  className="p-1 text-slate-500 hover:text-rose-600 cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <div className="space-y-1.5">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder={userType === "Student" ? "নাম, রোল বা আইডি..." : "নাম বা আইডি..."}
                    value={borrowerSearch}
                    onChange={(e) => setBorrowerSearch(e.target.value)}
                    className="w-full h-10 pl-9 pr-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm outline-none focus:border-[#1C7D5A] focus:bg-white"
                  />
                </div>
                <div className="max-h-36 overflow-y-auto rounded-[8px] border border-slate-200 divide-y divide-slate-100">
                  {borrowerLoading ? (
                    <div className="py-4 text-center text-xs text-slate-400 flex items-center justify-center gap-2">
                      <Loader2 className="w-3.5 h-3.5 animate-spin text-[#1C7D5A]" /> লোড হচ্ছে...
                    </div>
                  ) : borrowerOptions.length === 0 ? (
                    <div className="py-4 text-center text-xs text-slate-400">কোনো তথ্য পাওয়া যায়নি</div>
                  ) : (
                    borrowerOptions.map((person) => (
                      <button
                        key={person.id}
                        type="button"
                        onClick={() => setSelectedBorrower(person)}
                        className="w-full px-3 py-2 text-left hover:bg-[#f4f8f6] cursor-pointer"
                      >
                        <p className="text-xs font-bold text-slate-800 truncate">{person.name}</p>
                        {person.meta && (
                          <p className="text-[11px] text-slate-400 truncate">{person.meta}</p>
                        )}
                      </button>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 block">ইস্যুর তারিখ</label>
              <input
                type="date"
                required
                value={issueDate}
                onChange={(e) => setIssueDate(e.target.value)}
                className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold outline-none focus:border-[#1C7D5A] focus:bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 block">
                ফেরতের শেষ তারিখ <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                required
                min={issueDate}
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold outline-none focus:border-[#1C7D5A] focus:bg-white"
              />
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-600 block">মন্তব্য (ঐচ্ছিক)</label>
            <input
              type="text"
              placeholder="বিশেষ কোনো নোট থাকলে লিখুন..."
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="w-full h-10 px-3.5 bg-slate-50 border border-slate-200 rounded-[8px] text-sm outline-none focus:border-[#1C7D5A] focus:bg-white"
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
              disabled={submitting || !selectedBook || !selectedBorrower}
              className="h-10 px-6 bg-[#1C7D5A] hover:bg-[#16674a] text-white text-sm font-extrabold rounded-[8px] inline-flex items-center gap-2 disabled:opacity-45 disabled:cursor-not-allowed cursor-pointer"
            >
              {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
              ইস্যু নিশ্চিত করুন
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default IssueBookModal;
