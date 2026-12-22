import { useState, useEffect } from "react";
import XLSX from "xlsx-js-style";
import axiosInstance from "../api/axiosInstance";
import { printHtmlReport } from "./reportExport";

const BN_DIGITS = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];

export const toBnNumber = (value) => {
  if (value === null || value === undefined) return "০";
  return String(value).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
};

/**
 * Extract 1–2 display initials for Bengali/English names.
 */
export const getStudentInitials = (name = "") => {
  const clean = String(name || "").trim();
  if (!clean) return "শ";
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${Array.from(parts[0])[0] || ""}${Array.from(parts[1])[0] || ""}`;
  }
  return Array.from(clean).slice(0, 2).join("");
};

const AVATAR_PALETTES = [
  "bg-[#D99B26] text-white",
  "bg-[#E3AE3D] text-[#3d2b05]",
  "bg-[#C98B20] text-white",
  "bg-[#1C7D5A] text-white",
  "bg-[#EAB33C] text-[#3d2b05]",
];

export const getAvatarTone = (seed = 0) => {
  const num = typeof seed === "number" ? seed : String(seed).split("").reduce((a, c) => a + c.charCodeAt(0), 0);
  return AVATAR_PALETTES[Math.abs(num) % AVATAR_PALETTES.length];
};

/**
 * Compresses an uploaded image file client-side before sending to MySQL.
 * Keeps student avatars & NID cards crisp while cutting payload size 10–30x.
 */
export const compressImageFile = (file, { maxWidth = 420, maxHeight = 420, quality = 0.78 } = {}) =>
  new Promise((resolve, reject) => {
    if (!file) return reject(new Error("কোনো ফাইল নির্বাচন করা হয়নি"));
    if (!/^image\/(jpeg|jpg|png|webp)$/i.test(file.type)) {
      return reject(new Error("শুধুমাত্র JPG, PNG অথবা WEBP ছবি আপলোড করুন"));
    }
    if (file.size > 5 * 1024 * 1024) {
      return reject(new Error("ছবির আকার ৫ এমবির কম হতে হবে"));
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error("ছবি পড়া যায়নি"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("ছবি প্রক্রিয়াকরণ ব্যর্থ হয়েছে"));
      img.onload = () => {
        let { width, height } = img;
        const scale = Math.min(1, maxWidth / width, maxHeight / height);
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL("image/jpeg", quality));
      };
      img.src = reader.result;
    };
    reader.readAsDataURL(file);
  });

/**
 * Trigger direct CSV download from a backend streaming endpoint.
 */
export const downloadBackendCsv = async (endpoint, params = {}, fallbackFilename = "export.csv") => {
  const response = await axiosInstance.get(endpoint, {
    params: { ...params, format: "csv" },
    responseType: "blob",
  });
  const blob = new Blob([response.data], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  const stamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = fallbackFilename.endsWith(".csv") ? fallbackFilename : `${fallbackFilename}-${stamp}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

/**
 * Fetch exact filtered dataset from backend export endpoint and generate styled Excel (.xlsx).
 */
export const downloadBackendExcel = async (endpoint, params = {}, sheetName = "List", filenameBase = "export") => {
  const res = await axiosInstance.get(endpoint, {
    params: { ...params, format: "json" },
  });
  if (!res.data?.success) {
    throw new Error(res.data?.message || "এক্সপোর্ট ডেটা লোড করা যায়নি");
  }
  const { headers = [], rows = [], total = 0 } = res.data.data || {};
  const aoa = [headers, ...rows];
  const ws = XLSX.utils.aoa_to_sheet(aoa);

  // Clean header style matching MadrasaSheba green palette
  headers.forEach((_, colIdx) => {
    const cellRef = XLSX.utils.encode_cell({ r: 0, c: colIdx });
    if (ws[cellRef]) {
      ws[cellRef].s = {
        font: { bold: true, color: { rgb: "FFFFFF" }, sz: 11 },
        fill: { fgColor: { rgb: "1C7D5A" } },
        alignment: { horizontal: "center", vertical: "center" },
      };
    }
  });

  // Auto-size columns reasonably
  ws["!cols"] = headers.map((h, i) => {
    const maxLen = Math.max(
      String(h || "").length,
      ...rows.slice(0, 100).map((r) => String(r[i] ?? "").length)
    );
    return { wch: Math.min(Math.max(maxLen + 4, 12), 34) };
  });

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31));
  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(wb, `${filenameBase}-${stamp}.xlsx`);
  return { total, truncated: Boolean(res.data.data?.truncated) };
};

