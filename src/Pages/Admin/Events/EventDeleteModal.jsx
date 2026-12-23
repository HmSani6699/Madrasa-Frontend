import { Trash2, Loader2 } from "lucide-react";
import { KIND_LABELS } from "./eventConstants";

const EventDeleteModal = ({ target, deleting = false, onCancel, onConfirm }) => {
  if (!target) return null;

  const kindText = KIND_LABELS[target.kind] || "তথ্য";

  return (
    <div
      className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs z-[110] flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deleting) onCancel();
      }}
    >
      <div className="bg-white rounded-2xl w-full max-w-sm shadow-[0_24px_60px_-16px_rgba(15,23,42,0.3)] border border-slate-100 p-6 animate-in zoom-in-95 duration-200">
        <div className="w-11 h-11 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center mb-3.5">
          <Trash2 className="w-5 h-5" />
        </div>
        <h3 className="text-lg font-extrabold text-slate-900">
          {kindText} মুছে ফেলবেন?
        </h3>
        <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
          আপনি কি নিশ্চিতভাবে{" "}
          <span className="font-bold text-slate-900">“{target.title}”</span> মুছে ফেলতে
          চান? এটি সকল প্যানেল থেকে স্থায়ীভাবে সরে যাবে।
        </p>
        <div className="mt-5 flex justify-end gap-2.5">
          <button
            type="button"
            disabled={deleting}
            onClick={onCancel}
            className="h-9 px-4 text-sm font-bold text-slate-600 hover:bg-slate-100 rounded-[8px] cursor-pointer disabled:opacity-50"
          >
            বাতিল
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={onConfirm}
            className="h-9 px-4 text-sm font-bold bg-rose-600 hover:bg-rose-700 text-white rounded-[8px] cursor-pointer inline-flex items-center gap-1.5 disabled:opacity-60"
          >
            {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
            মুছে ফেলুন
          </button>
        </div>
      </div>
    </div>
  );
};

export default EventDeleteModal;
