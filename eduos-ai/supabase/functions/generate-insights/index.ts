// supabase/functions/generate-insights/index.ts
//
// Scheduled job (not request-driven by end users) that scans raw
// operational data and writes rows into `ai_insights`. This is the
// concrete implementation of the blueprint's rule that "AI never
// queries the database directly at request time" — the dashboard and
// /dashboard/ai-insights page only ever read from ai_insights; this
// function is the only thing that writes to it.
//
// Deploy:
//   supabase functions deploy generate-insights
// Schedule (nightly, via pg_cron + pg_net — run once in the SQL editor
// after deploying, replacing the URL/anon key with your project's):
//   select cron.schedule(
//     'generate-insights-nightly',
//     '0 2 * * *', -- 2am daily
//     $$
//     select net.http_post(
//       url := 'https://<project-ref>.functions.supabase.co/generate-insights',
//       headers := jsonb_build_object('Authorization', 'Bearer <service-role-key>')
//     );
//     $$
//   );
//
// Requires SUPABASE_SERVICE_ROLE_KEY (set automatically in the Supabase
// Edge Function environment) because this needs to read/write across
// every institution — it deliberately bypasses RLS as a trusted system
// job, not a user-facing request.

import { createClient } from "jsr:@supabase/supabase-js@2";

const SEVERITY_ORDER = ["info", "low", "medium", "high", "critical"] as const;

interface InsightCandidate {
  institution_id: string;
  student_id: string | null;
  insight_type: string;
  severity: (typeof SEVERITY_ORDER)[number];
  title: string;
  description: string;
  recommendation: { label: string; action_type: string }[];
}

Deno.serve(async (req) => {
  // Simple shared-secret check so this can't be triggered by arbitrary
  // callers even if the URL leaks. Set INSIGHTS_FUNCTION_SECRET as an
  // Edge Function secret and pass it as a Bearer token from the cron job.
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

  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
  );

  const candidates: InsightCandidate[] = [];

  // --- Attendance risk: students below 75% ---------------------------
  const { data: attendanceRows, error: attendanceError } = await supabase
    .from("student_attendance_summary")
    .select("institution_id, student_id, attendance_pct")
    .lt("attendance_pct", 75);

  if (attendanceError) {
    console.error("attendance query failed", attendanceError);
  } else {
    for (const row of attendanceRows ?? []) {
      candidates.push({
        institution_id: row.institution_id,
        student_id: row.student_id,
        insight_type: "attendance_risk",
        severity: row.attendance_pct < 60 ? "high" : "medium",
        title: "Attendance below threshold",
        description: `Attendance is at ${row.attendance_pct}%, below the 75% policy threshold.`,
        recommendation: [{ label: "Notify parent", action_type: "notify_parent" }],
      });
    }
  }

  // --- Fee default risk: overdue invoices -----------------------------
  const { data: overdueInvoices, error: invoiceError } = await supabase
    .from("invoices")
    .select("institution_id, student_id, invoice_number, due_amount, due_date")
    .eq("status", "overdue");

  if (invoiceError) {
    console.error("invoice query failed", invoiceError);
  } else {
    for (const inv of overdueInvoices ?? []) {
      candidates.push({
        institution_id: inv.institution_id,
        student_id: inv.student_id,
        insight_type: "fee_default_risk",
        severity: inv.due_amount > 20000 ? "high" : "medium",
        title: "Fee payment overdue",
        description: `Invoice ${inv.invoice_number} is overdue (₹${inv.due_amount} outstanding, was due ${inv.due_date}).`,
        recommendation: [{ label: "Send reminder", action_type: "notify_parent" }],
      });
    }
  }

  // --- Academic risk: failed subjects in the most recent exam ---------
  const { data: failedMarks, error: marksError } = await supabase
    .from("student_marks")
    .select("institution_id, student_id, marks_obtained, exam_subject_id, exam_subjects(max_marks, pass_marks)")
    .eq("status", "evaluated");

  if (marksError) {
    console.error("marks query failed", marksError);
  } else {
    // Group failures per student so we raise one insight per student,
    // not one per failed subject (avoids flooding the feed).
    const failuresByStudent = new Map<string, { institution_id: string; count: number }>();
    for (const m of failedMarks ?? []) {
      const examSubject = m.exam_subjects as unknown as { max_marks: number; pass_marks: number } | null;
      if (!examSubject || m.marks_obtained === null) continue;
      if (m.marks_obtained < examSubject.pass_marks) {
        const key = m.student_id;
        const existing = failuresByStudent.get(key);
        failuresByStudent.set(key, {
          institution_id: m.institution_id,
          count: (existing?.count ?? 0) + 1,
        });
      }
    }
    for (const [studentId, info] of failuresByStudent) {
      candidates.push({
        institution_id: info.institution_id,
        student_id: studentId,
        insight_type: "academic_risk",
        severity: info.count >= 3 ? "high" : "medium",
        title: "Academic risk detected",
        description: `Below pass marks in ${info.count} subject${info.count > 1 ? "s" : ""} in the latest exam.`,
        recommendation: [{ label: "Schedule counselling", action_type: "schedule_counselling" }],
      });
    }
  }

  if (candidates.length === 0) {
    return new Response(JSON.stringify({ inserted: 0 }), { headers: { "Content-Type": "application/json" } });
  }

  // Avoid duplicate open insights: only insert if there's no existing
  // unresolved insight of the same type for the same student.
  const { data: existingOpen } = await supabase
    .from("ai_insights")
    .select("student_id, insight_type")
    .eq("is_resolved", false);

  const existingKeys = new Set((existingOpen ?? []).map((r) => `${r.student_id}:${r.insight_type}`));
  const toInsert = candidates.filter((c) => !existingKeys.has(`${c.student_id}:${c.insight_type}`));

  if (toInsert.length > 0) {
    const { error: insertError } = await supabase.from("ai_insights").insert(toInsert);
    if (insertError) {
      console.error("insert failed", insertError);
      return new Response(JSON.stringify({ error: insertError.message }), { status: 500 });
    }
  }

  return new Response(JSON.stringify({ inserted: toInsert.length, skipped_duplicates: candidates.length - toInsert.length }), {
    headers: { "Content-Type": "application/json" },
  });
});
