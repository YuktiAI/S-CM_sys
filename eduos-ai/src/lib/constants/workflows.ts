import type { Workflow, WorkflowAction } from "@/types/database";

export const TRIGGER_LABELS: Record<Workflow["trigger_event"], string> = {
  attendance_below_threshold: "Attendance drops below a threshold",
  fee_overdue: "A fee invoice becomes overdue",
  academic_risk_detected: "A student fails below pass marks",
  ai_insight_created: "Any new AI insight is generated",
};

export const ACTION_LABELS: Record<WorkflowAction["action_type"], string> = {
  notify_parent: "Notify the student's parent",
  notify_student: "Notify the student",
  notify_staff_role: "Notify staff by role",
  create_counselling_task: "Create a counselling task",
  resolve_insight: "Mark the triggering insight as resolved",
};
