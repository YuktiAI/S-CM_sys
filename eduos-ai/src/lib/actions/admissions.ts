"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole, getCurrentContext } from "@/lib/auth-helpers";
import type { Enquiry } from "@/types/database";
import { createAdminClient } from "@/lib/supabase/admin";
import { createEnquirySchema, updateEnquiryStageSchema } from "@/lib/validations/admissions";

// Only specific roles can manage admissions
const ADMISSIONS_ROLES = ["super_admin", "institution_owner", "principal", "admin", "admission_officer"];

export async function createEnquiry(formData: FormData) {
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(ADMISSIONS_ROLES);

    const parsed = createEnquirySchema.parse({
      studentName: formData.get("studentName"),
      parentName: formData.get("parentName"),
      phone: formData.get("phone"),
      email: formData.get("email"),
      source: formData.get("source"),
    });

    const supabase = await createClient();
    const { error } = await supabase.from("enquiries").insert({
      institution_id: institutionId,
      student_name: parsed.studentName,
      parent_name: parsed.parentName || null,
      phone: parsed.phone,
      email: parsed.email || null,
      source: parsed.source || "other",
      status: "new",
    });

    if (error) return { error: error.message };

    revalidatePath("/dashboard/admissions");
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

export async function updateEnquiryStage(enquiryId: string, status: Enquiry["status"]) {
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(ADMISSIONS_ROLES);

    const parsed = updateEnquiryStageSchema.parse({ enquiryId, status });

    const supabase = await createClient();
    
    // Validate ownership
    const { data: enquiry } = await supabase
      .from("enquiries")
      .select("id")
      .eq("id", parsed.enquiryId)
      .eq("institution_id", institutionId)
      .single();
    
    if (!enquiry) return { error: "Enquiry not found or unauthorized" };

    const { error } = await supabase
      .from("enquiries")
      .update({ status: parsed.status })
      .eq("id", parsed.enquiryId);

    if (error) return { error: error.message };

    revalidatePath("/dashboard/admissions");
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

export async function convertEnquiryToStudent(enquiryId: string) {
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(ADMISSIONS_ROLES);

    const adminClient = createAdminClient();

    // 1. Fetch enquiry
    const { data: enquiry, error: fetchError } = await adminClient
      .from("enquiries")
      .select("*")
      .eq("id", enquiryId)
      .eq("institution_id", institutionId)
      .single();

    if (fetchError || !enquiry) throw new Error("Enquiry not found");

    if (enquiry.status !== "converted") {
      await adminClient.from("enquiries").update({ status: "converted" }).eq("id", enquiryId);
    }

    // Parse names
    const parts = enquiry.student_name.trim().split(" ");
    const firstName = parts[0];
    const lastName = parts.slice(1).join(" ") || "";
    const parentFirstName = enquiry.parent_name || "Parent";

    // 2. Create or find parent
    let parentId = null;
    const { data: existingParent } = await adminClient
      .from("parents")
      .select("id")
      .eq("institution_id", institutionId)
      .eq("phone", enquiry.phone)
      .single();

    if (existingParent) {
      parentId = existingParent.id;
    } else {
      const { data: newParent, error: parentError } = await adminClient
        .from("parents")
        .insert({
          institution_id: institutionId,
          first_name: parentFirstName,
          phone: enquiry.phone,
          email: enquiry.email,
        })
        .select("id")
        .single();
      if (parentError) throw parentError;
      parentId = newParent.id;
    }

    // 3. Create Supabase Auth User for Student
    const studentNumber = `STU${new Date().getFullYear()}${Math.floor(1000 + Math.random() * 9000)}`;
    const password = "password123";
    const { data: newAuth, error: authError } = await adminClient.auth.admin.createUser({
      email: enquiry.email || `student_${studentNumber}@eduos.local`,
      password,
      email_confirm: true,
      user_metadata: { full_name: `${firstName} ${lastName}`.trim() }
    });

    if (authError) throw authError;
    const userId = newAuth.user.id;

    // 4. Create app_users record
    await adminClient.from("app_users").insert({
      id: userId,
      institution_id: institutionId,
      full_name: `${firstName} ${lastName}`.trim(),
      email: enquiry.email || null,
      phone: enquiry.phone,
      role: "student",
      status: "active",
    });

    // 5. Create Student
    const { data: newStudent, error: studentError } = await adminClient
      .from("students")
      .insert({
        institution_id: institutionId,
        user_id: userId,
        first_name: firstName,
        last_name: lastName,
        student_number: studentNumber,
        parent_phone: enquiry.phone,
        status: "active",
      })
      .select("id")
      .single();

    if (studentError) throw studentError;
    const studentId = newStudent.id;

    // 4. Link Student to Parent
    await adminClient.from("student_parents").insert({
      institution_id: institutionId,
      student_id: studentId,
      parent_id: parentId,
      relationship: "Parent",
      is_primary: true
    });

    // 5. Create default enrollment if they selected a class
    if (enquiry.interested_class_id) {
      // Find current academic year
      const { data: academicYear } = await adminClient
        .from("academic_years")
        .select("id")
        .eq("institution_id", institutionId)
        .eq("is_current", true)
        .single();

      if (academicYear) {
        await adminClient.from("student_enrollments").insert({
          institution_id: institutionId,
          student_id: studentId,
          academic_year_id: academicYear.id,
          class_id: enquiry.interested_class_id,
          enrollment_status: "enrolled"
        });
      }
    }

    revalidatePath("/dashboard/admissions");
    revalidatePath("/dashboard/students");
    return { success: true, studentId };
  } catch (error: any) {
    console.error("Conversion failed:", error);
    return { error: error.message };
  }
}

export async function updateEnquiry(enquiryId: string, formData: FormData) {
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(ADMISSIONS_ROLES);

    const supabase = await createClient();
    const { error } = await supabase
      .from("enquiries")
      .update({
        student_name: String(formData.get("student_name") || "").trim(),
        parent_name: formData.get("parent_name") ? String(formData.get("parent_name")).trim() : null,
        phone: String(formData.get("phone") || "").trim(),
        email: formData.get("email") ? String(formData.get("email")).trim() : null,
      })
      .eq("id", enquiryId)
      .eq("institution_id", institutionId);

    if (error) return { error: error.message };

    revalidatePath("/dashboard/admissions");
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

export async function deleteEnquiry(enquiryId: string) {
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(ADMISSIONS_ROLES);

    const supabase = await createClient();
    const { error } = await supabase
      .from("enquiries")
      .delete()
      .eq("id", enquiryId)
      .eq("institution_id", institutionId);

    if (error) return { error: error.message };

    revalidatePath("/dashboard/admissions");
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}
