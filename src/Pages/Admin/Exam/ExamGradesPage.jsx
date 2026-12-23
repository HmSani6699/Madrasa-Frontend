import { useState } from "react";
import { Award } from "lucide-react";
import ExamSubPageShell, { useExamBootstrap } from "../../../components/Exam/ExamSubPageShell";
import ExamGradesPanel from "../../../components/Exam/ExamGradesPanel";

const ExamGradesPage = () => {
  const { refreshing, refetch } = useExamBootstrap();
  const [refreshToken, setRefreshToken] = useState(0);

  const handleRefresh = () => {
    refetch(true);
    setRefreshToken((prev) => prev + 1);
  };

  return (
    <ExamSubPageShell
      title="গ্রেড স্কেল ব্যবস্থাপনা"
      subtitle="পরীক্ষার গ্রেড, জিপিএ পয়েন্ট ও নম্বর সীমা নির্ধারণ করুন।"
      icon={Award}
      onRefresh={handleRefresh}
      refreshing={refreshing}
    >
      <ExamGradesPanel
        refreshToken={refreshToken}
        onDataChange={() => refetch(true)}
      />
    </ExamSubPageShell>
  );
};

export default ExamGradesPage;
