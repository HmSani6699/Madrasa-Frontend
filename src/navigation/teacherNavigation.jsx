import {
  LayoutDashboard,
  CalendarDays,
  UserCheck,
  BookOpen,
  GraduationCap,
  FileSpreadsheet,
  Users,
  MessageSquare,
  Wallet,
  UserCircle,
} from "lucide-react";

/**
 * Clean, sharp, single-click flat Teacher Panel sidebar (10 focused hubs,
 * zero nested dropdown clutter). Sub-features open as crisp segmented tabs inside each hub.
 */
export const teacherNavigation = [
  {
    name: "ড্যাশবোর্ড",
    path: "/teacher",
    icon: LayoutDashboard,
  },
  {
    name: "রুটিন ও বিষয়",
    path: "/teacher/academics",
    icon: CalendarDays,
  },
  {
    name: "উপস্থিতি",
    path: "/teacher/attendance",
    icon: UserCheck,
  },
  {
    name: "বাড়ির কাজ",
    path: "/teacher/homework",
    icon: BookOpen,
  },
  {
    name: "পরীক্ষা ও নম্বর",
    path: "/teacher/exams",
    icon: GraduationCap,
  },
  {
    name: "হিফজ খাতা",
    path: "/teacher/hifz",
    icon: FileSpreadsheet,
  },
  {
    name: "শিক্ষার্থী ও ছুটি",
    path: "/teacher/students",
    icon: Users,
  },
  {
    name: "নোটিশ ও বার্তা",
    path: "/teacher/connect",
    icon: MessageSquare,
  },
  {
    name: "আমার বেতন",
    path: "/teacher/salary",
    icon: Wallet,
  },
  {
    name: "আমার প্রোফাইল",
    path: "/teacher/profile",
    icon: UserCircle,
  },
];
