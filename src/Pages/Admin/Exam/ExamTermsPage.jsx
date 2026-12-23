import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { FileText } from "lucide-react";
import ExamSubPageShell, { useExamBootstrap } from "../../../components/Exam/ExamSubPageShell";
import ExamTermsPanel from "../../../components/Exam/ExamTermsPanel";

const ExamTermsPage = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const { examNames, refreshing, refetch } = useExamBootstrap();
  const [refreshToken, setRefreshToken] = useState(0);
  const [autoOpenAddToken, setAutoOpenAddToken] = useState(0);

  useEffect(() => {
    if (searchParams.get("new") === "1") {
      setAutoOpenAddToken((prev) => prev + 1);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const handleRefresh = () => {
    refetch(true);
    setRefreshToken((prev) => prev + 1);
  };

  return (
    <ExamSubPageShell
      title="পরীক্ষা তৈরি ও ব্যবস্থাপনা"
      subtitle="নতুন পরীক্ষা তৈরি, শিক্ষাবর্ষ, সময়সীমা ও ফলাফল প্রকাশ নিয়ন্ত্রণ করুন।"
      icon={FileText}
      onRefresh={handleRefresh}
      refreshing={refreshing}
    >
      <ExamTermsPanel
        examNames={examNames}
        refreshToken={refreshToken}
        autoOpenAddToken={autoOpenAddToken}
        onDataChange={() => refetch(true)}
      />
    </ExamSubPageShell>
  );
};

export default ExamTermsPage;
