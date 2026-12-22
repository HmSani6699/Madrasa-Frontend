const csvEscape = (value) => {
  const str = String(value ?? "");
  return /[",\n\r]/.test(str) ? `"${str.replace(/"/g, '""')}"` : str;
};

let activeBrandingDefaults = {
  madrasaName: "",
  englishName: "",
  arabicName: "",
  madrasaAddress: "",
  madrasaPhone: "",
  logo: "",
  headerBanner: "",
};

export const setPrintBrandingDefaults = (settings = {}, currentMadrasa = null) => {
  const branding = settings?.branding || {};
  const contact = settings?.contact || {};
  const profile = settings?.profile || {};
  const madrasa = currentMadrasa || settings?.madrasa || {};

  const logo = branding.logo || madrasa?.logo || "";
  activeBrandingDefaults = {
    madrasaName: branding.name || profile.institutionName || madrasa?.name || "",
    englishName: branding.englishName || madrasa?.englishName || "",
    arabicName: branding.arabicName || madrasa?.arabicName || "",
    madrasaAddress: contact.address || profile.address || madrasa?.address || "",
    madrasaPhone: contact.phone || profile.phone || madrasa?.phone || "",
    logo: logo && logo !== "/portal/school.png" ? logo : "",
    headerBanner: branding.headerBanner || madrasa?.headerBanner || "",
  };
};

export const getPrintBrandingDefaults = () => ({ ...activeBrandingDefaults });

export const formatBDT = (amount) => {
  const num = Number(amount || 0);
  return `৳ ${num.toLocaleString("en-US")}`;
};

export const exportToCSV = ({ filename, headers, rows, totalRow = null }) => {
  const lines = [
    headers.map(csvEscape).join(","),
    ...rows.map((row) => row.map(csvEscape).join(",")),
  ];
  if (totalRow) {
    lines.push(totalRow.map(csvEscape).join(","));
  }
  const csv = "\uFEFF" + lines.join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${filename}-${new Date().toISOString().split("T")[0]}.csv`;
  a.click();
  URL.revokeObjectURL(url);
};

export const escapeHtml = (val) =>
  String(val ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

export const buildPrintBrandingHeaderHtml = ({
  title = "",
  madrasaName,
  englishName,
  arabicName,
  madrasaAddress,
  madrasaPhone,
  logo,
  headerBanner,
} = {}) => {
  const defaults = activeBrandingDefaults;
  const resolvedName = madrasaName || defaults.madrasaName || "মাদ্রাসা ব্যবস্থাপনা";
  const resolvedEnglish = englishName ?? defaults.englishName;
  const resolvedArabic = arabicName ?? defaults.arabicName;
  const resolvedAddress = madrasaAddress ?? defaults.madrasaAddress;
  const resolvedPhone = madrasaPhone ?? defaults.madrasaPhone;
  const resolvedLogo = logo ?? defaults.logo;
  const resolvedBanner = headerBanner ?? defaults.headerBanner;

  const fallbackHeaderHtml = `
    <div class="header-branding">
      ${
        resolvedLogo
          ? `<img src="${escapeHtml(resolvedLogo)}" alt="${escapeHtml(resolvedName)}" class="header-logo" onerror="this.style.display='none'" />`
          : ""
      }
      <div class="header-text">
        ${resolvedArabic ? `<div class="arabic-name" dir="rtl">${escapeHtml(resolvedArabic)}</div>` : ""}
        <h1>${escapeHtml(resolvedName)}</h1>
        ${
          resolvedEnglish && resolvedEnglish !== resolvedName
            ? `<div class="eng-name">${escapeHtml(resolvedEnglish)}</div>`
            : ""
        }
        ${
          resolvedAddress || resolvedPhone
            ? `<div class="addr">${escapeHtml(resolvedAddress || "")}${
                resolvedAddress && resolvedPhone ? " • " : ""
              }${resolvedPhone ? `ফোন: ${escapeHtml(resolvedPhone)}` : ""}</div>`
            : ""
        }
      </div>
    </div>
  `;

  const brandBlock = resolvedBanner
    ? `
      <div class="header-banner-wrap">
        <img
          src="${escapeHtml(resolvedBanner)}"
          alt="${escapeHtml(resolvedName)}"
          class="header-banner"
          onerror="this.style.display='none';this.nextElementSibling.style.display='flex';"
        />
        <div class="header-fallback" style="display:none;justify-content:center;">
          ${fallbackHeaderHtml}
        </div>
      </div>
    `
    : fallbackHeaderHtml;

  return `
    <div class="header">
      ${brandBlock}
      ${title ? `<div class="report-title">${escapeHtml(title)}</div>` : ""}
    </div>
  `;
};

export const PRINT_BRANDING_CSS = `
  .header { text-align: center; border-bottom: 2px solid #1C7D5A; padding-bottom: 10px; margin-bottom: 12px; }
  .header-banner-wrap { margin-bottom: 6px; display: flex; flex-direction: column; align-items: center; width: 100%; }
  .header-banner { width: auto; max-width: 100%; max-height: 96px; object-fit: contain; display: block; margin: 0 auto; }
  .header-branding { display: inline-flex; align-items: center; justify-content: center; gap: 14px; margin-bottom: 6px; }
  .header-logo { width: 58px; height: 58px; object-fit: contain; flex-shrink: 0; }
  .header-text { text-align: center; }
  .header h1 { margin: 0; font-size: 20px; color: #0f172a; line-height: 1.25; }
  .header .arabic-name { font-size: 16px; font-weight: 700; color: #123628; margin-bottom: 2px; }
  .header .eng-name { font-size: 12px; font-weight: 700; color: #334155; margin-top: 1px; }
  .header .addr { margin: 3px 0 4px; font-size: 11px; color: #475569; }
  .header .report-title { display: inline-block; background: #1C7D5A; color: #fff; padding: 4px 14px; border-radius: 999px; font-weight: 700; font-size: 12px; margin-top: 4px; }
  table.print-page-frame { width: 100% !important; border-collapse: collapse !important; border: none !important; margin: 0 !important; table-layout: auto !important; }
  table.print-page-frame > thead { display: table-header-group !important; }
  table.print-page-frame > thead > tr { background: transparent !important; page-break-inside: auto !important; break-inside: auto !important; }
  table.print-page-frame > thead > tr > th.print-repeat-header-cell { border: none !important; padding: 0 0 6px 0 !important; background: #ffffff !important; font-weight: normal !important; text-align: center !important; color: inherit !important; }
  table.print-page-frame > tbody > tr { background: transparent !important; page-break-inside: auto !important; break-inside: auto !important; }
  table.print-page-frame > tbody > tr > td.print-page-body { border: none !important; padding: 0 !important; background: transparent !important; vertical-align: top !important; }
`;

export const printDocumentWithWait = (html, delayFallbackMs = 1500) => {
  const iframe = document.createElement("iframe");
  iframe.style.display = "none";
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow.document;
  doc.open();
  doc.write(html);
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
      }, 1000);
    }
  };

  const imgs = Array.from(doc.images || []);
  if (imgs.length === 0) {
    setTimeout(triggerPrint, 250);
    return;
  }

  let settled = 0;
  const onSettled = () => {
    settled += 1;
    if (settled >= imgs.length) {
      setTimeout(triggerPrint, 120);
    }
  };

  imgs.forEach((img) => {
    if (img.complete) {
      onSettled();
    } else {
      img.addEventListener("load", onSettled, { once: true });
      img.addEventListener("error", onSettled, { once: true });
    }
  });

  setTimeout(triggerPrint, delayFallbackMs);
};

