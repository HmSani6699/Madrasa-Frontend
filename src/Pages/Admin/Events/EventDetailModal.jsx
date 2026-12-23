import {
  CalendarDays,
  Megaphone,
  Palmtree,
  Clock,
  MapPin,
  Users,
  X,
  SquarePen,
  Trash2,
  Eye,
  EyeOff,
  AlertCircle,
} from "lucide-react";
import {
  KIND_LABELS,
  KIND_BADGES,
  PRIORITY_LABELS,
  PRIORITY_BADGES,
  STATUS_LABELS,
  STATUS_BADGES,
  STATUS_DOT,
  formatDisplayDate,
  formatDisplayTime,
  formatTargetPanelsList,
} from "./eventConstants";

const KIND_ICONS = {
  notice: Megaphone,
  event: CalendarDays,
  holiday: Palmtree,
};

const EventDetailModal = ({ item, onClose, onEdit, onDelete }) => {
  if (!item) return null;

  const Icon = KIND_ICONS[item.kind] || Megaphone;
  const panelLabels = formatTargetPanelsList(item);

  return (
    <div
      className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs z-[100] flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl w-full max-w-lg shadow-[0_24px_60px_-16px_rgba(15,23,42,0.3)] border border-slate-100 animate-in zoom-in-95 duration-200 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-[#f4f8f6] border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold border ${
                KIND_BADGES[item.kind] || KIND_BADGES.event
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {KIND_LABELS[item.kind] || "অনুষ্ঠান"}
            </span>
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border ${
                PRIORITY_BADGES[item.priority] || PRIORITY_BADGES.medium
              }`}
            >
              {item.priority === "high" && <AlertCircle className="w-3 h-3" />}
              {PRIORITY_LABELS[item.priority] || item.priority}
            </span>
            {!item.is_active && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border bg-slate-100 text-slate-500 border-slate-200">
                <EyeOff className="w-3 h-3" />
                লুকানো
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg cursor-pointer"
            aria-label="বন্ধ করুন"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-5">
          <div>
            <h3 className="text-lg sm:text-xl font-extrabold text-slate-900 leading-snug">
              {item.title}
            </h3>
            {item.description ? (
              <p className="mt-2.5 text-sm text-slate-600 leading-relaxed whitespace-pre-line bg-slate-50/80 border border-slate-100 rounded-xl p-3.5">
                {item.description}
              </p>
            ) : (
              <p className="mt-2 text-xs text-slate-400 italic">কোনো অতিরিক্ত বিবরণ দেওয়া হয়নি</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
                <CalendarDays className="w-3.5 h-3.5 text-[#1C7D5A]" />
                তারিখ
              </p>
              <p className="font-extrabold text-slate-800 mt-1">
                {formatDisplayDate(item.date)}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
                <Clock className="w-3.5 h-3.5 text-[#1C7D5A]" />
                সময়
              </p>
              <p className="font-extrabold text-slate-800 mt-1">
                {formatDisplayTime(item.time)}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-[#1C7D5A]" />
                স্থান
              </p>
              <p className="font-bold text-slate-800 mt-1 truncate">
                {item.location || "—"}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 border border-slate-100">
              <p className="text-[11px] font-bold text-slate-400 flex items-center gap-1">
                {item.is_active ? (
                  <Eye className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5 text-slate-400" />
                )}
                অবস্থা
              </p>
              <span
                className={`mt-1 inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${
                  STATUS_BADGES[item.status] || STATUS_BADGES.active
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    STATUS_DOT[item.status] || STATUS_DOT.active
                  }`}
                />
                {STATUS_LABELS[item.status] || item.status}
              </span>
            </div>
          </div>

          <div>
            <p className="text-[11px] font-bold text-slate-400 flex items-center gap-1 mb-2">
              <Users className="w-3.5 h-3.5 text-[#1C7D5A]" />
              প্রদর্শিত প্যানেলসমূহ
            </p>
            <div className="flex flex-wrap gap-1.5">
              {panelLabels.map((lbl, i) => (
                <span
                  key={`${lbl}-${i}`}
                  className="px-2.5 py-1 rounded-full bg-[#e8f5f0] text-[#123628] text-xs font-bold border border-[#1C7D5A]/15"
                >
                  {lbl}
                </span>
              ))}
              {item.raw_attendees && (
                <span className="px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-xs font-semibold">
                  {item.raw_attendees}
                </span>
              )}
            </div>
          </div>

          {/* Actions */}
          <div className="pt-3 flex items-center justify-between gap-2 border-t border-slate-100">
            <button
              type="button"
              onClick={() => onDelete(item)}
              className="h-9 px-3.5 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-[8px] inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              মুছে ফেলুন
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="h-9 px-4 border border-slate-200 text-slate-700 text-xs font-bold rounded-[8px] hover:bg-slate-50 cursor-pointer"
              >
                বন্ধ করুন
              </button>
              <button
                type="button"
                onClick={() => onEdit(item)}
                className="h-9 px-4 bg-[#1C7D5A] hover:bg-[#16674a] text-white text-xs font-bold rounded-[8px] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <SquarePen className="w-3.5 h-3.5" />
                সম্পাদনা
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default EventDetailModal;
