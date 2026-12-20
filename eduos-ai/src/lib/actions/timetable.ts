"use server";

import { revalidatePath } from "next/cache";
import { sessionWithRole, ROLE_GROUPS } from "@/lib/auth-helpers";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/data/session";

interface AssignSlotInput {
  sectionId: string;
  timeSlotId: string;
  academicYearId: string;
  subjectId: string | null;
  facultyId: string | null;
  classroomId: string | null;
}

export async function assignTimetableSlot(input: AssignSlotInput) {
  const session = await sessionWithRole(ROLE_GROUPS.timetable);
  if (!session) return { error: "You do not have permission for this action." };

  const supabase = await createClient();

  const { error } = await supabase.from("timetable_entries").upsert(
    {
      institution_id: session.institution.id,
      academic_year_id: input.academicYearId,
      section_id: input.sectionId,
      time_slot_id: input.timeSlotId,
      subject_id: input.subjectId,
      faculty_id: input.facultyId,
      classroom_id: input.classroomId,
    },
    { onConflict: "section_id,time_slot_id,academic_year_id" }
  );

  if (error) {
    // Postgres unique_violation on our partial conflict indexes —
    // translate to a message a non-technical admin can act on.
    if (error.code === "23505") {
      if (error.message.includes("idx_timetable_faculty_conflict")) {
        return { error: "This faculty member is already teaching another section in this time slot." };
      }
      if (error.message.includes("idx_timetable_classroom_conflict")) {
        return { error: "This classroom is already booked for another section in this time slot." };
      }
      return { error: "This slot conflicts with an existing assignment." };
    }
    return { error: error.message };
  }

  revalidatePath("/dashboard/timetable");
  return { success: true };
}

export async function clearTimetableSlot(sectionId: string, timeSlotId: string, academicYearId: string) {
  const session = await sessionWithRole(ROLE_GROUPS.timetable);
  if (!session) return { error: "You do not have permission for this action." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("timetable_entries")
    .delete()
    .eq("institution_id", session.institution.id)
    .eq("section_id", sectionId)
    .eq("time_slot_id", timeSlotId)
    .eq("academic_year_id", academicYearId);

  if (error) return { error: error.message };

  revalidatePath("/dashboard/timetable");
  return { success: true };
}