export const printHtmlReport = ({
  title,
  subtitle = "",
  madrasaName,
  madrasaAddress,
  madrasaPhone,
  englishName,
  arabicName,
  logo,
  headerBanner,
  summaryItems = [],
  columns = [],
  rows = [],
  signatureLabel = "স্বাক্ষর (হিসাবরক্ষক / মুহতামিম)",
  orientation = "landscape",
}) => {
  const summaryHtml =
    summaryItems.length > 0
      ? `<div class="summary-grid">${summaryItems
          .map(
            (item) =>
              `<div class="summary-box">
                 <div class="summary-label">${escapeHtml(item.label)}</div>
                 <div class="summary-val">${escapeHtml(item.value)}</div>
               </div>`
          )
          .join("")}</div>`
      : "";

  const headerHtml = `<tr>${columns
    .map(
      (col) =>
        `<th style="text-align:${col.align || "left"}">${escapeHtml(col.label)}</th>`
    )
    .join("")}</tr>`;

  const bodyHtml = rows
    .map(
      (row) =>
        `<tr>${columns
          .map(
            (col, idx) =>
              `<td style="text-align:${col.align || "left"}">${escapeHtml(row[idx] ?? "-")}</td>`
          )
          .join("")}</tr>`
    )
    .join("");

  const brandingHeaderHtml = buildPrintBrandingHeaderHtml({
    title,
    madrasaName,
    englishName,
    arabicName,
    madrasaAddress,
    madrasaPhone,
    logo,
    headerBanner,
  });

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <title>${escapeHtml(title)}</title>
        <style>
          @page { size: A4 ${orientation === "portrait" ? "portrait" : "landscape"}; margin: 12mm; }
          body { font-family: 'Segoe UI', Tahoma, Arial, sans-serif; color: #1e293b; margin: 0; padding: 0; font-size: 12px; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
          ${PRINT_BRANDING_CSS}
          .meta { display: flex; justify-content: space-between; font-size: 11px; color: #64748b; margin-bottom: 12px; }
          .summary-grid { display: flex; gap: 10px; margin-bottom: 14px; flex-wrap: wrap; }
          .summary-box { flex: 1; min-width: 140px; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px 12px; background: #f8fafc; }
          .summary-label { font-size: 10px; color: #64748b; font-weight: 700; text-transform: uppercase; }
          .summary-val { font-size: 15px; font-weight: 800; color: #0f172a; margin-top: 2px; }
          table.report-data-table { width: 100%; border-collapse: collapse; margin-top: 6px; }
          table.report-data-table thead { display: table-header-group; }
          table.report-data-table tr { page-break-inside: avoid; break-inside: avoid; }
          table.report-data-table th { background: #e8f3ef; color: #0f172a; font-weight: 700; padding: 8px 10px; border: 1px solid #cbd5e1; font-size: 11px; }
          table.report-data-table td { padding: 7px 10px; border: 1px solid #e2e8f0; font-size: 11px; }
          table.report-data-table tr:nth-child(even) td { background: #f8fafc; }
          .footer { margin-top: 18px; display: flex; justify-content: space-between; font-size: 10px; color: #64748b; border-top: 1px dashed #cbd5e1; padding-top: 8px; }
        </style>
      </head>
      <body>
        <table class="print-page-frame">
          <thead>
            <tr>
              <th class="print-repeat-header-cell">
                ${brandingHeaderHtml}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="print-page-body">
                <div class="meta">
                  <span>${escapeHtml(subtitle)}</span>
                  <span>প্রিন্ট তারিখ: ${new Date().toLocaleDateString("bn-BD")}</span>
                </div>
                ${summaryHtml}
                <table class="report-data-table">
                  <thead>${headerHtml}</thead>
                  <tbody>${bodyHtml}</tbody>
                </table>
                <div class="footer">
                  <span>মোট রেকর্ড: ${rows.length} টি</span>
                  <span>${escapeHtml(signatureLabel)}: ______________________</span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </body>
    </html>
  `;

  printDocumentWithWait(html);
};

const buildA4PortraitAttendanceShell = ({
  documentTitle,
  reportTitle,
  filterItems = [],
  totalLabel = "Total",
  totalCount = 0,
  extraCss = "",
  tableHtml = "",
  footerLeftText = "",
  footerRightText = "",
}) => {
  const brandingHeaderHtml = buildPrintBrandingHeaderHtml({
    title: reportTitle,
  });

  const filterBarLeft = filterItems
    .map(
      (item) =>
        `${escapeHtml(item.label)}: <strong>${escapeHtml(item.value || "All")}</strong>`
    )
    .join(" &bull; ");

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(documentTitle)}</title>
        <style>
          @page {
            size: A4 portrait;
            margin: 6mm;
          }
          * {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          html, body {
            margin: 0;
            padding: 0;
            width: 100%;
            background: #ffffff;
            color: #0f172a;
            font-family: 'Baloo Da 2', 'Hind Siliguri', 'Nirmala UI', 'Segoe UI', Tahoma, Arial, sans-serif;
          }
          ${PRINT_BRANDING_CSS}
          .header {
            padding-bottom: 6px;
            margin-bottom: 6px;
          }
          .header-banner {
            max-height: 70px;
          }
          .header-logo {
            width: 46px;
            height: 46px;
          }
          .header h1 {
            font-size: 17px;
          }
          .header .arabic-name {
            font-size: 14px;
          }
          .header .report-title {
            font-size: 10.5px;
            padding: 3px 12px;
            margin-top: 3px;
          }
          .filter-bar {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            font-size: 9.5px;
            font-weight: 700;
            color: #475569;
            background: #f8fafc;
            border: 1px solid #e2e8f0;
            border-radius: 5px;
            padding: 4px 8px;
            margin-bottom: 7px;
          }
          .filter-bar strong {
            color: #1C7D5A;
            font-weight: 800;
          }
          table {
            width: 100%;
            table-layout: fixed;
            border-collapse: collapse;
            border: 1px solid #cbd5e1;
          }
          thead {
            display: table-header-group;
          }
          tr {
            page-break-inside: avoid;
            break-inside: avoid;
          }
          th, td {
            border: 1px solid #e2e8f0;
            padding: 0;
            vertical-align: middle;
          }
          thead tr {
            background: #e8f2ee;
          }
          .print-footer {
            margin-top: 6px;
            display: flex;
            justify-content: space-between;
            gap: 8px;
            font-size: 8px;
            color: #64748b;
            font-weight: 600;
          }
          ${extraCss}
        </style>
      </head>
      <body>
        <table class="print-page-frame">
          <thead>
            <tr>
              <th class="print-repeat-header-cell">
                ${brandingHeaderHtml}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="print-page-body">
                <div class="filter-bar">
                  <span>${filterBarLeft}</span>
                  <span>${escapeHtml(totalLabel)}: <strong>${escapeHtml(totalCount)}</strong> &bull; Print Date: ${escapeHtml(new Date().toLocaleDateString("en-GB"))}</span>
                </div>
                ${tableHtml}
                <div class="print-footer">
                  <span>${escapeHtml(footerLeftText)}</span>
                  <span>${escapeHtml(footerRightText)}</span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </body>
    </html>
  `;
};

/**
 * Print a full-month attendance ledger (Student / Staff) formatted for A4 Portrait.
 */
export const printMonthlyAttendanceReport = ({
  documentTitle,
  reportTitle,
  filterItems = [],
  totalLabel = "Total",
  nameHeader = "Name",
  days = [],
  rows = [],
  statColumns = [],
  legendText = "",
  footerRightText = "",
}) => {
  const dayColMm = 4.3;
  const percColMm = 7.5;
  const statColMm = 5;
  const printableWidthMm = 198; // A4 portrait (210mm) minus 6mm left/right margins
  const fixedStatWidth = statColumns.reduce(
    (sum, col) => sum + (col.key === "perc" ? percColMm : statColMm),
    0
  );
  const nameColMm = Math.max(
    28,
    Number((printableWidthMm - days.length * dayColMm - fixedStatWidth).toFixed(2))
  );

  const colGroupHtml = `
    <colgroup>
      <col style="width: ${nameColMm}mm;" />
      ${days.map(() => `<col style="width: ${dayColMm}mm;" />`).join("")}
      ${statColumns
        .map(
          (col) =>
            `<col style="width: ${col.key === "perc" ? percColMm : statColMm}mm;" />`
        )
        .join("")}
    </colgroup>
  `;

  const dayHeadersHtml = days
    .map(
      (d) => `
        <th class="day-th ${d.day === "Fri" ? "friday-th" : ""}">
          <div class="day-head">
            <span class="day-name">${escapeHtml(d.day)}</span>
            <span class="day-num">${escapeHtml(d.num)}</span>
          </div>
        </th>`
    )
    .join("");

  const statHeadersHtml = statColumns
    .map(
      (col) =>
        `<th class="stat-th ${escapeHtml(col.cls || col.key)}-th">${escapeHtml(col.label)}</th>`
    )
    .join("");

  const rowsHtml = rows
    .map((row) => {
      const dayCellsHtml = days
        .map((d) => {
          const dayNum = parseInt(d.num, 10);
          const status = row.attendance?.[dayNum];
          const badgeClass =
            status === "W"
              ? "badge-w"
              : status === "P"
                ? "badge-p"
                : status === "A"
                  ? "badge-a"
                  : status === "L"
                    ? "badge-l"
                    : status === "H"
                      ? "badge-h"
                      : status === "HD"
                        ? "badge-hd"
                        : "badge-other";

          const cellContent = status
            ? `<span class="badge ${badgeClass}">${escapeHtml(status)}</span>`
            : `<span class="empty-dot"></span>`;

          return `<td class="day-td ${d.day === "Fri" ? "friday-td" : ""}">${cellContent}</td>`;
        })
        .join("");

      const statCellsHtml = statColumns
        .map(
          (col) =>
            `<td class="stat-td ${escapeHtml(col.cls || col.key)}-td">${escapeHtml(row.stats?.[col.key] ?? "-")}</td>`
        )
        .join("");

      return `
        <tr>
          <td class="name-td">
            <div class="row-name">${escapeHtml(row.name)}</div>
            ${row.subtitle ? `<div class="row-sub">${escapeHtml(row.subtitle)}</div>` : ""}
          </td>
          ${dayCellsHtml}
          ${statCellsHtml}
        </tr>
      `;
    })
    .join("");

  const tableHtml = `
    <table>
      ${colGroupHtml}
      <thead>
        <tr>
          <th class="name-th">${escapeHtml(nameHeader)}</th>
          ${dayHeadersHtml}
          ${statHeadersHtml}
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>
  `;

  const extraCss = `
    th, td { text-align: center; }
    th.name-th {
      background: #edf3f8;
      text-align: left;
      padding: 4px 5px;
      font-size: 7.5px;
      font-weight: 800;
      color: #1e293b;
      text-transform: uppercase;
      letter-spacing: 0.02em;
    }
    th.day-th { padding: 2px 0; }
    th.friday-th { color: #e11d48; background: #ffe8e8; }
    .day-head {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      line-height: 1.1;
    }
    .day-name { font-size: 5.3px; font-weight: 700; color: #64748b; }
    th.friday-th .day-name,
    th.friday-th .day-num { color: #e11d48; }
    .day-num { font-size: 6.8px; font-weight: 800; color: #1e293b; }
    th.stat-th { font-size: 7.5px; font-weight: 800; padding: 3px 1px; }
    th.perc-th { background: #edf3f8; color: #1e293b; }
    th.w-th { color: #334155; }
    th.p-th { color: #059669; }
    th.a-th { color: #e11d48; }
    th.l-th { color: #d97706; }
    th.hd-th { color: #4f46e5; }
    td.name-td {
      text-align: left;
      padding: 3px 5px;
      line-height: 1.15;
      white-space: normal;
      word-break: break-word;
    }
    .row-name {
      font-size: 7px;
      font-weight: 800;
      color: #1e293b;
      text-transform: uppercase;
    }
    .row-sub {
      font-size: 5.8px;
      font-weight: 700;
      color: #1C7D5A;
      text-transform: uppercase;
      margin-top: 1px;
    }
    td.day-td { padding: 2px 0; height: 18px; }
    td.friday-td { background: #fff5f5; }
    .badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 12.5px;
      height: 12.5px;
      border-radius: 3px;
      font-size: 6.2px;
      font-weight: 800;
      line-height: 1;
    }
    .badge-w { background: #f1f5f9; color: #64748b; }
    .badge-p { background: #ecfdf5; color: #059669; border: 0.75px solid #a7f3d0; }
    .badge-a { background: #fff1f2; color: #e11d48; border: 0.75px solid #fecdd3; }
    .badge-l { background: #fffbeb; color: #d97706; border: 0.75px solid #fde68a; }
    .badge-h { background: #ecfeff; color: #0891b2; border: 0.75px solid #a5f3fc; }
    .badge-hd { background: #eef2ff; color: #4f46e5; border: 0.75px solid #c7d2fe; font-size: 5.4px; }
    .badge-other { background: #eff6ff; color: #2563eb; border: 0.75px solid #bfdbfe; }
    .empty-dot {
      display: inline-block;
      width: 3px;
      height: 3px;
      border-radius: 9999px;
      background: #cbd5e1;
    }
    td.stat-td { font-size: 7px; font-weight: 800; padding: 2px 1px; }
    .perc-td { color: #334155; }
    .w-td { color: #475569; }
    .p-td { color: #059669; }
    .a-td { color: #e11d48; }
    .l-td { color: #d97706; }
    .hd-td { color: #4f46e5; }
  `;

  const html = buildA4PortraitAttendanceShell({
    documentTitle,
    reportTitle,
    filterItems,
    totalLabel,
    totalCount: rows.length,
    extraCss,
    tableHtml,
    footerLeftText: legendText,
    footerRightText,
  });

  printDocumentWithWait(html);
};

/**
 * Print Exam Attendance report formatted for A4 Portrait.
 */
export const printExamAttendanceReport = ({
  documentTitle,
  reportTitle,
  filterItems = [],
  headers = {},
  rows = [],
  footerLeftText = "",
  footerRightText = "",
}) => {
  const rowsHtml = rows
    .map((item) => {
      const isPresent = item.status === "Present";
      return `
        <tr>
          <td class="roll-td">#${escapeHtml(item.roll)}</td>
          <td class="cand-td">
            <div class="cand-name">${escapeHtml(item.student)}</div>
            <div class="cand-sub">${escapeHtml(item.class)} &bull; ${escapeHtml(item.section || "Sec A")}</div>
          </td>
          <td class="hall-td">
            <span class="hall-pill">${escapeHtml(item.hall)}</span>
          </td>
          <td class="time-td">${escapeHtml(item.time)}</td>
          <td class="status-td">
            <span class="status-pill ${isPresent ? "status-present" : "status-absent"}">
              ${escapeHtml(item.statusLabel || item.status)}
            </span>
          </td>
        </tr>
      `;
    })
    .join("");

  const tableHtml = `
    <table>
      <colgroup>
        <col style="width: 22mm;" />
        <col style="width: 66mm;" />
        <col style="width: 44mm;" />
        <col style="width: 32mm;" />
        <col style="width: 34mm;" />
      </colgroup>
      <thead>
        <tr>
          <th class="left-th">${escapeHtml(headers.roll || "Roll No")}</th>
          <th class="left-th">${escapeHtml(headers.candidate || "Candidate Details")}</th>
          <th class="center-th">${escapeHtml(headers.hall || "Examination Hall")}</th>
          <th class="center-th">${escapeHtml(headers.time || "Entry Time")}</th>
          <th class="center-th">${escapeHtml(headers.status || "Attendance Status")}</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>
  `;

  const extraCss = `
    th {
      font-size: 8.5px;
      font-weight: 800;
      color: #334155;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      padding: 6px 8px;
      background: #edf3f8;
    }
    th.left-th { text-align: left; }
    th.center-th { text-align: center; }
    td { padding: 5.5px 8px; font-size: 9px; }
    tbody tr:nth-child(even) { background: #fafcff; }
    .roll-td {
      text-align: left;
      font-weight: 800;
      color: #1C7D5A;
      font-size: 9.5px;
    }
    .cand-td { text-align: left; }
    .cand-name { font-weight: 800; color: #1e293b; font-size: 9px; line-height: 1.2; }
    .cand-sub { font-weight: 700; color: #64748b; font-size: 7.5px; margin-top: 1px; }
    .hall-td, .time-td, .status-td { text-align: center; }
    .hall-pill {
      display: inline-block;
      background: #f1f5f9;
      border: 0.75px solid #e2e8f0;
      border-radius: 4px;
      padding: 2px 6px;
      font-size: 8px;
      font-weight: 700;
      color: #334155;
    }
    .time-td {
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-weight: 700;
      color: #475569;
      font-size: 8.5px;
    }
    .status-pill {
      display: inline-block;
      padding: 2px 8px;
      border-radius: 4px;
      font-size: 8px;
      font-weight: 800;
    }
    .status-present {
      background: #ecfdf5;
      color: #059669;
      border: 0.75px solid #a7f3d0;
    }
    .status-absent {
      background: #fff1f2;
      color: #e11d48;
      border: 0.75px solid #fecdd3;
    }
  `;

  const html = buildA4PortraitAttendanceShell({
    documentTitle,
    reportTitle,
    filterItems,
    totalLabel: "Total Candidates",
    totalCount: rows.length,
    extraCss,
    tableHtml,
    footerLeftText,
    footerRightText,
  });

  printDocumentWithWait(html);
};

/**
 * Print Admission Report formatted for A4 Portrait.
 */
export const printAdmissionReport = ({
  documentTitle = "Admission Report",
  reportTitle = "Admission Report",
  filterItems = [],
  rows = [],
  footerLeftText = "",
  footerRightText = "",
}) => {
  const rowsHtml = rows
    .map((student, idx) => {
      const studentId =
        student.student_id || student._id?.toString().slice(-6).toUpperCase() || "-";
      const fullName =
        [student.firstName, student.lastName].filter(Boolean).join(" ") ||
        student.name ||
        "N/A";
      const className = student.classInfo?.name || "N/A";
      const fatherName = student.guardian?.fatherName || "N/A";
      const contact = student.guardian?.contact || "N/A";
      const admissionDate = student.admissionDate
        ? new Date(student.admissionDate).toLocaleDateString("en-GB")
        : "N/A";

      return `
        <tr>
          <td class="sl-td">${idx + 1}</td>
          <td class="id-td">${escapeHtml(studentId)}</td>
          <td class="name-td">${escapeHtml(fullName)}</td>
          <td class="class-td">${escapeHtml(className)}</td>
          <td class="guard-td">
            <div class="guard-name">${escapeHtml(fatherName)}</div>
            <div class="guard-phone">${escapeHtml(contact)}</div>
          </td>
          <td class="date-td">${escapeHtml(admissionDate)}</td>
        </tr>
      `;
    })
    .join("");

  const tableHtml = `
    <table>
      <colgroup>
        <col style="width: 10mm;" />
        <col style="width: 26mm;" />
        <col style="width: 44mm;" />
        <col style="width: 28mm;" />
        <col style="width: 58mm;" />
        <col style="width: 32mm;" />
      </colgroup>
      <thead>
        <tr>
          <th class="center-th">SL</th>
          <th class="left-th">Student ID</th>
          <th class="left-th">Full Name</th>
          <th class="center-th">Class</th>
          <th class="left-th">Guardian</th>
          <th class="center-th">Admission Date</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>
  `;

  const extraCss = `
    th {
      font-size: 8.5px;
      font-weight: 800;
      color: #334155;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      padding: 6px 7px;
      background: #edf3f8;
    }
    th.left-th { text-align: left; }
    th.center-th { text-align: center; }
    td { padding: 5px 7px; font-size: 8.8px; }
    tbody tr:nth-child(even) { background: #fafcff; }
    .sl-td { text-align: center; font-weight: 700; color: #64748b; }
    .id-td {
      text-align: left;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-weight: 800;
      color: #1C7D5A;
      font-size: 8.5px;
      text-transform: uppercase;
    }
    .name-td {
      text-align: left;
      font-weight: 800;
      color: #1e293b;
      text-transform: uppercase;
      word-break: break-word;
    }
    .class-td {
      text-align: center;
      font-weight: 700;
      color: #334155;
      text-transform: uppercase;
    }
    .guard-td { text-align: left; }
    .guard-name { font-weight: 700; color: #1e293b; font-size: 8.8px; line-height: 1.2; }
    .guard-phone { font-weight: 600; color: #475569; font-size: 7.8px; margin-top: 1px; }
    .date-td { text-align: center; font-weight: 700; color: #475569; }
  `;

  const html = buildA4PortraitAttendanceShell({
    documentTitle,
    reportTitle,
    filterItems,
    totalLabel: "Total Admissions",
    totalCount: rows.length,
    extraCss,
    tableHtml,
    footerLeftText,
    footerRightText,
  });

  printDocumentWithWait(html);
};

/**
 * Print Employee Directory Report formatted for A4 Portrait.
 */
export const printEmployeeReport = ({
  documentTitle = "Employee List Report",
  reportTitle = "Employee Directory Report",
  filterItems = [],
  rows = [],
  footerLeftText = "",
  footerRightText = "",
}) => {
  const rowsHtml = rows
    .map((emp, idx) => {
      const isActive = (emp.status || "").toLowerCase() === "active";
      const statusLabel = emp.statusLabel || (isActive ? "Active" : emp.status || "Inactive");
      const subParts = [emp.designation, emp.role].filter(
        (v) => v && v !== "-" && v !== "—"
      );

      return `
        <tr>
          <td class="sl-td">${idx + 1}</td>
          <td class="id-td">${escapeHtml(emp.employeeID || "-")}</td>
          <td class="emp-td">
            <div class="emp-name">${escapeHtml(emp.name || "-")}</div>
            ${subParts.length ? `<div class="emp-sub">${escapeHtml(subParts.join(" • "))}</div>` : ""}
          </td>
          <td class="dept-td">
            <span class="dept-pill">${escapeHtml(emp.department || "-")}</span>
          </td>
          <td class="contact-td">
            <div class="contact-phone">${escapeHtml(emp.phone || "-")}</div>
            ${emp.email && emp.email !== "-" ? `<div class="contact-email">${escapeHtml(emp.email)}</div>` : ""}
          </td>
          <td class="date-td">${escapeHtml(emp.joinDate || "-")}</td>
          <td class="status-td">
            <span class="status-pill ${isActive ? "status-active" : "status-inactive"}">
              ${escapeHtml(statusLabel)}
            </span>
          </td>
        </tr>
      `;
    })
    .join("");

  const tableHtml = `
    <table>
      <colgroup>
        <col style="width: 9mm;" />
        <col style="width: 23mm;" />
        <col style="width: 48mm;" />
        <col style="width: 28mm;" />
        <col style="width: 44mm;" />
        <col style="width: 24mm;" />
        <col style="width: 22mm;" />
      </colgroup>
      <thead>
        <tr>
          <th class="center-th">SL</th>
          <th class="left-th">Employee ID</th>
          <th class="left-th">Employee Info</th>
          <th class="center-th">Department</th>
          <th class="left-th">Contact</th>
          <th class="center-th">Join Date</th>
          <th class="center-th">Status</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>
  `;

  const extraCss = `
    th {
      font-size: 8px;
      font-weight: 800;
      color: #ffffff;
      text-transform: uppercase;
      letter-spacing: 0.03em;
      padding: 6px 6px;
      background: #1C7D5A;
      border-color: #166548;
    }
    th.left-th { text-align: left; }
    th.center-th { text-align: center; }
    td { padding: 5px 6px; font-size: 8.5px; }
    tbody tr:nth-child(even) { background: #f8fafc; }
    .sl-td { text-align: center; font-weight: 700; color: #64748b; }
    .id-td {
      text-align: left;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      font-weight: 800;
      color: #1C7D5A;
      font-size: 8.2px;
      word-break: break-word;
    }
    .emp-td { text-align: left; word-break: break-word; }
    .emp-name { font-weight: 800; color: #0f172a; font-size: 8.8px; line-height: 1.25; }
    .emp-sub { font-weight: 600; color: #64748b; font-size: 7.4px; margin-top: 1px; }
    .dept-td { text-align: center; }
    .dept-pill {
      display: inline-block;
      background: #ecfdf5;
      color: #1C7D5A;
      border: 0.75px solid #a7f3d0;
      border-radius: 4px;
      padding: 2px 6px;
      font-size: 7.5px;
      font-weight: 800;
      text-transform: uppercase;
    }
    .contact-td { text-align: left; word-break: break-word; }
    .contact-phone { font-weight: 700; color: #1e293b; font-size: 8.3px; line-height: 1.2; }
    .contact-email { font-weight: 500; color: #64748b; font-size: 7.2px; margin-top: 1px; }
    .date-td { text-align: center; font-weight: 700; color: #475569; font-size: 8px; }
    .status-td { text-align: center; }
    .status-pill {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 999px;
      font-size: 7.3px;
      font-weight: 800;
      text-transform: uppercase;
    }
    .status-active {
      background: #ecfdf5;
      color: #059669;
      border: 0.75px solid #a7f3d0;
    }
    .status-inactive {
      background: #fff1f2;
      color: #e11d48;
      border: 0.75px solid #fecdd3;
    }
  `;

  const html = buildA4PortraitAttendanceShell({
    documentTitle,
    reportTitle,
    filterItems,
    totalLabel: "Total Staff",
    totalCount: rows.length,
    extraCss,
    tableHtml,
    footerLeftText,
    footerRightText,
  });

  printDocumentWithWait(html);
};

/**
 * Print Salary Setup Report formatted for A4 Landscape with summary KPIs & total row.
 */
export const printSalarySetupReport = ({
  documentTitle = "Salary_Setup_Report",
  reportTitle = "বেতন কাঠামো নির্ধারণ (Salary Setup Report)",
  subtitle = "",
  summaryItems = [],
  rows = [],
  totals = {},
  footerLeftText = "বেতন কাঠামো তালিকা",
  footerRightText = "",
  signatureLabel = "স্বাক্ষর (হিসাবরক্ষক / মুহতামিম)",
}) => {
  const brandingHeaderHtml = buildPrintBrandingHeaderHtml({
    title: reportTitle,
  });

  const summaryHtml =
    summaryItems.length > 0
      ? `<div class="summary-grid">${summaryItems
          .map(
            (item) => `
              <div class="summary-box">
                <div class="summary-label">${escapeHtml(item.label)}</div>
                <div class="summary-val">${escapeHtml(item.value)}</div>
              </div>
            `
          )
          .join("")}</div>`
      : "";

  const rowsHtml = rows
    .map((r, idx) => {
      const subParts = [r.employeeID !== "-" ? r.employeeID : "", r.designation]
        .filter((v) => v && v !== "-");

      return `
        <tr>
          <td class="center-td sl-td">${idx + 1}</td>
          <td class="left-td">
            <div class="staff-name">${escapeHtml(r.name)}</div>
            ${subParts.length ? `<div class="staff-sub">${escapeHtml(subParts.join(" • "))}</div>` : ""}
          </td>
          <td class="center-td dept-td">${escapeHtml(r.department)}</td>
          <td class="num-td">${r.hasSetup ? escapeHtml(formatBDT(r.basic)) : "-"}</td>
          <td class="num-td">${r.hasSetup ? escapeHtml(formatBDT(r.house)) : "-"}</td>
          <td class="num-td">${r.hasSetup ? escapeHtml(formatBDT(r.medical)) : "-"}</td>
          <td class="num-td">${r.hasSetup ? escapeHtml(formatBDT(r.transport)) : "-"}</td>
          <td class="num-td">${r.hasSetup && r.other > 0 ? escapeHtml(formatBDT(r.other)) : "-"}</td>
          <td class="num-td gross-td">${r.hasSetup ? escapeHtml(formatBDT(r.gross)) : "নির্ধারিত নয়"}</td>
          <td class="center-td">
            <span class="status-pill ${r.hasSetup ? "status-configured" : "status-pending"}">
              ${r.hasSetup ? "Configured" : "Pending"}
            </span>
          </td>
        </tr>
      `;
    })
    .join("");

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(documentTitle)}</title>
        <style>
          @page { size: A4 landscape; margin: 10mm; }
          * {
            box-sizing: border-box;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body {
            font-family: 'Baloo Da 2', 'Hind Siliguri', 'Nirmala UI', 'Segoe UI', Tahoma, Arial, sans-serif;
            color: #1e293b;
            margin: 0;
            padding: 0;
            font-size: 11px;
          }
          ${PRINT_BRANDING_CSS}
          .meta {
            display: flex;
            justify-content: space-between;
            font-size: 10.5px;
            color: #475569;
            font-weight: 600;
            margin-bottom: 10px;
          }
          .summary-grid {
            display: flex;
            gap: 10px;
            margin-bottom: 12px;
            flex-wrap: wrap;
          }
          .summary-box {
            flex: 1;
            min-width: 140px;
            border: 1px solid #cbd5e1;
            border-radius: 6px;
            padding: 7px 10px;
            background: #f8fafc;
          }
          .summary-label {
            font-size: 9.5px;
            color: #64748b;
            font-weight: 700;
          }
          .summary-val {
            font-size: 14px;
            font-weight: 800;
            color: #0f172a;
            margin-top: 2px;
          }
          table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 4px;
          }
          thead { display: table-header-group; }
          tr { page-break-inside: avoid; break-inside: avoid; }
          th {
            background: #1C7D5A;
            color: #ffffff;
            font-weight: 800;
            padding: 7px 7px;
            border: 1px solid #166548;
            font-size: 10px;
            white-space: nowrap;
          }
          td {
            padding: 6px 7px;
            border: 1px solid #e2e8f0;
            font-size: 10px;
            vertical-align: middle;
          }
          tbody tr:nth-child(even) td { background: #f8fafc; }
          .center-td { text-align: center; }
          .left-td { text-align: left; }
          .sl-td { font-weight: 700; color: #64748b; }
          .staff-name { font-weight: 800; color: #0f172a; font-size: 10.5px; }
          .staff-sub { font-size: 9px; color: #64748b; font-weight: 600; margin-top: 1px; }
          .dept-td { font-weight: 700; color: #334155; }
          .num-td {
            text-align: right;
            font-variant-numeric: tabular-nums;
            white-space: nowrap;
            font-weight: 600;
            color: #334155;
          }
          .gross-td {
            font-weight: 800;
            color: #1C7D5A;
          }
          .status-pill {
            display: inline-block;
            padding: 2px 8px;
            border-radius: 999px;
            font-size: 8.5px;
            font-weight: 800;
            text-transform: uppercase;
          }
          .status-configured {
            background: #ecfdf5;
            color: #059669;
            border: 1px solid #a7f3d0;
          }
          .status-pending {
            background: #fffbeb;
            color: #d97706;
            border: 1px solid #fde68a;
          }
          tfoot td {
            background: #e8f3ef !important;
            font-weight: 800;
            color: #0f172a;
            border-top: 2px solid #1C7D5A;
            padding: 7px 7px;
            font-size: 10.5px;
          }
          .footer {
            margin-top: 16px;
            display: flex;
            justify-content: space-between;
            font-size: 10px;
            color: #64748b;
            border-top: 1px dashed #cbd5e1;
            padding-top: 8px;
          }
        </style>
      </head>
      <body>
        <table class="print-page-frame">
          <thead>
            <tr>
              <th class="print-repeat-header-cell">
                ${brandingHeaderHtml}
              </th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td class="print-page-body">
                <div class="meta">
                  <span>${escapeHtml(subtitle)}</span>
                  <span>প্রিন্ট তারিখ: ${new Date().toLocaleDateString("bn-BD")}</span>
                </div>
                ${summaryHtml}
                <table>
                  <thead>
                    <tr>
                      <th style="text-align:center;">#</th>
                      <th style="text-align:left;">কর্মীর তথ্য (Staff Info)</th>
                      <th style="text-align:center;">বিভাগ</th>
                      <th style="text-align:right;">মূল বেতন</th>
                      <th style="text-align:right;">বাড়ি ভাড়া</th>
                      <th style="text-align:right;">চিকিৎসা</th>
                      <th style="text-align:right;">যাতায়াত</th>
                      <th style="text-align:right;">অন্যান্য</th>
                      <th style="text-align:right;">সর্বমোট বেতন</th>
                      <th style="text-align:center;">স্ট্যাটাস</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${rowsHtml}
                  </tbody>
                  <tfoot>
                    <tr>
                      <td colspan="3" style="text-align:left;">সর্বমোট (${rows.length} জন)</td>
                      <td class="num-td">${escapeHtml(formatBDT(totals.basic || 0))}</td>
                      <td class="num-td">${escapeHtml(formatBDT(totals.house || 0))}</td>
                      <td class="num-td">${escapeHtml(formatBDT(totals.medical || 0))}</td>
                      <td class="num-td">${escapeHtml(formatBDT(totals.transport || 0))}</td>
                      <td class="num-td">${escapeHtml(formatBDT(totals.other || 0))}</td>
                      <td class="num-td" style="color:#1C7D5A;">${escapeHtml(formatBDT(totals.gross || 0))}</td>
                      <td class="center-td">-</td>
                    </tr>
                  </tfoot>
                </table>
                <div class="footer">
                  <span>${escapeHtml(footerLeftText)}${footerRightText ? ` • ${escapeHtml(footerRightText)}` : ""}</span>
                  <span>${escapeHtml(signatureLabel)}: ______________________</span>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </body>
    </html>
  `;

  printDocumentWithWait(html);
};

export const MONTH_OPTIONS = [
  { value: "all", label: "সকল মাস (All)", num: "all" },
  { value: "01", label: "জানুয়ারি (January)", num: 1 },
  { value: "02", label: "ফেব্রুয়ারি (February)", num: 2 },
  { value: "03", label: "মার্চ (March)", num: 3 },
  { value: "04", label: "এপ্রিল (April)", num: 4 },
  { value: "05", label: "মে (May)", num: 5 },
  { value: "06", label: "জুন (June)", num: 6 },
  { value: "07", label: "জুলাই (July)", num: 7 },
  { value: "08", label: "আগস্ট (August)", num: 8 },
  { value: "09", label: "সেপ্টেম্বর (September)", num: 9 },
  { value: "10", label: "অক্টোবর (October)", num: 10 },
  { value: "11", label: "নভেম্বর (November)", num: 11 },
  { value: "12", label: "ডিসেম্বর (December)", num: 12 },
];

export const getMonthLabelBn = (monthNum) => {
  const found = MONTH_OPTIONS.find((m) => m.num === Number(monthNum));
  return found ? found.label : String(monthNum || "-");
};
