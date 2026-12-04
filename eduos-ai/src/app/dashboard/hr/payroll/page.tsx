import { getSession } from "@/lib/data/session";
import { createClient } from "@/lib/supabase/server";
import { PayrollClient } from "@/components/hr/payroll-client";

async function getPayrollData(institutionId: string, month: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("payrolls")
    .select("*, employee:employees(employee_number, designation, app_user:app_users(full_name, email))")
    .eq("institution_id", institutionId)
    .eq("month", month)
    .order("created_at");
  return (data as unknown as object[]) || [];
}

export default async function PayrollPage({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const session = await getSession();
  if (!session) return null;

  const sp = await searchParams;
  const month = sp.month || new Date().toISOString().slice(0, 7); // "2026-09"

  const payrolls = await getPayrollData(session.institution.id, month);

  return <PayrollClient payrolls={payrolls} currentMonth={month} institutionId={session.institution.id} />;
}
