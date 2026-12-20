"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import type { LeaveRequest } from "@/types/database";
import { issueAccount, rollbackAccounts, setAccountBanned } from "@/lib/security/accounts";
import { requireRole, getCurrentContext, canManageRole } from "@/lib/auth-helpers";

const HR_ROLES = ["super_admin", "institution_owner", "principal", "admin"];
const LEAVE_APPROVER_ROLES = ["super_admin", "institution_owner", "principal", "admin", "hod"];
const STAFF_ASSIGNABLE_ROLES = [
  "principal", "admin", "hod", "teacher", "accountant", "admission_officer",
  "transport_manager", "hostel_warden", "librarian",
];

export async function updateLeaveStatus(leaveRequestId: string, status: LeaveRequest["status"]) {
  try {
    const session = await requireRole(LEAVE_APPROVER_ROLES);
    if (!["approved", "rejected"].includes(status)) return { error: "Invalid status." };

    const supabase = await createClient();
    const { data: request } = await supabase
      .from("leave_requests")
      .select("id, employee:employees(user_id)")
      .eq("id", leaveRequestId)
      .eq("institution_id", session.institution.id)
      .maybeSingle();
    if (!request) return { error: "Leave request not found." };

    const employee = (request as unknown as { employee: { user_id: string } | null }).employee;
    if (employee?.user_id === session.appUser.id) {
      return { error: "You cannot approve or reject your own leave request." };
    }

    const { error } = await supabase
      .from("leave_requests")
      .update({ status, approved_by: session.appUser.id })
      .eq("id", leaveRequestId)
      .eq("institution_id", session.institution.id);

    if (error) return { error: error.message };

    revalidatePath("/dashboard/hr");
    return { success: true };
  } catch (error: unknown) {
    return { error: error instanceof Error ? error.message : "Failed to update leave." };
  }
}

export async function createEmployee(formData: FormData): Promise<{
  success?: boolean;
  credentials?: { label: string; login: string; password: string }[];
  error?: string;
}> {
  const created: string[] = [];
  try {
    const { user, institutionId } = await getCurrentContext();
    await requireRole(HR_ROLES);

    const firstName = String(formData.get("first_name") || "").trim();
    const lastName = String(formData.get("last_name") || "").trim();
    const email = String(formData.get("email") || "").trim().toLowerCase();
    const phone = String(formData.get("phone") || "").trim() || null;
    const role = String(formData.get("role") || "teacher");
    const employeeNumber = String(formData.get("employee_number") || "").trim();
    const designation = String(formData.get("designation") || "").trim() || null;
    const joiningDate = String(formData.get("joining_date") || new Date().toISOString().split("T")[0]);

    if (!firstName) return { error: "First name is required." };
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "A valid email is required." };
    if (!employeeNumber) return { error: "Employee number is required." };
    if (!STAFF_ASSIGNABLE_ROLES.includes(role) || !canManageRole(user.role, role)) {
      return { error: "You cannot assign this role." };
    }

    const fullName = `${firstName} ${lastName}`.trim();
    const account = await issueAccount({ email, fullName, institutionId, role, phone });
    created.push(account.userId);

    const supabase = await createClient();
    const { error: employeeError } = await supabase.from("employees").insert({
      institution_id: institutionId,
      user_id: account.userId,
      employee_number: employeeNumber,
      designation,
      joining_date: joiningDate,
      status: "active",
    });
    if (employeeError) throw employeeError;

    revalidatePath("/dashboard/hr");
    return {
      success: true,
      credentials: [{ label: fullName, login: email, password: account.temporaryPassword }],
    };
  } catch (error: unknown) {
    await rollbackAccounts(created);
    const message = error instanceof Error ? error.message : (error as { message?: string })?.message;
    return { error: message || "Failed to create employee" };
  }
}

export async function importEmployees(
  employeesData: {
    first_name: string;
    last_name?: string;
    email: string;
    phone?: string;
    employee_number: string;
    designation: string;
    department_id?: string;
  }[]
) {
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(HR_ROLES);

    if (!Array.isArray(employeesData) || employeesData.length === 0) return { error: "No data provided" };
    if (employeesData.length > 500) return { error: "Please import at most 500 staff at a time." };

    const supabase = await createClient();
    let imported = 0;
    const errors: string[] = [];
    const credentials: { label: string; login: string; password: string }[] = [];

    for (const data of employeesData) {
      const email = String(data.email || "").trim().toLowerCase();
      const created: string[] = [];
      try {
        if (!data.first_name || !email || !data.employee_number) throw new Error("first_name, email and employee_number are required");
        const fullName = `${data.first_name} ${data.last_name || ""}`.trim();
        // Imported staff get the teacher role; change it later in Settings > Users.
        const account = await issueAccount({ email, fullName, institutionId, role: "teacher", phone: data.phone || null });
        created.push(account.userId);

        const { error: employeeError } = await supabase.from("employees").insert({
          institution_id: institutionId,
          user_id: account.userId,
          employee_number: data.employee_number,
          designation: data.designation || null,
          department_id: data.department_id || null,
          joining_date: new Date().toISOString().split("T")[0],
          status: "active",
        });
        if (employeeError) throw employeeError;

        credentials.push({ label: fullName, login: email, password: account.temporaryPassword });
        imported++;
      } catch (err: unknown) {
        await rollbackAccounts(created);
        const message = err instanceof Error ? err.message : (err as { message?: string })?.message;
        errors.push(`Failed to import ${email || "row"}: ${message}`);
      }
    }

    revalidatePath("/dashboard/hr");
    return { success: true, imported, errors, credentials };
  } catch (error: unknown) {
    return { error: error instanceof Error ? error.message : "Bulk import failed" };
  }
}

