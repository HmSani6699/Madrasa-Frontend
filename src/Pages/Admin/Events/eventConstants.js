import { toBnNumber } from "../../../utils/admissionHelpers";

export const PANEL_OPTIONS = [
  { id: "all", label: "সকল প্যানেল" },
  { id: "teacher", label: "শিক্ষক" },
  { id: "student", label: "শিক্ষার্থী" },
  { id: "guardian", label: "অভিভাবক" },
  { id: "talimat", label: "তালিমাত" },
  { id: "accountant", label: "হিসাবরক্ষক" },
  { id: "staff", label: "স্টাফ" },
];

export const PANEL_LABEL_MAP = Object.fromEntries(
  PANEL_OPTIONS.map((p) => [p.id, p.label])
);

export const ENGLISH_PANEL_LABEL_MAP = {
  all: "All Panels",
  admin: "Admin",
  mohtamim: "Mohtamim",
  teacher: "Teachers",
  student: "Students",
  guardian: "Guardians",
  talimat: "Talimat",
  accountant: "Accountant",
  staff: "Staff",
};

export const KIND_OPTIONS = [
  { id: "notice", label: "নোটিশ", desc: "বিজ্ঞপ্তি বা নির্দেশনা" },
  { id: "event", label: "অনুষ্ঠান", desc: "সভা, পরীক্ষা বা আয়োজন" },
  { id: "holiday", label: "ছুটি", desc: "মাদ্রাসা বন্ধের ঘোষণা" },
];

export const KIND_LABELS = {
  notice: "নোটিশ",
  event: "অনুষ্ঠান",
  holiday: "ছুটি",
};

export const KIND_BADGES = {
  notice: "bg-amber-50 text-amber-700 border-amber-200/80",
  event: "bg-[#e8f5f0] text-[#1C7D5A] border-[#1C7D5A]/20",
  holiday: "bg-blue-50 text-blue-700 border-blue-200/80",
};

export const PRIORITY_OPTIONS = [
  { id: "high", label: "জরুরি" },
  { id: "medium", label: "মাঝারি" },
  { id: "low", label: "সাধারণ" },
];

export const PRIORITY_LABELS = {
  high: "জরুরি",
  medium: "মাঝারি",
  low: "সাধারণ",
};

export const PRIORITY_BADGES = {
  high: "bg-rose-50 text-rose-700 border-rose-200/80",
  medium: "bg-amber-50 text-amber-700 border-amber-200/80",
  low: "bg-slate-100 text-slate-600 border-slate-200/80",
};

export const STATUS_OPTIONS = [
  { id: "active", label: "সক্রিয়" },
  { id: "planned", label: "পরিকল্পিত" },
  { id: "completed", label: "সম্পন্ন" },
];

export const STATUS_LABELS = {
  active: "সক্রিয়",
  planned: "পরিকল্পিত",
  completed: "সম্পন্ন",
};

export const STATUS_BADGES = {
  active: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
  planned: "bg-blue-50 text-blue-700 border-blue-200/80",
  completed: "bg-slate-100 text-slate-600 border-slate-200/80",
};

export const STATUS_DOT = {
  active: "bg-emerald-500",
  planned: "bg-blue-500",
  completed: "bg-slate-400",
};

export const SORT_OPTIONS = [
  { id: "date_desc", label: "তারিখ (নতুন আগে)" },
  { id: "date_asc", label: "তারিখ (পুরনো আগে)" },
  { id: "priority", label: "অগ্রাধিকার অনুযায়ী" },
  { id: "newest", label: "সর্বশেষ তৈরি আগে" },
];

export const getTodayDate = () => {
  const now = new Date();
  const bd = new Date(now.getTime() + (now.getTimezoneOffset() + 360) * 60000);
  const y = bd.getFullYear();
  const m = String(bd.getMonth() + 1).padStart(2, "0");
  const d = String(bd.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

export const createEmptyForm = (kind = "notice") => ({
  kind,
  title: "",
  description: "",
  date: getTodayDate(),
  time: "",
  location: "",
  attendees: "",
  target_panels: ["all"],
  status: kind === "event" ? "planned" : "active",
  priority: "medium",
  is_active: true,
});

export const isAutoAttendeesValue = (attendees, targetPanels) => {
  if (!attendees || !String(attendees).trim()) return true;
  const panels =
    Array.isArray(targetPanels) && targetPanels.length > 0 ? targetPanels : ["all"];
  const mappedEn = panels.includes("all")
    ? "All Panels"
    : panels.map((p) => ENGLISH_PANEL_LABEL_MAP[p] || p).join(", ");
  return attendees === "All Panels" || attendees === mappedEn;
};

export const formatTargetPanelsList = (event) => {
  const panels =
    Array.isArray(event?.target_panels) && event.target_panels.length > 0
      ? event.target_panels
      : ["all"];
  return panels.map((p) => PANEL_LABEL_MAP[p] || ENGLISH_PANEL_LABEL_MAP[p] || p);
};

export const formatDisplayDate = (dateStr) => {
  if (!dateStr) return "—";
  const raw = String(dateStr).trim();
  const parsed = new Date(raw.includes("T") ? raw : `${raw}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return toBnNumber(raw);
  return parsed.toLocaleDateString("bn-BD", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const getBnTimePeriod = (hours24) => {
  if (hours24 >= 5 && hours24 < 12) return "সকাল";
  if (hours24 >= 12 && hours24 < 16) return "দুপুর";
  if (hours24 >= 16 && hours24 < 18) return "বিকাল";
  if (hours24 >= 18 && hours24 < 20) return "সন্ধ্যা";
  return "রাত";
};

export const formatDisplayTime = (timeStr) => {
  if (!timeStr) return "—";
  const str = String(timeStr).trim();
  const amPmMatch = str.match(/^(\d{1,2}):(\d{2})\s*(am|pm)$/i);
  if (amPmMatch) {
    let hours = Number(amPmMatch[1]);
    const minutes = Number(amPmMatch[2]);
    const mer = amPmMatch[3].toLowerCase();
    if (mer === "pm" && hours < 12) hours += 12;
    if (mer === "am" && hours === 12) hours = 0;
    const displayHour = hours % 12 || 12;
    return `${getBnTimePeriod(hours)} ${toBnNumber(String(displayHour).padStart(2, "0"))}:${toBnNumber(String(minutes).padStart(2, "0"))}`;
  }
  const [hoursStr, minutesStr] = str.split(":");
  const hours = Number(hoursStr);
  const minutes = Number(minutesStr);
  if (Number.isNaN(hours) || Number.isNaN(minutes)) return toBnNumber(str);
  const displayHour = hours % 12 || 12;
  return `${getBnTimePeriod(hours)} ${toBnNumber(String(displayHour).padStart(2, "0"))}:${toBnNumber(String(minutes).padStart(2, "0"))}`;
};
