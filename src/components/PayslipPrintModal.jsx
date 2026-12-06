import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Printer,
  X,
  Download,
  Loader2,
  Building2,
  Calendar,
  CreditCard,
  Award,
  CheckCircle2,
  Clock,
  AlertCircle,
  FileText,
  Phone,
  MapPin,
} from "lucide-react";
import { toPng } from "html-to-image";
import jsPDF from "jspdf";
import { toast } from "react-hot-toast";
import { useAuth } from "../context/AuthContext";
import { usePortalSettings } from "../context/PortalSettingsContext";
import { QrMatrixSvg, BarcodeSvg } from "./PrintStudio/QrMatrixSvg";

const MONTHS_BILINGUAL = [
  "জানুয়ারি (January)",
  "ফেব্রুয়ারি (February)",
  "মার্চ (March)",
  "এপ্রিল (April)",
  "মে (May)",
  "জুন (June)",
  "জুলাই (July)",
  "আগস্ট (August)",
  "সেপ্টেম্বর (September)",
  "অক্টোবর (October)",
  "নভেম্বর (November)",
  "ডিসেম্বর (December)",
];

const numberToWordsBDT = (amount) => {
  const num = Math.round(Number(amount) || 0);
  if (num === 0) return "Zero Taka Only";

  const ones = [
    "", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine",
    "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen",
    "Seventeen", "Eighteen", "Nineteen",
  ];
  const tens = [
    "", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety",
  ];

  const twoDigits = (n) => {
    if (n === 0) return "";
    if (n < 20) return ones[n];
    return `${tens[Math.floor(n / 10)]}${n % 10 ? ` ${ones[n % 10]}` : ""}`;
  };

  const threeDigits = (n) => {
    if (n === 0) return "";
    const h = Math.floor(n / 100);
    const rem = n % 100;
    return `${h ? `${ones[h]} Hundred${rem ? " " : ""}` : ""}${twoDigits(rem)}`;
  };

  let n = num;
  const parts = [];

  const crore = Math.floor(n / 10000000);
  if (crore) {
    parts.push(`${threeDigits(crore)} Crore`);
    n %= 10000000;
  }
  const lakh = Math.floor(n / 100000);
  if (lakh) {
    parts.push(`${twoDigits(lakh)} Lakh`);
    n %= 100000;
  }
  const thousand = Math.floor(n / 1000);
  if (thousand) {
    parts.push(`${twoDigits(thousand)} Thousand`);
    n %= 1000;
  }
  if (n > 0) {
    parts.push(threeDigits(n));
  }

  return `${parts.join(" ").trim()} Taka Only`;
};

const formatCurrency = (amt) => {
  const value = Number(amt || 0);
  return `৳ ${value.toLocaleString("en-US", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  })}`;
};

