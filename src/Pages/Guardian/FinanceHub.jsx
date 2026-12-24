import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Wallet, Receipt, History, Bus } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import ChildSelectorBar from "../../components/Guardian/ChildSelectorBar";
import { GuardianHero, GuardianSegmentedTabs } from "../../components/Guardian/GuardianTabs";
import FeesAndDues from "./FeesAndDues";
import PaymentHistory from "./PaymentHistory";
import GuardianServicesTab from "../../components/Guardian/GuardianServicesTab";

const FinanceHub = () => {
  const { guardianChildren, activeChild } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawTab = searchParams.get("tab") || "dues";
  const activeTab = ["dues", "history", "services"].includes(rawTab) ? rawTab : "dues";

  const [scope, setScope] = useState(() =>
    guardianChildren.length > 1 ? "all" : activeChild?.id || "all"
  );

  useEffect(() => {
    if (guardianChildren.length === 1 && activeChild?.id) {
      setScope(activeChild.id);
    }
  }, [guardianChildren.length, activeChild?.id]);

  return (
    <div className="space-y-5 pb-8 animate-in fade-in duration-300">
      <GuardianHero
        eyebrow="হিসাব ও সুবিধা"
        title="ফি, পেমেন্ট ও সেবা"
        subtitle="একাডেমিক, বোর্ডিং ও পরিবহন বিল, রসিদ এবং দৈনিক মিল/যাতায়াত তথ্য"
        icon={Wallet}
      />

      {activeTab === "services" ? (
        <ChildSelectorBar compact />
      ) : (
        <ChildSelectorBar allowAll selectedScope={scope} onScopeChange={setScope} />
      )}

      <GuardianSegmentedTabs
        tabs={[
          { id: "dues", label: "ফি ও বকেয়া", icon: Receipt },
          { id: "history", label: "পেমেন্ট ইতিহাস ও রসিদ", icon: History },
          { id: "services", label: "বোর্ডিং, পরিবহন ও লাইব্রেরি", icon: Bus },
        ]}
        activeTab={activeTab}
        onChange={(tab) => setSearchParams({ tab }, { replace: true })}
      />

      {activeTab === "dues" && (
        <FeesAndDues embedded scope={scope} onScopeChange={setScope} />
      )}
      {activeTab === "history" && (
        <PaymentHistory embedded scope={scope} onScopeChange={setScope} />
      )}
      {activeTab === "services" && <GuardianServicesTab activeChild={activeChild} />}
    </div>
  );
};

export default FinanceHub;
