"use server";

import { revalidatePath } from "next/cache";
import { getCurrentContext, requireRole } from "@/lib/auth-helpers";
import { createClient } from "@/lib/supabase/server";
import { issueAccount, resetAccountPassword, rollbackAccounts } from "@/lib/security/accounts";
import { normalizePhone, parentLoginEmail, studentLoginEmail } from "@/lib/security/credentials";

const STUDENT_WRITE_ROLES = ["super_admin", "institution_owner", "principal", "admin", "admission_officer"];
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ALLOWED_DOC_TYPES = ["birth_certificate", "previous_tc"] as const;
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

function toRelationship(value: string): "father" | "mother" | "guardian" {
  const v = value.trim().toLowerCase();
  return v === "father" || v === "mother" ? v : "guardian";
}

export interface IssuedCredential {
  label: string;
  login: string;
  password: string;
}

export async function createStudent(formData: FormData): Promise<{
  success?: boolean;
  studentId?: string;
  credentials?: IssuedCredential[];
  error?: string;
}> {
  const createdAuthIds: string[] = [];

  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(STUDENT_WRITE_ROLES);

    const str = (a: string, b?: string) => {
      const val = formData.get(a) ?? (b ? formData.get(b) : null);
      return val ? String(val).trim() : "";
    };

    const firstName = str("first_name", "firstName");
    const lastName = str("last_name", "lastName");
    const studentNumber = str("student_number", "studentNumber");
    const admissionNumber = str("admission_number", "admissionNumber") || null;
    const classId = str("class_id", "classId") || null;
    const sectionId = str("section_id", "sectionId") || null;
    const academicYearId = str("academic_year_id", "academicYearId") || null;
    const rollNumber = str("roll_number", "rollNumber") || null;
    const parentPhone = str("parent_phone", "parentPhone");
    const parentFirstName = str("parent_first_name", "parentFirstName");
    const parentEmail = str("parent_email", "parentEmail") || null;
    const relationship = toRelationship(str("relationship") || "guardian");
    const createParentLogin = str("create_parent_login") === "1";
    const dateOfBirth = str("date_of_birth", "dateOfBirth") || null;
    const gender = str("gender") || null;
    const bloodGroup = str("blood_group", "bloodGroup") || null;
    const address = str("address") || null;
    const studentEmail = str("email") || null;

    if (!firstName) return { error: "Student First Name is required." };
    if (!dateOfBirth) return { error: "Date of Birth is required." };
    if (!gender) return { error: "Gender is required." };
    if (!parentFirstName) return { error: "Primary Guardian Name is required." };
    if (normalizePhone(parentPhone).length < 7) return { error: "Valid Guardian Mobile Phone is required." };
    if (!studentNumber) return { error: "Student ID / Number is required." };
    if (!classId || !UUID_RE.test(classId)) return { error: "Applying Class is required." };
    if (sectionId && !UUID_RE.test(sectionId)) return { error: "Invalid section." };
    if (academicYearId && !UUID_RE.test(academicYearId)) return { error: "Invalid academic year." };

    const supabase = await createClient();
    const credentials: IssuedCredential[] = [];

    // 1. Parent portal login (only if requested and the parent has none yet)
    let parentUserId: string | null = null;
    if (createParentLogin) {
      const { data: existingParent } = await supabase
        .from("parents")
        .select("id, user_id")
        .eq("institution_id", institutionId)
        .eq("phone", parentPhone)
        .maybeSingle();

      if (!existingParent?.user_id) {
        const parentAccount = await issueAccount({
          email: parentLoginEmail(parentPhone, institutionId),
          fullName: parentFirstName,
          institutionId,
          role: "parent",
          phone: parentPhone,
        });
        createdAuthIds.push(parentAccount.userId);
        parentUserId = parentAccount.userId;
        credentials.push({
          label: `Parent (${parentFirstName}) — sign in on the Parents tab`,
          login: parentPhone,
          password: parentAccount.temporaryPassword,
        });
      }
    }

    // 2. Student login with a random one-time password
    const fullName = `${firstName} ${lastName}`.trim();
    const studentAccount = await issueAccount({
      email: studentEmail || studentLoginEmail(studentNumber, institutionId),
      fullName,
      institutionId,
      role: "student",
      phone: parentPhone,
    });
    createdAuthIds.push(studentAccount.userId);
    credentials.unshift({
      label: `Student (${fullName})`,
      login: studentAccount.email,
      password: studentAccount.temporaryPassword,
    });

    // 3. Parent, student, link and enrollment in one transaction (RLS applies)
    const { data: studentId, error: enrollError } = await supabase.rpc("enroll_student", {
      p: {
        user_id: studentAccount.userId,
        student_number: studentNumber,
        admission_number: admissionNumber,
        first_name: firstName,
        last_name: lastName || null,
        date_of_birth: dateOfBirth,
        gender,
        blood_group: bloodGroup,
        address,
        parent_phone: parentPhone,
        parent_first_name: parentFirstName,
        parent_email: parentEmail,
        parent_user_id: parentUserId,
        relationship,
        class_id: classId,
        section_id: sectionId,
        academic_year_id: academicYearId,
        roll_number: rollNumber,
      },
    });
    if (enrollError) throw enrollError;

    // 4. Optional documents, stored privately under the institution's folder
    for (const docKey of ALLOWED_DOC_TYPES) {
      const file = formData.get(docKey);
      if (file instanceof File && file.size > 0) {
        if (file.size > MAX_UPLOAD_BYTES) continue;
        const ext = (file.name.split(".").pop() || "pdf").toLowerCase().replace(/[^a-z0-9]/g, "");
        const path = `${institutionId}/students/${studentId}/${docKey}_${Date.now()}.${ext}`;
        const { error: uploadError } = await supabase.storage
          .from("eduos_documents")
          .upload(path, await file.arrayBuffer(), { contentType: file.type || "application/octet-stream" });
        if (!uploadError) {
          await supabase.from("student_documents").insert({
            institution_id: institutionId,
            student_id: studentId,
            document_type: docKey,
            file_url: `/api/files/${path}`,
            verification_status: "pending",
          });
        }
      }
    }

    revalidatePath("/dashboard/students");
    return { success: true, studentId: studentId as string, credentials };
  } catch (error: unknown) {
    await rollbackAccounts(createdAuthIds);
    const message = error instanceof Error ? error.message : (error as { message?: string })?.message || "";
    console.error("Failed to create student", message);

    if (message.includes("students_institution_id_student_number_key")) {
      return { error: "A student with this Student ID is already enrolled. Please use a unique Student ID." };
    }
    if (message.includes("already been registered") || message.includes("User already registered")) {
      return { error: "This email address is already in use. Please provide a different email address." };
    }
    return { error: message || "An unexpected error occurred while enrolling the student." };
  }
}

