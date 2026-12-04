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

  const [{ count: totalStudents }, { count: totalFaculty }, { count: pendingEnquiries }, { data: finance }, { data: attendanceRows }] =
    await Promise.all([
      supabase.from("students").select("*", { count: "exact", head: true }).eq("institution_id", institutionId).eq("status", "active"),
      supabase.from("app_users").select("*", { count: "exact", head: true }).eq("institution_id", institutionId).eq("role", "teacher"),
      supabase.from("enquiries").select("*", { count: "exact", head: true }).eq("institution_id", institutionId).in("status", ["new", "contacted", "application_started"]),
      supabase.from("finance_dashboard_summary").select("*").eq("institution_id", institutionId).maybeSingle(),
      supabase.from("student_attendance_summary").select("attendance_pct").eq("institution_id", institutionId),
    ]);

  const pctRows = (attendanceRows as unknown as { attendance_pct: number }[]) || [];
  const overallAttendancePct =
    pctRows.length > 0
      ? Math.round((pctRows.reduce((sum, r) => sum + (r.attendance_pct || 0), 0) / pctRows.length) * 10) / 10
      : null;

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

export async function getDashboardChartData(institutionId: string): Promise<DashboardChartData> {
  const supabase = await createClient();

  const [{ data: students }, { data: payments }, { data: marks }] = await Promise.all([
    supabase
      .from("students")
      .select("created_at")
      .eq("institution_id", institutionId)
      .eq("status", "active"),
    supabase
      .from("payments")
      .select("amount, paid_at")
      .eq("institution_id", institutionId)
      .eq("status", "completed"),
    supabase
      .from("student_marks")
      .select("marks_obtained, exam_subject:exam_subjects(max_marks)")
      .eq("institution_id", institutionId)
      .not("marks_obtained", "is", null),
  ]);

  const monthFmt = new Intl.DateTimeFormat("en-US", { month: "short" });
  const now = new Date();

  // Build last 6 months buckets
  const last6Months: { key: string; label: string }[] = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    last6Months.push({ key, label: monthFmt.format(d) });
  }

  // Cumulative active enrollments across last 6 months
  const studentDates = ((students as { created_at: string }[] | null) || []).map((s) =>
    s.created_at.slice(0, 7)
  );
  const enrollmentsData = last6Months.map(({ key, label }) => ({
    name: label,
    val: studentDates.filter((ym) => ym <= key).length,
  }));

  // Monthly fee payments across last 6 months
  const feeByMonth = new Map<string, number>();
  ((payments as { amount: number; paid_at: string }[] | null) || []).forEach((p) => {
    if (!p.paid_at) return;
    const ym = p.paid_at.slice(0, 7);
    feeByMonth.set(ym, (feeByMonth.get(ym) || 0) + Number(p.amount || 0));
  });
  const feeTrendData = last6Months.map(({ key, label }) => ({
    name: label,
    val: Math.round(feeByMonth.get(key) || 0),
  }));

  // Exam grade distribution from real marks
  let distinction = 0;
  let firstClass = 0;
  let secondClass = 0;
  let needsImprovement = 0;

  ((marks as unknown as Array<{ marks_obtained: number; exam_subject: { max_marks: number } | null }>) || []).forEach(
    (m) => {
      const max = m.exam_subject?.max_marks || 100;
      const pct = max > 0 ? (m.marks_obtained / max) * 100 : 0;
      if (pct >= 75) distinction++;
      else if (pct >= 60) firstClass++;
      else if (pct >= 45) secondClass++;
      else needsImprovement++;
    }
  );

  const pieData = [
    { name: "Distinction", value: distinction, color: "#10b981" },
    { name: "First Class", value: firstClass, color: "#3b82f6" },
    { name: "Second Class", value: secondClass, color: "#f59e0b" },
    { name: "Needs Improvement", value: needsImprovement, color: "#ef4444" },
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
