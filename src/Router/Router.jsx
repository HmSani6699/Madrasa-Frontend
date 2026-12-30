import { createBrowserRouter, Navigate, useLocation } from "react-router-dom";
// import Login from "../Pages/Auth/Login";
import AuthLayout from "../layouts/AuthLayout";
import MainLayout from "../layouts/MainLayout";
import ProtectedRoute from "./ProtectedRoute";

// Role-Based Dashboards
import SuperAdminDashboard from "../Pages/SuperAdmin/Dashboard";
import MadrasaList from "../Pages/SuperAdmin/MadrasaList";
import Settings from "../Pages/SuperAdmin/Settings";
import PlanList from "../Pages/SuperAdmin/PlanList";
import BillingList from "../Pages/SuperAdmin/BillingList";
import SmsSettings from "../Pages/SuperAdmin/SmsSettings";
import ReviewSettings from "../Pages/SuperAdmin/ReviewSettings";
import AdditionalServicesSettings from "../Pages/SuperAdmin/AdditionalServicesSettings";
import AdminDashboard from "../Pages/Admin/Dashboard";
import ReportsCenterPage from "../Pages/Admin/ReportsCenterPage";
import SmsPortal from "../Pages/Admin/SmsPortal";
import Placeholder from "../Pages/Admin/Placeholder";
import { adminNavigation } from "../navigation/adminNavigation";
import { teacherNavigation } from "../navigation/teacherNavigation";
import { studentNavigation } from "../navigation/studentNavigation";
import { guardianNavigation } from "../navigation/guardianNavigation";
import { talimatNavigation } from "../navigation/talimatNavigation";
import { accountingNavigation } from "../navigation/accountingNavigation";
import TalimatDashboard from "../Pages/Talimat/Dashboard";
import AccountingDashboard from "../Pages/Accounting/Dashboard";
import TeachersDashboard from "../Pages/Teachers/Dashboard";
import StudentsDashboard from "../Pages/Students/Dashboard";
import StaffDashboard from "../Pages/Staff/Dashboard";
import {
  TeacherAcademicsHub,
  TeacherAttendanceHub,
  TeacherHomeworkHub,
  TeacherExamsHub,
  TeacherStudentsHub,
  TeacherConnectHub,
} from "../Pages/Teachers/TeacherHubs";
import PanelNoticeBoard from "../Pages/Common/PanelNoticeBoard";
import PanelProfilePage from "../Pages/Common/PanelProfilePage";
import TeacherProfile from "../Pages/Teachers/Profile";
import TeacherPayroll from "../Pages/Teachers/TeacherPayroll";
import FrontendManager from "../Pages/Admin/FrontendManager";
import OnlineAdmissionList from "../Pages/Admin/OnlineAdmissionList";
import CreateAdmission from "../Pages/Admin/CreateAdmission";
import StudentList from "../Pages/Admin/StudentList";
import StudentProfile from "../Pages/Admin/StudentProfile";
import DeactivatedStudentList from "../Pages/Admin/DeactivatedStudentList";
import ParentList from "../Pages/Admin/ParentList";
import DeactivatedParentList from "../Pages/Admin/DeactivatedParentList";
import EmployeeList from "../Pages/Admin/EmployeeList";
import DepartmentList from "../Pages/Admin/DepartmentList";
import DesignationList from "../Pages/Admin/DesignationList";
import DeactivatedEmployeeList from "../Pages/Admin/DeactivatedEmployeeList";
import CreateEmployee from "../Pages/Admin/CreateEmployee";
import AttendanceDashboard from "../Pages/Admin/AttendanceDashboard";
import TakeAttendance from "../Pages/Admin/TakeAttendance";
import StudentAttendance from "../Pages/Admin/StudentAttendance";
import EmployeeAttendance from "../Pages/Admin/EmployeeAttendance";
import ExamAttendance from "../Pages/Admin/ExamAttendance";
import AssignTeacher from "../Pages/Admin/AssignTeacher";
import ClassesSubjectsPage from "../Pages/Admin/Academic/ClassesSubjectsPage";
import RoutinePage from "../Pages/Admin/Academic/RoutinePage";
import SyllabusPage from "../Pages/Admin/Academic/SyllabusPage";
import HomeworkManagementPage from "../Pages/Admin/HomeworkManagementPage";
import ExamManagementPage from "../Pages/Admin/ExamManagementPage";
import ExamTermsPage from "../Pages/Admin/Exam/ExamTermsPage";
import ExamSchedulesPage from "../Pages/Admin/Exam/ExamSchedulesPage";
import ExamGradesPage from "../Pages/Admin/Exam/ExamGradesPage";
import ExamMarksPage from "../Pages/Admin/Exam/ExamMarksPage";
import ExamTabulationPage from "../Pages/Admin/Exam/ExamTabulationPage";
import CardManagementPage from "../Pages/Admin/CardManagementPage";
import CertificateManagementPage from "../Pages/Admin/CertificateManagementPage";
import ProductList from "../Pages/Admin/ProductList";
import CategoryList from "../Pages/Admin/CategoryList";
import StoreList from "../Pages/Admin/StoreList";
import SupplierList from "../Pages/Admin/SupplierList";
import UnitList from "../Pages/Admin/UnitList";
import PurchaseList from "../Pages/Admin/PurchaseList";
import SalesList from "../Pages/Admin/SalesList";
import IssueList from "../Pages/Admin/IssueList";
import LibraryManager from "../Pages/Admin/LibraryManager";
import EventsManager from "../Pages/Admin/EventsManager";
import BoardingManagementPage from "../Pages/Admin/Boarding/BoardingManagementPage";
import DailyRosterPage from "../Pages/Admin/Boarding/DailyRosterPage";
import BoardingStudentsPage from "../Pages/Admin/Boarding/BoardingStudentsPage";
import MealSchedulePage from "../Pages/Admin/Boarding/MealSchedulePage";
import BazarExpensePage from "../Pages/Admin/Boarding/BazarExpensePage";
import DryInventoryPage from "../Pages/Admin/Boarding/DryInventoryPage";
import BoardingBillingPage from "../Pages/Admin/Boarding/BoardingBillingPage";
import BoardingReportsPage from "../Pages/Admin/Boarding/BoardingReportsPage";
import TransportManagementPage from "../Pages/Admin/Transport/TransportManagementPage";
import VehiclesRoutesPage from "../Pages/Admin/Transport/VehiclesRoutesPage";
import TransportStudentsPage from "../Pages/Admin/Transport/TransportStudentsPage";
import DailyTripLogPage from "../Pages/Admin/Transport/DailyTripLogPage";
import TransportExpensesPage from "../Pages/Admin/Transport/TransportExpensesPage";
import TransportBillingPage from "../Pages/Admin/Transport/TransportBillingPage";
import HifzManagementPage from "../Pages/Admin/HifzManagementPage";
import HifzDailyEntryPage from "../Pages/Admin/Hifz/HifzDailyEntryPage";
import HifzWeeklyKhataPage from "../Pages/Admin/Hifz/HifzWeeklyKhataPage";
import HifzMonthlyReportPage from "../Pages/Admin/Hifz/HifzMonthlyReportPage";
import HifzSettingsPage from "../Pages/Admin/Hifz/HifzSettingsPage";
import GuardianHifzKhata from "../Pages/Guardian/GuardianHifzKhata";
import MessageCenter from "../Pages/Admin/MessageCenter";
import StudentReports from "../Pages/Admin/StudentReports";
import FeesReports from "../Pages/Admin/FeesReports";
import FinancialReports from "../Pages/Admin/FinancialReports";
import AttendanceReports from "../Pages/Admin/AttendanceReports";
import ExamReports from "../Pages/Admin/ExamReports";
import InventoryReports from "../Pages/Admin/InventoryReports";
import AdmissionReports from "../Pages/Admin/AdmissionReports";
import StudentAcademicReport from "../Pages/Admin/AcademicReports/StudentAcademicReport";
import ClassRoutineReport from "../Pages/Admin/AcademicReports/ClassRoutineReport";
import SyllabusCoverageReport from "../Pages/Admin/AcademicReports/SyllabusCoverageReport";
import ClassSubjectAssignmentReport from "../Pages/Admin/AcademicReports/ClassSubjectAssignmentReport";
import StudentAttendanceReport from "../Pages/Admin/StudentAttendanceReport";
import StaffAttendanceReport from "../Pages/Admin/StaffAttendanceReport";
import ExamAttendanceReport from "../Pages/Admin/ExamAttendanceReport";
import SmsSettingsPage from "../Pages/Admin/Settings/SmsSettingsPage";
import SubscriptionPage from "../Pages/Admin/Settings/SubscriptionPage";
import DonationEntry from "../Pages/Accounting/DonationEntry";
import FeesManagementPage from "../Pages/Accounting/FeesManagementPage";
import IncomeExpensePage from "../Pages/Accounting/IncomeExpensePage";
import FeeCollection from "../Pages/Accounting/FeeCollection";
import PayrollProcess from "../Pages/Accounting/PayrollProcess";
import MonthlyPayroll from "../Pages/Accounting/MonthlyPayroll";
import AdvanceLoans from "../Pages/Accounting/AdvanceLoans";
import DuesPending from "../Pages/Admin/DuesPending";
import SalaryHistory from "../Pages/Accounting/SalaryHistory";
import MadrasaPortal from "../Pages/Portal/MadrasaPortal";
import AboutUs from "../Pages/Portal/AboutUs";
import AdmissionGuidelines from "../Pages/Portal/AdmissionGuidelines";
import OnlineAdmissionForm from "../Pages/Portal/OnlineAdmissionForm";
import PublicAdmissionForm from "../Pages/Portal/PublicAdmissionForm";
import PortalContact from "../Pages/Portal/PortalContact";
import Login from "../Pages/Auth/Login";
import AccountDeactivated from "../Pages/Auth/AccountDeactivated";

