"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole, getCurrentContext } from "@/lib/auth-helpers";

export async function linkParentAction(formData: FormData) {
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(["super_admin", "institution_owner", "principal", "admin", "admission_officer"]);

    const studentId = String(formData.get("studentId"));
    const firstName = String(formData.get("firstName"));
    const lastName = formData.get("lastName") ? String(formData.get("lastName")) : null;
    const phone = String(formData.get("phone"));
    const email = formData.get("email") ? String(formData.get("email")) : null;
    const relationship = String(formData.get("relationship"));

    if (!studentId || !firstName || !phone || !relationship) {
      return { error: "Missing required fields" };
    }

    const supabase = await createClient();

    // Verify student belongs to this institution
    const { data: student } = await supabase
      .from("students")
      .select("id")
      .eq("id", studentId)
      .eq("institution_id", institutionId)
      .single();

    if (!student) return { error: "Student not found" };

    // Create the parent profile
    const { data: parent, error: parentError } = await supabase
      .from("parents")
      .insert({
        institution_id: institutionId,
        first_name: firstName,
        last_name: lastName,
        phone,
        email,
      })
      .select("id")
      .single();

    if (parentError) return { error: parentError.message };

    // Link them
    const { error: linkError } = await supabase
      .from("student_parents")
      .insert({
        institution_id: institutionId,
        student_id: studentId,
        parent_id: parent.id,
        relationship,
        is_primary: true, // Auto-set first added as primary
      });

    if (linkError) return { error: linkError.message };

    revalidatePath(`/dashboard/students/${studentId}`);
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}
