import { createClient } from "@/lib/supabase/server";
import type { StaffAttendance } from "@/types/database";
import { unstable_noStore as noStore } from "next/cache";

export async function getStaffAttendance(institutionId: string, date: string) {
  noStore();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("staff_attendance")
    .select(`
      *,
      employee:employees (
        id,
        employee_number,
        department_id,
        designation,
        app_user:app_users (
          full_name,
          email,
          role
        )
      )
    `)
    .eq("institution_id", institutionId)
    .eq("attendance_date", date)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching staff attendance:", error);
    return [];
  }

  return data;
}

export async function getEmployeeAttendanceHistory(institutionId: string, employeeId: string, limit = 30) {
  noStore();
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("staff_attendance")
    .select("*")
    .eq("institution_id", institutionId)
    .eq("employee_id", employeeId)
    .order("attendance_date", { ascending: false })
    .limit(limit);

  if (error) {
    console.error("Error fetching employee attendance history:", error);
    return [];
  }

  return data as StaffAttendance[];
}
