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
    const totalAmount = Number(String(formData.get("total_amount") || "0"));
    const dueDate = String(formData.get("due_date") || "");

    if (!/^[0-9a-f-]{36}$/i.test(studentId) || !dueDate) {
      return { error: "Student, amount, and due date are required." };
    }
    if (!Number.isFinite(totalAmount) || totalAmount <= 0 || totalAmount > 10_000_000) {
      return { error: "Enter an amount greater than zero." };
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate)) return { error: "Invalid due date." };

    const supabase = await createClient();

    // The student must belong to this institution (also enforced by a DB trigger).
    const { data: student } = await supabase
      .from("students")
      .select("id")
      .eq("id", studentId)
      .eq("institution_id", institutionId)
      .maybeSingle();
    if (!student) return { error: "Student not found." };

    // Sequential, collision-free number per institution and year.
    const { data: invoiceNumber, error: numberError } = await supabase.rpc("next_document_number", {
      p_doc_type: "invoice",
      p_prefix: "INV",
    });
    if (numberError || !invoiceNumber) return { error: "Could not allocate an invoice number." };

    const { error } = await supabase.from("invoices").insert({
      institution_id: institutionId,
      student_id: studentId,
      invoice_number: invoiceNumber,
      total_amount: Math.round(totalAmount * 100) / 100,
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

