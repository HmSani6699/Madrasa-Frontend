/**
 * Shared madrasa-theme Hero Banner & Segmented Tab Bar for Guardian Hub pages.
 */
export const GuardianHero = ({
  eyebrow,
  title,
  subtitle,
  icon: Icon,
  actions = null,
}) => (
  <div className="print:hidden relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0e3f2d] via-[#176448] to-[#3a8d6b] px-5 py-6 sm:px-7 sm:py-6 shadow-[0_14px_30px_-14px_rgba(18,54,40,0.42)] text-white">
    <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-2xl">
      <div className="absolute -right-14 -top-14 h-52 w-52 rounded-full bg-white/10 blur-2xl" />
      <div className="absolute -bottom-16 left-1/3 h-44 w-44 rounded-full bg-[#F2B83B]/15 blur-3xl" />
    </div>
    <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
      <div className="flex items-start sm:items-center gap-3.5 min-w-0">
        {Icon && (
          <div className="w-12 h-12 rounded-2xl bg-white/12 border border-white/20 backdrop-blur-xs flex items-center justify-center shrink-0">
            <Icon className="w-6 h-6 text-[#F2B83B]" />
          </div>
        )}
        <div className="min-w-0">
          {eyebrow && (
            <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-white/12 border border-white/15 text-[11px] font-bold text-white/95 backdrop-blur-xs mb-1.5">
              {eyebrow}
            </span>
          )}
          <h1 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight leading-tight">
            {title}
          </h1>
          {subtitle && (
            <p className="text-xs sm:text-sm text-emerald-50/85 font-medium mt-0.5 truncate">
              {subtitle}
            </p>
          )}
        </div>
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  </div>
);

export const GuardianSegmentedTabs = ({ tabs, activeTab, onChange }) => (
  <div className="print:hidden overflow-x-auto pb-1">
    <div className="inline-flex items-center gap-1 bg-[#f1f4f2] p-1 rounded-full border border-slate-200/70">
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onChange(tab.id)}
            className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer inline-flex items-center gap-1.5 ${
              active
                ? "bg-white text-[#123628] shadow-xs"
                : "text-slate-600 hover:text-[#123628]"
            }`}
          >
            {Icon && (
              <Icon className={`w-4 h-4 ${active ? "text-[#1C7D5A]" : "text-slate-400"}`} />
            )}
            <span>{tab.label}</span>
            {typeof tab.badge === "number" && tab.badge > 0 && (
              <span
                className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                  active ? "bg-[#e8f5f0] text-[#1C7D5A]" : "bg-slate-200/80 text-slate-600"
                }`}
              >
                {tab.badge}
              </span>
            )}
          </button>
        );
      })}
    </div>
  </div>
);
