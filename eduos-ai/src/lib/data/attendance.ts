import { createClient } from "@/lib/supabase/server";
import type { Student, StudentAttendance, AttendanceStatus } from "@/types/database";

export interface RosterRow {
  student: Student;
  rollNumber: string | null;
  existingStatus: AttendanceStatus | null;
}

export async function getSectionRosterWithAttendance(
  institutionId: string,
  sectionId: string,
  date: string
): Promise<RosterRow[]> {
  const supabase = await createClient();

  const { data: enrollments } = await supabase
    .from("student_enrollments")
    .select("roll_number, student:students(*)")
    .eq("institution_id", institutionId)
    .eq("section_id", sectionId)
    .eq("enrollment_status", "enrolled")
    .order("roll_number");

  const { data: session } = await supabase
    .from("attendance_sessions")
    .select("id")
    .eq("institution_id", institutionId)
    .eq("section_id", sectionId)
    .eq("attendance_date", date)
    .is("subject_id", null)
    .maybeSingle();

  let existing: StudentAttendance[] = [];
  if (session) {
    const { data } = await supabase
      .from("student_attendance")
      .select("*")
      .eq("attendance_session_id", (session as unknown as { id: string }).id);
    existing = (data as unknown as StudentAttendance[]) || [];
  }

  const existingMap = new Map(existing.map((e) => [e.student_id, e.status]));

  return (
    (enrollments as unknown as { roll_number: string | null; student: Student }[]) || []
  ).map((e) => ({
    student: e.student,
    rollNumber: e.roll_number,
    existingStatus: existingMap.get(e.student.id) || null,
  }));
}
