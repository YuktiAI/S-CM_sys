"use server";

import { revalidatePath } from "next/cache";
import { sessionWithRole, ROLE_GROUPS } from "@/lib/auth-helpers";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/data/session";
import { requireRole } from "@/lib/auth-helpers";

interface SubmitMarksInput {
  examId: string;
  examSubjectId: string;
  passMarks: number;
  maxMarks: number;
  entries: { studentId: string; marksObtained: number | null; status: "evaluated" | "absent" }[];
}

const MARKS_ROLES = ["super_admin", "institution_owner", "principal", "admin", "hod", "teacher"];

export async function submitMarks(input: SubmitMarksInput) {
  try {
    const session = await requireRole(MARKS_ROLES);
    const institutionId = session.institution.id;
    const supabase = await createClient();

    // Max/pass marks come from the database, never from the browser.
    const { data: examSubject } = await supabase
      .from("exam_subjects")
      .select("id, exam_id, max_marks")
      .eq("id", input.examSubjectId)
      .eq("institution_id", institutionId)
      .maybeSingle();
    if (!examSubject || examSubject.exam_id !== input.examId) return { error: "Exam subject not found." };
    const maxMarks = Number(examSubject.max_marks);

    if (!Array.isArray(input.entries) || input.entries.length === 0) return { error: "No marks to save." };
    for (const e of input.entries) {
      if (e.status !== "absent" && e.status !== "evaluated") return { error: "Invalid status." };
      if (e.status === "evaluated" && e.marksObtained !== null) {
        const m = Number(e.marksObtained);
        if (!Number.isFinite(m) || m < 0 || m > maxMarks) {
          return { error: `Marks must be between 0 and ${maxMarks}.` };
        }
      }
    }

    const rows = input.entries.map((e) => ({
      institution_id: institutionId,
      student_id: e.studentId,
      exam_subject_id: input.examSubjectId,
      marks_obtained: e.status === "absent" ? null : e.marksObtained,
      grade:
        e.status === "absent" || e.marksObtained === null
          ? null
          : gradeFor(Number(e.marksObtained), maxMarks),
      status: e.status,
      entered_by: session.appUser.id,
    }));

    const { error } = await supabase
      .from("student_marks")
      .upsert(rows, { onConflict: "student_id,exam_subject_id" });

    if (error) return { error: error.message };

    revalidatePath(`/dashboard/examinations/${input.examId}`);
    return { success: true };
  } catch (error: unknown) {
    return { error: error instanceof Error ? error.message : "Failed to save marks." };
  }
}

export async function createExam(formData: FormData) {
  try {
    const session = await sessionWithRole(ROLE_GROUPS.academic);
    if (!session) return { error: "You do not have permission for this action." };

    const name = String(formData.get("name") || "").trim();
    const examType = String(formData.get("exam_type") || "unit_test");
    const startDate = formData.get("start_date") ? String(formData.get("start_date")) : null;
    const endDate = formData.get("end_date") ? String(formData.get("end_date")) : null;

    if (!name) return { error: "Exam name is required." };

    const supabase = await createClient();
    const { data: currentYear } = await supabase
      .from("academic_years")
      .select("id")
      .eq("institution_id", session.institution.id)
      .order("is_current", { ascending: false })
      .order("start_date", { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!currentYear) {
      return { error: "Please create an academic year in Academic Setup first." };
    }

    const { error } = await supabase.from("exams").insert({
      institution_id: session.institution.id,
      academic_year_id: currentYear.id,
      name,
      exam_type: examType,
      start_date: startDate,
      end_date: endDate,
    });

    if (error) return { error: error.message };

    revalidatePath("/dashboard/examinations");
    return { success: true };
  } catch (err) {
    return { error: err instanceof Error ? err.message : "Failed to create exam." };
  }
}

function gradeFor(marks: number, maxMarks: number): string {
  const pct = (marks / maxMarks) * 100;
  if (pct >= 90) return "A+";
  if (pct >= 80) return "A";
  if (pct >= 70) return "B+";
  if (pct >= 60) return "B";
  if (pct >= 50) return "C";
  if (pct >= 35) return "D";
  return "F";
}

export async function updateExam(examId: string, formData: FormData) {
  try {
    const session = await sessionWithRole(ROLE_GROUPS.academic);
    if (!session) return { error: "You do not have permission for this action." };

    const supabase = await createClient();
    const { error } = await supabase
      .from("exams")
      .update({
        name: String(formData.get("name") || "").trim(),
        exam_type: String(formData.get("exam_type") || "unit_test"),
        start_date: formData.get("start_date") ? String(formData.get("start_date")) : null,
        end_date: formData.get("end_date") ? String(formData.get("end_date")) : null,
      })
      .eq("id", examId)
      .eq("institution_id", session.institution.id);

    if (error) return { error: error.message };

    revalidatePath("/dashboard/examinations");
    revalidatePath(`/dashboard/examinations/${examId}`);
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

export async function deleteExam(examId: string) {
  try {
    const session = await sessionWithRole(ROLE_GROUPS.academic);
    if (!session) return { error: "You do not have permission for this action." };

    const supabase = await createClient();
    // Delete marks first (cascade may handle this, but explicit is safer)
    await supabase.from("student_marks").delete()
      .eq("institution_id", session.institution.id)
      .in("exam_subject_id",
        supabase.from("exam_subjects").select("id").eq("exam_id", examId) as any
      );
    await supabase.from("exam_subjects").delete().eq("exam_id", examId).eq("institution_id", session.institution.id);

    const { error } = await supabase
      .from("exams")
      .delete()
      .eq("id", examId)
      .eq("institution_id", session.institution.id);

    if (error) return { error: error.message };

    revalidatePath("/dashboard/examinations");
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}
