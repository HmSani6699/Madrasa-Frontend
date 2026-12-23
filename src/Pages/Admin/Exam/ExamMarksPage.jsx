import { useState } from "react";
import { FileEdit } from "lucide-react";
import ExamSubPageShell, { useExamBootstrap } from "../../../components/Exam/ExamSubPageShell";
import ExamMarksPanel from "../../../components/Exam/ExamMarksPanel";

const ExamMarksPage = () => {
  const { exams, classes, refreshing, refetch } = useExamBootstrap();
  const [refreshToken, setRefreshToken] = useState(0);

  const handleRefresh = () => {
    refetch(true);
    setRefreshToken((prev) => prev + 1);
  };

  return (
    <ExamSubPageShell
      title="নম্বর এন্ট্রি (Mark Entry)"
      subtitle="শ্রেণি ও বিষয়ভিত্তিক শিক্ষার্থীদের নম্বর, অনুপস্থিতি ও মন্তব্য দ্রুত সংরক্ষণ করুন।"
      icon={FileEdit}
      onRefresh={handleRefresh}
      refreshing={refreshing}
    >
      <ExamMarksPanel
        exams={exams}
        classes={classes}
        refreshToken={refreshToken}
        onDataChange={() => refetch(true)}
      />
    </ExamSubPageShell>
  );
};

export default ExamMarksPage;
