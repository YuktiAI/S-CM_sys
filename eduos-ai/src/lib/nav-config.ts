import type { AppRole } from "@/types/database";

// Icon names are plain strings so NavItem is fully serializable
// and can safely be passed as props from Server to Client Components.
export type NavIconName =
  | "LayoutDashboard"
  | "Users"
  | "UserPlus"
  | "CalendarCheck"
  | "Wallet"
  | "GraduationCap"
  | "Megaphone"
  | "Sparkles"
  | "Settings"
  | "Heart"
  | "UserCircle"
  | "Briefcase"
  | "Bus"
  | "BedDouble"
  | "BookOpen"
  | "Workflow"
  | "CalendarDays"
  | "Wrench"
  | "ClipboardList";

export interface NavItem {
  href: string;
  label: string;
  icon: NavIconName;
  roles?: AppRole[]; // omit = visible to all roles
}

export const NAV_ITEMS: NavItem[] = [
  { href: "/dashboard", label: "Dashboard", icon: "LayoutDashboard" },
  {
    href: "/dashboard/admissions",
    label: "Admissions",
    icon: "UserPlus",
    roles: ["super_admin", "institution_owner", "principal", "admin", "admission_officer"],
  },
  {
    href: "/dashboard/students",
    label: "Students",
    icon: "Users",
    roles: ["super_admin", "institution_owner", "principal", "admin", "hod", "teacher"],
  },
  {
    href: "/dashboard/my-children",
    label: "My Children",
    icon: "Heart",
    roles: ["parent"],
  },
  {
    href: "/dashboard/my-profile",
    label: "My Profile",
    icon: "UserCircle",
    roles: ["student"],
  },
  {
    href: "/dashboard/attendance",
    label: "Attendance",
    icon: "CalendarCheck",
    roles: ["super_admin", "institution_owner", "principal", "admin", "hod", "teacher"],
  },
  {
    href: "/dashboard/timetable",
    label: "Timetable",
    icon: "CalendarDays",
    roles: ["super_admin", "institution_owner", "principal", "admin", "hod", "teacher", "parent", "student"],
  },
  {
    href: "/dashboard/fees",
    label: "Fees & Finance",
    icon: "Wallet",
    roles: ["super_admin", "institution_owner", "principal", "admin", "accountant"],
  },
  {
    href: "/dashboard/examinations",
    label: "Examinations",
    icon: "GraduationCap",
    roles: ["super_admin", "institution_owner", "principal", "admin", "hod", "teacher"],
  },
  {
    href: "/dashboard/hr",
    label: "HR & Staff",
    icon: "Briefcase",
    roles: ["super_admin", "institution_owner", "principal", "admin", "hod"],
  },
  {
    href: "/dashboard/transport",
    label: "Transport",
    icon: "Bus",
    roles: ["super_admin", "institution_owner", "principal", "admin", "transport_manager"],
  },
  {
    href: "/dashboard/hostel",
    label: "Hostel",
    icon: "BedDouble",
    roles: ["super_admin", "institution_owner", "principal", "admin", "hostel_warden"],
  },
  {
    href: "/dashboard/library",
    label: "Library",
    icon: "BookOpen",
    roles: ["super_admin", "institution_owner", "principal", "admin", "librarian", "teacher", "student"],
  },
  {
    href: "/dashboard/lms",
    label: "LMS",
    icon: "BookOpen",
    roles: ["super_admin", "institution_owner", "principal", "admin", "teacher", "student"],
  },
  { href: "/dashboard/communication", label: "Communication", icon: "Megaphone" },
  {
    href: "/dashboard/tasks",
    label: "Tasks",
    icon: "ClipboardList",
    roles: ["super_admin", "institution_owner", "principal", "admin", "hod", "teacher",
            "accountant", "admission_officer", "transport_manager", "hostel_warden", "librarian"],
  },
  {
    href: "/dashboard/automation",
    label: "Automation",
    icon: "Workflow",
    roles: ["super_admin", "institution_owner", "principal", "admin"],
  },
  {
    href: "/dashboard/ai-insights",
    label: "AI Insights",
    icon: "Sparkles",
    roles: ["super_admin", "institution_owner", "principal", "admin", "hod", "accountant"],
  },
  {
    href: "/dashboard/reports",
    label: "Reports",
    icon: "ClipboardList",
    roles: ["super_admin", "institution_owner", "principal", "admin", "accountant", "hod"],
  },
  {
    href: "/dashboard/setup",
    label: "Academic Setup",
    icon: "Wrench",
    roles: ["super_admin", "institution_owner", "admin"],
  },
  {
    href: "/dashboard/settings",
    label: "Settings",
    icon: "Settings",
    roles: ["super_admin", "institution_owner", "admin"],
  },
];

export function navForRole(role: AppRole): NavItem[] {
  return NAV_ITEMS.filter((item) => !item.roles || item.roles.includes(role));
}