const formatDate = (dateVal) => {
  if (!dateVal) return "—";
  const d = new Date(dateVal);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const PayslipPrintModal = ({ data, onClose }) => {
  const { currentMadrasa } = useAuth();
  const { settings } = usePortalSettings();
  const slipRef = useRef(null);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [failedBannerSrc, setFailedBannerSrc] = useState(null);
  const [failedLogoSrc, setFailedLogoSrc] = useState(null);

  useEffect(() => {
    if (!data) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [data, onClose]);

  const resolvedBranding = useMemo(() => {
    const madrasa = data?.madrasa || currentMadrasa || settings?.madrasa || {};
    const branding = settings?.branding || {};
    const contact = settings?.contact || {};
    const profile = settings?.profile || {};

    const rawLogo = branding.logo || madrasa?.logo || "";
    const logoSrc =
      rawLogo && rawLogo !== "/portal/school.png" && failedLogoSrc !== rawLogo
        ? rawLogo
        : "";
    const headerBanner = branding.headerBanner || madrasa?.headerBanner || "";
    const showBanner = Boolean(headerBanner && failedBannerSrc !== headerBanner);

    return {
      name:
        madrasa?.name ||
        branding.name ||
        profile.institutionName ||
        "মাদ্রাসাতুল মদিনা (Madrasatul Madina)",
      englishName: branding.englishName || madrasa?.englishName || "",
      arabicName: branding.arabicName || madrasa?.arabicName || "",
      address:
        madrasa?.address ||
        branding.englishLocation ||
        contact.address ||
        profile.address ||
        "ঢাকা, বাংলাদেশ",
      phone: madrasa?.phone || contact.phone || profile.phone || "",
      email: madrasa?.email || contact.email || profile.email || "",
      logoSrc,
      headerBanner,
      showBanner,
      adminSignature:
        data?.adminSignature ||
        profile.adminSignature ||
        currentMadrasa?.adminSignature ||
        madrasa?.adminSignature ||
        "",
    };
  }, [data, currentMadrasa, settings, failedBannerSrc, failedLogoSrc]);

  if (!data) return null;

  const { payroll = {}, staff = {}, transactions = [], accountantSignature = "" } = data;

  const monthIdx = Math.max(0, Math.min(11, (Number(payroll?.month) || 1) - 1));
  const monthLabel = MONTHS_BILINGUAL[monthIdx];

  const voucherNo =
    payroll?.voucher_no ||
    `PAY-${String(payroll?._id || payroll?.id || "000000")
      .slice(-6)
      .toUpperCase()}`;

  const basicSalary = parseFloat(payroll?.basic_salary || 0);
  const houseRent = parseFloat(payroll?.house_rent || 0);
  const medical = parseFloat(payroll?.medical_allowance || 0);
  const transport = parseFloat(payroll?.transport_allowance || 0);
  const otherAllowance = parseFloat(payroll?.other_allowance || 0);
  const bonus = parseFloat(payroll?.bonus || 0);

  const absentDeduction = parseFloat(payroll?.absent_deduction || 0);
  const advanceDeduction = parseFloat(payroll?.advance_deduction || 0);
  const otherDeduction = parseFloat(payroll?.other_deduction || 0);
  const totalDeduction = absentDeduction + advanceDeduction + otherDeduction;

  const totalEarnings =
    basicSalary + houseRent + medical + transport + otherAllowance + bonus;
  const netPayable = parseFloat(payroll?.net_payable ?? Math.max(0, totalEarnings - totalDeduction));
  const paidAmount = parseFloat(payroll?.paid_amount || 0);
  const remainingDue = parseFloat(
    payroll?.remaining_due ?? Math.max(0, netPayable - paidAmount)
  );

  const statusKey = String(payroll?.status || "unpaid").toLowerCase();
  const statusMeta =
    statusKey === "paid"
      ? {
          label: "পরিশোধিত (PAID)",
          pillClass: "bg-emerald-50 text-emerald-700 border-emerald-200",
          stampClass: "text-emerald-700 border-emerald-500/40 bg-emerald-50/70",
          Icon: CheckCircle2,
        }
      : statusKey === "partial"
      ? {
          label: "আংশিক পরিশোধ (PARTIAL)",
          pillClass: "bg-amber-50 text-amber-700 border-amber-200",
          stampClass: "text-amber-700 border-amber-500/40 bg-amber-50/70",
          Icon: Clock,
        }
      : {
          label: "বকেয়া (UNPAID)",
          pillClass: "bg-rose-50 text-rose-700 border-rose-200",
          stampClass: "text-rose-700 border-rose-500/40 bg-rose-50/70",
          Icon: AlertCircle,
        };

  const paymentMethod =
    payroll?.payment_method ||
    transactions?.[0]?.payment_method ||
    (paidAmount > 0 ? "Cash" : "—");

  const paymentDateVal =
    payroll?.last_payment_date ||
    payroll?.payment_date ||
    transactions?.[0]?.created_at ||
    null;

  const issueDateVal = payroll?.created_at || Date.now();
  const qrPayload = `PAYSLIP|${voucherNo}|${staff?.employeeID || "STAFF"}|${
    payroll?.month || ""
  }-${payroll?.year || ""}|${netPayable}`;

  const earningRows = [
    { label: "মূল বেতন (Basic Salary)", amount: basicSalary, strong: true },
    { label: "বাড়ি ভাড়া ভাতা (House Rent)", amount: houseRent },
    { label: "চিকিৎসা ভাতা (Medical Allowance)", amount: medical },
    { label: "যাতায়াত ভাতা (Transport Allowance)", amount: transport },
    ...(otherAllowance > 0
      ? [{ label: "অন্যান্য ভাতা (Other Allowance)", amount: otherAllowance }]
      : []),
    ...(bonus > 0
      ? [
          {
            label: "উৎসব / বিশেষ বোনাস (Bonus)",
            amount: bonus,
            highlight: true,
            prefix: "+",
          },
        ]
      : []),
  ];

  const deductionRows = [
    { label: "অনুপস্থিতি কর্তন (Absent Deduction)", amount: absentDeduction },
    { label: "অগ্রিম বেতন সমন্বয় (Advance Recovery)", amount: advanceDeduction },
    { label: "অন্যান্য কর্তন (Other Deductions)", amount: otherDeduction },
  ];

  const handlePrint = () => {
    const printNode = slipRef.current;
    if (!printNode) return;

    const iframe = document.createElement("iframe");
    iframe.style.position = "fixed";
    iframe.style.right = "0";
    iframe.style.bottom = "0";
    iframe.style.width = "0";
    iframe.style.height = "0";
    iframe.style.border = "0";
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow.document;
    const styles = Array.from(
      document.querySelectorAll('style, link[rel="stylesheet"]')
    )
      .map((el) => el.outerHTML)
      .join("\n");

    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8" />
          <title>Payslip - ${voucherNo} - ${staff?.name || "Staff"}</title>
          ${styles}
          <style>
            @page {
              size: A4 portrait;
              margin: 10mm;
            }
            html, body {
              margin: 0 !important;
              padding: 0 !important;
              background: #ffffff !important;
              color: #0f172a !important;
              -webkit-print-color-adjust: exact !important;
              print-color-adjust: exact !important;
            }
            .payslip-print-root {
              width: 100% !important;
              max-width: none !important;
              box-shadow: none !important;
              border: 1px solid #cbd5e1 !important;
              border-radius: 10px !important;
              margin: 0 auto !important;
              page-break-inside: avoid;
            }
            .payslip-ledger-grid {
              display: grid !important;
              grid-template-columns: 1fr 1fr !important;
              gap: 16px !important;
            }
            .payslip-staff-grid {
              display: grid !important;
              grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
            }
            .payslip-meta-grid {
              display: grid !important;
              grid-template-columns: repeat(4, minmax(0, 1fr)) !important;
            }
            .payslip-settlement-grid {
              display: grid !important;
              grid-template-columns: repeat(3, minmax(0, 1fr)) !important;
            }
          </style>
        </head>
        <body>
          <div class="payslip-print-root">
            ${printNode.innerHTML}
          </div>
        </body>
      </html>
    `);
    doc.close();

    let printed = false;
    const triggerPrint = () => {
      if (printed) return;
      printed = true;
      try {
        iframe.contentWindow.focus();
        iframe.contentWindow.print();
      } finally {
        setTimeout(() => {
          if (iframe.parentNode) {
            iframe.parentNode.removeChild(iframe);
          }
        }, 1200);
      }
    };

    const imgs = Array.from(doc.images || []);
    if (imgs.length === 0) {
      setTimeout(triggerPrint, 350);
      return;
    }

    let settled = 0;
    const onSettled = () => {
      settled += 1;
      if (settled >= imgs.length) {
        setTimeout(triggerPrint, 180);
      }
    };
    imgs.forEach((img) => {
      if (img.complete) onSettled();
      else {
        img.addEventListener("load", onSettled, { once: true });
        img.addEventListener("error", onSettled, { once: true });
      }
    });
    setTimeout(triggerPrint, 1500);
  };

  const handleDownloadPdf = async () => {
    const node = slipRef.current;
    if (!node || exportingPdf) return;

    setExportingPdf(true);
    try {
      const dataUrl = await toPng(node, {
        pixelRatio: 2.2,
        backgroundColor: "#ffffff",
        cacheBust: true,
      });

      const pdf = new jsPDF("p", "mm", "a4");
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const margin = 10;
      const maxWidth = pageWidth - margin * 2;
      const maxHeight = pageHeight - margin * 2;

      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = dataUrl;
      });

      const ratio = Math.min(maxWidth / img.width, maxHeight / img.height);
      const renderWidth = img.width * ratio;
      const renderHeight = img.height * ratio;
      const xOffset = (pageWidth - renderWidth) / 2;

      pdf.addImage(dataUrl, "PNG", xOffset, margin, renderWidth, renderHeight, undefined, "FAST");

      const safeStaff = (staff?.employeeID || staff?.name || "staff")
        .toString()
        .replace(/[^a-zA-Z0-9_-]/g, "_");
      pdf.save(`Payslip_${safeStaff}_${payroll?.month || ""}_${payroll?.year || ""}.pdf`);
      toast.success("পে-স্লিপ PDF ডাউনলোড সম্পন্ন হয়েছে");
    } catch (err) {
      console.error("Payslip PDF export failed:", err);
      toast.error("PDF তৈরি করতে সমস্যা হয়েছে, অনুগ্রহ করে প্রিন্ট অপশন ব্যবহার করুন");
    } finally {
      setExportingPdf(false);
    }
  };

  const StatusIcon = statusMeta.Icon;

  return (
    <div
      className="fixed inset-0 z-[150] bg-slate-950/65 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl w-full max-w-4xl shadow-2xl border border-slate-200/80 overflow-hidden flex flex-col my-auto max-h-[94vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Control Header */}
        <div className="px-4 sm:px-6 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3 bg-white/95 backdrop-blur-md sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#1C7D5A] to-[#123628] text-white flex items-center justify-center shadow-sm shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h3 className="text-sm sm:text-base font-extrabold text-slate-900">
                  বেতন স্লিপ প্রিভিউ (Official Salary Payslip)
                </h3>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusMeta.pillClass}`}
                >
                  <StatusIcon className="w-3 h-3" />
                  {statusMeta.label}
                </span>
              </div>
              <p className="text-[11px] font-semibold text-slate-500 mt-0.5">
                {voucherNo} • {staff?.name || "কর্মী"} • {monthLabel}, {payroll?.year}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={exportingPdf}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-60"
            >
              {exportingPdf ? (
                <Loader2 className="w-4 h-4 animate-spin text-[#1C7D5A]" />
              ) : (
                <Download className="w-4 h-4 text-[#1C7D5A]" />
              )}
              <span>{exportingPdf ? "PDF তৈরি হচ্ছে..." : "PDF ডাউনলোড"}</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="px-4 py-2 bg-[#1C7D5A] hover:bg-[#123628] text-white rounded-xl font-bold text-xs flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>প্রিন্ট করুন</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close modal"
              className="p-2 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Preview Desk Backdrop */}
        <div className="flex-1 overflow-y-auto bg-slate-100/90 p-3 sm:p-6 flex justify-center">
          {/* Printable A4 Payslip Sheet */}
          <div
            ref={slipRef}
            id="printable-payslip"
            className="w-full max-w-[794px] bg-white rounded-xl shadow-lg border border-slate-200 relative overflow-hidden font-sans text-slate-800 h-fit"
          >
            {/* Subtle Center Watermark */}
            {resolvedBranding.logoSrc && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-0 opacity-[0.035]">
                <img
                  src={resolvedBranding.logoSrc}
                  alt=""
                  className="w-72 h-72 object-contain grayscale"
                />
              </div>
            )}

            {/* Top Executive Accent Strip */}
            <div className="h-2 w-full flex relative z-10">
              <div className="flex-1 bg-[#123628]" />
              <div className="w-1/3 bg-[#1C7D5A]" />
              <div className="w-24 bg-[#EAB33C]" />
            </div>

            <div className="p-6 sm:p-8 space-y-5 relative z-10">
              {/* Institutional Letterhead + Payslip Badge */}
              <div className="border-b-2 border-[#1C7D5A]/25 pb-5">
                {resolvedBranding.showBanner ? (
                  <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
                    <img
                      src={resolvedBranding.headerBanner}
                      alt={resolvedBranding.name}
                      className="max-h-24 w-auto max-w-full object-contain"
                      onError={() => setFailedBannerSrc(resolvedBranding.headerBanner)}
                    />
                    <div className="flex items-center gap-3 shrink-0 bg-[#f4faf7] border border-[#1C7D5A]/25 rounded-xl px-3.5 py-2.5">
                      <QrMatrixSvg
                        value={qrPayload}
                        size={54}
                        fg="#123628"
                        bg="#ffffff"
                        className="rounded border border-slate-200 shrink-0"
                      />
                      <div className="text-left">
                        <span className="inline-block px-2.5 py-0.5 rounded-md bg-[#1C7D5A] text-white text-[10px] font-black tracking-widest uppercase">
                          SALARY PAYSLIP
                        </span>
                        <p className="text-xs font-extrabold text-[#123628] mt-1">
                          বেতন রশিদ
                        </p>
                        <p className="text-[10px] font-bold text-slate-500 mt-0.5">
                          #{voucherNo}
                        </p>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5">
                      {resolvedBranding.logoSrc ? (
                        <div className="w-16 h-16 rounded-xl border border-slate-200 bg-white p-1.5 flex items-center justify-center shrink-0 shadow-xs">
                          <img
                            src={resolvedBranding.logoSrc}
                            alt={resolvedBranding.name}
                            className="w-full h-full object-contain"
                            onError={() => setFailedLogoSrc(resolvedBranding.logoSrc)}
                          />
                        </div>
                      ) : (
                        <div className="w-14 h-14 rounded-xl bg-[#e8f5f0] border border-[#1C7D5A]/20 text-[#1C7D5A] flex items-center justify-center shrink-0">
                          <Building2 className="w-7 h-7" />
                        </div>
                      )}

                      <div>
                        {resolvedBranding.arabicName && (
                          <p
                            className="text-sm font-bold text-[#1C7D5A] font-arabic leading-snug"
                            dir="rtl"
                          >
                            {resolvedBranding.arabicName}
                          </p>
                        )}
                        <h1 className="text-xl sm:text-2xl font-black text-[#123628] tracking-tight leading-tight">
                          {resolvedBranding.name}
                        </h1>
                        {resolvedBranding.englishName &&
                          resolvedBranding.englishName !== resolvedBranding.name && (
                            <p className="text-xs font-bold text-slate-600">
                              {resolvedBranding.englishName}
                            </p>
                          )}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] font-semibold text-slate-500 mt-1">
                          {resolvedBranding.address && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="w-3 h-3 text-[#1C7D5A]" />
                              {resolvedBranding.address}
                            </span>
                          )}
                          {resolvedBranding.phone && (
                            <span className="inline-flex items-center gap-1">
                              <Phone className="w-3 h-3 text-[#1C7D5A]" />
                              {resolvedBranding.phone}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    {/* Right Official Payslip Stamp & QR */}
                    <div className="flex items-center gap-3 self-end sm:self-center bg-[#f4faf7] border border-[#1C7D5A]/25 rounded-xl px-3.5 py-2.5 shrink-0">
                      <div className="text-right">
                        <span className="inline-block px-2.5 py-0.5 rounded-md bg-[#123628] text-white text-[10px] font-black tracking-widest uppercase">
                          PAYSLIP
                        </span>
                        <p className="text-xs font-extrabold text-[#1C7D5A] mt-1">
                          কর্মচারী বেতন রশিদ
                        </p>
                        <p className="text-[10px] font-bold text-slate-500 mt-0.5">
                          #{voucherNo}
                        </p>
                      </div>
                      <QrMatrixSvg
                        value={qrPayload}
                        size={54}
                        fg="#123628"
                        bg="#ffffff"
                        className="rounded border border-slate-200 shrink-0"
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Document Metadata Strip */}
              <div className="payslip-meta-grid grid grid-cols-2 sm:grid-cols-4 gap-3 bg-slate-50/90 border border-slate-200 rounded-xl p-3.5">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    রশিদ নম্বর (Voucher No)
                  </p>
                  <p className="text-xs sm:text-sm font-black text-slate-900 mt-0.5 tabular-nums">
                    {voucherNo}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    বেতনের মাস (Pay Period)
                  </p>
                  <p className="text-xs sm:text-sm font-black text-[#1C7D5A] mt-0.5 flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {monthLabel}, {payroll?.year}
                    </span>
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    ইস্যু তারিখ (Issue Date)
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-slate-800 mt-0.5">
                    {formatDate(issueDateVal)}
                  </p>
                </div>
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    পেমেন্ট মাধ্যম (Method)
                  </p>
                  <p className="text-xs sm:text-sm font-bold text-slate-800 mt-0.5 flex items-center gap-1">
                    <CreditCard className="w-3.5 h-3.5 text-[#1C7D5A] shrink-0" />
                    <span>{paymentMethod}</span>
                  </p>
                </div>
              </div>

              {/* Employee Profile Box */}
              <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
                <div className="px-4 py-2 bg-[#f8fafc] border-b border-slate-200 flex items-center justify-between">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5 text-[#1C7D5A]" />
                    কর্মচারীর পরিচিতি (Employee Information)
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black border ${statusMeta.stampClass}`}
                  >
                    <StatusIcon className="w-3 h-3" />
                    {statusMeta.label}
                  </span>
                </div>

                <div className="payslip-staff-grid grid grid-cols-2 sm:grid-cols-4 gap-4 p-4">
                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">
                      কর্মীর নাম (Name)
                    </p>
                    <p className="text-sm font-black text-slate-900 mt-0.5">
                      {staff?.name || "N/A"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">
                      এমপ্লয়ি আইডি (Staff ID)
                    </p>
                    <p className="text-sm font-black text-slate-800 mt-0.5 tabular-nums">
                      {staff?.employeeID || "N/A"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">
                      পদবী (Designation)
                    </p>
                    <p className="text-sm font-bold text-slate-700 mt-0.5">
                      {staff?.designation || staff?.role || "Staff"}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">
                      বিভাগ (Department)
                    </p>
                    <p className="text-sm font-bold text-slate-700 mt-0.5">
                      {staff?.department || "Academic"}
                    </p>
                  </div>

                  {(staff?.phone || staff?.mobile) && (
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">
                        মোবাইল (Phone)
                      </p>
                      <p className="text-xs font-bold text-slate-700 mt-0.5 tabular-nums">
                        {staff?.phone || staff?.mobile}
                      </p>
                    </div>
                  )}
                  {paymentDateVal && (
                    <div>
                      <p className="text-[10px] font-bold uppercase text-slate-400 tracking-wider">
                        পরিশোধের তারিখ (Paid On)
                      </p>
                      <p className="text-xs font-bold text-slate-700 mt-0.5">
                        {formatDate(paymentDateVal)}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Earnings & Deductions Side-by-Side Ledger */}
              <div className="payslip-ledger-grid grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Earnings Card */}
                <div className="border border-emerald-200/80 rounded-xl overflow-hidden flex flex-col justify-between bg-white">
                  <div>
                    <div className="bg-[#e8f5f0] border-b border-emerald-200/80 px-4 py-2.5 flex items-center justify-between">
                      <span className="font-black text-xs text-[#123628] uppercase tracking-wide">
                        উপার্জন ও ভাতাসমূহ (Earnings)
                      </span>
                      <span className="text-[10px] font-bold text-[#1C7D5A] uppercase">
                        BDT (৳)
                      </span>
                    </div>
                    <table className="w-full text-xs">
                      <tbody className="divide-y divide-slate-100">
                        {earningRows.map((item, idx) => (
                          <tr
                            key={idx}
                            className={item.highlight ? "bg-emerald-50/40" : ""}
                          >
                            <td
                              className={`px-4 py-2.5 font-semibold ${
                                item.highlight ? "text-emerald-800 font-bold" : "text-slate-600"
                              }`}
                            >
                              {item.label}
                            </td>
                            <td
                              className={`px-4 py-2.5 text-right tabular-nums ${
                                item.highlight
                                  ? "font-black text-emerald-700"
                                  : item.strong
                                  ? "font-black text-slate-900"
                                  : "font-bold text-slate-800"
                              }`}
                            >
                              {item.prefix || ""}
                              {formatCurrency(item.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="bg-[#f4faf7] border-t border-emerald-200 px-4 py-2.5 flex items-center justify-between text-xs font-black text-[#123628]">
                    <span>মোট উপার্জন (Gross Earnings)</span>
                    <span className="text-sm tabular-nums">{formatCurrency(totalEarnings)}</span>
                  </div>
                </div>

                {/* Deductions Card */}
                <div className="border border-rose-200/80 rounded-xl overflow-hidden flex flex-col justify-between bg-white">
                  <div>
                    <div className="bg-rose-50 border-b border-rose-200/80 px-4 py-2.5 flex items-center justify-between">
                      <span className="font-black text-xs text-rose-900 uppercase tracking-wide">
                        কর্তনসমূহ (Deductions)
                      </span>
                      <span className="text-[10px] font-bold text-rose-700 uppercase">
                        BDT (৳)
                      </span>
                    </div>
                    <table className="w-full text-xs">
                      <tbody className="divide-y divide-slate-100">
                        {deductionRows.map((item, idx) => (
                          <tr key={idx}>
                            <td
                              className={`px-4 py-2.5 font-semibold ${
                                item.amount > 0 ? "text-slate-700" : "text-slate-400"
                              }`}
                            >
                              {item.label}
                            </td>
                            <td
                              className={`px-4 py-2.5 text-right tabular-nums font-bold ${
                                item.amount > 0 ? "text-rose-600" : "text-slate-400"
                              }`}
                            >
                              {item.amount > 0 ? `-${formatCurrency(item.amount)}` : "৳ 0"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <div className="bg-rose-50/70 border-t border-rose-200 px-4 py-2.5 flex items-center justify-between text-xs font-black text-rose-900">
                    <span>মোট কর্তন (Total Deductions)</span>
                    <span className="text-sm tabular-nums text-rose-700">
                      {totalDeduction > 0 ? `-${formatCurrency(totalDeduction)}` : "৳ 0"}
                    </span>
                  </div>
                </div>
              </div>

              {/* Net Payable Executive Summary */}
              <div className="rounded-xl border border-[#1C7D5A]/30 bg-gradient-to-br from-[#f4faf7] via-white to-[#fefaf0] overflow-hidden">
                <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <p className="text-[11px] font-black uppercase tracking-wider text-[#1C7D5A]">
                      সর্বমোট প্রদেয় নিট বেতন (Net Payable Salary)
                    </p>
                    <p className="text-xs font-bold text-slate-600">
                      মোট উপার্জন ({formatCurrency(totalEarnings)}) − মোট কর্তন (
                      {formatCurrency(totalDeduction)})
                    </p>
                    <p className="text-[11px] font-bold text-slate-500 pt-0.5">
                      কথায় (In Words):{" "}
                      <span className="text-slate-800">{numberToWordsBDT(netPayable)}</span>
                    </p>
                  </div>

                  <div className="sm:text-right shrink-0 bg-white border border-[#1C7D5A]/25 rounded-xl px-5 py-3 shadow-xs">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      Net Payable
                    </span>
                    <span className="text-2xl sm:text-3xl font-black text-[#123628] tabular-nums">
                      {formatCurrency(netPayable)}
                    </span>
                  </div>
                </div>

                {/* Settlement 3-Column Strip */}
                <div className="payslip-settlement-grid grid grid-cols-3 border-t border-slate-200/90 bg-white/90 divide-x divide-slate-200/80 text-center">
                  <div className="py-2.5 px-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      পরিশোধিত (Paid)
                    </span>
                    <span className="text-sm sm:text-base font-black text-emerald-700 tabular-nums mt-0.5 block">
                      {formatCurrency(paidAmount)}
                    </span>
                  </div>
                  <div className="py-2.5 px-3">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      বকেয়া (Remaining Due)
                    </span>
                    <span
                      className={`text-sm sm:text-base font-black tabular-nums mt-0.5 block ${
                        remainingDue > 0 ? "text-rose-600" : "text-slate-500"
                      }`}
                    >
                      {formatCurrency(remainingDue)}
                    </span>
                  </div>
                  <div className="py-2.5 px-3 flex flex-col items-center justify-center">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      পেমেন্ট অবস্থা (Status)
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black border mt-1 ${statusMeta.pillClass}`}
                    >
                      <StatusIcon className="w-3 h-3" />
                      {statusMeta.label}
                    </span>
                  </div>
                </div>
              </div>

              {/* Installment / Transaction Breakdown (when provided by backend) */}
              {Array.isArray(transactions) && transactions.length > 0 && (
                <div className="rounded-xl border border-slate-200 overflow-hidden bg-white">
                  <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wider text-slate-600">
                    পরিশোধিত লেনদেনের বিবরণ (Payment Transactions)
                  </div>
                  <table className="w-full text-xs">
                    <thead className="bg-slate-50/60 text-[10px] font-bold text-slate-500 uppercase border-b border-slate-200">
                      <tr>
                        <th className="px-3.5 py-2 text-left">তারিখ</th>
                        <th className="px-3.5 py-2 text-left">ভাউচার / রেফারেন্স</th>
                        <th className="px-3.5 py-2 text-left">মাধ্যম</th>
                        <th className="px-3.5 py-2 text-left">মন্তব্য</th>
                        <th className="px-3.5 py-2 text-right">পরিমাণ</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {transactions.map((tx, idx) => (
                        <tr key={tx?._id || idx}>
                          <td className="px-3.5 py-2 font-semibold text-slate-700 whitespace-nowrap">
                            {formatDate(tx?.created_at || tx?.date)}
                          </td>
                          <td className="px-3.5 py-2 font-bold text-slate-800 tabular-nums">
                            {tx?.voucher_no || tx?.reference || "—"}
                          </td>
                          <td className="px-3.5 py-2 font-semibold text-slate-600">
                            {tx?.payment_method || "Cash"}
                          </td>
                          <td className="px-3.5 py-2 text-slate-500">
                            {tx?.note || "—"}
                          </td>
                          <td className="px-3.5 py-2 text-right font-black text-[#1C7D5A] tabular-nums whitespace-nowrap">
                            {formatCurrency(tx?.amount)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Optional Remarks */}
              {payroll?.note && (
                <div className="text-xs font-semibold text-slate-600 bg-amber-50/60 px-3.5 py-2.5 rounded-xl border border-amber-200/80">
                  <span className="font-black text-amber-900">মন্তব্য / Note:</span>{" "}
                  {payroll.note}
                </div>
              )}

              {/* Triple Signature Area */}
              <div className="pt-4 grid grid-cols-3 gap-6 sm:gap-10 text-center text-xs items-end">
                <div>
                  <div className="h-12 flex items-end justify-center pb-1">
                    {staff?.signature && (
                      <img
                        src={staff.signature}
                        alt="Employee Signature"
                        className="max-h-11 max-w-full object-contain"
                      />
                    )}
                  </div>
                  <div className="border-t border-slate-400 pt-2">
                    <p className="font-extrabold text-slate-800">কর্মচারীর স্বাক্ষর</p>
                    <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                      Employee Signature
                    </p>
                  </div>
                </div>
                <div>
                  <div className="h-12 flex items-end justify-center pb-1">
                    {accountantSignature && (
                      <img
                        src={accountantSignature}
                        alt="Accountant Signature"
                        className="max-h-11 max-w-full object-contain"
                      />
                    )}
                  </div>
                  <div className="border-t border-slate-400 pt-2">
                    <p className="font-extrabold text-slate-800">হিসাবরক্ষক</p>
                    <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                      Accountant
                    </p>
                  </div>
                </div>
                <div>
                  <div className="h-12 flex items-end justify-center pb-1">
                    {resolvedBranding.adminSignature && (
                      <img
                        src={resolvedBranding.adminSignature}
                        alt="Authorized Signature"
                        className="max-h-11 max-w-full object-contain"
                      />
                    )}
                  </div>
                  <div className="border-t border-slate-400 pt-2">
                    <p className="font-extrabold text-slate-800">মুহতামিম / অধ্যক্ষ</p>
                    <p className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                      Authorized Signatory
                    </p>
                  </div>
                </div>
              </div>

              {/* Verification Footer */}
              <div className="pt-3 border-t border-dashed border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2 text-[10px] text-slate-400 font-semibold">
                <div className="flex items-center gap-2.5">
                  <BarcodeSvg value={voucherNo} width={110} height={18} fg="#475569" />
                  <span>System Generated Official Payslip • {voucherNo}</span>
                </div>
                <span>Printed: {formatDate(Date.now())}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom Action Footer */}
        <div className="px-4 sm:px-6 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
          <p className="text-[11px] font-semibold text-slate-500 hidden sm:block">
            A4 পোর্ট্রেট প্রিন্ট এবং PDF এক্সপোর্টের জন্য অপ্টিমাইজড
          </p>
          <div className="flex items-center gap-2.5 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-white border border-slate-200 text-slate-700 font-bold rounded-xl text-xs hover:bg-slate-100 transition-colors cursor-pointer"
            >
              বন্ধ করুন (Close)
            </button>
            <button
              type="button"
              onClick={handleDownloadPdf}
              disabled={exportingPdf}
              className="px-4 py-2 bg-slate-800 hover:bg-slate-900 text-white font-bold rounded-xl text-xs flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-60"
            >
              {exportingPdf ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>PDF ডাউনলোড</span>
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="px-5 py-2 bg-[#1C7D5A] hover:bg-[#123628] text-white font-bold rounded-xl text-xs flex items-center gap-1.5 transition-all shadow-sm cursor-pointer"
            >
              <Printer className="w-4 h-4" />
              <span>প্রিন্ট করুন (Print Slip)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PayslipPrintModal;
