import { createClient } from "@/lib/supabase/server";
import type { Student, StudentEnrollment, ClassRow, Section, StudentAttendanceSummary, Invoice } from "@/types/database";

export interface StudentListRow extends Student {
  enrollment: (StudentEnrollment & { class: ClassRow | null; section: Section | null }) | null;
  attendance_pct: number | null;
}

export async function getStudents(institutionId: string, search?: string): Promise<StudentListRow[]> {
  const supabase = await createClient();

  let query = supabase
    .from("students")
    .select(
      `*, enrollment:student_enrollments(*, class:classes(*), section:sections(*))`
    )
    .eq("institution_id", institutionId)
    .order("first_name")
    .limit(500);

  if (search) {
    query = query.or(`first_name.ilike.%${search}%,last_name.ilike.%${search}%,student_number.ilike.%${search}%`);
  }

  const [{ data: students }, { data: attendance }] = await Promise.all([
    query,
    supabase
      .from("student_attendance_summary")
      .select("*")
      .eq("institution_id", institutionId)
      .limit(1000),
  ]);

  const attendanceMap = new Map<string, number>(
    ((attendance as unknown as StudentAttendanceSummary[]) || []).map((a) => [a.student_id, a.attendance_pct])
  );

  return ((students as unknown as (Student & { enrollment: (StudentEnrollment & { class: ClassRow | null; section: Section | null })[] })[]) || []).map(
    (s) => {
      const enrollments = s.enrollment || [];
      const activeEnrollment =
        enrollments.find((e) => e.enrollment_status === "enrolled") || enrollments[enrollments.length - 1] || null;
      return {
        ...s,
        enrollment: activeEnrollment,
        attendance_pct: attendanceMap.get(s.id) ?? null,
      };
    }
  );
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
