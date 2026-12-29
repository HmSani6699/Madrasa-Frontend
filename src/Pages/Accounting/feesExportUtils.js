import XLSX from "xlsx-js-style";
import { toPng } from "html-to-image";
import jsPDF from "jspdf";
import {
  PAYMENT_MODE_LABELS,
  formatBnDate,
  getMonthLabelBn,
  getTodayDate,
} from "../../components/Finance/financeHelpers";
import { toBnNumber } from "../../utils/admissionHelpers";
import {
  buildPrintBrandingHeaderHtml,
  escapeHtml,
  formatBDT,
  PRINT_BRANDING_CSS,
} from "../../utils/reportExport";

const BORDER_THIN = {
  top: { style: "thin", color: { rgb: "CBD5E1" } },
  bottom: { style: "thin", color: { rgb: "CBD5E1" } },
  left: { style: "thin", color: { rgb: "CBD5E1" } },
  right: { style: "thin", color: { rgb: "CBD5E1" } },
};

const TITLE_STYLE = {
  font: { bold: true, sz: 14, color: { rgb: "123628" } },
  alignment: { horizontal: "center", vertical: "center" },
};

const SUBTITLE_STYLE = {
  font: { sz: 10, color: { rgb: "475569" } },
  alignment: { horizontal: "center", vertical: "center" },
};

const HEADER_STYLE = {
  font: { bold: true, sz: 10, color: { rgb: "FFFFFF" } },
  fill: { fgColor: { rgb: "1C7D5A" } },
  alignment: { horizontal: "center", vertical: "center", wrapText: true },
  border: BORDER_THIN,
};

const totalCellStyle = (align = "right", numFmt) => ({
  font: { bold: true, sz: 10, color: { rgb: "0F172A" } },
  fill: { fgColor: { rgb: "E8F3EF" } },
  alignment: { horizontal: align, vertical: "center" },
  border: BORDER_THIN,
  ...(numFmt ? { numFmt } : {}),
});

const rowCellStyle = (idx, align = "left", numFmt) => ({
  font: { sz: 10, color: { rgb: "1E293B" } },
  fill: { fgColor: { rgb: idx % 2 === 1 ? "F8FAFC" : "FFFFFF" } },
  alignment: { horizontal: align, vertical: "center" },
  border: BORDER_THIN,
  ...(numFmt ? { numFmt } : {}),
});

