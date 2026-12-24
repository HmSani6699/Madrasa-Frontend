import { Users, CheckCircle2 } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { toBnNumber } from "../../utils/admissionHelpers";

/**
 * Clean, madrasa-theme multi-child selector bar supporting single-child selection
 * via AuthContext and optional "all" scope for finance & leave views.
 */
const ChildSelectorBar = ({
  allowAll = false,
  selectedScope = null,
  onScopeChange = null,
  compact = false,
}) => {
  const { guardianChildren, activeChild, selectChild } = useAuth();

  if (!guardianChildren || guardianChildren.length === 0) {
    return null;
  }

  const currentId = allowAll && selectedScope !== null ? selectedScope : activeChild?.id;

  const handleSelect = (child) => {
    if (child === "all") {
      onScopeChange?.("all");
      return;
    }
    selectChild(child);
    onScopeChange?.(child.id);
  };

  if (guardianChildren.length === 1 && !allowAll && compact) {
    return null;
  }

  return (
    <div className="bg-white border border-slate-100 rounded-2xl p-3 sm:p-3.5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.12)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 shrink-0">
        <div className="w-9 h-9 rounded-xl bg-[#e8f5f0] text-[#1C7D5A] flex items-center justify-center">
          <Users className="w-4 h-4" />
        </div>
        <div className="leading-tight">
          <span className="text-xs font-extrabold text-slate-800 block">
            সন্তান নির্বাচন
          </span>
          <span className="text-[11px] font-semibold text-slate-400">
            মোট {toBnNumber(guardianChildren.length)} জন সংযুক্ত
          </span>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {allowAll && guardianChildren.length > 1 && (
          <button
            type="button"
            onClick={() => handleSelect("all")}
            className={`px-3.5 py-2 rounded-[8px] text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
              currentId === "all"
                ? "bg-[#123628] text-white border-[#123628] shadow-xs"
                : "bg-slate-50 text-slate-600 border-slate-200 hover:border-[#1C7D5A]/50 hover:text-[#123628]"
            }`}
          >
            <span>সকল সন্তান ({toBnNumber(guardianChildren.length)})</span>
            {currentId === "all" && <CheckCircle2 className="w-3.5 h-3.5 text-[#F2B83B]" />}
          </button>
        )}

        {guardianChildren.map((child) => {
          const isActive = String(currentId) === String(child.id);
          return (
            <button
              key={child.id}
              type="button"
              onClick={() => handleSelect(child)}
              className={`px-3 py-1.5 rounded-[8px] text-left border transition-all cursor-pointer flex items-center gap-2.5 ${
                isActive
                  ? "bg-[#1C7D5A] text-white border-[#1C7D5A] shadow-xs"
                  : "bg-slate-50 text-slate-800 border-slate-200 hover:border-[#1C7D5A]/50 hover:bg-white"
              }`}
            >
              <div
                className={`w-7 h-7 rounded-full text-[11px] font-extrabold flex items-center justify-center overflow-hidden shrink-0 ${
                  isActive
                    ? "bg-white/20 text-white border border-white/30"
                    : "bg-[#e8f5f0] text-[#123628]"
                }`}
              >
                {child.photo ? (
                  <img
                    src={child.photo}
                    alt={child.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  child.initials
                )}
              </div>
              <div className="leading-tight">
                <p className="text-xs font-extrabold">{child.name}</p>
                <p
                  className={`text-[10px] font-semibold ${
                    isActive ? "text-emerald-100" : "text-slate-500"
                  }`}
                >
                  {child.class || "শ্রেণি"}
                  {child.section ? ` (${child.section})` : ""}
                  {child.roll ? ` • রোল ${toBnNumber(child.roll)}` : ""}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};

export default ChildSelectorBar;
