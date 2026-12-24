import { useSearchParams } from "react-router-dom";
import { GraduationCap, BookOpen, Calendar, BookCheck } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import ChildSelectorBar from "../../components/Guardian/ChildSelectorBar";
import { GuardianHero, GuardianSegmentedTabs } from "../../components/Guardian/GuardianTabs";
import GuardianSubjectList from "./SubjectList";
import GuardianClassRoutine from "./ClassRoutine";
import GuardianHomeworkTab from "../../components/Guardian/GuardianHomeworkTab";

const TABS = [
  { id: "homework", label: "বাড়ির কাজ", icon: BookCheck },
  { id: "routine", label: "ক্লাস রুটিন", icon: Calendar },
  { id: "subjects", label: "বিষয় ও সিলেবাস", icon: BookOpen },
];

const AcademicsHub = () => {
  const { activeChild } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get("tab") || "subjects";
  const activeTab = TABS.some((t) => t.id === rawTab) ? rawTab : "subjects";

  const handleTabChange = (nextTab) => {
    setSearchParams({ tab: nextTab }, { replace: true });
  };

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      <GuardianHero
        eyebrow="একাডেমিক পোর্টাল"
        title="পড়াশোনা ও রুটিন"
        subtitle={
          activeChild
            ? `${activeChild.name} • ${activeChild.class || "শ্রেণি"}${activeChild.section ? ` (${activeChild.section})` : ""
            }`
            : "বিষয় তালিকা, সাপ্তাহিক ক্লাস রুটিন এবং দৈনিক বাড়ির কাজ"
        }
        icon={GraduationCap}
      />

      <ChildSelectorBar compact />

      <GuardianSegmentedTabs
        tabs={[
          { id: "subjects", label: "বিষয় ও সিলেবাস", icon: BookOpen },
          { id: "routine", label: "ক্লাস রুটিন", icon: Calendar },
          { id: "homework", label: "বাড়ির কাজ", icon: BookCheck },
        ]}
        activeTab={activeTab}
        onChange={handleTabChange}
      />

      {activeTab === "subjects" && <GuardianSubjectList embedded />}
      {activeTab === "routine" && <GuardianClassRoutine embedded />}
      {activeTab === "homework" && <GuardianHomeworkTab activeChild={activeChild} />}
    </div>
  );
};

export default AcademicsHub;
