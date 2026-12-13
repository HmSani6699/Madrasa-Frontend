import { AlertTriangle, ArrowLeft, Bus } from "lucide-react";

const TransportPageHeader = ({
  title,
  subtitle,
  icon = Bus,
  expiryAlerts = [],
  rightActions = null,
}) => {
  const IconComp = icon;
  return (
    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
      <button
        type="button"
        className="flex items-center gap-2 text-[18px] font-semibold"
      >
        <ArrowLeft className="w-8 h-8 text-[#1C7D5A]" />
        <h1 className="text-[20px] font-black text-slate-800 flex items-center gap-3">
          ট্রান্সপোর্ট ম্যানেজমেন্ট
        </h1>
      </button>

      <div className="flex flex-wrap items-center gap-2">
        {expiryAlerts.length > 0 && (
          <div
            title={expiryAlerts
              .map((a) => `${a.vehicle_no}: ${a.doc_type} (${a.expiry_date})`)
              .join("\n")}
            className="px-3 py-2 bg-amber-50 border border-amber-300 text-amber-800 rounded-lg text-xs font-bold flex items-center gap-1.5"
          >
            <AlertTriangle className="w-4 h-4 text-amber-600" />
            ডকুমেন্ট মেয়াদ সতর্কতা ({expiryAlerts.length})
          </div>
        )}
        {rightActions}
      </div>
    </div>
  );
};

export default TransportPageHeader;
