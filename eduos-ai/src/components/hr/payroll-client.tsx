"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { IndianRupee, Play, CheckCircle2, Clock, FileText } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { processPayroll } from "@/lib/actions/hr";

interface PayrollRow {
  id: string;
  employee_id: string;
  month: string;
  gross_salary: number;
  deductions: number;
  net_salary: number;
  status: string;
  processed_at: string | null;
  employee: {
    employee_number: string;
    designation: string | null;
    app_user: { full_name: string; email: string } | null;
  } | null;
}

const STATUS_BADGE: Record<string, string> = {
  draft: "bg-slate-100 text-slate-700",
  processed: "bg-blue-100 text-blue-700",
  paid: "bg-green-100 text-green-700",
};

export function PayrollClient({
  payrolls,
  currentMonth,
}: {
  payrolls: object[];
  currentMonth: string;
  institutionId: string;
}) {
  const rows = payrolls as PayrollRow[];
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  const totalGross = rows.reduce((s, r) => s + r.gross_salary, 0);
  const totalNet = rows.reduce((s, r) => s + r.net_salary, 0);
  const totalDeductions = rows.reduce((s, r) => s + r.deductions, 0);

  const handleProcess = () => {
    startTransition(async () => {
      const result = await processPayroll(currentMonth);
      if (result.error) {
        setMessage(`❌ ${result.error}`);
      } else {
        setMessage(`✅ Payroll processed for ${result.count} employees${result.warning ? `. ⚠️ ${result.warning}` : ""}`);
        router.refresh();
      }
    });
  };

  const fmt = (n: number) =>
    new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

  return (
    <div className="flex flex-col gap-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold flex items-center gap-2">
            <IndianRupee className="size-5" /> Payroll
          </h1>
          <p className="text-sm text-muted-foreground">
            Month:{" "}
            <input
              type="month"
              defaultValue={currentMonth}
              className="border-none bg-transparent font-medium text-foreground focus:outline-none"
              onChange={(e) => router.push(`/dashboard/hr/payroll?month=${e.target.value}`)}
            />
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            className="gap-2"
            disabled={pending}
            onClick={handleProcess}
          >
            <Play className="size-4" />
            {pending ? "Processing…" : "Run Payroll"}
          </Button>
        </div>
      </div>

      {message && (
        <p className="rounded-md border px-4 py-2 text-sm">{message}</p>
      )}

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        {[
          { label: "Total Gross", value: fmt(totalGross), icon: <FileText className="size-4 text-blue-500" /> },
          { label: "Total Deductions", value: fmt(totalDeductions), icon: <Clock className="size-4 text-orange-500" /> },
          { label: "Net Payable", value: fmt(totalNet), icon: <CheckCircle2 className="size-4 text-green-500" /> },
        ].map((c) => (
          <Card key={c.label}>
            <CardHeader className="pb-1 pt-4 px-4">
              <CardTitle className="text-xs text-muted-foreground flex items-center gap-1.5">
                {c.icon} {c.label}
              </CardTitle>
            </CardHeader>
            <CardContent className="pb-4 px-4">
              <p className="text-xl font-bold">{c.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Payslip table */}
      {rows.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-sm text-muted-foreground">
            No payroll for {currentMonth}. Click &ldquo;Run Payroll&rdquo; to generate payslips.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b">
                <tr className="text-left text-xs text-muted-foreground">
                  <th className="px-4 py-3 font-medium">Employee</th>
                  <th className="px-4 py-3 font-medium">Designation</th>
                  <th className="px-4 py-3 font-medium text-right">Gross</th>
                  <th className="px-4 py-3 font-medium text-right">Deductions</th>
                  <th className="px-4 py-3 font-medium text-right">Net</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((r) => (
                  <tr key={r.id} className="hover:bg-muted/40 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-medium">{r.employee?.app_user?.full_name ?? "—"}</p>
                      <p className="text-xs text-muted-foreground">{r.employee?.employee_number}</p>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{r.employee?.designation ?? "—"}</td>
                    <td className="px-4 py-3 text-right">{fmt(r.gross_salary)}</td>
                    <td className="px-4 py-3 text-right text-destructive">{fmt(r.deductions)}</td>
                    <td className="px-4 py-3 text-right font-semibold">{fmt(r.net_salary)}</td>
                    <td className="px-4 py-3">
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${STATUS_BADGE[r.status] ?? ""}`}>
                        {r.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}
