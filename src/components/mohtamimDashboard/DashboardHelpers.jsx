import { ArrowUpRight, ArrowDownRight } from "lucide-react";
import { formatBDT, formatBnNumber } from "./formatters";

export const SectionHeading = ({ icon, title, subtitle, accent = "emerald" }) => {
  const IconComp = icon;
  const iconTone =
    accent === "amber"
      ? "bg-amber-500 text-white shadow-amber-500/20"
      : "bg-[#1C7D5A] text-white shadow-[#1C7D5A]/20";

  return (
    <div className="flex items-center gap-3 pt-2">
      <div className={`w-9 h-9 rounded-xl flex items-center justify-center shadow-sm shrink-0 ${iconTone}`}>
        <IconComp className="w-4.5 h-4.5" />
      </div>
      <div className="min-w-0">
        <h2 className="text-base sm:text-lg font-bold text-fg-main leading-tight">{title}</h2>
        {subtitle && <p className="text-xs text-fg-muted mt-0.5 truncate">{subtitle}</p>}
      </div>
      <div className="hidden sm:block flex-1 h-px bg-border/80 ml-2" />
    </div>
  );
};

const TONE_CLASSES = {
  amber: {
    topBar: "bg-amber-400",
    iconBg: "bg-amber-50 text-amber-600 dark:bg-amber-950/40 dark:text-amber-400",
    badge: "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/30 dark:text-amber-300 dark:border-amber-800/50",
    bar: "bg-amber-400",
  },
  emerald: {
    topBar: "bg-[#1C7D5A]",
    iconBg: "bg-[#e8f5f0] text-[#1C7D5A] dark:bg-[#1C7D5A]/20 dark:text-emerald-400",
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/30 dark:text-emerald-300 dark:border-emerald-800/50",
    bar: "bg-[#1C7D5A]",
  },
  rose: {
    topBar: "bg-rose-500",
    iconBg: "bg-rose-50 text-rose-600 dark:bg-rose-950/40 dark:text-rose-400",
    badge: "bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/30 dark:text-rose-300 dark:border-rose-800/50",
    bar: "bg-rose-500",
  },
  teal: {
    topBar: "bg-teal-600",
    iconBg: "bg-teal-50 text-teal-700 dark:bg-teal-950/40 dark:text-teal-400",
    badge: "bg-teal-50 text-teal-700 border-teal-200/80 dark:bg-teal-950/30 dark:text-teal-300 dark:border-teal-800/50",
    bar: "bg-teal-600",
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
    <div className="bg-surface border border-border rounded-2xl shadow-xs hover:shadow-md transition-all overflow-hidden flex flex-col justify-between">
      <div className={`h-1 w-full ${styles.topBar}`} />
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
            <h3 className="text-2xl sm:text-[26px] font-extrabold text-fg-main tracking-tight mt-0.5 leading-snug">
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
              <span className="inline-flex items-center gap-0.5 text-emerald-600 dark:text-emerald-400">
                <ArrowUpRight className="w-3.5 h-3.5" />
                {formatBnNumber(Math.abs(trendPercent))}%
              </span>
            ) : (
              <span className="inline-flex items-center gap-0.5 text-rose-600 dark:text-rose-400">
                <ArrowDownRight className="w-3.5 h-3.5" />
                {formatBnNumber(Math.abs(trendPercent))}%
              </span>
            )}
            <span className="text-fg-muted">{trendLabel || "গত মাসের তুলনায়"}</span>
          </div>
        )}

        {footerPill && (
          <div className="flex items-center justify-between px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-border text-[11px]">
            <span className="text-fg-muted font-medium">{footerPill.label}</span>
            <span className="font-bold text-fg-main">{footerPill.value}</span>
          </div>
        )}
      </div>
    </div>
  );
};

export const ChartTooltip = ({ active, payload, label, currency = true }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="rounded-xl border border-border bg-surface/95 backdrop-blur-md px-3.5 py-2.5 shadow-xl text-xs min-w-36">
      <p className="font-bold text-fg-main mb-1.5 pb-1 border-b border-border">{label}</p>
      <div className="space-y-1">
        {payload.map((entry, idx) => (
          <div key={idx} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-fg-muted font-medium">
              <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: entry.color }} />
              {entry.name}
            </span>
            <span className="font-bold text-fg-main">
              {currency ? formatBDT(entry.value) : formatBnNumber(entry.value)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};
