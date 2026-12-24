import { useSearchParams } from "react-router-dom";
import { CalendarCheck, CalendarDays, FileText } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import ChildSelectorBar from "../../components/Guardian/ChildSelectorBar";
import { GuardianHero, GuardianSegmentedTabs } from "../../components/Guardian/GuardianTabs";
import GuardianAttendance from "./Attendance";
import LeaveApplication from "./LeaveApplication";

const AttendanceHub = () => {
  const { activeChild } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") === "leave" ? "leave" : "report";

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      <GuardianHero
        eyebrow="উপস্থিতি ব্যবস্থাপনা"
        title="উপস্থিতি ও ছুটি"
        subtitle={
          activeChild
            ? `${activeChild.name} • মাসিক হাজিরা ক্যালেন্ডার, ট্রেন্ড ও ছুটির আবেদন`
            : "সন্তানের দৈনিক হাজিরা ও ছুটির আবেদন ব্যবস্থাপনা"
        }
        icon={CalendarCheck}
      />

      <ChildSelectorBar compact />

      <GuardianSegmentedTabs
        tabs={[
          { id: "report", label: "মাসিক উপস্থিতি ও ট্রেন্ড", icon: CalendarDays },
          { id: "leave", label: "ছুটির আবেদন", icon: FileText },
        ]}
        activeTab={activeTab}
        onChange={(tab) => setSearchParams({ tab }, { replace: true })}
      />

      {activeTab === "report" ? (
        <GuardianAttendance embedded />
      ) : (
        <LeaveApplication embedded />
      )}
    </div>
  );
};

export default AttendanceHub;
