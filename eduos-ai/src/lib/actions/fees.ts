"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole, getCurrentContext } from "@/lib/auth-helpers";
import { recordPaymentSchema } from "@/lib/validations/fees";

const FINANCE_ROLES = ["super_admin", "institution_owner", "principal", "admin", "accountant"];

export async function recordPayment(formData: FormData) {
  try {
    const { user, institutionId } = await getCurrentContext();
    await requireRole(FINANCE_ROLES);

    const parsed = recordPaymentSchema.parse({
      invoiceId: formData.get("invoiceId"),
      studentId: formData.get("studentId"),
      amount: formData.get("amount"),
      paymentMethod: formData.get("paymentMethod"),
    });

    const supabase = await createClient();

    // Verify invoice belongs to institution and student
    const { data: invoice } = await supabase
      .from("invoices")
      .select("id")
      .eq("id", parsed.invoiceId)
      .eq("student_id", parsed.studentId)
      .eq("institution_id", institutionId)
      .single();
    
    if (!invoice) return { error: "Invoice not found or unauthorized" };

    const { error } = await supabase.from("payments").insert({
      institution_id: institutionId,
      invoice_id: parsed.invoiceId,
      student_id: parsed.studentId,
      amount: parsed.amount,
      payment_method: parsed.paymentMethod,
      received_by: user.id,
    });

    if (error) return { error: error.message };

    revalidatePath("/dashboard/fees");
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

export async function createInvoice(formData: FormData) {
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(FINANCE_ROLES);

    const studentId = String(formData.get("student_id") || "");
    const description = String(formData.get("description") || "Fee Invoice");
    const totalAmount = parseFloat(String(formData.get("total_amount") || "0"));
    const dueDate = String(formData.get("due_date") || "");

    if (!studentId || !totalAmount || !dueDate) {
      return { error: "Student, amount, and due date are required." };
    }

    const supabase = await createClient();
    const invoiceNumber = `INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const { error } = await supabase.from("invoices").insert({
      institution_id: institutionId,
      student_id: studentId,
      invoice_number: invoiceNumber,
      total_amount: totalAmount,
      paid_amount: 0,
      due_date: dueDate,
      status: "unpaid",
    });

    if (error) return { error: error.message };

    revalidatePath("/dashboard/fees");
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

