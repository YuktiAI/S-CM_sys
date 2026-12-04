import { createClient } from "@/lib/supabase/server";
import type { TimeSlot, TimetableEntry, Subject, AppUser, Classroom } from "@/types/database";

export { DAY_LABELS } from "@/lib/constants/timetable";

export async function getTimeSlots(institutionId: string, campusId: string): Promise<TimeSlot[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("time_slots")
    .select("*")
    .eq("institution_id", institutionId)
    .eq("campus_id", campusId)
    .order("day_of_week")
    .order("period_number");

  return (data as unknown as TimeSlot[]) || [];
}

export interface TimetableEntryRow extends TimetableEntry {
  subject: Subject | null;
  faculty: AppUser | null;
  classroom: Classroom | null;
}

export async function getSectionTimetable(
  institutionId: string,
  sectionId: string,
  academicYearId: string
): Promise<TimetableEntryRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("timetable_entries")
    .select("*, subject:subjects(*), faculty:app_users(*), classroom:classrooms(*)")
    .eq("institution_id", institutionId)
    .eq("section_id", sectionId)
    .eq("academic_year_id", academicYearId);

  return (data as unknown as TimetableEntryRow[]) || [];
}

/**
 * A single faculty member's timetable across every section they teach —
 * used for "My Timetable" (teacher role) and for showing "busy" slots
 * when assigning a faculty member elsewhere.
 */
export async function getFacultyTimetable(
  institutionId: string,
  facultyId: string,
  academicYearId: string
) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("timetable_entries")
    .select("*, subject:subjects(*), section:sections(*, class:classes(*))")
    .eq("institution_id", institutionId)
    .eq("faculty_id", facultyId)
    .eq("academic_year_id", academicYearId);

  return data || [];
}

export async function getSubjectsForSection(institutionId: string, sectionId: string): Promise<Subject[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("section_subjects")
    .select("subject:subjects(*)")
    .eq("institution_id", institutionId)
    .eq("section_id", sectionId);

  return ((data as unknown as { subject: Subject }[]) || []).map((r) => r.subject);
}

export async function getTeachers(institutionId: string): Promise<AppUser[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("app_users")
    .select("*")
    .eq("institution_id", institutionId)
    .eq("role", "teacher")
    .order("full_name");

  return (data as unknown as AppUser[]) || [];
}

export async function getClassroomsForCampus(institutionId: string, campusId: string): Promise<Classroom[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("classrooms")
    .select("*")
    .eq("institution_id", institutionId)
    .eq("campus_id", campusId)
    .order("name");

  return (data as unknown as Classroom[]) || [];
}