export async function updateEmployee(employeeId: string, formData: FormData) {
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(["super_admin", "institution_owner", "principal", "admin", "principal"]);

    const updates: Record<string, any> = {};
    if (formData.get("designation") !== null) updates.designation = String(formData.get("designation")).trim() || null;
    const departmentId = String(formData.get("department_id") || "").trim();
    if (/^[0-9a-f-]{36}$/i.test(departmentId)) updates.department_id = departmentId;
    const salary = parseFloat(String(formData.get("salary") || ""));
    if (formData.get("joining_date")) updates.joining_date = String(formData.get("joining_date"));

    const supabase = await createClient();
    const { error } = await supabase
      .from("employees")
      .update(updates)
      .eq("id", employeeId)
      .eq("institution_id", institutionId);

    if (error) return { error: error.message };

    // Salary lives in salary_structures (employees has no salary column).
    if (Number.isFinite(salary) && salary > 0) {
      const { error: salaryError } = await supabase.from("salary_structures").insert({
        institution_id: institutionId,
        employee_id: employeeId,
        basic_salary: salary,
        effective_from: new Date().toISOString().slice(0, 10),
      });
      if (salaryError) return { error: salaryError.message };
    }

    revalidatePath("/dashboard/hr");
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

export async function deactivateEmployee(employeeId: string, newStatus: "active" | "inactive") {
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(["super_admin", "institution_owner", "principal", "admin", "principal"]);

    const supabase = await createClient();
    const { data: employee, error } = await supabase
      .from("employees")
      .update({ status: newStatus })
      .eq("id", employeeId)
      .eq("institution_id", institutionId)
      .select("user_id")
      .maybeSingle();

    if (error) return { error: error.message };
    if (!employee) return { error: "Employee not found." };

    // Deactivated staff must lose access to the app, not just the HR list.
    await supabase.from("app_users").update({ status: newStatus }).eq("id", employee.user_id).eq("institution_id", institutionId);
    await setAccountBanned(employee.user_id as string, newStatus === "inactive");

    revalidatePath("/dashboard/hr");
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}

/**
 * Monthly payroll (single implementation; the duplicate in tasks-payroll.ts
 * was removed). Uses each employee's latest salary structure, skips and
 * reports employees without one, and never overwrites a month already
 * marked as paid.
 */
export async function processPayroll(monthStr: string) {
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(HR_ROLES);

    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(monthStr)) return { error: "Month must be in YYYY-MM format." };

    const supabase = await createClient();
    const { data: employees, error: fetchError } = await supabase
      .from("employees")
      .select("id, employee_number, salary_structures(basic_salary, allowances, deductions, effective_from)")
      .eq("institution_id", institutionId)
      .eq("status", "active");

    if (fetchError) throw fetchError;
    if (!employees || employees.length === 0) return { error: "No active employees found" };

    const { data: paidRows } = await supabase
      .from("payrolls")
      .select("employee_id")
      .eq("institution_id", institutionId)
      .eq("month", monthStr)
      .eq("status", "paid");
    const alreadyPaid = new Set((paidRows || []).map((r) => r.employee_id as string));

    const monthEnd = `${monthStr}-28`;
    const rows: Record<string, unknown>[] = [];
    const missing: string[] = [];

    for (const emp of employees as unknown as {
      id: string;
      employee_number: string;
      salary_structures: { basic_salary: number; allowances: number; deductions: number; effective_from: string }[];
    }[]) {
      if (alreadyPaid.has(emp.id)) continue;
      const current = (emp.salary_structures || [])
        .filter((s) => !s.effective_from || s.effective_from <= monthEnd)
        .sort((x, y) => (y.effective_from || "").localeCompare(x.effective_from || ""))[0];
      if (!current) {
        missing.push(emp.employee_number);
        continue;
      }
      rows.push({
        institution_id: institutionId,
        employee_id: emp.id,
        month: monthStr,
        gross_salary: Number(current.basic_salary) + Number(current.allowances),
        deductions: Number(current.deductions),
        status: "processed",
        processed_at: new Date().toISOString(),
      });
    }

    if (rows.length) {
      const { error: insertError } = await supabase.from("payrolls").upsert(rows, { onConflict: "employee_id,month" });
      if (insertError) throw insertError;
    }

    revalidatePath("/dashboard/hr");
    revalidatePath("/dashboard/hr/payroll");
    if (!rows.length) {
      return { error: missing.length ? `No salary structure set for: ${missing.join(", ")}` : "Payroll for this month is already paid." };
    }
    return {
      success: true,
      count: rows.length,
      skipped: missing,
      warning: missing.length ? `Skipped ${missing.length} employee(s) with no salary structure: ${missing.join(", ")}` : undefined,
    };
  } catch (error: unknown) {
    return { error: error instanceof Error ? error.message : "Payroll processing failed." };
  }
}
