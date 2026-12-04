import { getSession } from "@/lib/data/session";
import { getInvoices } from "@/lib/data/fees";
import { getDashboardStats } from "@/lib/data/dashboard";
import { getStudents } from "@/lib/data/students";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCurrencyINR, formatDate } from "@/lib/utils";
import { RecordPaymentDialog } from "@/components/fees/record-payment-dialog";
import { NewInvoiceDialog } from "@/components/fees/new-invoice-dialog";
import { IndianRupee, AlertCircle, Clock, CheckCircle2 } from "lucide-react";
import Link from "next/link";

const INVOICE_VARIANT: Record<string, "success" | "warning" | "destructive" | "secondary"> = {
  paid: "success",
  partially_paid: "warning",
  overdue: "destructive",
  unpaid: "secondary",
  cancelled: "secondary",
};

export default async function FeesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const session = await getSession();
  if (!session) return null;

  const { status } = await searchParams;
  const [invoices, stats, students] = await Promise.all([
    getInvoices(session.institution.id, status),
    getDashboardStats(session.institution.id),
    getStudents(session.institution.id),
  ]);

  const statusFilters = [
    { value: "all", label: "All Invoices" },
    { value: "unpaid", label: "Unpaid" },
    { value: "partially_paid", label: "Partial" },
    { value: "overdue", label: "Overdue" },
    { value: "paid", label: "Paid" },
  ];

  return (
    <div className="flex flex-col gap-6 max-w-7xl mx-auto pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white/40 p-4 rounded-xl border border-slate-100">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Fees &amp; Revenue</h1>
          <p className="text-sm text-slate-500 mt-1">Manage student invoicing, collections, and track pending dues.</p>
        </div>
        <NewInvoiceDialog students={students} />
      </div>

      {/* Premium Glassmorphism Metrics Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="border-emerald-100 shadow-sm overflow-hidden relative group bg-gradient-to-br from-emerald-50 to-white">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <CheckCircle2 className="size-16 text-emerald-600" />
          </div>
          <CardContent className="p-6 relative z-10">
            <div className="flex items-center gap-2 mb-2">
              <div className="p-2 bg-emerald-100 rounded-lg text-emerald-600">
                <IndianRupee className="size-4" />
              </div>
              <p className="text-sm font-medium text-emerald-800">Total Collected</p>
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-800">{formatCurrencyINR(stats.finance?.total_collected || 0)}</p>
            <p className="text-xs text-emerald-600/80 mt-1 font-medium">Lifetime revenue collected</p>
          </CardContent>
        </Card>
        
        <Card className="border-amber-100 shadow-sm overflow-hidden relative group bg-gradient-to-br from-amber-50 to-white">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <Clock className="size-16 text-amber-600" />
          </div>
          <CardContent className="p-6 relative z-10">
            <div className="flex items-center gap-2 mb-2">
              <div className="p-2 bg-amber-100 rounded-lg text-amber-600">
                <IndianRupee className="size-4" />
              </div>
              <p className="text-sm font-medium text-amber-800">Pending Dues</p>
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-800">{formatCurrencyINR(stats.finance?.total_pending || 0)}</p>
            <p className="text-xs text-amber-600/80 mt-1 font-medium">Awaiting payment from students</p>
          </CardContent>
        </Card>

        <Card className="border-rose-100 shadow-sm overflow-hidden relative group bg-gradient-to-br from-rose-50 to-white">
          <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
            <AlertCircle className="size-16 text-rose-600" />
          </div>
          <CardContent className="p-6 relative z-10">
            <div className="flex items-center gap-2 mb-2">
              <div className="p-2 bg-rose-100 rounded-lg text-rose-600">
                <AlertCircle className="size-4" />
              </div>
              <p className="text-sm font-medium text-rose-800">Overdue Invoices</p>
            </div>
            <p className="mt-2 text-3xl font-bold text-slate-800">{stats.finance?.overdue_invoice_count || 0}</p>
            <p className="text-xs text-rose-600/80 mt-1 font-medium">Requires immediate follow-up</p>
          </CardContent>
        </Card>
      </div>

      {/* Invoice Data Table */}
      <Card className="border-slate-200/60 shadow-sm overflow-hidden">
        <div className="border-b border-slate-100 bg-slate-50/50 p-4 flex items-center justify-between">
          <h2 className="font-semibold text-slate-800">Recent Invoices</h2>
          <div className="flex gap-1 bg-white p-1 rounded-lg border border-slate-200 shadow-sm">
            {statusFilters.map((f) => {
              const isActive = (status || "all") === f.value;
              return (
                <Link
                  key={f.value}
                  href={`/dashboard/fees?status=${f.value}`}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    isActive ? "bg-blue-50 text-blue-700 shadow-sm" : "text-slate-500 hover:text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {f.label}
                </Link>
              );
            })}
          </div>
        </div>
        
        <CardContent className="p-0">
          <Table>
            <TableHeader className="bg-slate-50/50">
              <TableRow className="hover:bg-transparent">
                <TableHead className="w-[120px]">Invoice No.</TableHead>
                <TableHead>Student</TableHead>
                <TableHead>Due Date</TableHead>
                <TableHead className="text-right">Total Amount</TableHead>
                <TableHead className="text-right">Balance Due</TableHead>
                <TableHead className="text-center">Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.map((inv) => (
                <TableRow key={inv.id} className="hover:bg-slate-50/50 transition-colors">
                  <TableCell className="font-medium text-slate-700">{inv.invoice_number}</TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="font-medium text-slate-800">{inv.student.first_name} {inv.student.last_name}</span>
                      <span className="text-xs text-slate-500">{inv.student.student_number}</span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center text-slate-600">
                      <Clock className="mr-1.5 size-3 text-slate-400" />
                      {inv.due_date ? formatDate(inv.due_date) : "—"}
                    </div>
                  </TableCell>
                  <TableCell className="text-right font-medium text-slate-700">{formatCurrencyINR(inv.total_amount)}</TableCell>
                  <TableCell className="text-right font-bold text-slate-900">{formatCurrencyINR(inv.due_amount)}</TableCell>
                  <TableCell className="text-center">
                    <Badge variant={INVOICE_VARIANT[inv.status]} className="capitalize">
                      {inv.status.replace("_", " ")}
                    </Badge>
                  </TableCell>
                  <TableCell className="text-right">
                    {inv.status !== "paid" && inv.status !== "cancelled" ? (
                      <RecordPaymentDialog invoiceId={inv.id} studentId={inv.student_id} dueAmount={inv.due_amount} />
                    ) : (
                      <span className="text-xs font-medium text-emerald-600 flex items-center justify-end">
                        <CheckCircle2 className="size-3.5 mr-1" /> Settled
                      </span>
                    )}
                  </TableCell>
                </TableRow>
              ))}
              {invoices.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={7} className="h-32 text-center text-sm text-slate-500">
                    <div className="flex flex-col items-center justify-center">
                      <IndianRupee className="size-8 text-slate-300 mb-2" />
                      No invoices found for this filter.
                    </div>
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
