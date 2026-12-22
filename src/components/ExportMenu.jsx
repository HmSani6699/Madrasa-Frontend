import { useState, useEffect, useRef } from "react";
import { Download, ChevronDown, Printer, FileSpreadsheet } from "lucide-react";

/**
 * Standardized Export dropdown button matching EmployeeList (/admin/employee/list).
 */
const ExportMenu = ({
  onExportPDF,
  onExportExcel,
  onExportCSV,
  disabled = false,
  pdfLoading = false,
  label = "Export",
  pdfLabel = "Export PDF",
  preparingLabel = "Preparing...",
  excelLabel = "Export Excel",
  csvLabel = "Export CSV",
  className = "",
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => {
    if (!isOpen) return;

    const handleOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    };

    document.addEventListener("mousedown", handleOutside);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const handleAction = (handler) => {
    setIsOpen(false);
    handler?.();
  };

  return (
    <div className={`relative ${className}`} ref={menuRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        className="px-4 py-2 bg-white  text-slate-700 hover:border-[#1C7D5A] hover:text-[#1C7D5A] rounded-[8px] font-semibold flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shadow-xs"
      >
        <Download className="w-4 h-4 text-[#1C7D5A]" />
        <span>{label}</span>
        <ChevronDown
          className={`w-4 h-4 transition-transform duration-200 ${isOpen ? "rotate-180" : ""
            }`}
        />
      </button>

      {isOpen && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-52 bg-white border border-slate-200 rounded-xl shadow-xl z-50 py-1.5 animate-in fade-in zoom-in-95 duration-150"
        >
          {onExportPDF && (
            <button
              type="button"
              role="menuitem"
              disabled={pdfLoading}
              onClick={() => handleAction(onExportPDF)}
              className="w-full px-3.5 py-2.5 text-left text-sm font-semibold text-slate-700 hover:bg-[#1C7D5A]/10 hover:text-[#1C7D5A] flex items-center justify-between transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span className="flex items-center gap-2.5">
                <Printer className="w-4 h-4 text-rose-500" />
                {pdfLoading ? preparingLabel : pdfLabel}
              </span>
              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                .pdf
              </span>
            </button>
          )}
          {onExportExcel && (
            <button
              type="button"
              role="menuitem"
              onClick={() => handleAction(onExportExcel)}
              className="w-full px-3.5 py-2.5 text-left text-sm font-semibold text-slate-700 hover:bg-[#1C7D5A]/10 hover:text-[#1C7D5A] flex items-center justify-between transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <FileSpreadsheet className="w-4 h-4 text-[#1C7D5A]" />
                {excelLabel}
              </span>
              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                .xlsx
              </span>
            </button>
          )}
          {onExportCSV && (
            <button
              type="button"
              role="menuitem"
              onClick={() => handleAction(onExportCSV)}
              className="w-full px-3.5 py-2.5 text-left text-sm font-semibold text-slate-700 hover:bg-[#1C7D5A]/10 hover:text-[#1C7D5A] flex items-center justify-between transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2.5">
                <Download className="w-4 h-4 text-blue-600" />
                {csvLabel}
              </span>
              <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-slate-100 text-slate-500">
                .csv
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  );
};

export default ExportMenu;
