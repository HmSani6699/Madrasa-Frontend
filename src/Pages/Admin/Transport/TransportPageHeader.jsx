import { Link } from "react-router-dom";
import { AlertTriangle, ArrowLeft, Bus } from "lucide-react";
import { toBnNumber } from "../../../utils/admissionHelpers";

const TransportPageHeader = ({
  title,
  subtitle,
  icon = Bus,
  expiryAlerts = [],
  rightActions = null,
}) => {
  const IconComp = icon;
  return (
    <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0e3f2d] via-[#176448] to-[#3a8d6b] px-6 py-5 sm:px-7 sm:py-6 shadow-[0_14px_30px_-14px_rgba(18,54,40,0.42)]">
      <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
        <div className="absolute -top-14 -right-10 w-56 h-56 rounded-full bg-white/10 blur-2xl" />
        <div className="absolute -bottom-16 left-1/3 w-64 h-64 rounded-full bg-[#F2B83B]/15 blur-3xl" />
      </div>

      <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <Link
              to="/admin/transport"
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-white/15 hover:bg-white/25 border border-white/20 text-[11px] font-bold text-white transition-colors backdrop-blur-xs"
            >
              <ArrowLeft className="w-3 h-3" />
              ট্রান্সপোর্ট হোম
            </Link>
            <span className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/12 border border-white/15 text-[11px] font-bold text-white/95 backdrop-blur-xs">
              <IconComp className="w-3.5 h-3.5 text-[#F2B83B]" />
              ট্রান্সপোর্ট ম্যানেজমেন্ট
            </span>
          </div>
          <h1 className="text-xl sm:text-[26px] font-extrabold text-white tracking-tight leading-tight">
            {title || "ট্রান্সপোর্ট ম্যানেজমেন্ট"}
          </h1>
          {subtitle && (
            <p className="text-xs sm:text-sm font-medium text-white/80 max-w-2xl">
              {subtitle}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {expiryAlerts.length > 0 && (
            <div
              title={expiryAlerts
                .map((a) => `${a.vehicle_no}: ${a.doc_type} (${a.expiry_date})`)
                .join("\n")}
              className="px-3 py-2 bg-[#F2B83B]/20 border border-[#F2B83B]/45 text-white rounded-[8px] text-xs font-bold inline-flex items-center gap-1.5 backdrop-blur-xs cursor-help"
            >
              <AlertTriangle className="w-4 h-4 text-[#F2B83B]" />
              মেয়াদ সতর্কতা ({toBnNumber(expiryAlerts.length)})
            </div>
          )}
          {rightActions}
        </div>
      </div>
    </div>
  );
};

export default TransportPageHeader;
