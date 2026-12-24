import { useSearchParams } from "react-router-dom";
import { Award, ClipboardCheck } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import ChildSelectorBar from "../../components/Guardian/ChildSelectorBar";
import { GuardianHero, GuardianSegmentedTabs } from "../../components/Guardian/GuardianTabs";
import GuardianExamResults from "./ExamResults";
import GuardianExamSchedule from "./ExamSchedule";

const ExamsHub = () => {
  const { activeChild } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") === "schedule" ? "schedule" : "results";

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      <GuardianHero
        eyebrow="মূল্যায়ন ও ফলাফল"
        title="পরীক্ষা ও ফলাফল"
        subtitle={
          activeChild
            ? `${activeChild.name} • মার্কশিট, মেধাক্রম বিশ্লেষণ ও পরীক্ষার সময়সূচী`
            : "পরীক্ষার সময়সূচী, ফলাফল ও শ্রেণি তুলনামূলক বিশ্লেষণ"
        }
        icon={Award}
      />

      <div className="print:hidden">
        <ChildSelectorBar compact />
      </div>

      <GuardianSegmentedTabs
        tabs={[
          { id: "results", label: "ফলাফল ও মার্কশিট", icon: Award },
          { id: "schedule", label: "পরীক্ষার সময়সূচী", icon: ClipboardCheck },
        ]}
        activeTab={activeTab}
        onChange={(tab) => setSearchParams({ tab }, { replace: true })}
      />

      {activeTab === "results" ? (
        <GuardianExamResults embedded />
      ) : (
        <GuardianExamSchedule embedded />
      )}
    </div>
  );
};

export default ExamsHub;
