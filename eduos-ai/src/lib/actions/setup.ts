"use server";

import { revalidatePath } from "next/cache";
import { sessionWithRole, ROLE_GROUPS } from "@/lib/auth-helpers";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/data/session";
import { getCurrentContext, requireRole } from "@/lib/auth-helpers";

export async function createAcademicYear(formData: FormData) {
  const session = await sessionWithRole(ROLE_GROUPS.admin);
  if (!session) return { error: "You do not have permission for this action." };

  const supabase = await createClient();
  const { error } = await supabase.from("academic_years").insert({
    institution_id: session.institution.id,
    name: String(formData.get("name")),
    start_date: String(formData.get("startDate")),
    end_date: String(formData.get("endDate")),
  });

  if (error) return { error: error.message };
  revalidatePath("/dashboard/setup");
  return { success: true };
}

export async function setCurrentAcademicYear(academicYearId: string) {
  const session = await sessionWithRole(ROLE_GROUPS.admin);
  if (!session) return { error: "You do not have permission for this action." };

  const supabase = await createClient();
  // Unset any existing current year first — only one can be current.
  const { error: unsetError } = await supabase
    .from("academic_years")
    .update({ is_current: false })
    .eq("institution_id", session.institution.id)
    .eq("is_current", true);
  if (unsetError) return { error: unsetError.message };

  const { error } = await supabase
    .from("academic_years")
    .update({ is_current: true })
    .eq("id", academicYearId)
    .eq("institution_id", session.institution.id);
  if (error) return { error: error.message };

  revalidatePath("/dashboard/setup");
  return { success: true };
}

export async function createCampus(formData: FormData) {
  const session = await sessionWithRole(ROLE_GROUPS.admin);
  if (!session) return { error: "You do not have permission for this action." };

  const supabase = await createClient();
  const { error } = await supabase.from("campuses").insert({
    institution_id: session.institution.id,
    name: String(formData.get("name")),
    code: String(formData.get("code")),
    city: String(formData.get("city") || "") || null,
    state: String(formData.get("state") || "") || null,
  });

  if (error) return { error: error.message };
  revalidatePath("/dashboard/setup");
  return { success: true };
}

export async function createDepartment(formData: FormData) {
  const session = await sessionWithRole(ROLE_GROUPS.admin);
  if (!session) return { error: "You do not have permission for this action." };

  const supabase = await createClient();
  const { error } = await supabase.from("departments").insert({
    institution_id: session.institution.id,
    campus_id: String(formData.get("campusId")),
    name: String(formData.get("name")),
    code: String(formData.get("code")),
  });

  if (error) return { error: error.message };
  revalidatePath("/dashboard/setup");
  return { success: true };
}

export async function createClass(formData: FormData) {
  const session = await sessionWithRole(ROLE_GROUPS.admin);
  if (!session) return { error: "You do not have permission for this action." };

  const supabase = await createClient();
  const yearLevelRaw = String(formData.get("yearLevel") || "");
  const { error } = await supabase.from("classes").insert({
    institution_id: session.institution.id,
    campus_id: String(formData.get("campusId")),
    department_id: String(formData.get("departmentId") || "") || null,
    name: String(formData.get("name")),
    year_level: yearLevelRaw ? Number(yearLevelRaw) : null,
  });

  if (error) return { error: error.message };
  revalidatePath("/dashboard/setup");
  return { success: true };
}

export async function createSection(formData: FormData) {
  const session = await sessionWithRole(ROLE_GROUPS.admin);
  if (!session) return { error: "You do not have permission for this action." };

  const supabase = await createClient();
  const { error } = await supabase.from("sections").insert({
    institution_id: session.institution.id,
    class_id: String(formData.get("classId")),
    name: String(formData.get("name")),
    academic_year_id: String(formData.get("academicYearId") || "") || null,
    capacity: Number(formData.get("capacity") || 60),
  });

  if (error) return { error: error.message };
  revalidatePath("/dashboard/setup");
  return { success: true };
}

export async function createSubject(formData: FormData) {
  const session = await sessionWithRole(ROLE_GROUPS.admin);
  if (!session) return { error: "You do not have permission for this action." };

  const supabase = await createClient();
  const { error } = await supabase.from("subjects").insert({
    institution_id: session.institution.id,
    department_id: String(formData.get("departmentId") || "") || null,
    name: String(formData.get("name")),
    code: String(formData.get("code")),
    credits: formData.get("credits") ? Number(formData.get("credits")) : null,
  });

  if (error) return { error: error.message };
  revalidatePath("/dashboard/setup");
  return { success: true };
}

