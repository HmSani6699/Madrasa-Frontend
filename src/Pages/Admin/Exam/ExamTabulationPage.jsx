import { useState } from "react";
import { Trophy } from "lucide-react";
import ExamSubPageShell, { useExamBootstrap } from "../../../components/Exam/ExamSubPageShell";
import ExamTabulationPanel from "../../../components/Exam/ExamTabulationPanel";

const ExamTabulationPage = () => {
  const { exams, classes, refreshing, refetch } = useExamBootstrap();
  const [refreshToken, setRefreshToken] = useState(0);

  const handleRefresh = () => {
    refetch(true);
    setRefreshToken((prev) => prev + 1);
  };

  return (
    <ExamSubPageShell
      title="ফলাফল প্রকাশ ও মেধা তালিকা"
      subtitle="ট্যাবুলেশন শিট, GPA, পাসের হার, মেধাক্রম এবং একক মার্কশিট প্রিন্ট পরিচালনা করুন।"
      icon={Trophy}
      onRefresh={handleRefresh}
      refreshing={refreshing}
    >
      <ExamTabulationPanel
        exams={exams}
        classes={classes}
        refreshToken={refreshToken}
        onDataChange={() => refetch(true)}
      />
    </ExamSubPageShell>
  );
};

export default ExamTabulationPage;
