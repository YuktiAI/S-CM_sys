import { createClient } from "@/lib/supabase/server";
import type { Employee, LeaveRequest, AppUser } from "@/types/database";

export interface EmployeeRow extends Employee {
  app_user: AppUser | null;
}

export async function getEmployees(institutionId: string): Promise<EmployeeRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("employees")
    .select("*, app_user:app_users(*)")
    .eq("institution_id", institutionId)
    .order("employee_number");

  return (data as unknown as EmployeeRow[]) || [];
}

export interface LeaveRequestRow extends LeaveRequest {
  employee: EmployeeRow;
}

export async function getLeaveRequests(institutionId: string, status?: string): Promise<LeaveRequestRow[]> {
  const supabase = await createClient();
  let query = supabase
    .from("leave_requests")
    .select("*, employee:employees(*, app_user:app_users(*))")
    .eq("institution_id", institutionId)
    .order("created_at", { ascending: false });

  if (status && status !== "all") query = query.eq("status", status);

  const { data } = await query;
  return (data as unknown as LeaveRequestRow[]) || [];
}
