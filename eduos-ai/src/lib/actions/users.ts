"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole, getCurrentContext } from "@/lib/auth-helpers";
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

    // Prevent ordinary admins from creating super admins
    if (parsed.role === "super_admin" && user.role !== "super_admin") {
      return { error: "Only super_admins can create other super_admins" };
    }

    const adminClient = createAdminClient();

    // 1. Create Auth User
    const { data: authUser, error: authError } = await adminClient.auth.admin.createUser({
      email: parsed.email,
      password: parsed.password,
      email_confirm: true,
      user_metadata: {
        full_name: parsed.fullName,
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
      const studentNum = `STU-${new Date().getFullYear()}-${Math.floor(Math.random() * 10000).toString().padStart(4, "0")}`;
      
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

          if (yearData) {
            await adminClient.from("student_enrollments").insert({
              institution_id: institutionId,
              student_id: studentData.id,
              academic_year_id: yearData.id,
              section_id: sectionId,
              status: "active"
            });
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

    // Prevent deactivating super_admin unless you are super_admin
    if (target.role === "super_admin" && user.role !== "super_admin") {
      return { error: "Cannot modify super_admin status" };
    }

    const { error } = await adminClient
      .from("app_users")
      .update({ status: parsed.status, updated_at: new Date().toISOString() })
      .eq("id", parsed.userId);

    if (error) return { error: error.message };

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

    if (parsed.role === "super_admin" && user.role !== "super_admin") {
      return { error: "Only super_admins can grant super_admin role" };
    }

    const { data: target } = await adminClient
      .from("app_users")
      .select("id, role")
      .eq("id", parsed.userId)
      .eq("institution_id", institutionId)
      .single();

    if (!target) return { error: "User not found or unauthorized" };

    if (target.role === "super_admin" && user.role !== "super_admin") {
      return { error: "Cannot modify super_admin role" };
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