export const exportFeesExcel = ({
  type,
  rows,
  filterLabel = "",
  madrasaName = "মাদ্রাসা ব্যবস্থাপনা",
}) => {
  const isDues = type === "dues";
  const titleText = isDues
    ? `${madrasaName} — বকেয়া ফি তালিকা`
    : `${madrasaName} — ফি আদায়ের তালিকা`;

  const headers = isDues
    ? ["ক্রম", "আইডি", "শিক্ষার্থীর নাম", "রোল", "শ্রেণি", "ফি খাত", "মাস / সাল", "মোট বিল (৳)", "পরিশোধ (৳)", "বকেয়া (৳)"]
    : ["ক্রম", "রসিদ নং", "আইডি", "শিক্ষার্থীর নাম", "রোল", "শ্রেণি", "মাধ্যম", "ছাড় (৳)", "আদায় (৳)", "তারিখ"];

  const lastCol = headers.length - 1;

  let totalBill = 0;
  let totalPaid = 0;
  let totalDue = 0;
  let totalDiscount = 0;
  let totalCollected = 0;

  const dataRows = rows.map((row, idx) => {
    if (isDues) {
      const amt = Number(row.amount || 0);
      const paid = Number(row.paid_amount || 0);
      const due = Number(row.due_amount || 0);
      totalBill += amt;
      totalPaid += paid;
      totalDue += due;
      return [
        { v: idx + 1, s: rowCellStyle(idx, "center") },
        { v: row.student_code || "—", s: rowCellStyle(idx, "center") },
        { v: row.student_name || "—", s: rowCellStyle(idx, "left") },
        { v: row.roll_number || "—", s: rowCellStyle(idx, "center") },
        { v: row.class_name || "—", s: rowCellStyle(idx, "left") },
        { v: row.head_name || "—", s: rowCellStyle(idx, "left") },
        { v: `${getMonthLabelBn(row.billing_month || row.month)} ${row.year || ""}`.trim(), s: rowCellStyle(idx, "center") },
        { v: amt, t: "n", s: rowCellStyle(idx, "right", "#,##0") },
        { v: paid, t: "n", s: rowCellStyle(idx, "right", "#,##0") },
        { v: due, t: "n", s: rowCellStyle(idx, "right", "#,##0") },
      ];
    }

    const discount = Number(row.discount || 0);
    const amount = Number(row.amount || 0);
    totalDiscount += discount;
    totalCollected += amount;
    return [
      { v: idx + 1, s: rowCellStyle(idx, "center") },
      { v: row.receipt_no || "—", s: rowCellStyle(idx, "center") },
      { v: row.student_code || "—", s: rowCellStyle(idx, "center") },
      { v: row.student_name || "—", s: rowCellStyle(idx, "left") },
      { v: row.roll_number || "—", s: rowCellStyle(idx, "center") },
      { v: row.class_name || "—", s: rowCellStyle(idx, "left") },
      { v: PAYMENT_MODE_LABELS[row.payment_method] || row.payment_method || "—", s: rowCellStyle(idx, "center") },
      { v: discount, t: "n", s: rowCellStyle(idx, "right", "#,##0") },
      { v: amount, t: "n", s: rowCellStyle(idx, "right", "#,##0") },
      { v: formatBnDate(row.date), s: rowCellStyle(idx, "center") },
    ];
  });

  const totalRow = isDues
    ? [
        { v: "", s: totalCellStyle("center") },
        { v: "", s: totalCellStyle("center") },
        { v: `মোট (${rows.length} টি ইনভয়েস)`, s: totalCellStyle("left") },
        { v: "", s: totalCellStyle("center") },
        { v: "", s: totalCellStyle("left") },
        { v: "", s: totalCellStyle("left") },
        { v: "", s: totalCellStyle("center") },
        { v: totalBill, t: "n", s: totalCellStyle("right", "#,##0") },
        { v: totalPaid, t: "n", s: totalCellStyle("right", "#,##0") },
        { v: totalDue, t: "n", s: totalCellStyle("right", "#,##0") },
      ]
    : [
        { v: "", s: totalCellStyle("center") },
        { v: "", s: totalCellStyle("center") },
        { v: "", s: totalCellStyle("center") },
        { v: `মোট (${rows.length} টি রসিদ)`, s: totalCellStyle("left") },
        { v: "", s: totalCellStyle("center") },
        { v: "", s: totalCellStyle("left") },
        { v: "", s: totalCellStyle("center") },
        { v: totalDiscount, t: "n", s: totalCellStyle("right", "#,##0") },
        { v: totalCollected, t: "n", s: totalCellStyle("right", "#,##0") },
        { v: "", s: totalCellStyle("center") },
      ];

  const aoa = [
    [{ v: titleText, s: TITLE_STYLE }],
    [{ v: filterLabel || `তারিখ: ${getTodayDate()} • মোট রেকর্ড: ${rows.length} টি`, s: SUBTITLE_STYLE }],
    [],
    headers.map((h) => ({ v: h, s: HEADER_STYLE })),
    ...dataRows,
    totalRow,
  ];

  const ws = XLSX.utils.aoa_to_sheet(aoa);
  ws["!merges"] = [
    { s: { r: 0, c: 0 }, e: { r: 0, c: lastCol } },
    { s: { r: 1, c: 0 }, e: { r: 1, c: lastCol } },
  ];
  ws["!cols"] = isDues
    ? [
        { wch: 6 },
        { wch: 12 },
        { wch: 24 },
        { wch: 8 },
        { wch: 16 },
        { wch: 20 },
        { wch: 16 },
        { wch: 13 },
        { wch: 13 },
        { wch: 13 },
      ]
    : [
        { wch: 6 },
        { wch: 16 },
        { wch: 12 },
        { wch: 24 },
        { wch: 8 },
        { wch: 16 },
        { wch: 12 },
        { wch: 12 },
        { wch: 14 },
        { wch: 14 },
      ];
  ws["!rows"] = [{ hpt: 26 }, { hpt: 18 }, { hpt: 10 }, { hpt: 26 }];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, isDues ? "Due Fees" : "Fee Collections");
  XLSX.writeFile(wb, `${isDues ? "due-fees" : "fee-collections"}-${getTodayDate()}.xlsx`);
};

