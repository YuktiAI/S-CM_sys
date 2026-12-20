import { createClient } from "@/lib/supabase/server";
import type { Student, StudentEnrollment, ClassRow, Section, StudentAttendanceSummary, Invoice } from "@/types/database";

export interface StudentListRow extends Student {
  enrollment: (StudentEnrollment & { class: ClassRow | null; section: Section | null }) | null;
  attendance_pct: number | null;
}

/**
 * Makes user text safe inside a PostgREST `.or()` filter (audit P10/M):
 * commas, parentheses and dots would otherwise change the filter itself,
 * and % / _ are LIKE wildcards.
 */
function escapeSearch(term: string): string {
  return term
    .trim()
    .slice(0, 100)
    .replace(/[\\%_]/g, (c) => `\\${c}`)
    .replace(/[,().*"]/g, " ");
}

type StudentWithEnrollments = Student & {
  enrollment: (StudentEnrollment & { class: ClassRow | null; section: Section | null })[];
};

async function withAttendance(
  supabase: Awaited<ReturnType<typeof createClient>>,
  institutionId: string,
  students: StudentWithEnrollments[]
): Promise<StudentListRow[]> {
  const ids = students.map((s) => s.id);
  // Only fetch attendance for the students on this page.
  // Large lists fall back to one school-wide read to keep the URL short.
  let attendanceQuery = supabase
    .from("student_attendance_summary")
    .select("student_id, attendance_pct")
    .eq("institution_id", institutionId);
  attendanceQuery = ids.length <= 100 ? attendanceQuery.in("student_id", ids) : attendanceQuery.limit(5000);
  const { data: attendance } = ids.length ? await attendanceQuery : { data: [] };

  const attendanceMap = new Map<string, number>(
    ((attendance as unknown as Pick<StudentAttendanceSummary, "student_id" | "attendance_pct">[]) || []).map((a) => [
      a.student_id,
      a.attendance_pct,
    ])
  );

  return students.map((s) => {
    const enrollments = s.enrollment || [];
    const activeEnrollment =
      enrollments.find((e) => e.enrollment_status === "enrolled") || enrollments[enrollments.length - 1] || null;
    return { ...s, enrollment: activeEnrollment, attendance_pct: attendanceMap.get(s.id) ?? null };
  });
}

export const STUDENTS_PAGE_SIZE = 50;

/** Paginated directory listing with a total count (audit P10). */
export async function getStudentsPage(
  institutionId: string,
  search?: string,
  page = 1
): Promise<{ rows: StudentListRow[]; total: number; page: number; pageSize: number }> {
  const supabase = await createClient();
  const safePage = Number.isFinite(page) && page > 0 ? Math.floor(page) : 1;
  const from = (safePage - 1) * STUDENTS_PAGE_SIZE;

  let query = supabase
    .from("students")
    .select(`*, enrollment:student_enrollments(*, class:classes(*), section:sections(*))`, { count: "exact" })
    .eq("institution_id", institutionId)
    .order("first_name")
    .range(from, from + STUDENTS_PAGE_SIZE - 1);

  const term = search ? escapeSearch(search) : "";
  if (term) {
    query = query.or(`first_name.ilike.%${term}%,last_name.ilike.%${term}%,student_number.ilike.%${term}%`);
  }

  const { data, count } = await query;
  const rows = await withAttendance(supabase, institutionId, (data as unknown as StudentWithEnrollments[]) || []);
  return { rows, total: count ?? rows.length, page: safePage, pageSize: STUDENTS_PAGE_SIZE };
}

/** Unpaginated list (capped at 500) used by pickers on other pages. */
export async function getStudents(institutionId: string, search?: string): Promise<StudentListRow[]> {
  const supabase = await createClient();

  let query = supabase
    .from("students")
    .select(`*, enrollment:student_enrollments(*, class:classes(*), section:sections(*))`)
    .eq("institution_id", institutionId)
    .order("first_name")
    .limit(500);

  const term = search ? escapeSearch(search) : "";
  if (term) {
    query = query.or(`first_name.ilike.%${term}%,last_name.ilike.%${term}%,student_number.ilike.%${term}%`);
  }

  const { data } = await query;
  return withAttendance(supabase, institutionId, (data as unknown as StudentWithEnrollments[]) || []);
}

export interface StudentProfile extends Student {
  enrollment: (StudentEnrollment & { class: ClassRow | null; section: Section | null }) | null;
  invoices: Invoice[];
  attendance_pct: number | null;
}

export async function getStudentProfile(institutionId: string, studentId: string): Promise<StudentProfile | null> {
  const supabase = await createClient();

  const { data: student } = await supabase
    .from("students")
    .select(`*, enrollment:student_enrollments(*, class:classes(*), section:sections(*))`)
    .eq("institution_id", institutionId)
    .eq("id", studentId)
    .single();

  if (!student) return null;

  const { data: invoices } = await supabase
    .from("invoices")
    .select("*")
    .eq("institution_id", institutionId)
    .eq("student_id", studentId)
    .order("due_date", { ascending: false });

  const { data: attendanceSummary } = await supabase
    .from("student_attendance_summary")
    .select("attendance_pct")
    .eq("institution_id", institutionId)
    .eq("student_id", studentId)
    .maybeSingle();

  const raw = student as unknown as Student & {
    enrollment: (StudentEnrollment & { class: ClassRow | null; section: Section | null })[];
  };

  return {
    ...raw,
    enrollment: raw.enrollment?.[0] || null,
    invoices: (invoices as unknown as Invoice[]) || [],
    attendance_pct: (attendanceSummary as unknown as { attendance_pct: number } | null)?.attendance_pct ?? null,
  };
}
