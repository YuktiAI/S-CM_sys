"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole, getCurrentContext } from "@/lib/auth-helpers";
import type { Enquiry } from "@/types/database";
import { issueAccount, rollbackAccounts } from "@/lib/security/accounts";
import { studentLoginEmail } from "@/lib/security/credentials";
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

export async function convertEnquiryToStudent(enquiryId: string): Promise<{
  success?: boolean;
  studentId?: string;
  credentials?: { label: string; login: string; password: string }[];
  error?: string;
}> {
  const created: string[] = [];
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(ADMISSIONS_ROLES);

    const supabase = await createClient();
    const { data: enquiry } = await supabase
      .from("enquiries")
      .select("*")
      .eq("id", enquiryId)
      .eq("institution_id", institutionId)
      .maybeSingle();

    if (!enquiry) return { error: "Enquiry not found" };
    if (enquiry.status === "converted") return { error: "This enquiry has already been converted." };

    const parts = String(enquiry.student_name).trim().split(/\s+/);
    const firstName = parts[0];
    const lastName = parts.slice(1).join(" ") || null;
    const fullName = `${firstName} ${lastName || ""}`.trim();

    // Student login with a random one-time password (never a shared default)
    const account = await issueAccount({
      email: studentLoginEmail(`enq${String(enquiry.id).slice(0, 8)}`, institutionId),
      fullName,
      institutionId,
      role: "student",
      phone: enquiry.phone,
    });
    created.push(account.userId);

    // Parent, student, link and enrollment in one transaction
    const { data: studentId, error: enrollError } = await supabase.rpc("enroll_student", {
      p: {
        user_id: account.userId,
        first_name: firstName,
        last_name: lastName,
        parent_phone: enquiry.phone,
        parent_first_name: enquiry.parent_name || "Parent",
        parent_email: enquiry.email || null,
        relationship: "guardian",
        class_id: enquiry.interested_class_id || null,
      },
    });
    if (enrollError) throw enrollError;

    // Only mark converted once the student really exists
    await supabase.from("enquiries").update({ status: "converted" }).eq("id", enquiryId).eq("institution_id", institutionId);

    revalidatePath("/dashboard/admissions");
    revalidatePath("/dashboard/students");
    return {
      success: true,
      studentId: studentId as string,
      credentials: [{ label: `Student (${fullName})`, login: account.email, password: account.temporaryPassword }],
    };
  } catch (error: unknown) {
    await rollbackAccounts(created);
    console.error("Conversion failed:", error);
    return { error: error instanceof Error ? error.message : (error as { message?: string })?.message || "Conversion failed." };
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
