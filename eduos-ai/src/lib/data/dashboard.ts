import { createClient } from "@/lib/supabase/server";
import type { AiInsight, FinanceDashboardSummary } from "@/types/database";

export interface DashboardStats {
  totalStudents: number;
  overallAttendancePct: number | null;
  finance: FinanceDashboardSummary | null;
  totalFaculty: number;
  pendingEnquiries: number;
}

export async function getDashboardStats(institutionId: string): Promise<DashboardStats> {
  const supabase = await createClient();

  // Attendance is averaged in the database (audit P6) instead of pulling
  // one row per student into the server.
  const [{ count: totalStudents }, { count: totalFaculty }, { count: pendingEnquiries }, { data: finance }, { data: attendancePct }] =
    await Promise.all([
      supabase.from("students").select("id", { count: "exact", head: true }).eq("institution_id", institutionId).eq("status", "active"),
      supabase.from("app_users").select("id", { count: "exact", head: true }).eq("institution_id", institutionId).eq("role", "teacher"),
      supabase.from("enquiries").select("id", { count: "exact", head: true }).eq("institution_id", institutionId).in("status", ["new", "contacted", "application_started"]),
      supabase.from("finance_dashboard_summary").select("*").eq("institution_id", institutionId).maybeSingle(),
      supabase.rpc("institution_attendance_pct", { p_institution_id: institutionId }),
    ]);

  const overallAttendancePct = attendancePct === null || attendancePct === undefined ? null : Number(attendancePct);

  return {
    totalStudents: totalStudents || 0,
    totalFaculty: totalFaculty || 0,
    pendingEnquiries: pendingEnquiries || 0,
    overallAttendancePct,
    finance: (finance as unknown as FinanceDashboardSummary) || null,
  };
}

export async function getAiInsights(institutionId: string, limit = 5): Promise<AiInsight[]> {
  const supabase = await createClient();
  // NOTE: ordering by the severity enum sorts alphabetically, not by
  // actual urgency. Fine for a handful of demo rows — once volume grows,
  // sort client-side by a severity rank map or add a numeric column.
  const { data } = await supabase
    .from("ai_insights")
    .select("*")
    .eq("institution_id", institutionId)
    .eq("is_resolved", false)
    .order("generated_at", { ascending: false })
    .limit(limit);

  return (data as unknown as AiInsight[]) || [];
}

export interface DashboardChartData {
  enrollmentsData: { name: string; val: number }[];
  feeTrendData: { name: string; val: number }[];
  pieData: { name: string; value: number; color: string }[];
}

interface ChartRpcResult {
  enrollments: { month: string; val: number }[] | null;
  fees: { month: string; val: number }[] | null;
  grades: { distinction: number; first_class: number; second_class: number; needs_improvement: number } | null;
}

export async function getDashboardChartData(institutionId: string): Promise<DashboardChartData> {
  const supabase = await createClient();

  // One aggregated query in Postgres (audit P6) instead of downloading
  // every student, payment and mark row and bucketing them in Node.
  const { data } = await supabase.rpc("dashboard_chart_data", { p_institution_id: institutionId });
  const r = (data as ChartRpcResult | null) ?? { enrollments: null, fees: null, grades: null };

  const enrollmentsData = (r.enrollments ?? []).map((e) => ({ name: e.month, val: Number(e.val) || 0 }));
  const feeTrendData = (r.fees ?? []).map((f) => ({ name: f.month, val: Number(f.val) || 0 }));
  const g = r.grades ?? { distinction: 0, first_class: 0, second_class: 0, needs_improvement: 0 };

  const pieData = [
    { name: "Distinction", value: Number(g.distinction) || 0, color: "#10b981" },
    { name: "First Class", value: Number(g.first_class) || 0, color: "#3b82f6" },
    { name: "Second Class", value: Number(g.second_class) || 0, color: "#f59e0b" },
    { name: "Needs Improvement", value: Number(g.needs_improvement) || 0, color: "#ef4444" },
  ].filter((d) => d.value > 0);

  return { enrollmentsData, feeTrendData, pieData };
}

export interface AiFeeDefaultItem {
  id: string;
  name: string;
  studentNumber: string;
  balance: number;
  dueDate: string;
  status: string;
}

