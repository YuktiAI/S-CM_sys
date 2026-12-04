import { createClient } from "@/lib/supabase/server";
import type { Workflow, WorkflowCondition, WorkflowAction, WorkflowExecution, Student } from "@/types/database";

export { TRIGGER_LABELS, ACTION_LABELS } from "@/lib/constants/workflows";

export interface WorkflowWithDetails extends Workflow {
  conditions: WorkflowCondition[];
  actions: WorkflowAction[];
}

export async function getWorkflows(institutionId: string): Promise<WorkflowWithDetails[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("workflows")
    .select("*, conditions:workflow_conditions(*), actions:workflow_actions(*)")
    .eq("institution_id", institutionId)
    .order("created_at", { ascending: false });

  return (data as unknown as WorkflowWithDetails[]) || [];
}

export interface ExecutionRow extends WorkflowExecution {
  workflow: Workflow;
  student: Student | null;
}

export async function getWorkflowExecutions(institutionId: string, limit = 30): Promise<ExecutionRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("workflow_executions")
    .select("*, workflow:workflows(*), student:students(*)")
    .eq("institution_id", institutionId)
    .order("started_at", { ascending: false })
    .limit(limit);

  return (data as unknown as ExecutionRow[]) || [];
}