/**
 * Creates the parent's portal login for this student, or issues a new
 * one-time password if the linked parent already has one. Only ever acts
 * on parents of this institution.
 */
export async function updateStudentParentAuth(studentId: string, formData: FormData): Promise<{
  success?: boolean;
  login?: string;
  temporaryPassword?: string;
  error?: string;
}> {
  const created: string[] = [];
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(["super_admin", "institution_owner", "principal", "admin"]);

    const parentPhone = String(formData.get("phone") || "").trim();
    if (!UUID_RE.test(studentId)) return { error: "Invalid student." };
    if (normalizePhone(parentPhone).length < 7) return { error: "Enter a valid phone number." };

    const supabase = await createClient();
    const { data: student } = await supabase
      .from("students")
      .select("id, first_name")
      .eq("id", studentId)
      .eq("institution_id", institutionId)
      .maybeSingle();
    if (!student) return { error: "Student not found." };

    // Parent in THIS institution with this phone (linked to the student or not)
    const { data: parent } = await supabase
      .from("parents")
      .select("id, user_id, first_name")
      .eq("institution_id", institutionId)
      .eq("phone", parentPhone)
      .maybeSingle();

    let parentId = parent?.id as string | undefined;
    let temporaryPassword: string;

    if (parent?.user_id) {
      temporaryPassword = await resetAccountPassword(parent.user_id as string);
    } else {
      const account = await issueAccount({
        email: parentLoginEmail(parentPhone, institutionId),
        fullName: (parent?.first_name as string) || `Parent of ${student.first_name}`,
        institutionId,
        role: "parent",
        phone: parentPhone,
      });
      created.push(account.userId);
      temporaryPassword = account.temporaryPassword;

      if (parentId) {
        const { error } = await supabase.from("parents").update({ user_id: account.userId }).eq("id", parentId);
        if (error) throw error;
      } else {
        const { data: newParent, error } = await supabase
          .from("parents")
          .insert({
            institution_id: institutionId,
            user_id: account.userId,
            phone: parentPhone,
            first_name: `Parent of ${student.first_name}`,
          })
          .select("id")
          .single();
        if (error) throw error;
        parentId = newParent.id as string;
      }
    }

    await supabase
      .from("student_parents")
      .upsert(
        { institution_id: institutionId, student_id: studentId, parent_id: parentId, relationship: "guardian" },
        { onConflict: "student_id,parent_id", ignoreDuplicates: true }
      );

    const { error } = await supabase
      .from("students")
      .update({ parent_phone: parentPhone })
      .eq("institution_id", institutionId)
      .eq("id", studentId);
    if (error) throw error;

    revalidatePath(`/dashboard/students/${studentId}`);
    return { success: true, login: parentPhone, temporaryPassword };
  } catch (error: unknown) {
    await rollbackAccounts(created);
    return { error: error instanceof Error ? error.message : "Failed to update parent access." };
  }
}

