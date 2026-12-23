import {
  LayoutDashboard,
  Wallet,
  ArrowLeftRight,
  HeartHandshake,
  Bell,
  UserCheck,
  Settings,
} from "lucide-react";

export const accountingNavigation = [
  {
    name: "Financial Overview",
    path: "/accounting",
    icon: LayoutDashboard,
  },
  {
    name: "Fees & Tuition",
    path: "/admin/accounting/fees",
    icon: Wallet,
  },
  {
    name: "Income & Expense",
    path: "/admin/accounting/income-expense",
    icon: ArrowLeftRight,
  },
  {
    name: "Donations",
    path: "/admin/accounting/donations",
    icon: HeartHandshake,
  },
  {
    name: "Notice Board",
    path: "/accounting/notice",
    icon: Bell,
  },
  {
    name: "My Profile & Signature",
    path: "/accounting/profile",
    icon: UserCheck,
  },
  {
    name: "Settings",
    path: "/admin/settings",
    icon: Settings,
  },
];