export const exportFeesPDF = async ({
  type,
  rows,
  filterLabel = "",
  currentMadrasa = null,
  settings = null,
}) => {
  const isDues = type === "dues";
  const madrasaName = currentMadrasa?.name || "মাদ্রাসা ব্যবস্থাপনা";
  const headerBanner = settings?.branding?.headerBanner || currentMadrasa?.headerBanner || "";

  const brandingHeaderHtml = buildPrintBrandingHeaderHtml({
    title: isDues ? "বকেয়া ফি তালিকা (Due Fees)" : "ফি আদায়ের তালিকা (Fee Collections)",
    madrasaName,
    madrasaAddress: currentMadrasa?.address || "",
    madrasaPhone: currentMadrasa?.phone || "",
    logo: currentMadrasa?.logo,
    headerBanner,
  });

  let totalBill = 0;
  let totalPaid = 0;
  let totalDue = 0;
  let totalDiscount = 0;
  let totalCollected = 0;

  const rowsHtml = rows
    .map((row, idx) => {
      const bg = idx % 2 === 1 ? "#f8fafc" : "#ffffff";
      if (isDues) {
        const amt = Number(row.amount || 0);
        const paid = Number(row.paid_amount || 0);
        const due = Number(row.due_amount || 0);
        totalBill += amt;
        totalPaid += paid;
        totalDue += due;
        return `
          <tr style="background:${bg};">
            <td style="padding:7px 8px;border:1px solid #cbd5e1;text-align:center;">${toBnNumber(idx + 1)}</td>
            <td style="padding:7px 8px;border:1px solid #cbd5e1;">
              <div style="font-weight:700;color:#0f172a;">${escapeHtml(row.student_name || "—")}</div>
              <div style="font-size:10px;color:#64748b;">${escapeHtml(row.student_code || "")}${row.roll_number ? ` • রোল ${escapeHtml(toBnNumber(row.roll_number))}` : ""}</div>
            </td>
            <td style="padding:7px 8px;border:1px solid #cbd5e1;">${escapeHtml(row.class_name || "—")}</td>
            <td style="padding:7px 8px;border:1px solid #cbd5e1;">${escapeHtml(row.head_name || "—")}</td>
            <td style="padding:7px 8px;border:1px solid #cbd5e1;text-align:center;">${escapeHtml(getMonthLabelBn(row.billing_month || row.month))} ${escapeHtml(toBnNumber(row.year || ""))}</td>
            <td style="padding:7px 8px;border:1px solid #cbd5e1;text-align:right;">${escapeHtml(formatBDT(amt))}</td>
            <td style="padding:7px 8px;border:1px solid #cbd5e1;text-align:right;color:#047857;">${escapeHtml(formatBDT(paid))}</td>
            <td style="padding:7px 8px;border:1px solid #cbd5e1;text-align:right;font-weight:700;color:#be123c;">${escapeHtml(formatBDT(due))}</td>
          </tr>
        `;
      }

      const discount = Number(row.discount || 0);
      const amount = Number(row.amount || 0);
      totalDiscount += discount;
      totalCollected += amount;
      return `
        <tr style="background:${bg};">
          <td style="padding:7px 8px;border:1px solid #cbd5e1;text-align:center;">${toBnNumber(idx + 1)}</td>
          <td style="padding:7px 8px;border:1px solid #cbd5e1;font-family:monospace;font-weight:700;">${escapeHtml(row.receipt_no || "—")}</td>
          <td style="padding:7px 8px;border:1px solid #cbd5e1;">
            <div style="font-weight:700;color:#0f172a;">${escapeHtml(row.student_name || "—")}</div>
            <div style="font-size:10px;color:#64748b;">${escapeHtml(row.student_code || "")}${row.roll_number ? ` • রোল ${escapeHtml(toBnNumber(row.roll_number))}` : ""}</div>
          </td>
          <td style="padding:7px 8px;border:1px solid #cbd5e1;">${escapeHtml(row.class_name || "—")}</td>
          <td style="padding:7px 8px;border:1px solid #cbd5e1;text-align:center;">${escapeHtml(PAYMENT_MODE_LABELS[row.payment_method] || row.payment_method || "—")}</td>
          <td style="padding:7px 8px;border:1px solid #cbd5e1;text-align:right;color:#b45309;">${escapeHtml(formatBDT(discount))}</td>
          <td style="padding:7px 8px;border:1px solid #cbd5e1;text-align:right;font-weight:700;color:#1C7D5A;">${escapeHtml(formatBDT(amount))}</td>
          <td style="padding:7px 8px;border:1px solid #cbd5e1;text-align:center;">${escapeHtml(formatBnDate(row.date))}</td>
        </tr>
      `;
    })
    .join("");

  const summaryCardsHtml = isDues
    ? `
      <div style="display:flex;gap:10px;margin-bottom:14px;">
        <div style="flex:1;border:1px solid #cbd5e1;border-radius:6px;padding:8px 10px;background:#f8fafc;">
          <div style="font-size:10px;color:#64748b;font-weight:700;">মোট বিল</div>
          <div style="font-size:14px;font-weight:800;color:#0f172a;margin-top:2px;">${escapeHtml(formatBDT(totalBill))}</div>
        </div>
        <div style="flex:1;border:1px solid #cbd5e1;border-radius:6px;padding:8px 10px;background:#f8fafc;">
          <div style="font-size:10px;color:#64748b;font-weight:700;">মোট পরিশোধ</div>
          <div style="font-size:14px;font-weight:800;color:#047857;margin-top:2px;">${escapeHtml(formatBDT(totalPaid))}</div>
        </div>
        <div style="flex:1;border:1px solid #cbd5e1;border-radius:6px;padding:8px 10px;background:#f8fafc;">
          <div style="font-size:10px;color:#64748b;font-weight:700;">মোট বকেয়া</div>
          <div style="font-size:14px;font-weight:800;color:#be123c;margin-top:2px;">${escapeHtml(formatBDT(totalDue))}</div>
        </div>
        <div style="flex:1;border:1px solid #cbd5e1;border-radius:6px;padding:8px 10px;background:#f8fafc;">
          <div style="font-size:10px;color:#64748b;font-weight:700;">মোট ইনভয়েস</div>
          <div style="font-size:14px;font-weight:800;color:#1C7D5A;margin-top:2px;">${toBnNumber(rows.length)} টি</div>
        </div>
      </div>
    `
    : `
      <div style="display:flex;gap:10px;margin-bottom:14px;">
        <div style="flex:1;border:1px solid #cbd5e1;border-radius:6px;padding:8px 10px;background:#f8fafc;">
          <div style="font-size:10px;color:#64748b;font-weight:700;">মোট আদায়</div>
          <div style="font-size:14px;font-weight:800;color:#1C7D5A;margin-top:2px;">${escapeHtml(formatBDT(totalCollected))}</div>
        </div>
        <div style="flex:1;border:1px solid #cbd5e1;border-radius:6px;padding:8px 10px;background:#f8fafc;">
          <div style="font-size:10px;color:#64748b;font-weight:700;">মোট ছাড়</div>
          <div style="font-size:14px;font-weight:800;color:#b45309;margin-top:2px;">${escapeHtml(formatBDT(totalDiscount))}</div>
        </div>
        <div style="flex:1;border:1px solid #cbd5e1;border-radius:6px;padding:8px 10px;background:#f8fafc;">
          <div style="font-size:10px;color:#64748b;font-weight:700;">মোট রসিদ</div>
          <div style="font-size:14px;font-weight:800;color:#0f172a;margin-top:2px;">${toBnNumber(rows.length)} টি</div>
        </div>
      </div>
    `;

  const tableHeadHtml = isDues
    ? `
      <tr style="background:#e8f3ef;color:#0f172a;">
        <th style="padding:8px;border:1px solid #cbd5e1;text-align:center;">#</th>
        <th style="padding:8px;border:1px solid #cbd5e1;text-align:left;">শিক্ষার্থী</th>
        <th style="padding:8px;border:1px solid #cbd5e1;text-align:left;">শ্রেণি</th>
        <th style="padding:8px;border:1px solid #cbd5e1;text-align:left;">ফি খাত</th>
        <th style="padding:8px;border:1px solid #cbd5e1;text-align:center;">মাস / সাল</th>
        <th style="padding:8px;border:1px solid #cbd5e1;text-align:right;">মোট বিল</th>
        <th style="padding:8px;border:1px solid #cbd5e1;text-align:right;">পরিশোধ</th>
        <th style="padding:8px;border:1px solid #cbd5e1;text-align:right;">বকেয়া</th>
      </tr>
    `
    : `
      <tr style="background:#e8f3ef;color:#0f172a;">
        <th style="padding:8px;border:1px solid #cbd5e1;text-align:center;">#</th>
        <th style="padding:8px;border:1px solid #cbd5e1;text-align:left;">রসিদ নং</th>
        <th style="padding:8px;border:1px solid #cbd5e1;text-align:left;">শিক্ষার্থী</th>
        <th style="padding:8px;border:1px solid #cbd5e1;text-align:left;">শ্রেণি</th>
        <th style="padding:8px;border:1px solid #cbd5e1;text-align:center;">মাধ্যম</th>
        <th style="padding:8px;border:1px solid #cbd5e1;text-align:right;">ছাড়</th>
        <th style="padding:8px;border:1px solid #cbd5e1;text-align:right;">আদায়</th>
        <th style="padding:8px;border:1px solid #cbd5e1;text-align:center;">তারিখ</th>
      </tr>
    `;

  const totalRowHtml = isDues
    ? `
      <tr style="background:#e8f3ef;font-weight:800;color:#0f172a;">
        <td colspan="5" style="padding:8px;border:1px solid #cbd5e1;">মোট (${toBnNumber(rows.length)} টি ইনভয়েস)</td>
        <td style="padding:8px;border:1px solid #cbd5e1;text-align:right;">${escapeHtml(formatBDT(totalBill))}</td>
        <td style="padding:8px;border:1px solid #cbd5e1;text-align:right;">${escapeHtml(formatBDT(totalPaid))}</td>
        <td style="padding:8px;border:1px solid #cbd5e1;text-align:right;">${escapeHtml(formatBDT(totalDue))}</td>
      </tr>
    `
    : `
      <tr style="background:#e8f3ef;font-weight:800;color:#0f172a;">
        <td colspan="5" style="padding:8px;border:1px solid #cbd5e1;">মোট (${toBnNumber(rows.length)} টি রসিদ)</td>
        <td style="padding:8px;border:1px solid #cbd5e1;text-align:right;">${escapeHtml(formatBDT(totalDiscount))}</td>
        <td style="padding:8px;border:1px solid #cbd5e1;text-align:right;">${escapeHtml(formatBDT(totalCollected))}</td>
        <td style="padding:8px;border:1px solid #cbd5e1;"></td>
      </tr>
    `;

  const container = document.createElement("div");
  container.style.cssText =
    "position:fixed;left:-10000px;top:0;width:1040px;background:#ffffff;padding:28px;color:#1e293b;font-family:'Baloo Da 2','Hind Siliguri','Segoe UI',Tahoma,Arial,sans-serif;z-index:-1;";

  container.innerHTML = `
    <style>${PRINT_BRANDING_CSS}</style>
    ${brandingHeaderHtml}
    <div style="display:flex;justify-content:space-between;font-size:11px;color:#475569;margin-bottom:12px;">
      <span>${escapeHtml(filterLabel || (isDues ? "সকল বকেয়া ইনভয়েস" : "সকল আদায়কৃত রসিদ"))}</span>
      <span>প্রিন্ট তারিখ: ${escapeHtml(new Date().toLocaleDateString("bn-BD"))}</span>
    </div>
    ${summaryCardsHtml}
    <table style="width:100%;border-collapse:collapse;font-size:11px;">
      <thead>${tableHeadHtml}</thead>
      <tbody>
        ${rowsHtml}
        ${totalRowHtml}
      </tbody>
    </table>
    <div style="margin-top:20px;display:flex;justify-content:space-between;font-size:10px;color:#64748b;border-top:1px dashed #cbd5e1;padding-top:8px;">
      <span>মোট রেকর্ড: ${toBnNumber(rows.length)} টি</span>
      <span>স্বাক্ষর (হিসাবরক্ষক / মুহতামিম): ______________________</span>
    </div>
  `;

  document.body.appendChild(container);
  try {
    const imgs = Array.from(container.querySelectorAll("img"));
    await Promise.all(
      imgs.map((img) =>
        img.complete
          ? Promise.resolve()
          : new Promise((resolve) => {
              img.onload = resolve;
              img.onerror = resolve;
            })
      )
    );

    const dataUrl = await toPng(container, {
      cacheBust: true,
      pixelRatio: 2,
      backgroundColor: "#ffffff",
    });

    const pdf = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
    });

    const pageWidth = pdf.internal.pageSize.getWidth();
    const pageHeight = pdf.internal.pageSize.getHeight();
    const margin = 8;
    const usableWidth = pageWidth - margin * 2;
    const usableHeight = pageHeight - margin * 2;
    const imgProps = pdf.getImageProperties(dataUrl);
    const imgHeight = (imgProps.height * usableWidth) / imgProps.width;

    let heightLeft = imgHeight;
    let position = margin;
    pdf.addImage(dataUrl, "PNG", margin, position, usableWidth, imgHeight);
    heightLeft -= usableHeight;

    while (heightLeft > 0) {
      position = margin - (imgHeight - heightLeft);
      pdf.addPage();
      pdf.addImage(dataUrl, "PNG", margin, position, usableWidth, imgHeight);
      heightLeft -= usableHeight;
    }

    pdf.save(`${isDues ? "due-fees" : "fee-collections"}-${getTodayDate()}.pdf`);
  } finally {
    if (container.parentNode) {
      container.parentNode.removeChild(container);
    }
  }
};
