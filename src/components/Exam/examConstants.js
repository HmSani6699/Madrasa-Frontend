import { toBnNumber } from "../../utils/admissionHelpers";

export const EXAM_STATUS_META = {
  upcoming: {
    label: "আসন্ন",
    badge: "bg-blue-50 text-blue-700 border border-blue-200/70",
    dot: "bg-blue-500",
  },
  ongoing: {
    label: "চলমান",
    badge: "bg-amber-50 text-amber-700 border border-amber-200/70",
    dot: "bg-amber-500",
  },
  completed: {
    label: "সম্পন্ন",
    badge: "bg-slate-100 text-slate-700 border border-slate-200",
    dot: "bg-slate-500",
  },
  published: {
    label: "প্রকাশিত",
    badge: "bg-emerald-50 text-emerald-700 border border-emerald-200/70",
    dot: "bg-emerald-500",
  },
};

export const RESULT_STATUS_META = {
  passed: {
    label: "উত্তীর্ণ",
    badge: "bg-emerald-50 text-emerald-700 border border-emerald-200/70",
    dot: "bg-emerald-500",
  },
  failed: {
    label: "অকৃতকার্য",
    badge: "bg-rose-50 text-rose-700 border border-rose-200/70",
    dot: "bg-rose-500",
  },
  pending: {
    label: "অপেক্ষমাণ",
    badge: "bg-slate-100 text-slate-600 border border-slate-200",
    dot: "bg-slate-400",
  },
};

export const formatDateBn = (dateStr) => {
  if (!dateStr) return "—";
  const [y, m, d] = String(dateStr).slice(0, 10).split("-").map(Number);
  if (!y || !m || !d) return String(dateStr);
  return new Date(y, m - 1, d).toLocaleDateString("bn-BD", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
};

export const formatTime12 = (timeStr) => {
  if (!timeStr) return "—";
  const parts = String(timeStr).split(":");
  const h = Number(parts[0]);
  const m = Number(parts[1] || 0);
  if (!Number.isFinite(h)) return String(timeStr);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${toBnNumber(String(h12).padStart(2, "0"))}:${toBnNumber(String(m).padStart(2, "0"))} ${suffix}`;
};

export const getGradeBadgeTone = (point) => {
  const gp = Number(point);
  if (!Number.isFinite(gp)) return "bg-slate-100 text-slate-600 border-slate-200";
  if (gp >= 5) return "bg-emerald-50 text-emerald-700 border-emerald-200";
  if (gp >= 4) return "bg-teal-50 text-teal-700 border-teal-200";
  if (gp >= 3) return "bg-blue-50 text-blue-700 border-blue-200";
  if (gp >= 2) return "bg-amber-50 text-amber-700 border-amber-200";
  if (gp >= 1) return "bg-orange-50 text-orange-700 border-orange-200";
  return "bg-rose-50 text-rose-700 border-rose-200";
};

export const previewGradeFromScale = (grades = [], obtained, total, { isAbsent = false, passMarks = null } = {}) => {
  if (isAbsent) return { label: "AB", point: 0 };
  if (obtained === "" || obtained === null || obtained === undefined) return null;
  const num = Number(obtained);
  const tot = Number(total);
  if (!Number.isFinite(num) || !Number.isFinite(tot) || tot <= 0) return null;
  if (passMarks !== null && Number(passMarks) > 0 && num < Number(passMarks)) {
    const f = grades.find((g) => Number(g.grade_point) === 0);
    return { label: f ? f.name : "F", point: 0 };
  }
  const pct = (num / tot) * 100;
  const hit = grades.find((g) => pct >= Number(g.min_marks) && pct <= Number(g.max_marks) + 0.01);
  return hit ? { label: hit.name, point: Number(hit.grade_point) } : { label: "F", point: 0 };
};

export const CURRENT_YEAR = String(new Date().getFullYear());
