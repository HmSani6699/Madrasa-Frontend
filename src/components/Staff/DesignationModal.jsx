import { useState, useEffect } from "react";
import { X, Loader2, Award, Check } from "lucide-react";

const DEPARTMENT_SUGGESTIONS = ["Academic", "Arabic", "Hifz", "Administration", "Boarding", "Kitchen", "Maintenance", "IT"];

const DesignationModal = ({ initialData = null, onClose, onSave, busy = false }) => {
  const isEdit = Boolean(initialData?.id || initialData?._id);
  const [form, setForm] = useState({
    name: "",
    code: "",
    department: "",
    status: "active",
  });

  useEffect(() => {
    if (initialData) {
      setForm({
        name: initialData.name || initialData.title || "",
        code: initialData.code || "",
        department: initialData.department || "",
        status: initialData.status === "inactive" ? "inactive" : "active",
      });
    }
  }, [initialData]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    onSave({
      ...(isEdit ? { id: initialData.id || initialData._id } : {}),
      name: form.name.trim(),
      code: form.code.trim(),
      department: form.department.trim(),
      status: form.status,
    });
  };

  return (
    <div
      className="fixed inset-0 z-[130] bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-white rounded-2xl  shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
      >
        <div className="px-5 py-4 bg-gradient-to-r from-[#0f3829] to-[#1C7D5A] flex items-center justify-between">
          <div className="flex items-center gap-2.5 text-white">
            <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center">
              <Award className="w-4 h-4 text-[#EAB33C]" />
            </div>
            <h2 className="text-base font-extrabold">
              {isEdit ? "পদবী আপডেট করুন" : "নতুন পদবী যোগ করুন"}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-white/75 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">
              পদবীর নাম <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              required
              autoFocus
              value={form.name}
              onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="যেমন: প্রধান শিক্ষক, সিনিয়র মুয়াল্লিম"
              className="w-full px-3.5 py-2.5 text-sm font-medium bg-slate-50 border border-slate-200 rounded-[8px] focus:outline-none focus:bg-white focus:border-[#1C7D5A] focus:ring-2 focus:ring-[#1C7D5A]/15"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">
                সংক্ষিপ্ত কোড
              </label>
              <input
                type="text"
                value={form.code}
                onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))}
                placeholder="যেমন: SR-TCH"
                className="w-full px-3.5 py-2.5 text-sm font-medium bg-slate-50 border border-slate-200 rounded-[8px] focus:outline-none focus:bg-white focus:border-[#1C7D5A]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1.5">
                বিভাগ (ঐচ্ছিক)
              </label>
              <input
                type="text"
                list="desig-dept-list"
                value={form.department}
                onChange={(e) => setForm((p) => ({ ...p, department: e.target.value }))}
                placeholder="যেমন: Academic"
                className="w-full px-3.5 py-2.5 text-sm font-medium bg-slate-50 border border-slate-200 rounded-[8px] focus:outline-none focus:bg-white focus:border-[#1C7D5A]"
              />
              <datalist id="desig-dept-list">
                {DEPARTMENT_SUGGESTIONS.map((d) => (
                  <option key={d} value={d} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1.5">স্ট্যাটাস</label>
            <div className="grid grid-cols-2 gap-2.5">
              {[
                { key: "active", label: "সক্রিয়" },
                { key: "inactive", label: "নিষ্ক্রিয়" },
              ].map((opt) => (
                <button
                  key={opt.key}
                  type="button"
                  onClick={() => setForm((p) => ({ ...p, status: opt.key }))}
                  className={`px-3.5 py-2 rounded-[8px] border text-xs font-extrabold transition-all cursor-pointer ${form.status === opt.key
                    ? "bg-[#e8f5f0] border-[#1C7D5A] text-[#123628]"
                    : "bg-white border-slate-200 text-slate-500 hover:border-[#1C7D5A]/40"
                    }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-[8px] border border-slate-200 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            বাতিল
          </button>
          <button
            type="submit"
            disabled={busy || !form.name.trim()}
            className="px-5 py-2 rounded-[8px] bg-[#1C7D5A] hover:bg-[#166649] text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-60 cursor-pointer"
          >
            {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
            {isEdit ? "আপডেট করুন" : "সংরক্ষণ করুন"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default DesignationModal;