/**
 * Fetch exact filtered dataset from backend export endpoint and render Bengali print-ready PDF.
 */
export const downloadBackendPdf = async (
  endpoint,
  params = {},
  { title, subtitle = "", madrasa = null, summaryItems: customSummaryItems = null } = {}
) => {
  const res = await axiosInstance.get(endpoint, {
    params: { ...params, format: "json" },
  });
  if (!res.data?.success) {
    throw new Error(res.data?.message || "PDF ডেটা লোড করা যায়নি");
  }
  const { headers = [], rows = [], summary = null, stats = null, total = 0 } = res.data.data || {};
  const summaryItems = [];
  if (Array.isArray(customSummaryItems)) {
    summaryItems.push(...customSummaryItems);
  } else if (summary) {
    summaryItems.push(
      { label: "মোট শিক্ষার্থী", value: toBnNumber(summary.total) },
      { label: "সক্রিয়", value: toBnNumber(summary.active) },
      { label: "ট্রান্সফার", value: toBnNumber(summary.transferred) },
      { label: "আর্কাইভ", value: toBnNumber(summary.archived) }
    );
  } else if (stats) {
    summaryItems.push(
      { label: "মোট আবেদন", value: toBnNumber(stats.total) },
      { label: "অনুমোদিত", value: toBnNumber(stats.approved) },
      { label: "অপেক্ষমাণ", value: toBnNumber(stats.pending) },
      { label: "বাতিল / প্রত্যাখ্যাত", value: toBnNumber((stats.rejected || 0) + (stats.cancelled || 0)) }
    );
  }

  printHtmlReport({
    title: title || "প্রতিবেদন",
    subtitle: subtitle || `মোট রেকর্ড: ${toBnNumber(total)} টি`,
    madrasaName: madrasa?.name,
    madrasaAddress: madrasa?.address,
    madrasaPhone: madrasa?.phone,
    logo: madrasa?.logo,
    summaryItems,
    columns: headers.map((label, idx) => ({
      label,
      align: idx === 0 ? "center" : "left",
    })),
    rows,
    orientation: "landscape",
  });

  return { total, truncated: Boolean(res.data.data?.truncated) };
};

export const ACADEMIC_YEAR_OPTIONS = [
  { value: "2026", label: "২০২৬" },
  { value: "2025-2026", label: "২০২৫-২০২৬" },
  { value: "2026-2027", label: "২০২৬-২০২৭" },
  { value: "2025", label: "২০২৫" },
  { value: "2027", label: "২০২৭" },
];

export const STUDENT_STATUS_META = {
  Active: {
    label: "সক্রিয়",
    badgeClass: "bg-[#e7f8ef] text-[#15803d] border border-[#bbf7d0]",
  },
  Transferred: {
    label: "ট্রান্সফার",
    badgeClass: "bg-[#fff6e5] text-[#b45309] border border-[#fde68a]",
  },
  Archived: {
    label: "আর্কাইভ",
    badgeClass: "bg-[#fef3c7]/60 text-[#92400e] border border-[#fcd34d]",
  },
  Inactive: {
    label: "আর্কাইভ",
    badgeClass: "bg-slate-100 text-slate-600 border border-slate-200",
  },
  Passed: {
    label: "উত্তীর্ণ",
    badgeClass: "bg-blue-50 text-blue-700 border border-blue-200",
  },
  Suspended: {
    label: "স্থগিত",
    badgeClass: "bg-rose-50 text-rose-700 border border-rose-200",
  },
};

export const ONLINE_STATUS_META = {
  pending: {
    label: "অপেক্ষমাণ",
    badgeClass: "bg-[#fff6e5] text-[#b45309] border border-[#fde68a]",
  },
  approved: {
    label: "অনুমোদিত",
    badgeClass: "bg-[#e7f8ef] text-[#15803d] border border-[#bbf7d0]",
  },
  rejected: {
    label: "প্রত্যাখ্যাত",
    badgeClass: "bg-rose-50 text-rose-700 border border-rose-200",
  },
  cancelled: {
    label: "বাতিল",
    badgeClass: "bg-slate-100 text-slate-600 border border-slate-200",
  },
};

export function useDebouncedValue(value, delay = 350) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(timer);
  }, [value, delay]);
  return debounced;
}
