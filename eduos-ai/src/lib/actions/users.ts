"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole, getCurrentContext, canManageRole } from "@/lib/auth-helpers";
import { setAccountBanned } from "@/lib/security/accounts";
import { createUserSchema, updateUserStatusSchema, updateUserRoleSchema } from "@/lib/validations/users";

const USER_ADMIN_ROLES = ["super_admin", "institution_owner", "principal", "admin"];

export async function createUser(formData: FormData) {
  try {
    const { user, institutionId } = await getCurrentContext();
    await requireRole(USER_ADMIN_ROLES);

    const parsed = createUserSchema.parse({
      fullName: formData.get("fullName"),
      email: formData.get("email"),
      password: formData.get("password"),
      role: formData.get("role"),
    });

    // Role hierarchy: you can only create roles below your own.
    if (!canManageRole(user.role, parsed.role)) {
      return { error: "You cannot create a user with this role." };
    }

    const adminClient = createAdminClient();

    // 1. Create Auth User
    const { data: authUser, error: authError } = await adminClient.auth.admin.createUser({
      email: parsed.email,
      password: parsed.password,
      email_confirm: true,
      user_metadata: {
        full_name: parsed.fullName,
        // The admin chose this password, so the user must replace it.
        must_change_password: true,
      }
    });

    if (authError) return { error: authError.message };
    if (!authUser?.user) return { error: "Failed to create authentication account" };

    // 2. Create App User Profile
    const { error: profileError } = await adminClient.from("app_users").insert({
      id: authUser.user.id,
      institution_id: institutionId,
      full_name: parsed.fullName,
      email: parsed.email,
      role: parsed.role,
      status: "active",
    });

    // If profile fails, rollback Auth user to prevent orphans
    if (profileError) {
      await adminClient.auth.admin.deleteUser(authUser.user.id);
      return { error: `Failed to create profile: ${profileError.message}` };
    }

    // 3. Auto-link to specific role tables (Student / Parent)
    if (parsed.role === "student") {
      const { data: studentNumData } = await adminClient.rpc("next_document_number_for", {
        p_institution_id: institutionId,
        p_doc_type: "student",
        p_prefix: "STU",
      });
      const studentNum = (studentNumData as string | null) || `STU-${Date.now()}`;
      
      const { data: studentData, error: studentError } = await adminClient.from("students").insert({
        institution_id: institutionId,
        user_id: authUser.user.id,
        first_name: parsed.fullName.split(" ")[0] || parsed.fullName,
        last_name: parsed.fullName.split(" ").slice(1).join(" ") || null,
        student_number: studentNum,
        status: "active",
      }).select("id").single();
      
      if (studentError) {
        console.error("Failed to auto-create student record:", studentError);
      } else {
        // Auto-enroll if sectionId is provided
        const sectionId = formData.get("sectionId");
        if (sectionId && typeof sectionId === "string") {
          // Get current academic year
          const { data: yearData } = await adminClient
            .from("academic_years")
            .select("id")
            .eq("institution_id", institutionId)
            .eq("is_current", true)
            .single();

          const { data: section } = await adminClient
            .from("sections")
            .select("id, class_id")
            .eq("id", sectionId)
            .eq("institution_id", institutionId)
            .maybeSingle();

          if (yearData && section) {
            const { error: enrollError } = await adminClient.from("student_enrollments").insert({
              institution_id: institutionId,
              student_id: studentData.id,
              academic_year_id: yearData.id,
              class_id: section.class_id,
              section_id: section.id,
              enrollment_status: "enrolled",
            });
            if (enrollError) console.error("Failed to enroll student:", enrollError.message);
          }
        }
      }
    } 
    else if (parsed.role === "parent") {
      const { error: parentError } = await adminClient.from("parents").insert({
        institution_id: institutionId,
        user_id: authUser.user.id,
        first_name: parsed.fullName.split(" ")[0] || parsed.fullName,
        last_name: parsed.fullName.split(" ").slice(1).join(" ") || null,
        phone: "0000000000", // Placeholder until they update profile
        email: parsed.email,
      });
      
      if (parentError) console.error("Failed to auto-create parent record:", parentError);
    }

    // 4. Create Audit Log
    await adminClient.from("audit_logs").insert({
      institution_id: institutionId,
      actor_id: user.id,
      target_id: authUser.user.id,
      action: "CREATE_USER",
      metadata: { role: parsed.role, email: parsed.email },
    });

    revalidatePath("/dashboard/settings/users");
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

export async function updateUserStatus(userId: string, status: "active" | "inactive") {
  try {
    const { user, institutionId } = await getCurrentContext();
    await requireRole(USER_ADMIN_ROLES);

    const parsed = updateUserStatusSchema.parse({ userId, status });
    const adminClient = createAdminClient();

    // Ensure target belongs to institution
    const { data: target } = await adminClient
      .from("app_users")
      .select("id, role")
      .eq("id", parsed.userId)
      .eq("institution_id", institutionId)
      .single();

    if (!target) return { error: "User not found or unauthorized" };

    if (target.id === user.id) return { error: "You cannot change your own status." };
    if (!canManageRole(user.role, target.role)) {
      return { error: "You cannot change the status of this user." };
    }

    const { error } = await adminClient
      .from("app_users")
      .update({ status: parsed.status, updated_at: new Date().toISOString() })
      .eq("id", parsed.userId);

    if (error) return { error: error.message };

    // Block (or restore) sign-in at the auth level too.
    await setAccountBanned(parsed.userId, parsed.status === "inactive");

    // Log action
    await adminClient.from("audit_logs").insert({
      institution_id: institutionId,
      actor_id: user.id,
      target_id: parsed.userId,
      action: "UPDATE_STATUS",
      metadata: { status: parsed.status },
    });

    revalidatePath("/dashboard/settings/users");
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

export async function updateUserRole(userId: string, role: string) {
  try {
    const { user, institutionId } = await getCurrentContext();
    await requireRole(USER_ADMIN_ROLES);

    const parsed = updateUserRoleSchema.parse({ userId, role });
    const adminClient = createAdminClient();

    if (!canManageRole(user.role, parsed.role)) {
      return { error: "You cannot grant this role." };
    }

    const { data: target } = await adminClient
      .from("app_users")
      .select("id, role")
      .eq("id", parsed.userId)
      .eq("institution_id", institutionId)
      .single();

    if (!target) return { error: "User not found or unauthorized" };

    if (target.id === user.id) return { error: "You cannot change your own role." };
    if (!canManageRole(user.role, target.role)) {
      return { error: "You cannot change the role of this user." };
    }

    const { error } = await adminClient
      .from("app_users")
      .update({ role: parsed.role, updated_at: new Date().toISOString() })
      .eq("id", parsed.userId);

    if (error) return { error: error.message };

    // Log action
    await adminClient.from("audit_logs").insert({
      institution_id: institutionId,
      actor_id: user.id,
      target_id: parsed.userId,
      action: "UPDATE_ROLE",
      metadata: { old_role: target.role, new_role: parsed.role },
    });

    revalidatePath("/dashboard/settings/users");
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}