export interface AiAcademicRiskItem {
  subject: string;
  failRate: number;
  evaluatedCount: number;
}

export interface AiAnalyticsData {
  feeDefaults: AiFeeDefaultItem[];
  academicRisk: AiAcademicRiskItem[];
  atRiskStudentsCount: number;
  pendingFeesTotal: number;
  collectedFeesTotal: number;
  healthScore: number;
}

export async function getAiAnalytics(institutionId: string): Promise<AiAnalyticsData> {
  const supabase = await createClient();

  const [{ data: invoices }, { data: marks }, { data: attRows }, { data: finance }] = await Promise.all([
    supabase
      .from("invoices")
      .select("id, total_amount, paid_amount, due_date, status, student:students(first_name, last_name, student_number)")
      .eq("institution_id", institutionId)
      .in("status", ["unpaid", "partially_paid", "overdue"])
      .order("due_date", { ascending: true })
      .limit(5),
    supabase
      .from("student_marks")
      .select("marks_obtained, status, exam_subject:exam_subjects(pass_marks, subject:subjects(name))")
      .eq("institution_id", institutionId),
    supabase
      .from("student_attendance_summary")
      .select("attendance_pct")
      .eq("institution_id", institutionId),
    supabase
      .from("finance_dashboard_summary")
      .select("total_collected, total_pending")
      .eq("institution_id", institutionId)
      .maybeSingle(),
  ]);

  const feeDefaults: AiFeeDefaultItem[] = ((invoices as unknown as Array<{
    id: string;
    total_amount: number;
    paid_amount: number;
    due_date: string;
    status: string;
    student: { first_name: string; last_name: string | null; student_number: string } | null;
  }>) || []).map((inv) => ({
    id: inv.id,
    name: `${inv.student?.first_name || ""} ${inv.student?.last_name || ""}`.trim() || "Student",
    studentNumber: inv.student?.student_number || "—",
    balance: Math.max(0, Number(inv.total_amount || 0) - Number(inv.paid_amount || 0)),
    dueDate: inv.due_date,
    status: inv.status,
  }));

  const subjectBuckets = new Map<string, { total: number; failed: number }>();
  ((marks as unknown as Array<{
    marks_obtained: number | null;
    status: string;
    exam_subject: { pass_marks: number; subject: { name: string } | null } | null;
  }>) || []).forEach((m) => {
    const subjectName = m.exam_subject?.subject?.name;
    if (!subjectName) return;
    const bucket = subjectBuckets.get(subjectName) || { total: 0, failed: 0 };
    bucket.total++;
    const passMarks = m.exam_subject?.pass_marks ?? 35;
    if (m.status === "absent" || (m.marks_obtained !== null && m.marks_obtained < passMarks)) {
      bucket.failed++;
    }
    subjectBuckets.set(subjectName, bucket);
  });

  const academicRisk: AiAcademicRiskItem[] = Array.from(subjectBuckets.entries())
    .map(([subject, b]) => ({
      subject,
      failRate: b.total > 0 ? Math.round((b.failed / b.total) * 100) : 0,
      evaluatedCount: b.total,
    }))
    .sort((a, b) => b.failRate - a.failRate)
    .slice(0, 5);

  const attList = (attRows as { attendance_pct: number }[] | null) || [];
  const atRiskStudentsCount = attList.filter((r) => (r.attendance_pct ?? 100) < 75).length;
  const avgAtt = attList.length > 0
    ? attList.reduce((sum, r) => sum + (r.attendance_pct || 0), 0) / attList.length
    : 85;

  const fin = finance as { total_collected?: number; total_pending?: number } | null;
  const collectedFeesTotal = Number(fin?.total_collected || 0);
  const pendingFeesTotal = Number(fin?.total_pending || 0);
  const totalBilled = collectedFeesTotal + pendingFeesTotal;
  const collectionPct = totalBilled > 0 ? (collectedFeesTotal / totalBilled) * 100 : 100;
  const healthScore = Math.max(0, Math.min(100, Math.round(avgAtt * 0.6 + collectionPct * 0.4)));

  return {
    feeDefaults,
    academicRisk,
    atRiskStudentsCount,
    pendingFeesTotal,
    collectedFeesTotal,
    healthScore,
  };
}
