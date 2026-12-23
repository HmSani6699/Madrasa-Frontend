import { ArrowUpRight, ArrowDownRight, ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { formatBDT, formatBnNumber } from "./formatters";

export const SectionHeading = ({ icon, title, subtitle, accent = "emerald" }) => {
  const IconComp = icon;
  const iconTone =
    accent === "amber"
      ? "bg-gradient-to-br from-[#EAB33C] to-[#c99327] text-[#123628] shadow-[#EAB33C]/25"
      : "bg-gradient-to-br from-[#1C7D5A] to-[#123628] text-white shadow-[#1C7D5A]/25";

  const dividerTone =
    accent === "amber"
      ? "from-[#EAB33C]/40 via-border to-transparent"
      : "from-[#1C7D5A]/35 via-border to-transparent";

  return (
    <div className="flex items-center gap-3 pt-2">
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shadow-sm shrink-0 ${iconTone}`}>
        <IconComp className="w-4.5 h-4.5" />
      </div>
      <div className="min-w-0">
        <h2 className="text-base sm:text-lg font-extrabold text-[#123628] dark:text-fg-main leading-tight">
          {title}
        </h2>
        {subtitle && <p className="text-xs text-fg-muted mt-0.5 truncate">{subtitle}</p>}
      </div>
      <div className={`hidden sm:block flex-1 h-px bg-gradient-to-r ml-2 ${dividerTone}`} />
    </div>
  );
};

const TONE_CLASSES = {
  amber: {
    topBar: "bg-gradient-to-r from-[#EAB33C] to-[#c99327]",
    iconBg: "bg-[#fef8eb] text-[#c99327] dark:bg-[#EAB33C]/20 dark:text-[#EAB33C]",
    badge:
      "bg-[#fef8eb] text-[#9a6e14] border-[#EAB33C]/40 dark:bg-[#EAB33C]/15 dark:text-[#EAB33C] dark:border-[#EAB33C]/30",
    bar: "bg-gradient-to-r from-[#EAB33C] to-[#c99327]",
    valueText: "text-[#123628] dark:text-fg-main",
  },
  emerald: {
    topBar: "bg-gradient-to-r from-[#1C7D5A] to-[#123628]",
    iconBg: "bg-[#e8f5f0] text-[#1C7D5A] dark:bg-[#1C7D5A]/20 dark:text-[#6ee7b7]",
    badge:
      "bg-[#e8f5f0] text-[#1C7D5A] border-[#1C7D5A]/25 dark:bg-[#1C7D5A]/20 dark:text-[#6ee7b7] dark:border-[#1C7D5A]/40",
    bar: "bg-gradient-to-r from-[#1C7D5A] to-[#23996f]",
    valueText: "text-[#123628] dark:text-fg-main",
  },
  rose: {
    topBar: "bg-gradient-to-r from-rose-500 to-rose-600",
    iconBg: "bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400",
    badge:
      "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/30 dark:text-rose-400 dark:border-rose-800/50",
    bar: "bg-rose-500",
    valueText: "text-fg-main",
  },
  teal: {
    topBar: "bg-gradient-to-r from-[#123628] to-[#1C7D5A]",
    iconBg: "bg-[#123628]/8 text-[#123628] dark:bg-[#1C7D5A]/25 dark:text-[#6ee7b7]",
    badge:
      "bg-[#123628]/8 text-[#123628] border-[#123628]/15 dark:bg-[#1C7D5A]/25 dark:text-[#6ee7b7] dark:border-[#1C7D5A]/40",
    bar: "bg-gradient-to-r from-[#123628] to-[#1C7D5A]",
    valueText: "text-[#123628] dark:text-fg-main",
  },
};

export const KpiCard = ({
  title,
  value,
  subtitle,
  badgeText,
  icon,
  tone = "emerald",
  progressPercent = null,
  progressLabel = "",
  trendPercent = null,
  trendLabel = "",
  footerPill = null,
  loading = false,
}) => {
  const IconComp = icon;
  const styles = TONE_CLASSES[tone] || TONE_CLASSES.emerald;
  const isPositiveTrend = Number(trendPercent) >= 0;

  return (
    <div className="bg-surface border border-border hover:border-[#1C7D5A]/30 rounded-2xl shadow-xs hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 overflow-hidden flex flex-col justify-between">
      <div className={`h-1.5 w-full ${styles.topBar}`} />
      <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${styles.iconBg}`}>
            <IconComp className="w-5 h-5" />
          </div>
          {badgeText && (
            <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold border ${styles.badge}`}>
              {badgeText}
            </span>
          )}
        </div>

        <div>
          <p className="text-xs font-semibold text-fg-muted">{title}</p>
          {loading ? (
            <div className="h-8 w-28 bg-slate-200 dark:bg-slate-700 rounded-lg animate-pulse mt-1.5" />
          ) : (
            <h3 className={`text-2xl sm:text-[26px] font-extrabold tracking-tight mt-0.5 leading-snug ${styles.valueText}`}>
              {value}
            </h3>
          )}
          {subtitle && <p className="text-[11px] text-fg-muted mt-0.5 truncate">{subtitle}</p>}
        </div>

        {progressPercent !== null && (
          <div className="pt-1">
            <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-700 ${styles.bar}`}
                style={{ width: `${Math.max(0, Math.min(100, Number(progressPercent) || 0))}%` }}
              />
            </div>
            {progressLabel && (
              <p className="text-[11px] text-fg-muted mt-1.5 font-medium">{progressLabel}</p>
            )}
          </div>
        )}

        {trendPercent !== null && (
          <div className="flex items-center gap-1 pt-1 text-[11px] font-semibold">
            {isPositiveTrend ? (
              <span className="inline-flex items-center gap-0.5 text-[#1C7D5A] dark:text-[#1c7d5a]">
                <ArrowUpRight className="w-3.5 h-3.5" />
                {formatBnNumber(Math.abs(trendPercent))}%
              </span>
            ) : (
              <span className="inline-flex items-center gap-0.5 text-rose-600 dark:text-rose-700">
                <ArrowDownRight className="w-3.5 h-3.5" />
                {formatBnNumber(Math.abs(trendPercent))}%
              </span>
            )}
            <span className="text-fg-muted">{trendLabel || "গত মাসের তুলনায়"}</span>
          </div>
        )}

        {footerPill && (
          <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-[#f8faf9] dark:bg-slate-800/60 border border-border text-[11px]">
            <span className="text-fg-muted font-medium">{footerPill.label}</span>
            <span className="font-bold text-[#123628] dark:text-fg-main">{footerPill.value}</span>
          </div>
        )}
      </div>
    </div>
  );
};

