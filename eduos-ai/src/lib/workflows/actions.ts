import { createAdminClient } from "@/lib/supabase/admin";
import type { WorkflowAction } from "@/types/database";
import type { WorkflowEvent } from "./events";

export async function executeAction(action: WorkflowAction, event: WorkflowEvent) {
  const adminClient = createAdminClient();

  if (action.action_type === "notify_parent" && event.entityType === "student") {
    // 1. Find the parent(s) of the student
    const { data: parentStudents, error: psError } = await adminClient
      .from("student_parents")
      .select("parent_id")
      .eq("student_id", event.entityId)
      .eq("institution_id", event.institutionId);

    if (psError || !parentStudents || parentStudents.length === 0) {
      return { success: false, error: "No parent found for student" };
    }

    // 2. Fetch the parent user_id from the parents table
    const parentIds = parentStudents.map(ps => ps.parent_id);
    const { data: parents, error: pError } = await adminClient
      .from("parents")
      .select("user_id")
      .in("id", parentIds)
      .eq("institution_id", event.institutionId);

    if (pError || !parents || parents.length === 0) {
      return { success: false, error: "Parent user_id not found" };
    }

    // 3. Create notifications for each parent
    const notifications = parents.map(p => ({
      institution_id: event.institutionId,
      user_id: p.user_id,
      title: "Attendance Alert",
      message: `Your child was marked as ${event.payload.status} today.`,
      category: "attendance",
      related_entity_type: "student",
      related_entity_id: event.entityId,
    }));

    const { error: nError } = await adminClient.from("notifications").insert(notifications);
    if (nError) {
      return { success: false, error: nError.message };
    }

    return { success: true };
  }

  if (action.action_type === "create_counselling_task" && event.entityType === "student") {
    const dueDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const { error: tError } = await adminClient.from("tasks").insert({
      institution_id: event.institutionId,
      title: `Counselling Follow-up (${event.type})`,
      description: `Automated task triggered by ${event.type} (status: ${String(event.payload.status ?? "alert")}).`,
      task_type: "counselling",
      priority: "high",
      status: "pending",
      student_id: event.entityId,
      due_date: dueDate,
    });

    if (tError) {
      return { success: false, error: tError.message };
    }
    return { success: true };
  }

  // Fallback for unsupported actions right now
  return { success: false, error: `Action type ${action.action_type} not fully implemented for event entity ${event.entityType}` };
}
