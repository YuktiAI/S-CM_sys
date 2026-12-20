"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireAuth, requireRole, getCurrentContext } from "@/lib/auth-helpers";
import {
  createCourseSchema,
  updateCourseStatusSchema,
  addModuleSchema,
  addMaterialSchema,
  createAssignmentSchema
} from "@/lib/validations/lms";

// Teachers and Admins can manage LMS
const LMS_MANAGER_ROLES = ["super_admin", "institution_owner", "principal", "admin", "hod", "teacher"];

export async function createCourse(formData: FormData) {
  try {
    const { user, institutionId } = await getCurrentContext();
    await requireRole(LMS_MANAGER_ROLES);

    const parsed = createCourseSchema.parse({
      title: formData.get("title"),
      description: formData.get("description"),
    });

    const supabase = await createClient();
    const { error } = await supabase.from("courses").insert({
      institution_id: institutionId,
      title: parsed.title,
      description: parsed.description,
      teacher_id: user.id,
      status: "draft",
    });

    if (error) return { error: error.message };
    revalidatePath("/dashboard/lms/courses");
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

export async function updateCourseStatus(courseId: string, status: "draft" | "published" | "archived") {
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(LMS_MANAGER_ROLES);

    const parsed = updateCourseStatusSchema.parse({ courseId, status });

    const supabase = await createClient();
    
    // Verify ownership/tenant before update
    const { data: course } = await supabase
      .from("courses")
      .select("id")
      .eq("id", parsed.courseId)
      .eq("institution_id", institutionId)
      .single();

    if (!course) return { error: "Course not found or unauthorized" };

    const { error } = await supabase
      .from("courses")
      .update({ status: parsed.status, updated_at: new Date().toISOString() })
      .eq("id", parsed.courseId);

    if (error) return { error: error.message };
    revalidatePath("/dashboard/lms/courses");
    revalidatePath(`/dashboard/lms/courses/${parsed.courseId}`);
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

export async function addModule(formData: FormData) {
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(LMS_MANAGER_ROLES);

    const parsed = addModuleSchema.parse({
      course_id: formData.get("course_id"),
      title: formData.get("title"),
      description: formData.get("description"),
      sequence_number: formData.get("sequence_number"),
    });

    const supabase = await createClient();

    // Verify course belongs to institution
    const { data: course } = await supabase
      .from("courses")
      .select("id")
      .eq("id", parsed.course_id)
      .eq("institution_id", institutionId)
      .single();
    if (!course) return { error: "Course not found or unauthorized" };

    const { error } = await supabase.from("course_modules").insert({
      course_id: parsed.course_id,
      title: parsed.title,
      description: parsed.description,
      sequence_number: parsed.sequence_number,
    });

    if (error) return { error: error.message };
    revalidatePath(`/dashboard/lms/courses/${parsed.course_id}`);
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

export async function addMaterial(formData: FormData) {
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(LMS_MANAGER_ROLES);

    const parsed = addMaterialSchema.parse({
      course_id: formData.get("course_id"),
      module_id: formData.get("module_id"),
      title: formData.get("title"),
      material_type: formData.get("material_type"),
      content: formData.get("content"),
      sequence_number: formData.get("sequence_number"),
    });

    const supabase = await createClient();

    const { data: course } = await supabase
      .from("courses")
      .select("id")
      .eq("id", parsed.course_id)
      .eq("institution_id", institutionId)
      .single();
    if (!course) return { error: "Course not found or unauthorized" };

    const { error } = await supabase.from("course_materials").insert({
      module_id: parsed.module_id,
      title: parsed.title,
      material_type: parsed.material_type,
      content: parsed.content,
      sequence_number: parsed.sequence_number,
    });

    if (error) return { error: error.message };
    revalidatePath(`/dashboard/lms/courses/${parsed.course_id}`);
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

export async function createAssignment(formData: FormData) {
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(LMS_MANAGER_ROLES);

    const parsed = createAssignmentSchema.parse({
      course_id: formData.get("course_id"),
      module_id: formData.get("module_id"),
      title: formData.get("title"),
      description: formData.get("description"),
      due_date: formData.get("due_date"),
      max_marks: formData.get("max_marks"),
    });

    const supabase = await createClient();

    const { data: course } = await supabase
      .from("courses")
      .select("id")
      .eq("id", parsed.course_id)
      .eq("institution_id", institutionId)
      .single();
    if (!course) return { error: "Course not found or unauthorized" };

    const { error } = await supabase.from("assignments").insert({
      course_id: parsed.course_id,
      module_id: parsed.module_id,
      title: parsed.title,
      description: parsed.description,
      due_date: parsed.due_date,
      max_marks: parsed.max_marks,
    });

    if (error) return { error: error.message };
    revalidatePath(`/dashboard/lms/courses/${parsed.course_id}`);
    revalidatePath("/dashboard/lms/assignments");
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

export async function submitAssignment(assignmentId: string, formData: FormData) {
  try {
    const { user, institutionId } = await getCurrentContext();
    if (user.role !== "student") return { error: "Only students can submit assignments." };

    const submissionText = String(formData.get("submission_text") || "").trim().slice(0, 20000);
    const fileUrl = formData.get("file_url") ? String(formData.get("file_url")).trim() : null;

    if (!submissionText) return { error: "Submission text is required." };
    if (fileUrl && !/^(https:\/\/|\/api\/files\/)/.test(fileUrl)) {
      return { error: "Attachment must be an https link or an uploaded file." };
    }

    const supabase = await createClient();

    // The submission references students.id, not the login id.
    const { data: student } = await supabase
      .from("students")
      .select("id")
      .eq("user_id", user.id)
      .eq("institution_id", institutionId)
      .maybeSingle();
    if (!student) return { error: "No student record is linked to your account." };

    // RLS only returns assignments of published courses in this institution.
    const { data: assignment } = await supabase
      .from("assignments")
      .select("id, due_date, course:courses(institution_id, status)")
      .eq("id", assignmentId)
      .maybeSingle();

    const course = (assignment as unknown as { course: { institution_id: string; status: string } | null } | null)?.course;
    if (!assignment || course?.institution_id !== institutionId || course?.status !== "published") {
      return { error: "Assignment not found." };
    }
    if (assignment.due_date && new Date(assignment.due_date as string) < new Date()) {
      return { error: "The due date for this assignment has passed." };
    }

    const content = fileUrl ? `${submissionText}\n\nAttachment: ${fileUrl}` : submissionText;

    const { error } = await supabase.from("assignment_submissions").upsert(
      {
        assignment_id: assignmentId,
        student_id: student.id,
        content,
        submitted_at: new Date().toISOString(),
        status: "submitted",
      },
      { onConflict: "assignment_id,student_id" }
    );

    if (error) return { error: error.message };

    revalidatePath("/dashboard/lms/assignments");
    return { success: true };
  } catch (error: unknown) {
    return { error: error instanceof Error ? error.message : "Submission failed." };
  }
}
