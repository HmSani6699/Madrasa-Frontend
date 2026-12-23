import { useState, useEffect } from "react";
import { NavLink, useLocation } from "react-router";
import { useAuth } from "../context/AuthContext";
import { usePortalSettings } from "../context/PortalSettingsContext";
import {
  LayoutDashboard,
  Settings,
  LogOut,
  Building2,
  Package,
  Wallet,
  MessageSquare,
  Mail,
  ChevronDown,
  ChevronRight,
  Circle,
  X,
  Sparkles,
  FileText,
  Video
} from "lucide-react";
import { adminNavigation } from "../navigation/adminNavigation";
import { teacherNavigation } from "../navigation/teacherNavigation";
import { studentNavigation } from "../navigation/studentNavigation";
import { guardianNavigation } from "../navigation/guardianNavigation";
import { talimatNavigation } from "../navigation/talimatNavigation";
import { accountingNavigation } from "../navigation/accountingNavigation";
import { useTranslation } from "react-i18next";
import MadrasaSwitcher from "./MadrasaSwitcher";
import CopyableMadrasaId from "./CopyableMadrasaId";


import mlogo from "../../public/mlogo.jpg";

const SidebarItem = ({ item, level = 0 }) => {
  const [isOpen, setIsOpen] = useState(false);
  const location = useLocation();
  const { t } = useTranslation();
  const hasChildren = item.children && item.children.length > 0;

  // Helper to generate translation keys from English names
  const getTransKey = (name) => {
    const key = name.toLowerCase().replace(/ /g, '_').replace(/&/g, '').replace(/_+/g, '_');
    return `sidebar.${key}`;
  };

  const isChildActive = (children) => {
    if (!children) return false;
    return children.some(child =>
      (child.path && location.pathname === child.path) || isChildActive(child.children)
    );
  };

  const activeChild = isChildActive(item.children);

  useEffect(() => {
    if (hasChildren && activeChild) {
      setIsOpen(true);
    }
  }, [hasChildren, activeChild]);

  if (hasChildren) {
    return (
      <div>
        <button
          onClick={() => setIsOpen(!isOpen)}
          className={`w-full flex items-center justify-between px-3 py-[6px] rounded-[8px] transition-all duration-200 group text-[14px] ${activeChild
            ? "bg-[#2a4a3e] font-semibold text-[#eab339]"
            : "text-white/85 hover:bg-[#2a4a3e] hover:text-white"
            }`}
        >
          <div className="flex items-center gap-[8px]">
            {item.icon ? (
              <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-200 ${activeChild
                ? "text-[#eab339]"
                : "text-white/85 group-hover:text-white"
                }`}>
                <item.icon className="w-[22px] h-[22px]" />
              </div>
            ) : (
              <div className="w-8" />
            )}
            <span className="truncate font-medium">{t(getTransKey(item.name), item.name)}</span>
          </div>
          {isOpen ? (
            <ChevronDown className={`w-3.5 h-3.5 transition-colors duration-200 ${activeChild ? "text-[#eab339]" : "text-white/80 group-hover:text-white"}`} />
          ) : (
            <ChevronRight className={`w-3.5 h-3.5 transition-colors duration-200 ${activeChild ? "text-[#eab339]" : "text-white/80 group-hover:text-white"}`} />
          )}
        </button>
        {isOpen && (
          <div className="mt-1 space-y-1 animate-fade-in-down origin-top overflow-hidden pl-4">
            {item.children.map((child, index) => (
              <SidebarItem key={index} item={child} level={level + 1} />
            ))}
          </div>
        )}
      </div>
    );
  }

  const isStudentMgmtSubRoute =
    item.path === "/admin/student/list" &&
    (location.pathname.startsWith("/admin/student/") ||
      location.pathname.startsWith("/admin/admission"));

  const isEmployeeMgmtSubRoute =
    item.path === "/admin/employee/list" &&
    (location.pathname.startsWith("/admin/employee/create") ||
      location.pathname.startsWith("/admin/employee/designation") ||
      location.pathname.startsWith("/admin/employee/department") ||
      location.pathname.startsWith("/admin/employee/deactive"));

  const isSalarySubRoute =
    item.path === "/admin/employee/salary" &&
    (location.pathname === "/admin/employee/salary" ||
      location.pathname.startsWith("/admin/employee/salary-setup"));

  const isAttendanceSubRoute =
    item.path === "/admin/attendance" &&
    location.pathname.startsWith("/admin/attendance");

  const isExamSubRoute =
    item.path === "/admin/exam" &&
    location.pathname.startsWith("/admin/exam");

  const isHifzSubRoute =
    (item.path === "/admin/hifz" && location.pathname.startsWith("/admin/hifz")) ||
    (item.path === "/teacher/hifz" && location.pathname.startsWith("/teacher/hifz"));

  const isFeesSubRoute =
    item.path === "/admin/accounting/fees" &&
    location.pathname.startsWith("/admin/accounting/fees");

  const isIncomeExpenseSubRoute =
    item.path === "/admin/accounting/income-expense" &&
    (location.pathname.startsWith("/admin/accounting/income-expense") ||
      location.pathname.startsWith("/admin/accounting/income/") ||
      location.pathname.startsWith("/admin/accounting/expense/"));

  const isDonationsSubRoute =
    item.path === "/admin/accounting/donations" &&
    (location.pathname.startsWith("/admin/accounting/donations") ||
      location.pathname.startsWith("/admin/accounting/donation/"));

  const isCardSubRoute =
    item.path === "/admin/card" &&
    location.pathname.startsWith("/admin/card");

  const isCertificateSubRoute =
    item.path === "/admin/certificate" &&
    location.pathname.startsWith("/admin/certificate");

  const isReportsSubRoute =
    item.path === "/admin/reports" &&
    (location.pathname.startsWith("/admin/reports") ||
      location.pathname.startsWith("/admin/accounting/report/"));

  const isCustomActive =
    isStudentMgmtSubRoute ||
    isEmployeeMgmtSubRoute ||
    isSalarySubRoute ||
    isAttendanceSubRoute ||
    isExamSubRoute ||
    isHifzSubRoute ||
    isFeesSubRoute ||
    isIncomeExpenseSubRoute ||
    isDonationsSubRoute ||
    isCardSubRoute ||
    isCertificateSubRoute ||
    isReportsSubRoute;

  return (
    <NavLink
      to={item.path}
      end
      className={({ isActive }) => {
        const active = isActive || isCustomActive;
        return `flex items-center gap-[8px] px-3 py-[6px] rounded-[8px] transition-all duration-200 group text-[14px] ${active
          ? "bg-[#2a4a3e] text-[#eab339] font-semibold"
          : level > 0
            ? "text-white/85 hover:bg-[#2a4a3e] hover:text-white ml-5"
            : "text-white/85 hover:bg-[#2a4a3e] hover:text-white"
        }`;
      }}
    >
      {({ isActive }) => {
        const active = isActive || isCustomActive;
        return (
        <>
          {item.icon ? (
            <div className={`w-8 h-8 rounded-lg flex items-center justify-center transition-all duration-200 ${active
              ? "text-[#eab339]"
              : "text-white/85 group-hover:text-white"
              }`}>
              <item.icon className="w-[22px] h-[22px]" />
            </div>
          ) : level > 0 ? (
            <div className="flex items-center gap-3">
              <div className={`w-[6px] h-[6px] rounded-full transition-all duration-300 ${active ? "bg-[#eab339] scale-125" : "bg-white/40 group-hover:bg-white"}`} />
            </div>
          ) : (
            <div className="w-8" />
          )}
          <span className="truncate font-medium">{t(getTransKey(item.name), item.name)}</span>
        </>
        );
      }}
    </NavLink>
  );
};

const Sidebar = ({ isMobileOpen, closeMobile }) => {
  const { user, logout, currentMadrasa } = useAuth();
  const { settings } = usePortalSettings();
  const { t } = useTranslation();
  const [failedLogoSrc, setFailedLogoSrc] = useState(null);

  const isSuperAdmin = user?.role === "super_admin";
  const activeMadrasaId = String(currentMadrasa?.id || currentMadrasa?._id || user?.madrasa_id || "");
  const settingsMadrasaId = String(settings?.madrasa?.id || settings?.madrasa?._id || "");
  const portalLogoBelongsToCurrent =
    Boolean(activeMadrasaId && settingsMadrasaId && activeMadrasaId === settingsMadrasaId);

  const rawPortalLogo = portalLogoBelongsToCurrent ? settings?.branding?.logo : "";
  const rawMadrasaLogo = currentMadrasa?.logo || "";
  const candidateLogo = [rawPortalLogo, rawMadrasaLogo].find(
    (src) =>
      typeof src === "string" &&
      src.trim() !== "" &&
      src.trim() !== "/portal/school.png" &&
      src.trim() !== "/madrasa-sheba-logo.png"
  );
  const sidebarLogoSrc =
    !isSuperAdmin && candidateLogo && failedLogoSrc !== candidateLogo
      ? candidateLogo
      : "/madrasa-sheba-logo.png";

  const superAdminLinks = [
    {
      title: "Main", links: [
        { name: "Dashboard", path: "/super-admin", icon: LayoutDashboard },
        {
          name: "Demo Requests",
          icon: Sparkles,
          children: [
            { name: "Demo Requests List", path: "/super-admin/demo-requests", icon: FileText },
            { name: "Demo Video Settings", path: "/super-admin/demo-video", icon: Video }
          ]
        },
        { name: "Contact Messages", path: "/super-admin/contact-messages", icon: Mail },
        { name: "Madrasas", path: "/super-admin/madrasas", icon: Building2 },
        { name: "Subscription Plans", path: "/super-admin/plans", icon: Package },
        { name: "Video Reviews", path: "/super-admin/reviews", icon: Video },
        { name: "Additional Services", path: "/super-admin/additional-services", icon: Sparkles },
        { name: "Billing & Payments", path: "/super-admin/billing", icon: Wallet },
        { name: "SMS Settings", path: "/super-admin/sms", icon: MessageSquare },
      ]
    },
    {
      title: "Settings", links: [
        { name: "Settings", path: "/super-admin/settings", icon: Settings },
      ]
    }
  ];

  const adminLinks = [
    { title: "Main", links: adminNavigation.slice(0, 1) },
    { title: "Academic", links: adminNavigation.slice(1, 13) },
    { title: "Management", links: adminNavigation.slice(13) }
  ];

  const teacherLinks = [
    { title: "Main", links: teacherNavigation.slice(0, 1) },
    { title: "Academic", links: teacherNavigation.slice(1, 6) },
    { title: "Others", links: teacherNavigation.slice(6) }
  ];

  const getLinks = () => {
    switch (user?.role) {
      case "super_admin":
        return superAdminLinks;
      case "admin":
      case "mohtamim":
        return adminLinks;
      case "teacher":
        return teacherLinks;
      case "student":
        return [{ title: "Student Portal", links: studentNavigation }];
      case "guardian":
        return [{ title: "Guardian Portal", links: guardianNavigation }];
      case "talimat":
        return [{ title: "Education Secretary", links: talimatNavigation }];
      case "accountant":
        return [{ title: "Accountant Portal", links: accountingNavigation }];
      default:
        return [{ title: "Main", links: [{ name: "Dashboard", path: "/teacher", icon: LayoutDashboard }] }];
    }
  };

  const sections = getLinks();

  const sidebarClasses = `
    fixed inset-y-0 left-0 z-50 w-72 bg-[#123628] text-white border-r border-[#1C7D5A]/20 flex flex-col transform transition-all duration-300 ease-in-out md:translate-x-0 shadow-2xl
    ${isMobileOpen ? "translate-x-0" : "-translate-x-full"}
  `;

  const getRoleBadge = () => {
    switch (user?.role) {
      case "super_admin":
        return "সুপার অ্যাডমিন প্যানেল";
      case "admin":
      case "mohtamim":
        return "অ্যাডমিন প্যানেল";
      case "teacher":
        return "টিচার প্যানেল";
      case "student":
        return "শিক্ষার্থী পোর্টাল";
      case "guardian":
        return "অভিভাবক পোর্টাল";
      case "talimat":
        return "তালিমাত প্যানেল";
      case "accountant":
        return "হিসাবরক্ষণ প্যানেল";
      default:
        return "মাদ্রাসার প্যানেল";
    }
  };

  return (
    <aside className={sidebarClasses}>
      {/* Header */}
      <div className="relative px-4 py-5 border-b border-white/10 bg-[#123628]">
        <div className="text-center w-full flex flex-col items-center">
          <div className="h-[76px] w-[76px] rounded-full bg-white p-1.5 flex items-center justify-center overflow-hidden shadow-lg ring-2 ring-[#EAB33C]/60 shrink-0 mb-2.5">
            <img
              src={sidebarLogoSrc}
              alt={isSuperAdmin ? "Madrasa Sheba" : (currentMadrasa?.name || "Madrasa Logo")}
              onError={() => {
                if (candidateLogo && sidebarLogoSrc === candidateLogo) {
                  setFailedLogoSrc(candidateLogo);
                }
              }}
              className="h-full w-full object-contain"
            />
          </div>
          <div className="min-w-0 w-full px-2">
            <h1 className="font-bold text-[18px] text-white tracking-tight leading-tight truncate">
              {user?.role === "super_admin" ? "মাদ্রাসা সেবা" : (currentMadrasa?.name || "মাদ্রাসা সেবা")}
            </h1>
            {user?.role === "super_admin" ? (
              <span className="inline-block text-[13px] font-semibold text-[#EAB33C] tracking-wide mt-0.5">
                {getRoleBadge()}
              </span>
            ) : (
              <div className="mt-1 flex justify-center">
                <CopyableMadrasaId
                  code={currentMadrasa?.madrasa_code || user?.madrasa_code}
                  variant="sidebar"
                />
              </div>
            )}
          </div>
        </div>
        <button
          onClick={closeMobile}
          className="md:hidden absolute top-3 right-3 p-1.5 text-white/70 hover:text-white hover:bg-white/10 rounded-lg transition-all"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Organization Card */}
      {/* {user?.role !== "teacher" && (
        <div className="px-5 mb-6">
          <MadrasaSwitcher />
        </div>
      )} */}

      {/* Navigation */}
      <nav className={`flex-1 overflow-y-auto px-[12px] py-6 space-y-1 custom-scrollbar ${user?.role === "teacher" ? "mt-2" : ""}`}>
        {sections.map((section, sIndex) => (
          <div key={sIndex}>
            <div className="space-y-1">
              {section.links.map((link, index) => (
                <div key={index} onClick={() => window.innerWidth < 768 && !link.children && closeMobile()}>
                  <SidebarItem item={link} />
                </div>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* Footer / Logout only */}
      {/* <div className="p-4 border-t border-border mt-auto">
        <button
          onClick={logout}
          className="w-full flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-900/10 rounded-xl transition-all duration-200 border border-transparent hover:border-red-100 dark:hover:border-red-900/30"
        >
          <LogOut className="w-4 h-4" />
          {t('navbar.sign_out')}
        </button>
      </div> */}
    </aside>
  );
};

export default Sidebar;
