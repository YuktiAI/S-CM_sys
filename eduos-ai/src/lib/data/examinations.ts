import { createClient } from "@/lib/supabase/server";
import type { Exam, StudentMark, Student, Subject } from "@/types/database";

export interface ExamSubjectRow {
  id: string;
  institution_id: string;
  exam_id: string;
  subject_id: string;
  class_id: string | null;
  max_marks: number;
  pass_marks: number;
  exam_datetime: string | null;
  subject: Subject | null;
}

export async function getExams(institutionId: string): Promise<Exam[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("exams")
    .select("*")
    .eq("institution_id", institutionId)
    .order("start_date", { ascending: false });

  return (data as unknown as Exam[]) || [];
}

export async function getExamOverviewCounts(institutionId: string): Promise<{ resultsPublished: number; upcomingExams: number }> {
  const supabase = await createClient();
  const today = new Date().toISOString().slice(0, 10);

  const [{ count: resultsPublished }, { count: upcomingExams }] = await Promise.all([
    supabase
      .from("student_marks")
      .select("*", { count: "exact", head: true })
      .eq("institution_id", institutionId),
    supabase
      .from("exams")
      .select("*", { count: "exact", head: true })
      .eq("institution_id", institutionId)
      .gte("start_date", today),
  ]);

  return {
    resultsPublished: resultsPublished || 0,
    upcomingExams: upcomingExams || 0,
  };
}

export async function getExam(institutionId: string, examId: string): Promise<Exam | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("exams")
    .select("*")
    .eq("institution_id", institutionId)
    .eq("id", examId)
    .single();
  return (data as unknown as Exam) || null;
}

export async function getExamSubjects(institutionId: string, examId: string): Promise<ExamSubjectRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("exam_subjects")
    .select("*, subject:subjects(*)")
    .eq("institution_id", institutionId)
    .eq("exam_id", examId);

  return (data as unknown as ExamSubjectRow[]) || [];
}

export interface MarksRosterRow {
  student: Student;
  rollNumber: string | null;
  existingMark: StudentMark | null;
}

/**
 * Roster of every student enrolled in the exam subject's class, joined
 * with any marks already entered for this exam_subject.
 */
export async function getMarksRoster(
  institutionId: string,
  examSubject: ExamSubjectRow
): Promise<MarksRosterRow[]> {
  const supabase = await createClient();

  if (!examSubject.class_id) return [];

  const { data: enrollments } = await supabase
    .from("student_enrollments")
    .select("roll_number, student:students(*)")
    .eq("institution_id", institutionId)
    .eq("class_id", examSubject.class_id)
    .eq("enrollment_status", "enrolled")
    .order("roll_number");

  const { data: marks } = await supabase
    .from("student_marks")
    .select("*")
    .eq("institution_id", institutionId)
    .eq("exam_subject_id", examSubject.id);

  const marksMap = new Map(((marks as unknown as StudentMark[]) || []).map((m) => [m.student_id, m]));

  return ((enrollments as unknown as { roll_number: string | null; student: Student }[]) || []).map((e) => ({
    student: e.student,
    rollNumber: e.roll_number,
    existingMark: marksMap.get(e.student.id) || null,
  }));
}

export async function getStudentReportCard(institutionId: string, studentId: string, examId: string) {
  const supabase = await createClient();

  const { data: student } = await supabase
    .from("students")
    .select("*, classes:student_enrollments(class:classes(*))")
    .eq("id", studentId)
    .single();

  const { data: exam } = await supabase
    .from("exams")
    .select("*")
    .eq("id", examId)
    .single();

  const { data: performance } = await supabase
    .from("student_exam_performance")
    .select("*")
    .eq("student_id", studentId)
    .eq("exam_id", examId);

  return { student, exam, performance: performance || [] };
}

export async function getStudentExams(studentId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("student_exam_performance")
    .select("exam_id, exam_name, start_date")
    .eq("student_id", studentId);
  
  if (!data) return [];
  // Deduplicate by exam_id
  const uniqueExams = Array.from(new Map(data.map((item) => [item.exam_id, item])).values());
  return uniqueExams;
}
