import { getSession } from "@/lib/data/session";
import { requireRole } from "@/lib/auth-helpers";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { FileText, TrendingUp, Users, DollarSign, CalendarCheck } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { ExportReportButton } from "@/components/reports/export-report-button";

export const metadata = { title: "Reports | EduOS" };

export default async function ReportsPage() {
  const session = await getSession();
  if (!session) redirect("/auth/signout?reason=inactive");

  try {
    await requireRole(["super_admin", "institution_owner", "principal", "admin", "accountant", "hod"]);
  } catch {
    redirect("/dashboard");
  }

  const reports: Array<{
    type: "attendance" | "fees" | "exams" | "payroll";
    title: string;
    description: string;
    icon: typeof CalendarCheck;
    color: string;
  }> = [
    { type: "attendance", title: "Student Attendance Report", description: "Monthly and term-wise attendance aggregations.", icon: CalendarCheck, color: "text-blue-500" },
    { type: "fees", title: "Fee Defaulters & Invoices", description: "Outstanding and paid fee invoices mapped by student.", icon: DollarSign, color: "text-red-500" },
    { type: "exams", title: "Academic Performance", description: "Exam marks and subject-wise student scores.", icon: TrendingUp, color: "text-green-500" },
    { type: "payroll", title: "Staff Directory & Payroll", description: "Employee salary disbursements and payroll status.", icon: Users, color: "text-purple-500" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        badge="ANALYTICS & EXPORTS"
        title="System Reports"
        description={`Generate and download comprehensive CSV reports for ${session.institution.name}.`}
        icon={<FileText className="size-5" />}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {reports.map((report) => (
          <Card key={report.title} className="bg-card/50 backdrop-blur-sm border-border/50 hover:shadow-md transition-shadow">
            <CardHeader className="flex flex-row items-center gap-4 pb-2">
              <div className={`p-3 rounded-xl bg-background shadow-sm border border-border/50 ${report.color}`}>
                <report.icon className="size-6" />
              </div>
              <div>
                <CardTitle className="text-lg">{report.title}</CardTitle>
                <CardDescription className="mt-1">{report.description}</CardDescription>
              </div>
            </CardHeader>
            <CardContent className="pt-4 flex justify-end">
              <ExportReportButton type={report.type} />
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