import PaySalary from "../Pages/Accounting/PaySalary";
import FreeCollectionReport from "../Pages/Accounting/FreeCollectionReport";
import DueFeesReport from "../Pages/Accounting/DueFeesReport";
import SalaryReport from "../Pages/Accounting/SalaryReport";
import DonationReport from "../Pages/Accounting/DonationReport";
import IncomeExpenseReport from "../Pages/Accounting/IncomeExpenseReport";
import AccountLedgerReport from "../Pages/Accounting/AccountLedgerReport";
import BoardingTransportReport from "../Pages/Accounting/BoardingTransportReport";
import IncomeEntry from "../Pages/Accounting/IncomeEntry";
import ExpenseEntry from "../Pages/Accounting/ExpenseEntry";
import PortalLayout from "../layouts/PortalLayout";
import SalarySetup from "../Pages/Admin/SalarySetup";
import SalaryManagement from "../Pages/Admin/SalaryManagement";



// Guardian Pages
import GuardianDashboard from "../Pages/Guardian/Dashboard";
import AcademicsHub from "../Pages/Guardian/AcademicsHub";
import AttendanceHub from "../Pages/Guardian/AttendanceHub";
import ExamsHub from "../Pages/Guardian/ExamsHub";
import FinanceHub from "../Pages/Guardian/FinanceHub";
import ConnectHub from "../Pages/Guardian/ConnectHub";
import GuardianProfile from "../Pages/Guardian/Profile";

