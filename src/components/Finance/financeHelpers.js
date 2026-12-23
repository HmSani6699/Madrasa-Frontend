import { toBnNumber } from "../../utils/admissionHelpers";

export const PAYMENT_MODES = ["Cash", "Bkash", "Nagad", "Bank"];

export const PAYMENT_MODE_LABELS = {
  Cash: "ক্যাশ",
  Bkash: "বিকাশ",
  bKash: "বিকাশ",
  Nagad: "নগদ",
  Bank: "ব্যাংক",
  Rocket: "রকেট",
};

export const MONTHS_BN = [
  { value: 1, en: "January", bn: "জানুয়ারি" },
  { value: 2, en: "February", bn: "ফেব্রুয়ারি" },
  { value: 3, en: "March", bn: "মার্চ" },
  { value: 4, en: "April", bn: "এপ্রিল" },
  { value: 5, en: "May", bn: "মে" },
  { value: 6, en: "June", bn: "জুন" },
  { value: 7, en: "July", bn: "জুলাই" },
  { value: 8, en: "August", bn: "আগস্ট" },
  { value: 9, en: "September", bn: "সেপ্টেম্বর" },
  { value: 10, en: "October", bn: "অক্টোবর" },
  { value: 11, en: "November", bn: "নভেম্বর" },
  { value: 12, en: "December", bn: "ডিসেম্বর" },
];

export const getTodayDate = () => new Date().toISOString().slice(0, 10);

export const formatBdt = (amount) => {
  const n = Number(amount || 0);
  const formatted = n.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
  return `৳ ${toBnNumber(formatted)}`;
};

export const formatBnDate = (dateStr) => {
  if (!dateStr) return "—";
  const clean = String(dateStr).slice(0, 10);
  const parts = clean.split("-");
  if (parts.length !== 3) return toBnNumber(clean);
  return toBnNumber(`${parts[2]}-${parts[1]}-${parts[0]}`);
};

export const getMonthLabelBn = (monthVal) => {
  const n = Number(monthVal);
  const found = MONTHS_BN.find((m) => m.value === n || m.en.toLowerCase() === String(monthVal || "").toLowerCase());
  return found ? found.bn : String(monthVal || "—");
};

export const downloadBlobFile = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

export const CATEGORY_BADGE_MAP = {
  emerald: "bg-emerald-50 text-[#1C7D5A] border-emerald-200/80",
  amber: "bg-amber-50 text-amber-700 border-amber-200/80",
  sky: "bg-sky-50 text-sky-700 border-sky-200/80",
  indigo: "bg-indigo-50 text-indigo-700 border-indigo-200/80",
  purple: "bg-purple-50 text-purple-700 border-purple-200/80",
  orange: "bg-orange-50 text-orange-700 border-orange-200/80",
  teal: "bg-teal-50 text-teal-700 border-teal-200/80",
  rose: "bg-rose-50 text-rose-700 border-rose-200/80",
  slate: "bg-slate-100 text-slate-700 border-slate-200",
};

export const getCategoryBadgeClass = (slug, categories = [], fallback = "emerald") => {
  const found = categories.find((c) => c.slug === slug);
  const color = found?.color || fallback;
  return CATEGORY_BADGE_MAP[color] || CATEGORY_BADGE_MAP[fallback];
};

export const getCategoryDisplayName = (slug, categories = []) => {
  const found = categories.find((c) => c.slug === slug);
  return found ? found.name : slug || "—";
};
