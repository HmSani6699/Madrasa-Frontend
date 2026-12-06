import { Link } from "react-router-dom";
import { PenTool } from "lucide-react";
import PanelNoticesCard from "../../components/Dashboard/PanelNoticesCard";

const StaffDashboard = () => {
  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-500">
      <div className="bg-surface border border-border rounded-2xl p-6 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-fg-main">Staff Dashboard</h1>
          <p className="text-xs text-fg-muted mt-1">
            মাদ্রাসা প্রশাসনের সর্বশেষ নোটিশ ও ইভেন্টসমূহ
          </p>
        </div>
        <Link
          to="/staff/profile"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#1C7D5A] hover:bg-[#123628] text-white text-xs font-bold transition-colors w-fit"
        >
          <PenTool className="w-4 h-4" />
          প্রোফাইল ও স্বাক্ষর সেটিংস
        </Link>
      </div>
      <PanelNoticesCard title="নোটিশ ও ইভেন্ট বোর্ড" limit={10} />
    </div>
  );
};

export default StaffDashboard;
