// supabase/functions/run-workflows/index.ts
//
// Scheduled companion to generate-insights: evaluates every active
// workflow's trigger + conditions against current data, and executes
// its actions (writing to `notifications`) when they match. Every
// attempt — matched or not — is logged to `workflow_executions` so a
// principal can answer "why did this parent get a message" later.
//
// Deploy:
//   supabase functions deploy run-workflows
//   supabase secrets set INSIGHTS_FUNCTION_SECRET=<same secret as generate-insights>
// Schedule: same pg_cron pattern as generate-insights (see that file's
// header comment) — run this AFTER generate-insights in the same cron
// job if you want ai_insight_created workflows to see same-run insights.

import { createClient } from "jsr:@supabase/supabase-js@2";

type Operator = "eq" | "neq" | "lt" | "lte" | "gt" | "gte";

interface Condition {
  field: string;
  operator: Operator;
  value: string;
}

interface Action {
  action_type: string;
  config: Record<string, unknown>;
  sequence: number;
}

interface Workflow {
  id: string;
  institution_id: string;
  trigger_event: string;
  workflow_conditions: Condition[];
  workflow_actions: Action[];
}

interface Candidate {
  student_id: string | null;
  insight_id?: string;
  fields: Record<string, string | number>;
}

function evaluateCondition(cond: Condition, fields: Record<string, string | number>): boolean {
  const raw = fields[cond.field];
  if (raw === undefined) return false;

  const numeric = typeof raw === "number";
  const left = numeric ? (raw as number) : String(raw);
  const right = numeric ? Number(cond.value) : cond.value;

  switch (cond.operator) {
    case "eq":
      return left === right;
    case "neq":
      return left !== right;
    case "lt":
      return (left as number) < (right as number);
    case "lte":
      return (left as number) <= (right as number);
    case "gt":
      return (left as number) > (right as number);
    case "gte":
      return (left as number) >= (right as number);
    default:
      return false;
  }
}

Deno.serve(async (req) => {
  // Fail closed: without a configured secret nobody may trigger this job.
  const expectedSecret = Deno.env.get("INSIGHTS_FUNCTION_SECRET");
  if (!expectedSecret) {
    return new Response("Function secret not configured", { status: 503 });
  }
  const provided = req.headers.get("Authorization") || "";
  const expected = `Bearer ${expectedSecret}`;
  const enc = new TextEncoder();
  const a = enc.encode(provided);
  const b = enc.encode(expected);
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  if (diff !== 0) {
    return new Response("Unauthorized", { status: 401 });
  }

  const supabase = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!);

  const { data: workflows, error: wfError } = await supabase
    .from("workflows")
    .select("id, institution_id, trigger_event, workflow_conditions(*), workflow_actions(*)")
    .eq("status", "active");

  if (wfError) {
    return new Response(JSON.stringify({ error: wfError.message }), { status: 500 });
  }

  let totalExecutions = 0;

  for (const workflow of (workflows ?? []) as unknown as Workflow[]) {
    const candidates = await getCandidates(supabase, workflow.institution_id, workflow.trigger_event);

    for (const candidate of candidates) {
      // Skip if this exact workflow already ran for this student today —
      // prevents re-notifying every time the cron ticks while the
      // underlying condition is still true.
      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);
      const { data: existingRun } = await supabase
        .from("workflow_executions")
        .select("id")
        .eq("workflow_id", workflow.id)
        .eq("student_id", candidate.student_id)
        .gte("started_at", todayStart.toISOString())
        .maybeSingle();

      if (existingRun) continue;

      const allConditionsPass = workflow.workflow_conditions.every((c) => evaluateCondition(c, candidate.fields));

      if (!allConditionsPass) {
        await supabase.from("workflow_executions").insert({
          institution_id: workflow.institution_id,
          workflow_id: workflow.id,
          student_id: candidate.student_id,
          status: "skipped_condition",
          detail: "One or more conditions did not match.",
        });
        continue;
      }

      const actionsRun: string[] = [];
      try {
        for (const action of workflow.workflow_actions.sort((a, b) => a.sequence - b.sequence)) {
          await runAction(supabase, workflow.institution_id, candidate, action);
          actionsRun.push(action.action_type);
        }

        await supabase.from("workflow_executions").insert({
          institution_id: workflow.institution_id,
          workflow_id: workflow.id,
          student_id: candidate.student_id,
          status: "success",
          detail: `Ran: ${actionsRun.join(", ")}`,
          actions_run: actionsRun,
        });
        totalExecutions++;
      } catch (err) {
        await supabase.from("workflow_executions").insert({
          institution_id: workflow.institution_id,
          workflow_id: workflow.id,
          student_id: candidate.student_id,
          status: "failed",
          detail: String(err),
          actions_run: actionsRun,
        });
      }
    }
  }

  return new Response(JSON.stringify({ executions: totalExecutions }), {
    headers: { "Content-Type": "application/json" },
  });
});

