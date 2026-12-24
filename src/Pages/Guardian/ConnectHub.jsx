import { useSearchParams } from "react-router-dom";
import { MessageSquare, Bell } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import ChildSelectorBar from "../../components/Guardian/ChildSelectorBar";
import { GuardianHero, GuardianSegmentedTabs } from "../../components/Guardian/GuardianTabs";
import GuardianNoticeBoard from "./NoticeBoard";
import GuardianCommunication from "./Communication";

const ConnectHub = () => {
  const { activeChild } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get("tab") === "messages" ? "messages" : "notices";

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      <GuardianHero
        eyebrow="যোগাযোগ কেন্দ্র"
        title="যোগাযোগ ও নোটিশ"
        subtitle={
          activeChild
            ? `${activeChild.name} • মাদ্রাসার বিজ্ঞপ্তি ও শিক্ষকদের সাথে সরাসরি যোগাযোগ`
            : "মাদ্রাসার বিজ্ঞপ্তি, ইভেন্ট ও শিক্ষকদের সাথে বার্তা আদান-প্রদান"
        }
        icon={MessageSquare}
      />

      {activeTab === "messages" && <ChildSelectorBar compact />}

      <GuardianSegmentedTabs
        tabs={[
          { id: "notices", label: "নোটিশ ও ইভেন্ট", icon: Bell },
          { id: "messages", label: "শিক্ষক ও অফিস", icon: MessageSquare },
        ]}
        activeTab={activeTab}
        onChange={(tab) => setSearchParams({ tab }, { replace: true })}
      />

      {activeTab === "notices" ? (
        <GuardianNoticeBoard embedded />
      ) : (
        <GuardianCommunication embedded />
      )}
    </div>
  );
};

export default ConnectHub;
