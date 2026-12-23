const TransportKpiCards = ({ cards }) => (
  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
    {cards.map((card, idx) => {
      const Icon = card.icon;
      return (
        <div
          key={idx}
          className="bg-white rounded-2xl border border-slate-100 p-4 sm:p-5 shadow-[0_6px_20px_-14px_rgba(15,23,42,0.14)] hover:border-[#1C7D5A]/30 transition-all"
        >
          <div className="flex items-start justify-between gap-2">
            <p className="text-xs font-bold text-slate-500 leading-snug">
              {card.title}
            </p>
            {Icon && (
              <div className={`w-9 h-9 rounded-xl ${card.bg || "bg-[#e8f5f0]"} ${card.color || "text-[#1C7D5A]"} flex items-center justify-center shrink-0`}>
                <Icon className="w-4.5 h-4.5" />
              </div>
            )}
          </div>
          <div className="mt-2">
            <h3 className="text-xl sm:text-[24px] font-black text-slate-900 tracking-tight leading-tight">
              {card.value}
            </h3>
            {card.subtitle && (
              <p className="text-[11px] font-semibold text-slate-400 mt-1 truncate" title={card.subtitle}>
                {card.subtitle}
              </p>
            )}
          </div>
        </div>
      );
    })}
  </div>
);

export default TransportKpiCards;