// deno-lint-ignore no-explicit-any
async function getCandidates(supabase: any, institutionId: string, triggerEvent: string): Promise<Candidate[]> {
  switch (triggerEvent) {
    case "attendance_below_threshold": {
      const { data } = await supabase
        .from("student_attendance_summary")
        .select("student_id, attendance_pct")
        .eq("institution_id", institutionId);
      return (data ?? []).map((r: { student_id: string; attendance_pct: number }) => ({
        student_id: r.student_id,
        fields: { attendance_pct: r.attendance_pct },
      }));
    }
    case "fee_overdue": {
      const { data } = await supabase
        .from("invoices")
        .select("student_id, due_amount")
        .eq("institution_id", institutionId)
        .eq("status", "overdue");
      return (data ?? []).map((r: { student_id: string; due_amount: number }) => ({
        student_id: r.student_id,
        fields: { due_amount: r.due_amount },
      }));
    }
    case "academic_risk_detected": {
      const { data } = await supabase
        .from("student_exam_performance")
        .select("student_id, subjects_failed, avg_percentage")
        .eq("institution_id", institutionId);
      return (data ?? []).map((r: { student_id: string; subjects_failed: number; avg_percentage: number }) => ({
        student_id: r.student_id,
        fields: { subjects_failed: r.subjects_failed, avg_percentage: r.avg_percentage },
      }));
    }
    case "ai_insight_created": {
      const { data } = await supabase
        .from("ai_insights")
        .select("id, student_id, severity")
        .eq("institution_id", institutionId)
        .eq("is_resolved", false);
      return (data ?? []).map((r: { id: string; student_id: string | null; severity: string }) => ({
        student_id: r.student_id,
        insight_id: r.id,
        fields: { severity: r.severity },
      }));
    }
    default:
      return [];
  }
}

// deno-lint-ignore no-explicit-any
async function runAction(supabase: any, institutionId: string, candidate: Candidate, action: Action) {
  switch (action.action_type) {
    case "notify_parent": {
      const { data: parents } = await supabase
        .from("student_parents")
        .select("parents(user_id)")
        .eq("student_id", candidate.student_id);
      for (const row of parents ?? []) {
        const userId = row.parents?.user_id;
        if (userId) await insertNotification(supabase, institutionId, userId, candidate);
      }
      break;
    }
    case "notify_student": {
      const { data: student } = await supabase
        .from("students")
        .select("user_id")
        .eq("id", candidate.student_id)
        .maybeSingle();
      if (student?.user_id) await insertNotification(supabase, institutionId, student.user_id, candidate);
      break;
    }
    case "notify_staff_role": {
      const role = String(action.config.role || "");
      const { data: staff } = await supabase
        .from("app_users")
        .select("id")
        .eq("institution_id", institutionId)
        .eq("role", role);
      for (const s of staff ?? []) {
        await insertNotification(supabase, institutionId, s.id, candidate);
      }
      break;
    }
    case "create_counselling_task": {
      // No dedicated tasks table in Phase 3 — represented as a
      // high-visibility notification to admins until a tasks module
      // exists.
      const { data: admins } = await supabase
        .from("app_users")
        .select("id")
        .eq("institution_id", institutionId)
        .in("role", ["admin", "principal"]);
      for (const a of admins ?? []) {
        await insertNotification(supabase, institutionId, a.id, candidate, "Counselling session needed");
      }
      break;
    }
    case "resolve_insight": {
      if (candidate.insight_id) {
        await supabase.from("ai_insights").update({ is_resolved: true }).eq("id", candidate.insight_id);
      }
      break;
    }
  }
}

// deno-lint-ignore no-explicit-any
async function insertNotification(
  supabase: any,
  institutionId: string,
  userId: string,
  candidate: Candidate,
  titleOverride?: string
) {
  await supabase.from("notifications").insert({
    institution_id: institutionId,
    user_id: userId,
    title: titleOverride || "Automated alert",
    message: `Automated workflow triggered for a student you're linked to. Fields: ${JSON.stringify(candidate.fields)}`,
    category: "ai_insight",
    related_entity_type: "student",
    related_entity_id: candidate.student_id,
  });
}
