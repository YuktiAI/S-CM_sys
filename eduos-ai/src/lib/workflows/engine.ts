import { createAdminClient } from "@/lib/supabase/admin";
import type { WorkflowEvent } from "./events";
import { executeAction } from "./actions";

function evaluateConditions(event: WorkflowEvent, conditions: any[]) {
  if (!conditions || conditions.length === 0) {
    return { matched: true, reason: "No conditions configured", evaluated_conditions: [] };
  }

  const evaluated = [];
  let allMatched = true;

  for (const cond of conditions) {
    const eventValue = event.payload[cond.field];
    const targetValue = cond.value;
    let conditionMatched = false;

    // Type coercion for comparison
    const evStr = String(eventValue).toLowerCase();
    const targetStr = String(targetValue).toLowerCase();
    
    // Attempt numeric comparison if both are numbers
    const evNum = Number(eventValue);
    const targetNum = Number(targetValue);
    const isNumeric = !isNaN(evNum) && !isNaN(targetNum);

    switch (cond.operator) {
      case "eq":
        conditionMatched = isNumeric ? evNum === targetNum : evStr === targetStr;
        break;
      case "neq":
        conditionMatched = isNumeric ? evNum !== targetNum : evStr !== targetStr;
        break;
      case "lt":
        conditionMatched = isNumeric ? evNum < targetNum : evStr < targetStr;
        break;
      case "lte":
        conditionMatched = isNumeric ? evNum <= targetNum : evStr <= targetStr;
        break;
      case "gt":
        conditionMatched = isNumeric ? evNum > targetNum : evStr > targetStr;
        break;
      case "gte":
        conditionMatched = isNumeric ? evNum >= targetNum : evStr >= targetStr;
        break;
    }

    evaluated.push({ condition: cond, matched: conditionMatched, eventValue });
    if (!conditionMatched) {
      allMatched = false;
    }
  }

  return {
    matched: allMatched,
    reason: allMatched ? "All conditions passed" : "One or more conditions failed",
    evaluated_conditions: evaluated,
  };
}

export async function processEvent(event: WorkflowEvent) {
  const adminClient = createAdminClient();
  
  console.log("ENGINE: Processing event:", event.type, "for entity:", event.entityId, "inst:", event.institutionId);

  // 1. Fetch active workflows for this trigger event and institution
  const { data: workflows, error: wfError } = await adminClient
    .from("workflows")
    .select("id")
    .eq("institution_id", event.institutionId)
    .eq("trigger_event", event.type)
    .eq("status", "active");

  console.log("ENGINE: Found workflows:", workflows?.length, "Error:", wfError);

  if (wfError || !workflows || workflows.length === 0) {
    return; // No workflows to run
  }

  // 2. Process each matched workflow
  for (const wf of workflows) {
    const workflowId = wf.id;

    // Fetch conditions
    const { data: conditions } = await adminClient
      .from("workflow_conditions")
      .select("*")
      .eq("workflow_id", workflowId)
      .eq("institution_id", event.institutionId);

    const conditionResult = evaluateConditions(event, conditions || []);

    if (!conditionResult.matched) {
      // Log as skipped
      await adminClient.from("workflow_executions").insert({
        institution_id: event.institutionId,
        workflow_id: workflowId,
        student_id: event.entityType === "student" ? event.entityId : null,
        status: "skipped_condition",
        detail: conditionResult.reason,
        actions_run: conditionResult.evaluated_conditions,
      });
      continue;
    }

    // 3. Fetch actions
    const { data: actions } = await adminClient
      .from("workflow_actions")
      .select("*")
      .eq("workflow_id", workflowId)
      .eq("institution_id", event.institutionId)
      .order("sequence", { ascending: true });

    if (!actions || actions.length === 0) {
      continue;
    }

    // Execute actions sequentially
    const actionsRun = [];
    let failed = false;
    let failureDetail = "";

    for (const action of actions) {
      const result = await executeAction(action, event);
      actionsRun.push({ action: action.action_type, result });

      if (!result.success) {
        failed = true;
        failureDetail = result.error || "Action failed";
        break; // Stop execution of further actions
      }
    }

    // Log the execution result
    await adminClient.from("workflow_executions").insert({
      institution_id: event.institutionId,
      workflow_id: workflowId,
      student_id: event.entityType === "student" ? event.entityId : null,
      status: failed ? "failed" : "success",
      detail: failed ? failureDetail : "Actions executed successfully",
      actions_run: actionsRun,
      completed_at: new Date().toISOString(),
    });
  }
}
