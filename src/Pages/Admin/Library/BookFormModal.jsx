import { useState, useEffect } from "react";
import { X, Loader2, BookOpen } from "lucide-react";
import { toast } from "react-hot-toast";

const PRESET_CATEGORIES = [
  "কুরআন ও তাফসীর",
  "হাদিস",
  "ফিকহ",
  "আকীদা",
  "সীরাত ও ইতিহাস",
  "আরবি সাহিত্য ও ব্যাকরণ",
  "বাংলা সাহিত্য",
  "ইংরেজি",
  "গণিত ও বিজ্ঞান",
  "সাধারণ",
];

const EMPTY_FORM = {
  title: "",
  author: "",
  publisher: "",
  edition: "",
  category: "সাধারণ",
  isbn: "",
  quantity: 1,
  shelf_location: "",
  description: "",
  status: "active",
};

const BookFormModal = ({ isOpen, mode = "add", book = null, categories = [], saving = false, onClose, onSave }) => {
  const [form, setForm] = useState(EMPTY_FORM);

  useEffect(() => {
    if (!isOpen) return;
    if (mode === "edit" && book) {
      setForm({
        title: book.title || "",
        author: book.author || "",
        publisher: book.publisher || "",
        edition: book.edition || "",
        category: book.category || "সাধারণ",
        isbn: book.isbn || "",
        quantity: Number(book.quantity ?? 1),
        shelf_location: book.shelf_location || "",
        description: book.description || "",
        status: book.status || "active",
      });
    } else {
      setForm(EMPTY_FORM);
    }
  }, [isOpen, mode, book]);

  if (!isOpen) return null;

  const mergedCategories = Array.from(
    new Set([...PRESET_CATEGORIES, ...categories.map((c) => c.name || c).filter(Boolean)])
  );

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.title.trim()) return toast.error("বইয়ের নাম লিখুন");
    if (!form.author.trim()) return toast.error("লেখকের নাম লিখুন");
    if (!form.category.trim()) return toast.error("ক্যাটাগরি নির্বাচন করুন");
    if (Number(form.quantity) < 0 || Number.isNaN(Number(form.quantity))) {
      return toast.error("সঠিক কপি সংখ্যা দিন");
    }
    onSave({
      ...form,
      title: form.title.trim(),
      author: form.author.trim(),
      category: form.category.trim(),
      quantity: Math.floor(Number(form.quantity)),
    });
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-[100] flex items-center justify-center p-4 sm:p-6">
      <div className="bg-white rounded-2xl w-full max-w-xl shadow-[0_28px_60px_-16px_rgba(15,23,42,0.3)] overflow-hidden flex flex-col max-h-[92vh] animate-in fade-in zoom-in-95 duration-200">
        <div className="px-6 py-4 bg-[#f4f8f6] border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center">
              <BookOpen className="w-4 h-4" />
            </div>
            <h2 className="text-base font-extrabold text-[#123628]">
              {mode === "add" ? "নতুন বই যুক্ত করুন" : "বইয়ের তথ্য আপডেট করুন"}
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

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto">
          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-600 block">
              বইয়ের নাম <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              placeholder="যেমন: সহীহ আল-বুখারী"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full h-10 px-3.5 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 block">
                লেখক / মুসান্নিফ <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                placeholder="যেমন: ইমাম বুখারী (রহ.)"
                value={form.author}
                onChange={(e) => setForm({ ...form, author: e.target.value })}
                className="w-full h-10 px-3.5 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-medium text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
              />
            </div>

            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 block">
                ক্যাটাগরি <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required
                list="library-category-options"
                placeholder="ক্যাটাগরি নির্বাচন বা লিখুন"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
                className="w-full h-10 px-3.5 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-medium text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
              />
              <datalist id="library-category-options">
                {mergedCategories.map((c) => (
                  <option key={c} value={c} />
                ))}
              </datalist>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 block">
                মোট কপি <span className="text-rose-500">*</span>
              </label>
              <input
                type="number"
                min={0}
                required
                value={form.quantity}
                onChange={(e) => setForm({ ...form, quantity: e.target.value })}
                className="w-full h-10 px-3.5 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-bold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 block">শেলফ / অবস্থান</label>
              <input
                type="text"
                placeholder="যেমন: আলমারি A-1"
                value={form.shelf_location}
                onChange={(e) => setForm({ ...form, shelf_location: e.target.value })}
                className="w-full h-10 px-3.5 bg-slate-50 border border-slate-200 rounded-[8px] text-sm text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 block">ISBN</label>
              <input
                type="text"
                placeholder="978-..."
                value={form.isbn}
                onChange={(e) => setForm({ ...form, isbn: e.target.value })}
                className="w-full h-10 px-3.5 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-mono text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 block">প্রকাশনী</label>
              <input
                type="text"
                placeholder="প্রকাশনীর নাম"
                value={form.publisher}
                onChange={(e) => setForm({ ...form, publisher: e.target.value })}
                className="w-full h-10 px-3.5 bg-slate-50 border border-slate-200 rounded-[8px] text-sm text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 block">সংস্করণ</label>
              <input
                type="text"
                placeholder="যেমন: ৩য় সংস্করণ"
                value={form.edition}
                onChange={(e) => setForm({ ...form, edition: e.target.value })}
                className="w-full h-10 px-3.5 bg-slate-50 border border-slate-200 rounded-[8px] text-sm text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs font-bold text-slate-600 block">অবস্থা</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
              >
                <option value="active">সক্রিয়</option>
                <option value="archived">সংরক্ষিত (Archived)</option>
              </select>
            </div>
          </div>

          <div className="space-y-1">
            <label className="text-xs font-bold text-slate-600 block">সংক্ষিপ্ত বিবরণ (ঐচ্ছিক)</label>
            <textarea
              rows={2}
              placeholder="বই সম্পর্কে অতিরিক্ত তথ্য..."
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-sm text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white resize-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-100">
            <button
              type="button"
              onClick={onClose}
              className="h-10 px-5 bg-slate-100 hover:bg-slate-200 text-slate-700 text-sm font-bold rounded-[8px] transition-colors cursor-pointer"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 px-6 bg-[#1C7D5A] hover:bg-[#16674a] text-white text-sm font-extrabold rounded-[8px] transition-colors inline-flex items-center gap-2 disabled:opacity-50 cursor-pointer"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === "add" ? "সংরক্ষণ করুন" : "আপডেট করুন"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default BookFormModal;
