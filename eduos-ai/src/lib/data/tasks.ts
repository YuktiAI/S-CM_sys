import { createClient } from "@/lib/supabase/server";

export interface Task {
  id: string;
  institution_id: string;
  title: string;
  description: string | null;
  task_type: "counselling" | "follow_up" | "admin" | "general";
  status: "open" | "in_progress" | "completed" | "cancelled";
  priority: "low" | "medium" | "high" | "urgent";
  assigned_to: string | null;
  created_by: string | null;
  student_id: string | null;
  due_date: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  assignee?: { full_name: string; email: string } | null;
  student?: { first_name: string; last_name: string; student_number: string } | null;
}

export async function getTasks(
  institutionId: string,
  filters?: { status?: string; assignedTo?: string }
): Promise<Task[]> {
  const supabase = await createClient();
  let q = supabase
    .from("tasks")
    .select("*, assignee:app_users!tasks_assigned_to_fkey(full_name, email), student:students(first_name, last_name, student_number)")
    .eq("institution_id", institutionId)
    .order("created_at", { ascending: false });

  if (filters?.status && filters.status !== "all") q = q.eq("status", filters.status);
  if (filters?.assignedTo) q = q.eq("assigned_to", filters.assignedTo);

  const { data } = await q;
  return (data as unknown as Task[]) || [];
}

export async function getTaskCounts(institutionId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("tasks")
    .select("status")
    .eq("institution_id", institutionId);

  const counts = { open: 0, in_progress: 0, completed: 0, cancelled: 0 };
  ((data as { status: string }[]) || []).forEach((t) => {
    counts[t.status as keyof typeof counts]++;
  });
  return counts;
}