export const ChartTooltip = ({ active, payload, label, currency = true }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="rounded-xl border border-[#1C7D5A]/20 bg-surface/95 backdrop-blur-md px-3.5 py-2.5 shadow-xl text-xs min-w-36">
      <p className="font-bold text-[#123628] dark:text-fg-main mb-1.5 pb-1 border-b border-border">{label}</p>
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-fg-muted font-medium">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: entry.color }} />
              {entry.name}
            </span>
            <span className="font-bold text-[#123628] dark:text-fg-main">
              {currency ? formatBDT(entry.value) : formatBnNumber(entry.value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export const DashboardPagination = ({
  pagination,
  onPageChange,
  loading = false,
  compact = false,
}) => {
  if (!pagination || Number(pagination.totalPages || 1) <= 1) return null;

  const page = Number(pagination.page || 1);
  const totalPages = Number(pagination.totalPages || 1);
  const total = Number(pagination.total || 0);
  const hasPrev = Boolean(pagination.hasPrev ?? page > 1);
  const hasNext = Boolean(pagination.hasNext ?? page < totalPages);

  return (
    <div
      className={`flex items-center justify-between gap-2 pt-3 mt-3 border-t border-border/80 ${
        compact ? "text-[10px]" : "text-[11px]"
      }`}
    >
      <span className="text-fg-muted font-semibold inline-flex items-center gap-1.5">
        {loading && <Loader2 className="w-3 h-3 animate-spin text-[#1C7D5A]" />}
        মোট {formatBnNumber(total)}টি
      </span>
      <div className="inline-flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => onPageChange(page - 1)}
          disabled={!hasPrev || loading}
          aria-label="আগের পৃষ্ঠা"
          className="inline-flex items-center gap-0.5 px-2 py-1 rounded-[8px] border border-border bg-[#f8faf9] dark:bg-background text-[#123628] dark:text-fg-main font-bold hover:border-[#1C7D5A]/40 hover:bg-[#e8f5f0] dark:hover:bg-[#1C7D5A]/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          {!compact && <span>আগে</span>}
        </button>
        <span className="px-2 py-1 rounded-[8px] bg-[#e8f5f0] dark:bg-[#1C7D5A]/20 text-[#1C7D5A] dark:text-[#6ee7b7] font-extrabold tabular-nums">
          {formatBnNumber(page)} / {formatBnNumber(totalPages)}
        </span>
        <button
          type="button"
          onClick={() => onPageChange(page + 1)}
          disabled={!hasNext || loading}
          aria-label="পরের পৃষ্ঠা"
          className="inline-flex items-center gap-0.5 px-2 py-1 rounded-[8px] border border-border bg-[#f8faf9] dark:bg-background text-[#123628] dark:text-fg-main font-bold hover:border-[#1C7D5A]/40 hover:bg-[#e8f5f0] dark:hover:bg-[#1C7D5A]/20 disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          {!compact && <span>পরে</span>}
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
