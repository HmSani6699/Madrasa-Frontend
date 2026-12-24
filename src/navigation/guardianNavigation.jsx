import {
  LayoutDashboard,
  GraduationCap,
  CalendarCheck,
  Award,
  BookOpen,
  Wallet,
  MessageSquare,
  UserCircle,
} from "lucide-react";

/**
 * Minimized, industry-standard flat Guardian Portal sidebar (8 single-click hubs,
 * zero nested dropdown hassle). Sub-features live as crisp segmented tabs inside each hub.
 */
export const guardianNavigation = [
  {
    name: "ড্যাশবোর্ড",
    path: "/guardian/dashboard",
    icon: LayoutDashboard,
  },
  {
    name: "পড়াশোনা ও রুটিন",
    path: "/guardian/academics",
    icon: GraduationCap,
  },
  {
    name: "উপস্থিতি ও ছুটি",
    path: "/guardian/attendance",
    icon: CalendarCheck,
  },
  {
    name: "পরীক্ষা ও ফলাফল",
    path: "/guardian/exams",
    icon: Award,
  },
  {
    name: "হিফজ খাতা",
    path: "/guardian/hifz",
    icon: BookOpen,
  },
  {
    name: "ফি ও সেবা",
    path: "/guardian/finance",
    icon: Wallet,
  },
  {
    name: "যোগাযোগ ও নোটিশ",
    path: "/guardian/connect",
    icon: MessageSquare,
  },
  {
    name: "অভিভাবক প্রোফাইল",
    path: "/guardian/profile",
    icon: UserCircle,
  },
];
