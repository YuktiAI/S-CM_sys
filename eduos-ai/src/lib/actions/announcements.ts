"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole } from "@/lib/auth-helpers";

const BROADCAST_ROLES = [
  "super_admin",
  "institution_owner",
  "principal",
  "admin",
  "hod",
  "teacher",
];

const STAFF_ROLES = [
  "super_admin",
  "institution_owner",
  "principal",
  "admin",
  "hod",
  "teacher",
  "accountant",
  "librarian",
];

export async function publishAnnouncement(formData: FormData) {
  try {
    const { appUser, institution } = await requireRole(BROADCAST_ROLES);
    const institutionId = institution.id;

    const rawTitle = String(formData.get("title") || "").trim();
    const rawBody = String(formData.get("body") || "").trim();
    const rawAudience = String(formData.get("audience") || "All Parents").trim();
    const classId = String(formData.get("classId") || "").trim();

    if (!rawBody) {
      return { error: "Message content cannot be empty." };
    }

    const title = rawTitle || `Broadcast: ${rawAudience}`;
    const normalized = rawAudience.toLowerCase();

    // Map UI audience label to DB check constraint ('all','staff','teachers','parents','students','class','section')
    let dbAudience: "all" | "staff" | "teachers" | "parents" | "students" | "class" | "section" = "parents";
    if (classId) {
      dbAudience = "class";
    } else if (normalized === "staff only" || normalized === "staff") {
      dbAudience = "staff";
    } else if (normalized === "teachers") {
      dbAudience = "teachers";
    } else if (normalized === "all students" || normalized === "students") {
      dbAudience = "students";
    } else if (normalized === "all") {
      dbAudience = "all";
    } else {
      dbAudience = "parents";
    }

    const supabase = await createClient();

    const { data: created, error } = await supabase
      .from("announcements")
      .insert({
        institution_id: institutionId,
        created_by: appUser.id,
        title,
        body: rawBody,
        audience: dbAudience,
        class_id: classId || null,
        published_at: new Date().toISOString(),
      })
      .select("id")
      .single();

    if (error) return { error: error.message };

    // Fan out in-app notifications to the targeted audience
    // User-scoped client: staff RLS allows reading recipients and inserting notifications.
    const admin = await createClient();
    const targetUserIds = new Set<string>();

    if (normalized === "staff only" || normalized === "staff") {
      const { data: staff } = await admin
        .from("app_users")
        .select("id")
        .eq("institution_id", institutionId)
        .in("role", STAFF_ROLES);
      for (const u of staff || []) targetUserIds.add(u.id);
    } else if (normalized === "all students" || normalized === "students") {
      const { data: students } = await admin
        .from("app_users")
        .select("id")
        .eq("institution_id", institutionId)
        .eq("role", "student");
      for (const u of students || []) targetUserIds.add(u.id);
    } else if (normalized === "defaulters") {
      const { data: unpaid } = await admin
        .from("invoices")
        .select("student_id")
        .eq("institution_id", institutionId)
        .in("status", ["unpaid", "partially_paid", "overdue"]);
      const studentIds = Array.from(new Set((unpaid || []).map((i) => i.student_id).filter(Boolean)));
      if (studentIds.length > 0) {
        const { data: links } = await admin
          .from("student_parents")
          .select("parent_id")
          .in("student_id", studentIds);
        const parentIds = Array.from(new Set((links || []).map((l) => l.parent_id).filter(Boolean)));
        if (parentIds.length > 0) {
          const { data: parents } = await admin
            .from("parents")
            .select("user_id")
            .eq("institution_id", institutionId)
            .in("id", parentIds)
            .not("user_id", "is", null);
          for (const p of parents || []) {
            if (p.user_id) targetUserIds.add(p.user_id);
          }
        }
      }
    } else if (classId) {
      const { data: classStudents } = await admin
        .from("students")
        .select("id")
        .eq("institution_id", institutionId)
        .eq("class_id", classId)
        .eq("status", "active");
      const studentIds = (classStudents || []).map((s) => s.id);
      if (studentIds.length > 0) {
        const { data: links } = await admin
          .from("student_parents")
          .select("parent_id")
          .in("student_id", studentIds);
        const parentIds = Array.from(new Set((links || []).map((l) => l.parent_id).filter(Boolean)));
        if (parentIds.length > 0) {
          const { data: parents } = await admin
            .from("parents")
            .select("user_id")
            .eq("institution_id", institutionId)
            .in("id", parentIds)
            .not("user_id", "is", null);
          for (const p of parents || []) {
            if (p.user_id) targetUserIds.add(p.user_id);
          }
        }
      }
    } else if (normalized === "all") {
      const { data: allUsers } = await admin
        .from("app_users")
        .select("id")
        .eq("institution_id", institutionId);
      for (const u of allUsers || []) targetUserIds.add(u.id);
    } else {
      // Default: "All Parents" / "parents"
      const { data: parents } = await admin
        .from("parents")
        .select("user_id")
        .eq("institution_id", institutionId)
        .not("user_id", "is", null);
      for (const p of parents || []) {
        if (p.user_id) targetUserIds.add(p.user_id);
      }
    }

    if (targetUserIds.size > 0 && created?.id) {
      const rows = Array.from(targetUserIds).map((userId) => ({
        institution_id: institutionId,
        user_id: userId,
        title,
        message: rawBody.slice(0, 500),
        category: "announcement",
        related_entity_type: "announcement",
        related_entity_id: created.id,
      }));
      await admin.from("notifications").insert(rows);
    }

    revalidatePath("/dashboard/communication");
    revalidatePath("/dashboard/my-children");
    revalidatePath("/dashboard/my-profile");
    revalidatePath("/dashboard");

    return { success: true, recipientCount: targetUserIds.size };
  } catch (err) {
    return {
      error: err instanceof Error ? err.message : "Failed to publish announcement",
    };
  }
}
