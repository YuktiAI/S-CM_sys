import { createClient } from "@/lib/supabase/server";
import type { Student, StudentEnrollment, ClassRow, Section } from "@/types/database";

export interface MyChildRow extends Student {
  enrollment: (StudentEnrollment & { class: ClassRow | null; section: Section | null }) | null;
  attendance_pct: number | null;
  due_amount: number;
}

/**
 * Relies on RLS: a parent's `students` SELECT policy only returns rows
 * for children linked via student_parents -> parents.user_id = auth.uid().
 * No explicit "which children" filter is needed here — the database
 * enforces it.
 */
export async function getMyChildren(institutionId: string): Promise<MyChildRow[]> {
  const supabase = await createClient();

  const { data: students } = await supabase
    .from("students")
    .select(`*, enrollment:student_enrollments(*, class:classes(*), section:sections(*))`)
    .eq("institution_id", institutionId)
    .order("first_name");

  const rows = (students as unknown as (Student & {
    enrollment: (StudentEnrollment & { class: ClassRow | null; section: Section | null })[];
  })[]) || [];

  const results: MyChildRow[] = [];
  for (const s of rows) {
    const [{ data: attendance }, { data: invoices }] = await Promise.all([
      supabase
        .from("student_attendance_summary")
        .select("attendance_pct")
        .eq("institution_id", institutionId)
        .eq("student_id", s.id)
        .maybeSingle(),
      supabase.from("invoices").select("due_amount").eq("institution_id", institutionId).eq("student_id", s.id),
    ]);

    results.push({
      ...s,
      enrollment: s.enrollment?.[0] || null,
      attendance_pct: (attendance as unknown as { attendance_pct: number } | null)?.attendance_pct ?? null,
      due_amount: ((invoices as unknown as { due_amount: number }[]) || []).reduce((sum, i) => sum + i.due_amount, 0),
    });
  }

  return results;
}

/**
 * Relies on RLS: a student's `students` SELECT policy only returns their
 * own row (students.user_id = auth.uid()).
 */
export async function getMyStudentRecord(institutionId: string): Promise<Student | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("students").select("*").eq("institution_id", institutionId).maybeSingle();
  return (data as unknown as Student) || null;
}
