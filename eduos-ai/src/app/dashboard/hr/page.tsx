import { getSession } from "@/lib/data/session";
import { getEmployees, getLeaveRequests } from "@/lib/data/hr";
import { getStaffAttendance } from "@/lib/data/staff-attendance";
import { HrClient } from "@/components/hr/hr-client";

export default async function HrPage() {
  const session = await getSession();
  if (!session) return null;

  const today = new Date().toISOString().split("T")[0];

  const [employees, leaveRequests, todayAttendance] = await Promise.all([
    getEmployees(session.institution.id),
    getLeaveRequests(session.institution.id),
    getStaffAttendance(session.institution.id, today),
  ]);

  return <HrClient employees={employees} leaveRequests={leaveRequests} todayAttendance={todayAttendance} role={session.appUser.role} />;
}
