import { ChevronLeft, ChevronRight } from "lucide-react";
import { toBnNumber } from "../utils/admissionHelpers";

/**
 * Reusable server-side pagination bar (zero client-side slicing).
 */
const ServerPagination = ({
  page = 1,
  limit = 10,
  total = 0,
  totalPages = 1,
  onPageChange,
  onLimitChange,
  limitOptions = [10, 20, 50],
  itemLabel = "জন শিক্ষার্থী",
}) => {
  const safeTotalPages = Math.max(1, Number(totalPages) || 1);
  const safePage = Math.min(Math.max(1, Number(page) || 1), safeTotalPages);
  const start = total === 0 ? 0 : (safePage - 1) * limit + 1;
  const end = Math.min(total, safePage * limit);

  const buildPages = () => {
    if (safeTotalPages <= 7) {
      return Array.from({ length: safeTotalPages }, (_, i) => i + 1);
    }
    const pages = [1];
    const left = Math.max(2, safePage - 1);
    const right = Math.min(safeTotalPages - 1, safePage + 1);
    if (left > 2) pages.push("...");
    for (let p = left; p <= right; p += 1) pages.push(p);
    if (right < safeTotalPages - 1) pages.push("...");
    pages.push(safeTotalPages);
    return pages;
  };

  return (
    <div className="px-5 py-3.5 bg-[#fafcfb] border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-600">
        <span>
          মোট <strong className="text-[#123628]">{toBnNumber(total)}</strong> {itemLabel} — দেখানো হচ্ছে{" "}
          <strong className="text-[#123628]">
            {toBnNumber(start)}–{toBnNumber(end)}
          </strong>
        </span>

        {onLimitChange && (
          <label className="inline-flex items-center gap-1.5 text-slate-500">
            <span>প্রতি পেজে:</span>
            <select
              value={limit}
              onChange={(e) => onLimitChange(Number(e.target.value))}
              className="px-2 py-1 text-xs font-bold text-[#123628] bg-white border border-slate-200 rounded-md focus:outline-none focus:border-[#1C7D5A] cursor-pointer"
            >
              {limitOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {toBnNumber(opt)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
          aria-label="Previous page"
          className="h-8 px-2.5 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:border-[#1C7D5A] hover:text-[#1C7D5A] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          <span className="hidden sm:inline">পূর্ববর্তী</span>
        </button>

        {buildPages().map((p, idx) =>
          p === "..." ? (
            <span key={`gap-${idx}`} className="px-1.5 text-xs font-bold text-slate-400">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onPageChange(p)}
              className={`min-w-8 h-8 px-2 rounded-lg text-xs font-bold border transition-all cursor-pointer ${
                p === safePage
                  ? "bg-[#1C7D5A] border-[#1C7D5A] text-white shadow-xs"
                  : "bg-white border-slate-200 text-slate-600 hover:border-[#1C7D5A] hover:text-[#1C7D5A]"
              }`}
            >
              {toBnNumber(p)}
            </button>
          )
        )}

        <button
          type="button"
          disabled={safePage >= safeTotalPages}
          onClick={() => onPageChange(safePage + 1)}
          aria-label="Next page"
          className="h-8 px-2.5 inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:border-[#1C7D5A] hover:text-[#1C7D5A] disabled:opacity-40 disabled:cursor-not-allowed transition-colors cursor-pointer"
        >
          <span className="hidden sm:inline">পরবর্তী</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export default ServerPagination;
