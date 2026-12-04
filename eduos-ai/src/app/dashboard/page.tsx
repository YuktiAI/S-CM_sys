import { Suspense } from "react";
import { getSession } from "@/lib/data/session";
import { STAFF_ROLES } from "@/lib/data/session";
import { StaffDashboard } from "@/components/dashboard/staff-dashboard";
import { ParentDashboard } from "@/components/dashboard/parent-dashboard";
import { StudentDashboard } from "@/components/dashboard/student-dashboard";
import DashboardLoading from "./loading";

export default async function DashboardHomePage() {
  const session = await getSession();
  if (!session) return null;

  if (session.appUser.role === "parent") return <Suspense fallback={<DashboardLoading />}><ParentDashboard session={session} /></Suspense>;
  if (session.appUser.role === "student") return <Suspense fallback={<DashboardLoading />}><StudentDashboard session={session} /></Suspense>;
  if (STAFF_ROLES.has(session.appUser.role)) return <Suspense fallback={<DashboardLoading />}><StaffDashboard session={session} /></Suspense>;

  return null;
}
