import { useState, useRef, useEffect } from "react";
import { SlidersHorizontal, RotateCcw, X } from "lucide-react";
import { toBnNumber } from "../utils/admissionHelpers";

/**
 * Clean collapsible Filter button + dropdown popover (madrasa-theme).
 * Keeps filter bars ultra-minimal: Search + Date/Month + [ফিল্টার].
 */
const FilterDropdown = ({
  label = "ফিল্টার",
  activeCount = 0,
  onReset,
  children,
  align = "right",
  widthClass = "w-72 sm:w-80",
  variant = "soft",
}) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const isSolid = variant === "solid";

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        className={`h-10 px-4 rounded-[8px] border text-sm font-bold inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap ${
          isSolid
            ? "bg-[#1C7D5A] hover:bg-[#16674a] border-[#1C7D5A] text-white shadow-xs"
            : open || activeCount > 0
            ? "bg-[#e8f5f0] border-[#1C7D5A]/45 text-[#123628]"
            : "bg-slate-50 border-slate-200 text-slate-700 hover:border-[#1C7D5A]/40 hover:bg-white"
        }`}
      >
        <SlidersHorizontal className={`w-4 h-4 ${isSolid ? "text-white" : "text-[#1C7D5A]"}`} />
        <span>{label}</span>
        {activeCount > 0 && (
          <span
            className={`min-w-5 h-5 px-1.5 rounded-full text-[11px] font-extrabold inline-flex items-center justify-center ${
              isSolid ? "bg-[#F2B83B] text-[#123628]" : "bg-[#1C7D5A] text-white"
            }`}
          >
            {toBnNumber(activeCount)}
          </span>
        )}
      </button>

      {open && (
        <div
          className={`absolute ${
            align === "left" ? "left-0" : "right-0"
          } mt-2 ${widthClass} bg-white rounded-2xl border border-slate-200 shadow-[0_18px_40px_-14px_rgba(15,23,42,0.22)] z-40 overflow-hidden animate-in fade-in duration-150`}
        >
          <div className="px-4 py-3 bg-[#f4f8f6] border-b border-slate-100 flex items-center justify-between">
            <span className="text-xs font-extrabold text-[#123628] inline-flex items-center gap-1.5">
              <SlidersHorizontal className="w-3.5 h-3.5 text-[#1C7D5A]" />
              ফিল্টার অপশন
            </span>
            <div className="flex items-center gap-1.5">
              {onReset && activeCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onReset();
                  }}
                  className="text-[11px] font-bold text-rose-600 hover:bg-rose-50 px-2 py-1 rounded-md inline-flex items-center gap-1 cursor-pointer transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                  রিসেট
                </button>
              )}
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 rounded-md cursor-pointer"
                aria-label="বন্ধ করুন"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="p-4 space-y-3.5">{children}</div>
        </div>
      )}
    </div>
  );
};

export default FilterDropdown;