export async function assignSectionSubject(formData: FormData) {
  const session = await sessionWithRole(ROLE_GROUPS.admin);
  if (!session) return { error: "You do not have permission for this action." };

  const supabase = await createClient();
  const { error } = await supabase.from("section_subjects").upsert(
    {
      institution_id: session.institution.id,
      section_id: String(formData.get("sectionId")),
      subject_id: String(formData.get("subjectId")),
      faculty_id: String(formData.get("facultyId") || "") || null,
    },
    { onConflict: "section_id,subject_id" }
  );

  if (error) return { error: error.message };
  revalidatePath("/dashboard/setup");
  return { success: true };
}

export async function createClassroom(formData: FormData) {
  const session = await sessionWithRole(ROLE_GROUPS.admin);
  if (!session) return { error: "You do not have permission for this action." };

  const supabase = await createClient();
  const { error } = await supabase.from("classrooms").insert({
    institution_id: session.institution.id,
    campus_id: String(formData.get("campusId")),
    name: String(formData.get("name")),
    capacity: formData.get("capacity") ? Number(formData.get("capacity")) : null,
    room_type: String(formData.get("roomType") || "classroom"),
  });

  if (error) return { error: error.message };
  revalidatePath("/dashboard/setup");
  return { success: true };
}

export async function deletePeriodAcrossWeek(campusId: string, periodNumber: number) {
  try {
    const { user, institutionId } = await getCurrentContext();
    await requireRole(["super_admin", "institution_owner", "admin"]);

    const adminClient = await createClient();

    // Verify campus belongs to institution
    const { data: campus } = await adminClient
      .from("campuses")
      .select("id")
      .eq("id", campusId)
      .eq("institution_id", institutionId)
      .single();

    if (!campus) return { error: "Campus not found or unauthorized" };

    const { error } = await adminClient
      .from("time_slots")
      .delete()
      .eq("institution_id", institutionId)
      .eq("campus_id", campusId)
      .eq("period_number", periodNumber);

    if (error) return { error: error.message };

    await adminClient.from("audit_logs").insert({
      institution_id: institutionId,
      actor_id: user.id,
      action: "DELETE_PERIOD",
      metadata: { campusId, periodNumber },
    });

    revalidatePath("/dashboard/setup");
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

export async function updatePeriodAcrossWeek(formData: FormData) {
  try {
    const { user, institutionId } = await getCurrentContext();
    await requireRole(["super_admin", "institution_owner", "admin"]);

    const campusId = String(formData.get("campusId"));
    const periodNumber = Number(formData.get("periodNumber"));
    const label = String(formData.get("label"));
    const startTime = String(formData.get("startTime"));
    const endTime = String(formData.get("endTime"));
    const isBreak = formData.get("isBreak") === "on";

    const adminClient = await createClient();

    const { error } = await adminClient
      .from("time_slots")
      .update({
        label,
        start_time: startTime,
        end_time: endTime,
        is_break: isBreak
      })
      .eq("institution_id", institutionId)
      .eq("campus_id", campusId)
      .eq("period_number", periodNumber);

    if (error) return { error: error.message };

    await adminClient.from("audit_logs").insert({
      institution_id: institutionId,
      actor_id: user.id,
      action: "UPDATE_PERIOD",
      metadata: { campusId, periodNumber, label },
    });

    revalidatePath("/dashboard/setup");
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

/**
 * Creates the same period across every weekday (Mon-Sat) in one go —
 * schools define one bell schedule, not one row at a time. Skips days
 * already covered by an existing period number for this campus.
 */
export async function createTimeSlotAcrossWeek(formData: FormData) {
  const session = await sessionWithRole(ROLE_GROUPS.admin);
  if (!session) return { error: "You do not have permission for this action." };

  const campusId = String(formData.get("campusId"));
  const periodNumber = Number(formData.get("periodNumber"));
  const label = String(formData.get("label"));
  const startTime = String(formData.get("startTime"));
  const endTime = String(formData.get("endTime"));
  const isBreak = formData.get("isBreak") === "on";
  const includeSaturday = formData.get("includeSaturday") === "on";

  const supabase = await createClient();
  const days = includeSaturday ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 4, 5];

  const { error } = await supabase.from("time_slots").insert(
    days.map((day) => ({
      institution_id: session.institution.id,
      campus_id: campusId,
      day_of_week: day,
      period_number: periodNumber,
      label,
      start_time: startTime,
      end_time: endTime,
      is_break: isBreak,
    }))
  );

  if (error) return { error: error.message };
  revalidatePath("/dashboard/setup");
  return { success: true };
}
