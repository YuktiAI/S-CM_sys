import { createClient } from "@/lib/supabase/server";

export interface Course {
  id: string;
  institution_id: string;
  title: string;
  description: string | null;
  status: "draft" | "published" | "archived";
  teacher: { full_name: string; email: string } | null;
  subject: { name: string; code: string } | null;
  created_at: string;
}

export interface CourseModule {
  id: string;
  course_id: string;
  title: string;
  description: string | null;
  sequence_number: number;
  materials: CourseMaterial[];
}

export interface CourseMaterial {
  id: string;
  module_id: string;
  title: string;
  material_type: "document" | "video" | "link" | "text";
  content: string | null;
  sequence_number: number;
}

export interface Assignment {
  id: string;
  course_id: string;
  module_id: string | null;
  title: string;
  description: string | null;
  due_date: string | null;
  max_marks: number | null;
  created_at: string;
}

export async function getCourses(institutionId: string, role: string): Promise<Course[]> {
  const supabase = await createClient();
  let q = supabase
    .from("courses")
    .select("*, teacher:app_users!courses_teacher_id_fkey(full_name, email), subject:subjects(name, code)")
    .eq("institution_id", institutionId)
    .order("created_at", { ascending: false });

  // Students can only see published courses
  if (role === "student") {
    q = q.eq("status", "published");
  }

  const { data } = await q;
  return (data as unknown as Course[]) || [];
}

export async function getCourseById(id: string): Promise<Course | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("courses")
    .select("*, teacher:app_users!courses_teacher_id_fkey(full_name, email), subject:subjects(name, code)")
    .eq("id", id)
    .single();

  return (data as unknown as Course) || null;
}

export async function getCourseModules(courseId: string): Promise<CourseModule[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("course_modules")
    .select("*, materials:course_materials(*)")
    .eq("course_id", courseId)
    .order("sequence_number");

  return (data as unknown as CourseModule[]) || [];
}

export async function getCourseAssignments(courseId: string): Promise<Assignment[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("assignments")
    .select("*")
    .eq("course_id", courseId)
    .order("due_date");

  return (data as unknown as Assignment[]) || [];
}