// Student Pages
import StudentSchedule from "../Pages/Students/Schedule";
import StudentSubjects from "../Pages/Students/Subjects";
import PendingTasks from "../Pages/Students/PendingTasks";
import SubmissionHistory from "../Pages/Students/SubmissionHistory";
import StudentExamSchedule from "../Pages/Students/ExamSchedule";
import StudentResults from "../Pages/Students/Results";
import StudentLibrary from "../Pages/Students/Library";
import EBooks from "../Pages/Students/EBooks";
import StudentProfilePage from "../Pages/Students/Profile";
import FeeType from "../Pages/Accounting/FeeType";
import Home from "../Pages/Home/Home";
import FreeDemo from "../Pages/FreeDemo/FreeDemo";
import VideoDemo from "../Pages/VideoDemo/VideoDemo";
import PackageDetails from "../Pages/Packages/PackageDetails";
import ContactUs from "../Pages/ContactUs/ContactUs";
import DemoRequests from "../Pages/SuperAdmin/DemoRequests";
import DemoVideoSettings from "../Pages/SuperAdmin/DemoVideoSettings";
import ContactMessages from "../Pages/SuperAdmin/ContactMessages";

// Helper to flatten routes
const flattenRoutes = (navItems) => {
  let routes = [];
  navItems.forEach((item) => {
    if (item.path && item.path !== "/admin" && item.path !== "/teacher") {
      let element = <Placeholder title={item.name} />;

      // Map specific paths to their components
      if (item.path === "/admin/frontend") {
        element = <FrontendManager />;
      }
      if (item.path === "/admin/admissions/online") {
        element = <OnlineAdmissionList />;
      }
      if (item.path === "/admin/admission/create") {
        element = <CreateAdmission />;
      }
      if (item.path === "/admin/admission/report") {
        element = <AdmissionReports />;
      }
      if (item.path.startsWith("/admin/student/profile/")) {
        element = <StudentProfile />;
      }
      if (item.path === "/admin/student/list") {
        element = <StudentList />;
      }
      if (item.path === "/admin/student/deactive") {
        element = <DeactivatedStudentList />;
      }
      if (item.path === "/admin/parents/list") {
        element = <ParentList />;
      }
      if (item.path === "/admin/parents/deactive") {
        element = <DeactivatedParentList />;
      }
      if (item.path === "/admin/employee/list") {
        element = <EmployeeList />;
      }
      if (item.path === "/admin/employee/create") {
        element = <CreateEmployee />;
      }
      if (item.path === "/admin/employee/department") {
        element = <DepartmentList />;
      }
      if (item.path === "/admin/employee/designation") {
        element = <DesignationList />;
      }
      if (item.path === "/admin/employee/salary-setup") {
        element = <SalarySetup />;
      }
      if (item.path === "/admin/employee/salary") {
        element = <SalaryManagement />;
      }

      if (item.path === "/admin/employee/deactive") {
        element = <DeactivatedEmployeeList />;
      }
      if (item.path === "/admin/attendance") {
        element = <AttendanceDashboard />;
      }
      if (item.path === "/admin/attendance/student") {
        element = <StudentAttendance />;
      }
      if (item.path === "/admin/attendance/employee") {
        element = <EmployeeAttendance />;
      }

      if (item.path === "/admin/attendance/exam") {
        element = <ExamAttendance />;
      }
      if (item.path === "/admin/academic/classes") {
        element = <ClassesSubjectsPage />;
      }
      if (item.path === "/admin/academic/routine") {
        element = <RoutinePage />;
      }
      if (item.path === "/admin/academic/syllabus") {
        element = <SyllabusPage />;
      }
      if (item.path === "/admin/academic/assign-teacher") {
        element = <AssignTeacher />;
      }
      if (item.path === "/admin/academic/reports/student") {
        element = <StudentAcademicReport />;
      }
      if (item.path === "/admin/academic/reports/routine") {
        element = <ClassRoutineReport />;
      }
      if (item.path === "/admin/academic/reports/syllabus") {
        element = <SyllabusCoverageReport />;
      }
      if (item.path === "/admin/academic/reports/assignments") {
        element = <ClassSubjectAssignmentReport />;
      }
      if (item.path === "/admin/homework") {
        element = <HomeworkManagementPage />;
      }
      if (item.path === "/admin/exam") {
        element = <ExamManagementPage />;
      }
      if (item.path === "/admin/hifz") {
        element = <HifzManagementPage basePath="/admin/hifz" />;
      }
      if (item.path === "/admin/card") {
        element = <CardManagementPage />;
      }
      if (item.path === "/admin/certificate") {
        element = <CertificateManagementPage />;
      }
      if (item.path === "/admin/inventory/product") {
        element = <ProductList />;
      }
      if (item.path === "/admin/inventory/category") {
        element = <CategoryList />;
      }
      if (item.path === "/admin/inventory/store") {
        element = <StoreList />;
      }
      if (item.path === "/admin/inventory/supplier") {
        element = <SupplierList />;
      }
      if (item.path === "/admin/inventory/unit") {
        element = <UnitList />;
      }
      if (item.path === "/admin/inventory/purchase") {
        element = <PurchaseList />;
      }
      if (item.path === "/admin/inventory/sales") {
        element = <SalesList />;
      }
      if (item.path === "/admin/inventory/issue") {
        element = <IssueList />;
      }
      if (item.path === "/admin/library") {
        element = <LibraryManager />;
      }
      if (item.path === "/admin/events") {
        element = <EventsManager />;
      }
      if (item.path === "/admin/boarding") {
        element = <BoardingManagementPage />;
      }
      if (item.path === "/admin/transport") {
        element = <TransportManagementPage />;
      }
      if (item.path === "/admin/message") {
        element = <MessageCenter />;
      }

      // Accounting Routes Mapping (3 Main Modules)
      if (item.path === "/admin/accounting/fees") {
        element = <FeesManagementPage defaultTab="collect" />;
      }
      if (item.path === "/admin/accounting/income-expense") {
        element = <IncomeExpensePage defaultTab="expense" />;
      }
      if (item.path === "/admin/accounting/donations") {
        element = <DonationEntry />;
      }
      if (item.path === "/admin/accounting/donation/create") {
        element = <Navigate to="/admin/accounting/donations" replace />;
      }
      if (item.path === "/admin/accounting/fees/collect") {
        element = <Navigate to="/admin/accounting/fees?tab=collect" replace />;
      }
      if (item.path === "/admin/accounting/fees/type") {
        element = <Navigate to="/admin/accounting/fees?tab=setup" replace />;
      }
      if (item.path === "/admin/accounting/payroll/monthly") {
        element = <MonthlyPayroll />;
      }
      if (item.path === "/admin/accounting/payroll/setup") {
        element = <SalarySetup />;
      }
      if (item.path === "/admin/accounting/payroll/advance") {
        element = <AdvanceLoans />;
      }
      if (item.path === "/admin/accounting/payroll/process") {
        element = <MonthlyPayroll />;
      }
      if (item.path === "/admin/accounting/payroll/pay") {
        element = <MonthlyPayroll />;
      }
      if (item.path === "/admin/accounting/payroll/history") {
        element = <SalaryHistory />;
      }
      if (item.path === "/admin/accounting/fees/dues") {
        element = <DuesPending />;
      }
      if (item.path === "/admin/accounting/income/create") {
        element = <IncomeEntry />;
      }
      if (item.path === "/admin/accounting/expense/create") {
        element = <ExpenseEntry />;
      }

      // Reports
      if (item.path === "/admin/reports") {
        element = <ReportsCenterPage />;
      }
      if (item.path?.startsWith("/admin/reports/student")) {
        element = <StudentReports />;
      }
      if (item.path?.startsWith("/admin/reports/fees")) {
        element = <FeesReports />;
      }
      if (item.path?.startsWith("/admin/reports/finance")) {
        element = <FinancialReports />;
      }
      if (item.path === "/admin/attendance/report/student") {
        element = <StudentAttendanceReport />;
      }
      if (item.path === "/admin/attendance/report/staff") {
        element = <StaffAttendanceReport />;
      }
      if (item.path === "/admin/attendance/report/exam") {
        element = <ExamAttendanceReport />;
      }
      if (item.path?.startsWith("/admin/reports/attendance")) {
        element = <AttendanceReports />;
      }
      if (item.path?.startsWith("/admin/reports/exam")) {
        element = <ExamReports />;
      }
      if (item.path?.startsWith("/admin/reports/inventory")) {
        element = <InventoryReports />;
      }
      if (item.path === "/admin/accounting/report/free-collection") {
        element = <FreeCollectionReport />;
      }
      if (item.path === "/admin/accounting/report/due-fees") {
        element = <DueFeesReport />;
      }
      if (item.path === "/admin/accounting/report/salary") {
        element = <SalaryReport />;
      }
      if (item.path === "/admin/accounting/report/donation") {
        element = <DonationReport />;
      }
      if (item.path === "/admin/accounting/report/income-expense") {
        element = <IncomeExpenseReport />;
      }
      if (item.path === "/admin/accounting/report/accounts") {
        element = <AccountLedgerReport />;
      }
      if (item.path === "/admin/accounting/report/boarding-transport") {
        element = <BoardingTransportReport />;
      }

      // Settings
      if (item.path === "/admin/settings") {
        element = <Navigate to="/admin/settings/sms" replace />;
      }
      if (item.path === "/admin/settings/sms") {
        element = <SmsSettingsPage />;
      }
      if (item.path === "/admin/settings/subscription") {
        element = <SubscriptionPage />;
      }
      if (item.path === "/admin/sms-portal") {
        element = <SmsPortal />;
      }

      // Teacher Routes Mapping (10 clean flat hubs)
      if (item.path === "/teacher/academics") element = <TeacherAcademicsHub />;
      if (item.path === "/teacher/attendance") element = <TeacherAttendanceHub />;
      if (item.path === "/teacher/homework") element = <TeacherHomeworkHub />;
      if (item.path === "/teacher/exams") element = <TeacherExamsHub />;
      if (item.path === "/teacher/hifz") element = <HifzManagementPage basePath="/teacher/hifz" />;
      if (item.path === "/teacher/students") element = <TeacherStudentsHub />;
      if (item.path === "/teacher/connect") element = <TeacherConnectHub />;
      if (item.path === "/teacher/salary") element = <TeacherPayroll />;
      if (item.path === "/teacher/profile") element = <TeacherProfile />;

      // Guardian Routes Mapping (8 flat hubs)
      if (item.path === "/guardian/dashboard") element = <GuardianDashboard />;
      if (item.path === "/guardian/academics") element = <AcademicsHub />;
      if (item.path === "/guardian/attendance") element = <AttendanceHub />;
      if (item.path === "/guardian/exams") element = <ExamsHub />;
      if (item.path === "/guardian/hifz") element = <GuardianHifzKhata mode="guardian" />;
      if (item.path === "/guardian/finance") element = <FinanceHub />;
      if (item.path === "/guardian/connect") element = <ConnectHub />;
      if (item.path === "/guardian/profile") element = <GuardianProfile />;

      // Student Routes Mapping
      if (item.path === "/student/dashboard") element = <StudentsDashboard />;
      if (item.path === "/student/academic/schedule")
        element = <StudentSchedule />;
      if (item.path === "/student/academic/subjects")
        element = <StudentSubjects />;
      if (item.path === "/student/homework/pending") element = <PendingTasks />;
      if (item.path === "/student/homework/history")
        element = <SubmissionHistory />;
      if (item.path === "/student/exam/schedule")
        element = <StudentExamSchedule />;
      if (item.path === "/student/exam/results") element = <StudentResults />;
      if (item.path === "/student/hifz") element = <GuardianHifzKhata mode="student" />;
      if (item.path === "/student/library") element = <StudentLibrary />;
      if (item.path === "/student/library/ebooks") element = <EBooks />;
      if (item.path === "/student/notice") element = <PanelNoticeBoard />;
      if (item.path === "/talimat/notice") element = <PanelNoticeBoard />;
      if (item.path === "/accounting/notice") element = <PanelNoticeBoard />;
      if (item.path === "/accounting/profile") element = <PanelProfilePage />;
      if (item.path === "/student/message") element = <MessageCenter />;
      if (item.path === "/student/profile") element = <StudentProfilePage />;

      routes.push({ path: item.path, element });
    }
    if (item.children) {
      routes = [...routes, ...flattenRoutes(item.children)];
    }
  });
  return routes;
};

