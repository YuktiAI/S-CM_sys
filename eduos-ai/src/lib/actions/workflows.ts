"use server";

import { revalidatePath } from "next/cache";
import { sessionWithRole, ROLE_GROUPS } from "@/lib/auth-helpers";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/data/session";
import type { Workflow, WorkflowAction } from "@/types/database";

interface CreateWorkflowInput {
  name: string;
  description: string;
  triggerEvent: Workflow["trigger_event"];
  conditions: { field: string; operator: string; value: string }[];
  actions: { actionType: WorkflowAction["action_type"]; config: Record<string, unknown> }[];
}

export async function createWorkflow(input: CreateWorkflowInput) {
  const session = await sessionWithRole(ROLE_GROUPS.admin);
  if (!session) return { error: "You do not have permission for this action." };

  if (!input.name.trim()) return { error: "Name is required" };
  if (input.actions.length === 0) return { error: "Add at least one action" };

  const supabase = await createClient();

  const { data: workflow, error } = await supabase
    .from("workflows")
    .insert({
      institution_id: session.institution.id,
      name: input.name,
      description: input.description || null,
      trigger_event: input.triggerEvent,
      created_by: session.appUser.id,
      status: "active",
    })
    .select("id")
    .single();

  if (error) return { error: error.message };

  const workflowId = (workflow as unknown as { id: string }).id;

  if (input.conditions.length > 0) {
    const { error: condError } = await supabase.from("workflow_conditions").insert(
      input.conditions.map((c) => ({
        institution_id: session.institution.id,
        workflow_id: workflowId,
        field: c.field,
        operator: c.operator,
        value: c.value,
      }))
    );
    if (condError) return { error: condError.message };
  }

  const { error: actionError } = await supabase.from("workflow_actions").insert(
    input.actions.map((a, idx) => ({
      institution_id: session.institution.id,
      workflow_id: workflowId,
      action_type: a.actionType,
      config: a.config,
      sequence: idx,
    }))
  );
  if (actionError) return { error: actionError.message };

  revalidatePath("/dashboard/automation");
  return { success: true };
}

export async function setWorkflowStatus(workflowId: string, status: Workflow["status"]) {
  const session = await sessionWithRole(ROLE_GROUPS.admin);
  if (!session) return { error: "You do not have permission for this action." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("workflows")
    .update({ status })
    .eq("id", workflowId)
    .eq("institution_id", session.institution.id);

  if (error) return { error: error.message };

  revalidatePath("/dashboard/automation");
  return { success: true };
}

export async function executeWorkflowTest(workflowName: string) {
  const session = await sessionWithRole(ROLE_GROUPS.admin);
  if (!session) return { error: "You do not have permission for this action." };

  const supabase = await createClient();
  
  // Find a student to use for the mock execution
  const { data: students } = await supabase
    .from("students")
    .select("id")
    .eq("institution_id", session.institution.id)
    .limit(1);

  const studentId = students?.[0]?.id || null;

  // Since we don't have a real workflow id for the mock templates, we'll fetch the first active workflow
  // or create a dummy one just for the execution log
  const { data: workflows } = await supabase
    .from("workflows")
    .select("id")
    .eq("institution_id", session.institution.id)
    .limit(1);
    
  let workflowId = workflows?.[0]?.id;
  
  if (!workflowId) {
    // If no workflow exists, create a dummy one for the log
    const { data: newWf } = await supabase
      .from("workflows")
      .insert({
        institution_id: session.institution.id,
        name: workflowName,
        trigger_event: "fee_overdue",
        created_by: session.appUser.id,
        status: "active"
      })
      .select("id")
      .single();
    workflowId = newWf?.id;
  }

  if (workflowId) {
    await supabase.from("workflow_executions").insert({
      institution_id: session.institution.id,
      workflow_id: workflowId,
      student_id: studentId,
      status: "success",
      details: { note: `Simulated execution of ${workflowName}` }
    });
  }

  revalidatePath("/dashboard/automation");
  return { success: true };
}
