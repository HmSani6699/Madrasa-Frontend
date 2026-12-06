import { Link, useLocation } from "react-router-dom";
import {
  BookOpen,
  LayoutDashboard,
  ClipboardEdit,
  CalendarRange,
  FileBarChart2,
  ArrowLeft,
} from "lucide-react";

const HifzPageHeader = ({ basePath = "/admin/hifz", rightActions = null }) => {
  const location = useLocation();

  const tabs = [
    {
      label: "ড্যাশবোর্ড",
      path: `${basePath}/dashboard`,
      icon: LayoutDashboard,
    },
    {
      label: "দৈনিক এন্ট্রি",
      path: `${basePath}/daily-entry`,
      icon: ClipboardEdit,
    },
    {
      label: "সাপ্তাহিক খাতা",
      path: `${basePath}/weekly-khata`,
      icon: CalendarRange,
    },
    {
      label: "মাসিক রিপোর্ট ও প্রিন্ট",
      path: `${basePath}/monthly-report`,
      icon: FileBarChart2,
    },
  ];

  return (
    <div className="flex items-center justify-between">
      {/* Brand Header Banner matching Madrasa Sheba #123628 -> #1C7D5A + #EAB33C */}
      <div className="relative overflow-hidden">
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-white/15 border border-white/20 flex items-center justify-center shrink-0 text-[#EAB33C] shadow-inner">
              <ArrowLeft className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h1 className="text-xl md:text-2xl font-bold tracking-tight">
                  হিফজ তথ্য খাতা
                </h1>

              </div>
            </div>
          </div>

          {rightActions && <div className="flex flex-wrap items-center gap-2">{rightActions}</div>}
        </div>
      </div>

      {/* Sub-Navigation Pills */}
      <div className="flex flex-wrap items-center gap-2">
        {tabs.map((tab) => {
          const active = location.pathname === tab.path;
          const IconComp = tab.icon;
          return (
            <Link
              key={tab.path}
              to={tab.path}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-[8px] text-sm font-semibold transition-all border ${active
                ? "bg-[#1C7D5A] text-white border-[#1C7D5A] shadow-sm shadow-[#1C7D5A]/25"
                : "bg-surface text-fg-muted border-border hover:border-[#1C7D5A]/40 hover:text-[#1C7D5A] hover:bg-primary-light/50 dark:hover:bg-[#1C7D5A]/15"
                }`}
            >
              <IconComp className="w-4 h-4" />
              <span>{tab.label}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
};

export default HifzPageHeader;