const CardLegacyRedirect = ({ tab, tplFilter }) => {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  params.set("tab", tab);
  if (tplFilter) params.set("tplFilter", tplFilter);
  return <Navigate to={`/admin/card?${params.toString()}`} replace />;
};

const CertificateLegacyRedirect = ({ tab }) => {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  params.set("tab", tab);
  return <Navigate to={`/admin/certificate?${params.toString()}`} replace />;
};

const adminRoutes = flattenRoutes(adminNavigation);
const teacherRoutes = flattenRoutes(teacherNavigation);
const studentRoutes = flattenRoutes(studentNavigation);
const guardianRoutes = flattenRoutes(guardianNavigation);
const talimatRoutes = flattenRoutes(talimatNavigation);
const accountingRoutes = flattenRoutes(accountingNavigation);

const router = createBrowserRouter([
  {
    path: "/",
    element: <Home />,
  },
  {
    path: "/contact",
    element: <ContactUs />,
  },
  {
    path: "/contact-us",
    element: <ContactUs />,
  },
  {
    path: "/free-demo",
    element: <FreeDemo />,
  },
  {
    path: "/video-demo",
    element: <VideoDemo />,
  },
  {
    path: "/packages",
    element: <PackageDetails />,
  },
  {
    path: "/pricing",
    element: <PackageDetails />,
  },
  {
    path: "/admission-form",
    element: <PublicAdmissionForm />,
  },
  {
    element: <AuthLayout />,
    children: [
      {
        path: "/login",
        element: <Login />,
      },
      {
        path: "/account-deactivated",
        element: <AccountDeactivated />,
      },
    ],
  },
  {
    path: "/:slug",
    element: <PortalLayout />,
    children: [
      { index: true, element: <MadrasaPortal /> },
      { path: "about", element: <AboutUs /> },
      { path: "admission", element: <AdmissionGuidelines /> },
      { path: "online-admission", element: <OnlineAdmissionForm /> },
      { path: "contact", element: <PortalContact /> },
    ],
  },
  {
    element: <ProtectedRoute />, // Wrap with Main Layout
    children: [
      {
        element: <MainLayout />,
        children: [
          // Super Admin Routes
          {
            element: <ProtectedRoute allowedRoles={["super_admin"]} />,
            children: [
              { path: "/super-admin", element: <SuperAdminDashboard /> },
              { path: "/super-admin/contact-messages", element: <ContactMessages /> },
              { path: "/super-admin/demo-requests", element: <DemoRequests /> },
              { path: "/super-admin/demo-video", element: <DemoVideoSettings /> },
              { path: "/super-admin/reviews", element: <ReviewSettings /> },
              { path: "/super-admin/additional-services", element: <AdditionalServicesSettings /> },
              { path: "/super-admin/madrasas", element: <MadrasaList /> },
              { path: "/super-admin/settings", element: <Settings /> },
              { path: "/super-admin/plans", element: <PlanList /> },
              { path: "/super-admin/billing", element: <BillingList /> },
              { path: "/super-admin/sms", element: <SmsSettings /> },
            ],
          },
          // Admin (Muhtamim) Routes - accessible by talimat and accountant for specific modules
          {
            element: (
              <ProtectedRoute
                allowedRoles={["admin", "talimat", "accountant", "mohtamim"]}
              />
            ),
            children: [
              { path: "/admin", element: <AdminDashboard /> },
              {
                path: "/admin/boarding",
                element: <BoardingManagementPage />,
              },
              {
                path: "/admin/boarding/roster",
                element: <DailyRosterPage />,
              },
              {
                path: "/admin/boarding/students",
                element: <BoardingStudentsPage />,
              },
              {
                path: "/admin/boarding/schedule",
                element: <MealSchedulePage />,
              },
              {
                path: "/admin/boarding/bazar",
                element: <BazarExpensePage />,
              },
              {
                path: "/admin/boarding/inventory",
                element: <DryInventoryPage />,
              },
              {
                path: "/admin/boarding/billing",
                element: <BoardingBillingPage />,
              },
              {
                path: "/admin/boarding/reports",
                element: <BoardingReportsPage />,
              },
              {
                path: "/admin/transport",
                element: <TransportManagementPage />,
              },
              {
                path: "/admin/transport/routes",
                element: <VehiclesRoutesPage />,
              },
              {
                path: "/admin/transport/students",
                element: <TransportStudentsPage />,
              },
              {
                path: "/admin/transport/trips",
                element: <DailyTripLogPage />,
              },
              {
                path: "/admin/transport/expenses",
                element: <TransportExpensesPage />,
              },
              {
                path: "/admin/transport/billing",
                element: <TransportBillingPage />,
              },
              {
                path: "/admin/hifz/dashboard",
                element: <Navigate to="/admin/hifz" replace />,
              },
              {
                path: "/admin/hifz/daily-entry",
                element: <HifzDailyEntryPage basePath="/admin/hifz" />,
              },
              {
                path: "/admin/hifz/weekly-khata",
                element: <HifzWeeklyKhataPage basePath="/admin/hifz" />,
              },
              {
                path: "/admin/hifz/monthly-report",
                element: <HifzMonthlyReportPage basePath="/admin/hifz" />,
              },
              {
                path: "/admin/hifz/settings",
                element: <HifzSettingsPage basePath="/admin/hifz" />,
              },
              {
                path: "/admin/settings",
                element: <Navigate to="/admin/settings/sms" replace />,
              },
              {
                path: "/admin/admission/create",
                element: <CreateAdmission />,
              },
              {
                path: "/admin/admissions/online",
                element: <OnlineAdmissionList />,
              },
              {
                path: "/admin/admission/report",
                element: <AdmissionReports />,
              },
              {
                path: "/admin/student/deactive",
                element: <DeactivatedStudentList />,
              },
              {
                path: "/admin/student/profile/:id",
                element: <StudentProfile />,
              },
              {
                path: "/admin/employee/create",
                element: <CreateEmployee />,
              },
              {
                path: "/admin/employee/designation",
                element: <DesignationList />,
              },
              {
                path: "/admin/employee/department",
                element: <DepartmentList />,
              },
              {
                path: "/admin/employee/salary-setup",
                element: <SalarySetup />,
              },
              {
                path: "/admin/employee/deactive",
                element: <DeactivatedEmployeeList />,
              },
              {
                path: "/admin/academic",
                element: <Navigate to="/admin/academic/classes" replace />,
              },
              {
                path: "/admin/academic/class",
                element: <Navigate to="/admin/academic/classes" replace />,
              },
              {
                path: "/admin/academic/section",
                element: <Navigate to="/admin/academic/classes?tab=sections" replace />,
              },
              {
                path: "/admin/academic/subject-type",
                element: <Navigate to="/admin/academic/classes?tab=types" replace />,
              },
              {
                path: "/admin/academic/class-subject",
                element: <Navigate to="/admin/academic/classes" replace />,
              },
              {
                path: "/admin/academic/class-assign",
                element: <Navigate to="/admin/academic/classes" replace />,
              },
              {
                path: "/admin/academic/subject",
                element: <Navigate to="/admin/academic/classes" replace />,
              },
              {
                path: "/admin/academic/schedule/class",
                element: <Navigate to="/admin/academic/routine?view=class" replace />,
              },
              {
                path: "/admin/academic/schedule/teacher",
                element: <Navigate to="/admin/academic/routine?view=teacher" replace />,
              },
              {
                path: "/admin/attendance/take",
                element: <TakeAttendance />,
              },
              {
                path: "/admin/attendance/student",
                element: <TakeAttendance defaultMode="manual" defaultManualType="student" />,
              },
              {
                path: "/admin/attendance/employee",
                element: <TakeAttendance defaultMode="manual" defaultManualType="staff" />,
              },
              {
                path: "/admin/attendance/exam",
                element: <TakeAttendance defaultMode="manual" defaultManualType="exam" />,
              },
              {
                path: "/admin/attendance/report/student",
                element: <StudentAttendanceReport />,
              },
              {
                path: "/admin/attendance/report/staff",
                element: <StaffAttendanceReport />,
              },
              {
                path: "/admin/attendance/report/exam",
                element: <ExamAttendanceReport />,
              },
              {
                path: "/admin/homework/list",
                element: <Navigate to="/admin/homework" replace />,
              },
              {
                path: "/admin/homework/report",
                element: <Navigate to="/admin/homework?tab=reports" replace />,
              },
              {
                path: "/admin/academic/reports/homework",
                element: <Navigate to="/admin/homework?tab=reports" replace />,
              },
              {
                path: "/admin/exam/terms",
                element: <ExamTermsPage />,
              },
              {
                path: "/admin/exam/schedules",
                element: <ExamSchedulesPage />,
              },
              {
                path: "/admin/exam/grades",
                element: <ExamGradesPage />,
              },
              {
                path: "/admin/exam/marks",
                element: <ExamMarksPage />,
              },
              {
                path: "/admin/exam/tabulation",
                element: <ExamTabulationPage />,
              },
              {
                path: "/admin/exam/term",
                element: <Navigate to="/admin/exam/terms" replace />,
              },
              {
                path: "/admin/exam/schedule",
                element: <Navigate to="/admin/exam/schedules" replace />,
              },
              {
                path: "/admin/exam/grade",
                element: <Navigate to="/admin/exam/grades" replace />,
              },
              {
                path: "/admin/exam/marks/entry",
                element: <Navigate to="/admin/exam/marks" replace />,
              },
              // Legacy Card Management Redirects (preserve ?studentId / ?staffId query params)
              {
                path: "/admin/card/template",
                element: <CardLegacyRedirect tab="templates" tplFilter="all" />,
              },
              {
                path: "/admin/card/student",
                element: <CardLegacyRedirect tab="student" />,
              },
              {
                path: "/admin/card/employee",
                element: <CardLegacyRedirect tab="staff" />,
              },
              {
                path: "/admin/card/admit-template",
                element: <CardLegacyRedirect tab="templates" tplFilter="admit_card" />,
              },
              {
                path: "/admin/card/admit-generate",
                element: <CardLegacyRedirect tab="admit" />,
              },
              // Legacy Certificate Management Redirects
              {
                path: "/admin/certificate/template",
                element: <CertificateLegacyRedirect tab="templates" />,
              },
              {
                path: "/admin/certificate/student",
                element: <CertificateLegacyRedirect tab="student" />,
              },
              {
                path: "/admin/certificate/employee",
                element: <CertificateLegacyRedirect tab="staff" />,
              },
              // Legacy Accounting Redirects & Preserved Direct Routes
              {
                path: "/admin/accounting/fees/collect",
                element: <Navigate to="/admin/accounting/fees?tab=collect" replace />,
              },
              {
                path: "/admin/accounting/fees/type",
                element: <Navigate to="/admin/accounting/fees?tab=setup" replace />,
              },
              {
                path: "/admin/accounting/fees/dues",
                element: <Navigate to="/admin/accounting/fees?tab=dues" replace />,
              },
              {
                path: "/admin/accounting/income/create",
                element: <Navigate to="/admin/accounting/income-expense?tab=income" replace />,
              },
              {
                path: "/admin/accounting/expense/create",
                element: <Navigate to="/admin/accounting/income-expense?tab=expense" replace />,
              },
              {
                path: "/admin/accounting/donation/create",
                element: <Navigate to="/admin/accounting/donations" replace />,
              },
              {
                path: "/admin/accounting/payroll/monthly",
                element: <MonthlyPayroll />,
              },
              {
                path: "/admin/accounting/payroll/setup",
                element: <SalarySetup />,
              },
              {
                path: "/admin/accounting/payroll/advance",
                element: <AdvanceLoans />,
              },
              {
                path: "/admin/accounting/report/free-collection",
                element: <FreeCollectionReport />,
              },
              {
                path: "/admin/accounting/report/due-fees",
                element: <DueFeesReport />,
              },
              {
                path: "/admin/accounting/report/salary",
                element: <SalaryReport />,
              },
              {
                path: "/admin/accounting/report/donation",
                element: <DonationReport />,
              },
              {
                path: "/admin/accounting/report/income-expense",
                element: <IncomeExpenseReport />,
              },
              {
                path: "/admin/accounting/report/accounts",
                element: <AccountLedgerReport />,
              },
              {
                path: "/admin/accounting/report/boarding-transport",
                element: <BoardingTransportReport />,
              },
              ...adminRoutes,
            ],
          },
          // Teacher Routes - accessible by admin and talimat too
          {
            element: (
              <ProtectedRoute allowedRoles={["teacher", "admin", "talimat", "mohtamim"]} />
            ),
            children: [
              { path: "/teacher", element: <TeachersDashboard /> },
              // Legacy teacher route redirects so old links/bookmarks keep working seamlessly
              { path: "/teacher/academic/schedule", element: <Navigate to="/teacher/academics?tab=schedule" replace /> },
              { path: "/teacher/academic/subjects", element: <Navigate to="/teacher/academics?tab=subjects" replace /> },
              { path: "/teacher/attendance/daily", element: <Navigate to="/teacher/attendance?tab=daily" replace /> },
              { path: "/teacher/attendance/report", element: <Navigate to="/teacher/attendance?tab=report" replace /> },
              { path: "/teacher/homework/add", element: <Navigate to="/teacher/homework?tab=manage" replace /> },
              { path: "/teacher/homework/evaluation", element: <Navigate to="/teacher/homework?tab=evaluation" replace /> },
              { path: "/teacher/exam/schedule", element: <Navigate to="/teacher/exams?tab=schedule" replace /> },
              { path: "/teacher/exam/marks", element: <Navigate to="/teacher/exams?tab=marks" replace /> },
              { path: "/teacher/student/list", element: <Navigate to="/teacher/students?tab=list" replace /> },
              { path: "/teacher/student/leave", element: <Navigate to="/teacher/students?tab=leave" replace /> },
              { path: "/teacher/notice", element: <Navigate to="/teacher/connect?tab=notices" replace /> },
              { path: "/teacher/message", element: <Navigate to="/teacher/connect?tab=messages" replace /> },
              { path: "/teacher/finance/salary", element: <Navigate to="/teacher/salary" replace /> },
              {
                path: "/teacher/hifz/dashboard",
                element: <Navigate to="/teacher/hifz" replace />,
              },
              {
                path: "/teacher/hifz/daily-entry",
                element: <HifzDailyEntryPage basePath="/teacher/hifz" />,
              },
              {
                path: "/teacher/hifz/weekly-khata",
                element: <HifzWeeklyKhataPage basePath="/teacher/hifz" />,
              },
              {
                path: "/teacher/hifz/monthly-report",
                element: <HifzMonthlyReportPage basePath="/teacher/hifz" />,
              },
              ...teacherRoutes,
            ],
          },
          // Talimat Routes
          {
            element: <ProtectedRoute allowedRoles={["talimat", "admin", "mohtamim"]} />,
            children: [
              { path: "/talimat", element: <TalimatDashboard /> },
              ...talimatRoutes,
            ],
          },
          // Accounting Routes
          {
            element: <ProtectedRoute allowedRoles={["accountant", "admin", "mohtamim"]} />,
            children: [
              { path: "/accounting", element: <AccountingDashboard /> },
              ...accountingRoutes,
            ],
          },
          // Other Roles

          {
            element: <ProtectedRoute allowedRoles={["student"]} />,
            children: [
              {
                path: "/student",
                element: <Navigate to="/student/dashboard" replace />,
              },
              { path: "/student/dashboard", element: <StudentsDashboard /> },
              ...studentRoutes,
            ],
          },
          {
            element: <ProtectedRoute allowedRoles={["guardian"]} />,
            children: [
              {
                path: "/guardian",
                element: <Navigate to="/guardian/dashboard" replace />,
              },
              // Legacy route redirects so old links/bookmarks keep working seamlessly
              { path: "/guardian/academic/subjects", element: <Navigate to="/guardian/academics?tab=subjects" replace /> },
              { path: "/guardian/academic/routine", element: <Navigate to="/guardian/academics?tab=routine" replace /> },
              { path: "/guardian/examination/schedule", element: <Navigate to="/guardian/exams?tab=schedule" replace /> },
              { path: "/guardian/examination/results", element: <Navigate to="/guardian/exams?tab=results" replace /> },
              { path: "/guardian/finance/fees", element: <Navigate to="/guardian/finance?tab=dues" replace /> },
              { path: "/guardian/finance/history", element: <Navigate to="/guardian/finance?tab=history" replace /> },
              { path: "/guardian/leave-application", element: <Navigate to="/guardian/attendance?tab=leave" replace /> },
              { path: "/guardian/notice", element: <Navigate to="/guardian/connect?tab=notices" replace /> },
              { path: "/guardian/message", element: <Navigate to="/guardian/connect?tab=messages" replace /> },
              ...guardianRoutes,
            ],
          },
          { path: "/students", element: <StudentsDashboard /> },
          { path: "/staff", element: <StaffDashboard /> },
          { path: "/staff/profile", element: <PanelProfilePage /> },
        ],
      },
    ],
  },
  {
    path: "/unauthorized",
    element: (
      <div className="p-10 text-center">
        <h1>Unauthorized Access</h1>
        <a href="/login" className="text-blue-500">
          Go to Login
        </a>
      </div>
    ),
  },
  {
    path: "*",
    element: (
      <div className="p-10 text-center">
        <h1>404 - Page Not Found</h1>
      </div>
    ),
  },
]);

export default router;
