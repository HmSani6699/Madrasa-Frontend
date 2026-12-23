import { useState } from "react";
import { CalendarDays } from "lucide-react";
import ExamSubPageShell, { useExamBootstrap } from "../../../components/Exam/ExamSubPageShell";
import ExamSchedulesPanel from "../../../components/Exam/ExamSchedulesPanel";

const ExamSchedulesPage = () => {
  const { exams, classes, refreshing, refetch } = useExamBootstrap();
  const [refreshToken, setRefreshToken] = useState(0);

  const handleRefresh = () => {
    refetch(true);
    setRefreshToken((prev) => prev + 1);
  };

  return (
    <ExamSubPageShell
      title="পরীক্ষার সময়সূচি (রুটিন)"
      subtitle="শ্রেণি ও বিষয়ভিত্তিক পরীক্ষার তারিখ, সময়, রুম ও পূর্ণ নম্বর নির্ধারণ করুন।"
      icon={CalendarDays}
      onRefresh={handleRefresh}
      refreshing={refreshing}
    >
      <ExamSchedulesPanel
        exams={exams}
        classes={classes}
        refreshToken={refreshToken}
        onDataChange={() => refetch(true)}
      />
    </ExamSubPageShell>
  );
};

export default ExamSchedulesPage;
