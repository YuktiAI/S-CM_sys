import { createClient } from "@/lib/supabase/server";
import type { Invoice, Student } from "@/types/database";

export interface InvoiceRow extends Invoice {
  student: Student;
}

export async function getInvoices(institutionId: string, status?: string): Promise<InvoiceRow[]> {
  const supabase = await createClient();
  let query = supabase
    .from("invoices")
    .select("*, student:students(*)")
    .eq("institution_id", institutionId)
    .order("due_date", { ascending: true })
    .limit(500);

  if (status && status !== "all") {
    query = query.eq("status", status);
  }

  const { data } = await query;
  return (data as unknown as InvoiceRow[]) || [];
}
