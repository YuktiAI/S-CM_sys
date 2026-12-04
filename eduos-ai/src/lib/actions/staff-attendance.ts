"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/data/session";
import { requireRole, getCurrentContext } from "@/lib/auth-helpers";
import { z } from "zod";

const HR_ROLES = ["super_admin", "institution_owner", "principal", "admin", "hr_manager", "hod"];

const recordAttendanceSchema = z.object({
  employeeId: z.string().uuid("Invalid employee ID"),
  date: z.string(),
  status: z.enum(["present", "absent", "late", "on_leave"]),
  checkIn: z.string().optional().nullable(),
  checkOut: z.string().optional().nullable(),
  source: z.enum(["manual", "biometric", "import", "api"]),
  notes: z.string().optional().nullable(),
});

export async function recordStaffAttendance(formData: FormData) {
  try {
    const { user, institutionId } = await getCurrentContext();
    await requireRole(HR_ROLES);

    const checkIn = formData.get("checkIn")?.toString() || null;
    const checkOut = formData.get("checkOut")?.toString() || null;
    
    // Build check payload
    const payload = {
      employeeId: String(formData.get("employeeId")),
      date: String(formData.get("date")),
      status: String(formData.get("status") || "present"),
      source: String(formData.get("source") || "manual"),
      checkIn: checkIn,
      checkOut: checkOut,
      notes: formData.get("notes")?.toString() || null,
    };

    const parsed = recordAttendanceSchema.parse(payload);

    const supabase = await createClient();

    // Verify employee belongs to institution
    const { data: employee } = await supabase
      .from("employees")
      .select("id")
      .eq("id", parsed.employeeId)
      .eq("institution_id", institutionId)
      .single();

    if (!employee) {
      return { error: "Employee not found or unauthorized" };
    }

    // Upsert attendance record (unique constraint on institution_id, employee_id, attendance_date)
    const { error } = await supabase.from("staff_attendance").upsert(
      {
        institution_id: institutionId,
        employee_id: parsed.employeeId,
        attendance_date: parsed.date,
        status: parsed.status,
        source: parsed.source,
        check_in: parsed.checkIn,
        check_out: parsed.checkOut,
        notes: parsed.notes,
        recorded_by: user.id,
      },
      { onConflict: "institution_id,employee_id,attendance_date" }
    );

    if (error) {
      return { error: error.message };
    }

    revalidatePath("/dashboard/hr");
    return { success: true };
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return { error: error.issues[0]?.message || "Validation error" };
    }
    return { error: error.message };
  }
}