export async function promoteStudents(
  sourceAcademicYearId: string,
  sourceClassId: string,
  targetAcademicYearId: string,
  targetClassId: string,
  targetSectionId?: string | null
) {
  try {
    await requireRole(["super_admin", "institution_owner", "principal", "admin"]);
    const ids = [sourceAcademicYearId, sourceClassId, targetAcademicYearId, targetClassId];
    if (!ids.every((id) => UUID_RE.test(id)) || (targetSectionId && !UUID_RE.test(targetSectionId))) {
      return { error: "Invalid selection." };
    }

    const supabase = await createClient();
    // One transaction; target year/class are checked against the institution in SQL.
    const { data: count, error } = await supabase.rpc("promote_students", {
      p_source_year: sourceAcademicYearId,
      p_source_class: sourceClassId,
      p_target_year: targetAcademicYearId,
      p_target_class: targetClassId,
      p_target_section: targetSectionId || null,
    });

    if (error) {
      if (error.code === "23505") return { error: "Some students are already enrolled in the target academic year." };
      return { error: error.message };
    }
    if (!count) return { error: "No active students found in the source class for this academic year." };

    revalidatePath("/dashboard/students");
    revalidatePath("/dashboard/setup");
    return { success: true, count: count as number };
  } catch (error: unknown) {
    return { error: error instanceof Error ? error.message : "Promotion failed." };
  }
}

export async function addStudentDocument(studentId: string, formData: FormData) {
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(STUDENT_WRITE_ROLES);

    const fileUrl = String(formData.get("file_url") || "");
    // Only accept files uploaded into this institution's private folder.
    if (!fileUrl.startsWith(`/api/files/${institutionId}/`)) {
      return { error: "Please upload the file first." };
    }
    if (!UUID_RE.test(studentId)) return { error: "Invalid student." };

    const supabase = await createClient();
    const { error } = await supabase.from("student_documents").insert({
      institution_id: institutionId,
      student_id: studentId,
      document_type: "general",
      file_url: fileUrl,
      verification_status: "pending",
    });
    if (error) throw error;

    revalidatePath(`/dashboard/students/${studentId}`);
    return { success: true };
  } catch (error: unknown) {
    return { error: error instanceof Error ? error.message : "Failed to add document." };
  }
}

export async function updateStudent(studentId: string, formData: FormData) {
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(["super_admin", "institution_owner", "principal", "admin"]);

    const value = (key: string) => {
      const v = formData.get(key);
      return v === null ? null : String(v).trim() || null;
    };
    const firstName = value("firstName");
    if (!firstName) return { error: "First name is required." };
    const gender = value("gender");
    if (gender && !["male", "female", "other"].includes(gender)) return { error: "Invalid gender." };

    const supabase = await createClient();
    const { error } = await supabase
      .from("students")
      .update({
        first_name: firstName,
        last_name: value("lastName"),
        gender,
        date_of_birth: value("dateOfBirth"),
        blood_group: value("bloodGroup"),
      })
      .eq("institution_id", institutionId)
      .eq("id", studentId);

    if (error) return { error: error.message };

    revalidatePath(`/dashboard/students/${studentId}`);
    return { success: true };
  } catch (error: unknown) {
    return { error: error instanceof Error ? error.message : "Failed to update student." };
  }
}

interface ImportRow {
  first_name?: string;
  last_name?: string;
  parent_phone?: string;
  parent_first_name?: string;
  class_id?: string;
  academic_year_id?: string;
}

/**
 * Bulk import. Each row goes through the same transactional enroll_student
 * function; student numbers come from the per-institution sequence.
 * Imported students get no login until one is created from their profile.
 */
export async function importStudents(studentsData: ImportRow[]) {
  try {
    await requireRole(STUDENT_WRITE_ROLES);
    if (!Array.isArray(studentsData) || studentsData.length === 0) return { error: "No data provided" };
    if (studentsData.length > 2000) return { error: "Please import at most 2,000 rows at a time." };

    const supabase = await createClient();
    let imported = 0;
    const errors: string[] = [];

    for (const [index, row] of studentsData.entries()) {
      const label = row.first_name ? `${row.first_name} (row ${index + 2})` : `row ${index + 2}`;
      if (!row.first_name?.trim()) {
        errors.push(`Skipped ${label}: first name is missing.`);
        continue;
      }
      if (row.class_id && !UUID_RE.test(row.class_id)) {
        errors.push(`Skipped ${label}: invalid class id.`);
        continue;
      }
      const { error } = await supabase.rpc("enroll_student", {
        p: {
          first_name: row.first_name.trim(),
          last_name: row.last_name?.trim() || null,
          parent_phone: row.parent_phone?.trim() || null,
          parent_first_name: row.parent_first_name?.trim() || "Parent",
          relationship: "guardian",
          class_id: row.class_id || null,
          academic_year_id: row.academic_year_id && UUID_RE.test(row.academic_year_id) ? row.academic_year_id : null,
        },
      });
      if (error) errors.push(`Failed to import ${label}: ${error.message}`);
      else imported++;
    }

    revalidatePath("/dashboard/students");
    return { success: true, imported, errors };
  } catch (error: unknown) {
    return { error: error instanceof Error ? error.message : "Bulk import failed." };
  }
}
