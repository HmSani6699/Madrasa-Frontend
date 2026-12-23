import {
  CalendarDays,
  Megaphone,
  Palmtree,
  X,
  Loader2,
  Eye,
  EyeOff,
} from "lucide-react";
import {
  KIND_OPTIONS,
  PANEL_OPTIONS,
  PRIORITY_OPTIONS,
  STATUS_OPTIONS,
} from "./eventConstants";

const KIND_ICONS = {
  notice: Megaphone,
  event: CalendarDays,
  holiday: Palmtree,
};

const EventFormModal = ({
  open,
  mode = "add",
  formData,
  setFormData,
  saving = false,
  onClose,
  onSubmit,
}) => {
  if (!open) return null;

  const ActiveIcon = KIND_ICONS[formData.kind] || Megaphone;

  const toggleTargetPanel = (panelId) => {
    setFormData((prev) => {
      if (panelId === "all") {
        return { ...prev, target_panels: ["all"] };
      }
      const withoutAll = (prev.target_panels || []).filter((p) => p !== "all");
      const exists = withoutAll.includes(panelId);
      const next = exists
        ? withoutAll.filter((p) => p !== panelId)
        : [...withoutAll, panelId];
      return {
        ...prev,
        target_panels: next.length > 0 ? next : ["all"],
      };
    });
  };

  const titleLabel =
    formData.kind === "notice"
      ? "নোটিশের শিরোনাম *"
      : formData.kind === "holiday"
      ? "ছুটির শিরোনাম *"
      : "অনুষ্ঠানের শিরোনাম *";

  const titlePlaceholder =
    formData.kind === "notice"
      ? "যেমন: পরীক্ষার ফরম পূরণ সংক্রান্ত বিজ্ঞপ্তি"
      : formData.kind === "holiday"
      ? "যেমন: পবিত্র ঈদুল ফিতরের ছুটি"
      : "যেমন: বার্ষিক ক্রীড়া ও সাংস্কৃতিক অনুষ্ঠান";

  const modalTitle =
    mode === "add"
      ? formData.kind === "notice"
        ? "নতুন নোটিশ প্রকাশ করুন"
        : formData.kind === "holiday"
        ? "নতুন ছুটির ঘোষণা দিন"
        : "নতুন অনুষ্ঠান যোগ করুন"
      : formData.kind === "notice"
      ? "নোটিশ সম্পাদনা করুন"
      : formData.kind === "holiday"
      ? "ছুটির ঘোষণা সম্পাদনা করুন"
      : "অনুষ্ঠান সম্পাদনা করুন";

  return (
    <div
      className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs z-[100] flex items-center justify-center p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget && !saving) onClose();
      }}
    >
      <div className="bg-white rounded-2xl w-full max-w-xl shadow-[0_24px_60px_-16px_rgba(15,23,42,0.3)] border border-slate-100 animate-in zoom-in-95 duration-200 overflow-hidden max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-[#f4f8f6] border-b border-slate-100 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#1C7D5A] text-white rounded-xl flex items-center justify-center shadow-xs">
              <ActiveIcon className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-extrabold text-[#123628] leading-tight">
                {modalTitle}
              </h2>
              <p className="text-xs font-medium text-slate-500">
                সংরক্ষণ করলে নির্বাচিত সকল প্যানেলে সাথে সাথে প্রদর্শিত হবে
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-lg transition-colors cursor-pointer disabled:opacity-50"
            aria-label="বন্ধ করুন"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={onSubmit} className="p-5 sm:p-6 space-y-4 overflow-y-auto">
          {/* Kind Switcher */}
          <div>
            <label className="text-xs font-extrabold text-slate-700 mb-2 block">
              ধরন নির্বাচন করুন *
            </label>
            <div className="grid grid-cols-3 gap-2">
              {KIND_OPTIONS.map((item) => {
                const Icon = KIND_ICONS[item.id];
                const active = formData.kind === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      setFormData((prev) => ({
                        ...prev,
                        kind: item.id,
                        status:
                          mode === "add"
                            ? item.id === "event"
                              ? "planned"
                              : "active"
                            : prev.status,
                      }))
                    }
                    className={`px-3 py-2.5 rounded-[8px] border text-left flex items-center gap-2 transition-all cursor-pointer ${
                      active
                        ? "border-[#1C7D5A] bg-[#e8f5f0] text-[#123628] shadow-xs"
                        : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-white hover:border-[#1C7D5A]/30"
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? "text-[#1C7D5A]" : "text-slate-400"
                      }`}
                    />
                    <span className="text-xs sm:text-sm font-extrabold truncate">
                      {item.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Title */}
          <div>
            <label className="text-xs font-extrabold text-slate-700 mb-1.5 block">
              {titleLabel}
            </label>
            <input
              type="text"
              required
              maxLength={200}
              value={formData.title}
              onChange={(e) => setFormData({ ...formData, title: e.target.value })}
              placeholder={titlePlaceholder}
              className="w-full h-10 px-3.5 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-medium text-slate-900 outline-none focus:border-[#1C7D5A] focus:bg-white transition-all"
            />
          </div>

          {/* Description */}
          <div>
            <label className="text-xs font-extrabold text-slate-700 mb-1.5 block">
              বিস্তারিত বিবরণ
            </label>
            <textarea
              rows={3}
              maxLength={4000}
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              placeholder="প্রয়োজনীয় নির্দেশনা, সময়সূচি বা বিস্তারিত তথ্য এখানে লিখুন..."
              className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-medium text-slate-900 outline-none focus:border-[#1C7D5A] focus:bg-white transition-all resize-y"
            />
          </div>

          {/* Date & Time */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="text-xs font-extrabold text-slate-700 mb-1.5 block">
                তারিখ *
              </label>
              <input
                type="date"
                required
                value={formData.date}
                onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                className="w-full h-10 px-3.5 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-medium text-slate-900 outline-none focus:border-[#1C7D5A] focus:bg-white transition-all"
              />
            </div>
            <div>
              <label className="text-xs font-extrabold text-slate-700 mb-1.5 block">
                সময় (ঐচ্ছিক)
              </label>
              <input
                type="time"
                value={formData.time}
                onChange={(e) => setFormData({ ...formData, time: e.target.value })}
                className="w-full h-10 px-3.5 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-medium text-slate-900 outline-none focus:border-[#1C7D5A] focus:bg-white transition-all"
              />
            </div>
          </div>

          {/* Location & Custom Audience */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="text-xs font-extrabold text-slate-700 mb-1.5 block">
                স্থান {formData.kind === "event" ? "*" : "(ঐচ্ছিক)"}
              </label>
              <input
                type="text"
                required={formData.kind === "event"}
                maxLength={200}
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                placeholder={
                  formData.kind === "event"
                    ? "যেমন: মাদ্রাসা মিলনায়তন"
                    : "যেমন: মাদ্রাসা নোটিশ বোর্ড"
                }
                className="w-full h-10 px-3.5 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-medium text-slate-900 outline-none focus:border-[#1C7D5A] focus:bg-white transition-all"
              />
            </div>
            <div>
              <label className="text-xs font-extrabold text-slate-700 mb-1.5 block">
                বিশেষ দর্শক/নোট (ঐচ্ছিক)
              </label>
              <input
                type="text"
                maxLength={200}
                value={formData.attendees}
                onChange={(e) => setFormData({ ...formData, attendees: e.target.value })}
                placeholder="যেমন: হিফজ ও কিতাব বিভাগ"
                className="w-full h-10 px-3.5 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-medium text-slate-900 outline-none focus:border-[#1C7D5A] focus:bg-white transition-all"
              />
            </div>
          </div>

          {/* Target Panels */}
          <div>
            <label className="text-xs font-extrabold text-slate-700 mb-2 block">
              কোন প্যানেলে দেখানো হবে
            </label>
            <div className="flex flex-wrap gap-2">
              {PANEL_OPTIONS.map((panel) => {
                const selected = (formData.target_panels || []).includes(panel.id);
                return (
                  <button
                    key={panel.id}
                    type="button"
                    onClick={() => toggleTargetPanel(panel.id)}
                    className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                      selected
                        ? "bg-[#1C7D5A] text-white border-[#1C7D5A] shadow-xs"
                        : "bg-slate-50 text-slate-600 border-slate-200 hover:border-[#1C7D5A]/45 hover:bg-white"
                    }`}
                  >
                    {panel.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Priority & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="text-xs font-extrabold text-slate-700 mb-1.5 block">
                অগ্রাধিকার
              </label>
              <select
                value={formData.priority}
                onChange={(e) => setFormData({ ...formData, priority: e.target.value })}
                className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
              >
                {PRIORITY_OPTIONS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-xs font-extrabold text-slate-700 mb-1.5 block">
                অবস্থা
              </label>
              <select
                value={formData.status}
                onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                className="w-full h-10 px-3 bg-slate-50 border border-slate-200 rounded-[8px] text-sm font-semibold text-slate-800 outline-none focus:border-[#1C7D5A] focus:bg-white cursor-pointer"
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Visibility Switch */}
          <button
            type="button"
            onClick={() =>
              setFormData((prev) => ({ ...prev, is_active: !prev.is_active }))
            }
            className={`w-full px-3.5 py-2.5 rounded-[8px] border flex items-center justify-between transition-all cursor-pointer ${
              formData.is_active
                ? "bg-[#e8f5f0]/70 border-[#1C7D5A]/30 text-[#123628]"
                : "bg-slate-50 border-slate-200 text-slate-500"
            }`}
          >
            <span className="inline-flex items-center gap-2 text-xs font-bold">
              {formData.is_active ? (
                <Eye className="w-4 h-4 text-[#1C7D5A]" />
              ) : (
                <EyeOff className="w-4 h-4 text-slate-400" />
              )}
              {formData.is_active
                ? "সকল নির্বাচিত প্যানেলে দৃশ্যমান থাকবে"
                : "এখন প্যানেলগুলোতে লুকানো (ড্রাফট) থাকবে"}
            </span>
            <span
              className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
                formData.is_active ? "bg-[#1C7D5A] justify-end" : "bg-slate-300 justify-start"
              }`}
            >
              <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
            </span>
          </button>

          {/* Actions */}
          <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-slate-100">
            <button
              type="button"
              disabled={saving}
              onClick={onClose}
              className="h-10 px-4 text-sm font-bold text-slate-600 hover:bg-slate-100 rounded-[8px] transition-colors cursor-pointer disabled:opacity-50"
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-10 px-5 bg-[#1C7D5A] hover:bg-[#16674a] text-white text-sm font-extrabold rounded-[8px] transition-colors cursor-pointer inline-flex items-center gap-2 shadow-xs disabled:opacity-60"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              {mode === "add" ? "প্রকাশ করুন" : "সংরক্ষণ করুন"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EventFormModal;
