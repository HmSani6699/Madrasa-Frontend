import { useSearchParams } from "react-router-dom";
import {
  CalendarDays,
  BookOpen,
  UserCheck,
  BarChart3,
  ClipboardCheck,
  Calendar,
  GraduationCap,
  Users,
  FileText,
  Bell,
  MessageSquare,
  Award,
} from "lucide-react";
import { TeacherSegmentedTabs } from "../../components/Teacher/TeacherUI";
import MySchedule from "./MySchedule";
import MySubjects from "./MySubjects";
import MarkAttendance from "./MarkAttendance";
import TeacherAttendanceReport from "./AttendanceReport";
import HomeworkManager from "./HomeworkManager";
import HomeworkEvaluation from "./HomeworkEvaluation";
import TeacherExamSchedule from "./ExamSchedule";
import Gradebook from "./Gradebook";
import PublishedResults from "./PublishedResults";
import TeacherStudentList from "./StudentList";
import TeacherLeaveRequests from "./LeaveRequests";
import TeacherNoticeBoard from "./NoticeBoard";
import TeacherMessages from "./TeacherMessages";

const HubSwitcher = ({ tabs, defaultTab }) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const current = searchParams.get("tab");
  const activeTab = tabs.some((t) => t.id === current) ? current : defaultTab;
  const activeItem = tabs.find((t) => t.id === activeTab) || tabs[0];

  return (
    <div className="space-y-4">
      <div className="print:hidden">
        <TeacherSegmentedTabs
          tabs={tabs.map(({ id, label, icon }) => ({ id, label, icon }))}
          activeTab={activeTab}
          onChange={(tab) => setSearchParams({ tab }, { replace: true })}
        />
      </div>
      {activeItem.render()}
    </div>
  );
};

export const TeacherAcademicsHub = () => (
  <HubSwitcher
    defaultTab="schedule"
    tabs={[
      { id: "schedule", label: "আমার রুটিন", icon: CalendarDays, render: () => <MySchedule /> },
      { id: "subjects", label: "পাঠ্যবিষয় ও সিলেবাস", icon: BookOpen, render: () => <MySubjects /> },
    ]}
  />
);

export const TeacherAttendanceHub = () => (
  <HubSwitcher
    defaultTab="daily"
    tabs={[
      { id: "daily", label: "দৈনিক হাজিরা", icon: UserCheck, render: () => <MarkAttendance /> },
      { id: "report", label: "মাসিক রিপোর্ট", icon: BarChart3, render: () => <TeacherAttendanceReport /> },
    ]}
  />
);

export const TeacherHomeworkHub = () => (
  <HubSwitcher
    defaultTab="manage"
    tabs={[
      { id: "manage", label: "বাড়ির কাজ তালিকা", icon: BookOpen, render: () => <HomeworkManager /> },
      { id: "evaluation", label: "মূল্যায়ন ও রিপোর্ট", icon: ClipboardCheck, render: () => <HomeworkEvaluation /> },
    ]}
  />
);

export const TeacherExamsHub = () => (
  <HubSwitcher
    defaultTab="schedule"
    tabs={[
      { id: "schedule", label: "পরীক্ষার সময়সূচী", icon: Calendar, render: () => <TeacherExamSchedule /> },
      { id: "marks", label: "নম্বর এন্ট্রি", icon: GraduationCap, render: () => <Gradebook /> },
      { id: "results", label: "প্রকাশিত ফলাফল", icon: Award, render: () => <PublishedResults /> },
    ]}
  />
);

export const TeacherStudentsHub = () => (
  <HubSwitcher
    defaultTab="list"
    tabs={[
      { id: "list", label: "শিক্ষার্থী তালিকা", icon: Users, render: () => <TeacherStudentList /> },
      { id: "leave", label: "ছুটির আবেদন", icon: FileText, render: () => <TeacherLeaveRequests /> },
    ]}
  />
);

export const TeacherConnectHub = () => (
  <HubSwitcher
    defaultTab="notices"
    tabs={[
      { id: "notices", label: "নোটিশ বোর্ড", icon: Bell, render: () => <TeacherNoticeBoard /> },
      { id: "messages", label: "অভিভাবক বার্তা", icon: MessageSquare, render: () => <TeacherMessages /> },
    ]}
  />
);
