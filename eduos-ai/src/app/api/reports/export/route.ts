import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/data/session";
import { requireRole } from "@/lib/auth-helpers";

type ReportType = "attendance" | "fees" | "exams" | "payroll";

function escapeCsvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let str = String(value);
  // Neutralize CSV/spreadsheet formula injection (=, +, -, @, tab, CR)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (str.includes(",") || str.includes('"') || str.includes("\n") || str.includes("\r")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  return lines.join("\r\n");
}

export async function GET(req: NextRequest) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
  }

  try {
    await requireRole(["super_admin", "institution_owner", "principal", "admin", "accountant", "hod"]);
  } catch {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const type = req.nextUrl.searchParams.get("type") as ReportType | null;
  if (!type || !["attendance", "fees", "exams", "payroll"].includes(type)) {
    return NextResponse.json({ error: "Invalid report type" }, { status: 400 });
  }

  const supabase = await createClient();
  const institutionId = session.institution.id;
  const dateSuffix = new Date().toISOString().slice(0, 10);

  if (type === "attendance") {
    const [{ data: summary, error: sumErr }, { data: students, error: stuErr }] = await Promise.all([
      supabase
        .from("student_attendance_summary")
        .select("student_id, total_count, present_count, attendance_pct")
        .eq("institution_id", institutionId),
      supabase
        .from("students")
        .select("id, student_number, first_name, last_name")
        .eq("institution_id", institutionId),
    ]);

    if (sumErr || stuErr) {
      return NextResponse.json({ error: sumErr?.message || stuErr?.message }, { status: 500 });
    }

    const stuMap = new Map<string, { student_number: string; first_name: string; last_name: string | null }>();
    ((students as Array<{ id: string; student_number: string; first_name: string; last_name: string | null }>) || []).forEach(
      (s) => stuMap.set(s.id, s)
    );

    const rows = ((summary as Array<{
      student_id: string;
      total_count: number;
      present_count: number;
      attendance_pct: number;
    }>) || []).map((r) => {
      const stu = stuMap.get(r.student_id);
      const total = r.total_count ?? 0;
      const present = r.present_count ?? 0;
      return [
        stu?.student_number || r.student_id,
        stu ? `${stu.first_name} ${stu.last_name || ""}`.trim() : r.student_id,
        total,
        present,
        Math.max(0, total - present),
        r.attendance_pct ?? 0,
      ];
    });

    const csv = toCsv(
      ["Student Number", "Student Name", "Total Days", "Present Days", "Absent Days", "Attendance %"],
      rows
    );
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="attendance-report-${dateSuffix}.csv"`,
      },
    });
  }

  if (type === "fees") {
    const { data, error } = await supabase
      .from("invoices")
      .select("invoice_number, total_amount, paid_amount, due_date, status, student:students(student_number, first_name, last_name)")
      .eq("institution_id", institutionId)
      .order("due_date", { ascending: true });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    const rows = ((data as unknown as Array<{
      invoice_number: string;
      total_amount: number;
      paid_amount: number;
      due_date: string | null;
      status: string;
      student: { student_number: string; first_name: string; last_name: string | null } | null;
    }>) || []).map((inv) => [
      inv.invoice_number,
      inv.student?.student_number || "",
      `${inv.student?.first_name || ""} ${inv.student?.last_name || ""}`.trim(),
      inv.total_amount ?? 0,
      inv.paid_amount ?? 0,
      Math.max(0, Number(inv.total_amount ?? 0) - Number(inv.paid_amount ?? 0)),
      inv.due_date || "",
      inv.status,
    ]);

    const csv = toCsv(
      ["Invoice Number", "Student Number", "Student Name", "Total Amount", "Paid Amount", "Balance Due", "Due Date", "Status"],
      rows
    );
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="fee-defaulters-${dateSuffix}.csv"`,
      },
    });
  }

  if (type === "exams") {
    const { data, error } = await supabase
      .from("student_marks")
      .select("marks_obtained, grade, status, student:students(student_number, first_name, last_name), exam_subject:exam_subjects(max_marks, pass_marks, exam:exams(name), subject:subjects(name))")
      .eq("institution_id", institutionId);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    const rows = ((data as unknown as Array<{
      marks_obtained: number | null;
      grade: string | null;
      status: string;
      student: { student_number: string; first_name: string; last_name: string | null } | null;
      exam_subject: {
        max_marks: number;
        pass_marks: number;
        exam: { name: string } | null;
        subject: { name: string } | null;
      } | null;
    }>) || []).map((m) => [
      m.exam_subject?.exam?.name || "",
      m.exam_subject?.subject?.name || "",
      m.student?.student_number || "",
      `${m.student?.first_name || ""} ${m.student?.last_name || ""}`.trim(),
      m.status === "absent" ? "ABSENT" : (m.marks_obtained ?? ""),
      m.exam_subject?.max_marks ?? "",
      m.grade || "",
    ]);

    const csv = toCsv(
      ["Exam", "Subject", "Student Number", "Student Name", "Marks Obtained", "Max Marks", "Grade"],
      rows
    );
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="academic-performance-${dateSuffix}.csv"`,
      },
    });
  }

  // payroll
  const { data, error } = await supabase
    .from("payrolls")
    .select("month, gross_salary, deductions, net_salary, status, processed_at, employee:employees(employee_number, user:app_users(full_name))")
    .eq("institution_id", institutionId)
    .order("month", { ascending: false });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const rows = ((data as unknown as Array<{
    month: string;
    gross_salary: number;
    deductions: number;
    net_salary: number;
    status: string;
    processed_at: string | null;
    employee: { employee_number: string; user: { full_name: string } | null } | null;
  }>) || []).map((p) => [
    p.month,
    p.employee?.employee_number || "",
    p.employee?.user?.full_name || "",
    p.gross_salary ?? 0,
    p.deductions ?? 0,
    p.net_salary ?? Number(p.gross_salary ?? 0) - Number(p.deductions ?? 0),
    p.status,
    p.processed_at || "",
  ]);

  const csv = toCsv(
    ["Month", "Employee Number", "Employee Name", "Gross Salary", "Deductions", "Net Salary", "Status", "Processed At"],
    rows
  );
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="payroll-report-${dateSuffix}.csv"`,
    },
  });
}
