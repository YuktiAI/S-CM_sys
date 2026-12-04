"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/data/session";

export async function createTask(formData: FormData) {
  const session = await getSession();
  if (!session) return { error: "Not authenticated" };

  const supabase = await createClient();
  const { error } = await supabase.from("tasks").insert({
    institution_id: session.institution.id,
    created_by: session.authUserId,
    title: formData.get("title") as string,
    description: (formData.get("description") as string) || null,
    task_type: (formData.get("task_type") as string) || "general",
    priority: (formData.get("priority") as string) || "medium",
    assigned_to: (formData.get("assigned_to") as string) || null,
    student_id: (formData.get("student_id") as string) || null,
    due_date: (formData.get("due_date") as string) || null,
  });

  if (error) return { error: error.message };
  revalidatePath("/dashboard/tasks");
  return { success: true };
}

export async function updateTaskStatus(id: string, status: string) {
  const session = await getSession();
  if (!session) return { error: "Not authenticated" };

  const supabase = await createClient();
  const update: Record<string, unknown> = { status, updated_at: new Date().toISOString() };
  if (status === "completed") update.completed_at = new Date().toISOString();

  const { error } = await supabase
    .from("tasks")
    .update(update)
    .eq("id", id)
    .eq("institution_id", session.institution.id);

  if (error) return { error: error.message };
  revalidatePath("/dashboard/tasks");
  return { success: true };
}

export async function deleteTask(id: string) {
  const session = await getSession();
  if (!session) return { error: "Not authenticated" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("tasks")
    .delete()
    .eq("id", id)
    .eq("institution_id", session.institution.id);

  if (error) return { error: error.message };
  revalidatePath("/dashboard/tasks");
  return { success: true };
}

export async function processPayroll(month: string) {
  const session = await getSession();
  if (!session) return { error: "Not authenticated" };

  const supabase = await createClient();

  // Get all active employees with their salary structures
  const { data: employees } = await supabase
    .from("employees")
    .select("id, salary_structures(*)")
    .eq("institution_id", session.institution.id)
    .eq("status", "active");

  if (!employees?.length) return { error: "No active employees found" };

  const rows = employees
    .map((emp) => {
      const structs = (emp as unknown as { salary_structures: { basic_salary: number; allowances: number; deductions: number }[] }).salary_structures;
      if (!structs?.length) return null;
      // Use the most recent salary structure
      const latest = structs[structs.length - 1];
      return {
        institution_id: session.institution.id,
        employee_id: emp.id,
        month,
        gross_salary: latest.basic_salary + latest.allowances,
        deductions: latest.deductions,
        status: "processed",
        processed_at: new Date().toISOString(),
      };
    })
    .filter(Boolean);

  if (!rows.length) return { error: "No salary structures found for active employees" };

  const { error } = await supabase
    .from("payrolls")
    .upsert(rows as object[], { onConflict: "employee_id,month" });

  if (error) return { error: error.message };
  revalidatePath("/dashboard/hr/payroll");
  return { success: true, count: rows.length };
}

export async function assignStudentToRoute(formData: FormData) {
  const session = await getSession();
  if (!session) return { error: "Not authenticated" };

  const supabase = await createClient();
  const { error } = await supabase.from("student_transport").upsert(
    {
      institution_id: session.institution.id,
      student_id: formData.get("student_id") as string,
      route_id: formData.get("route_id") as string,
      stop_id: (formData.get("stop_id") as string) || null,
    },
    { onConflict: "student_id" }
  );

  if (error) return { error: error.message };
  revalidatePath("/dashboard/transport");
  return { success: true };
}

export async function allocateBed(formData: FormData) {
  const session = await getSession();
  if (!session) return { error: "Not authenticated" };

  const studentId = formData.get("student_id") as string;
  const roomId = formData.get("room_id") as string;
  const bedLabel = ((formData.get("bed_label") as string) || "A").trim();
  const allocatedFrom = (formData.get("check_in_date") as string) || new Date().toISOString().slice(0, 10);

  if (!studentId || !roomId) {
    return { error: "Student and room are required." };
  }

  const supabase = await createClient();

  // Prefer atomic DB-locked RPC (migration 0021) to prevent concurrent last-bed race conditions
  const { error: rpcError } = await supabase.rpc("allocate_hostel_bed_atomic", {
    p_institution_id: session.institution.id,
    p_student_id: studentId,
    p_room_id: roomId,
    p_bed_label: bedLabel,
    p_allocated_from: allocatedFrom,
  });

  if (!rpcError) {
    revalidatePath("/dashboard/hostel");
    return { success: true };
  }

  // Surface domain validation errors from the atomic RPC immediately
  if (!rpcError.message.includes("allocate_hostel_bed_atomic")) {
    return { error: rpcError.message };
  }

  // Fallback if migration 0021 has not been applied yet
  const [{ data: room }, { count: activeInRoom }, { data: existingStudentAlloc }] = await Promise.all([
    supabase
      .from("hostel_rooms")
      .select("capacity")
      .eq("id", roomId)
      .eq("institution_id", session.institution.id)
      .single(),
    supabase
      .from("hostel_bed_allocations")
      .select("*", { count: "exact", head: true })
      .eq("room_id", roomId)
      .eq("institution_id", session.institution.id)
      .eq("status", "active"),
    supabase
      .from("hostel_bed_allocations")
      .select("id")
      .eq("student_id", studentId)
      .eq("institution_id", session.institution.id)
      .eq("status", "active")
      .maybeSingle(),
  ]);

  if (!room) return { error: "Selected room not found." };
  if (existingStudentAlloc) return { error: "Student already has an active bed allocation." };
  if ((activeInRoom || 0) >= room.capacity) return { error: "Selected room is already at full capacity." };

  const { error } = await supabase.from("hostel_bed_allocations").insert({
    institution_id: session.institution.id,
    student_id: studentId,
    room_id: roomId,
    bed_label: bedLabel,
    allocated_from: allocatedFrom,
    status: "active",
  });

  if (error) return { error: error.message };
  revalidatePath("/dashboard/hostel");
  return { success: true };
}

export async function vacateBed(allocationId: string) {
  const session = await getSession();
  if (!session) return { error: "Not authenticated" };

  const supabase = await createClient();
  const { error } = await supabase
    .from("hostel_bed_allocations")
    .update({
      status: "vacated",
      allocated_to: new Date().toISOString().slice(0, 10),
    })
    .eq("id", allocationId)
    .eq("institution_id", session.institution.id);

  if (error) return { error: error.message };
  revalidatePath("/dashboard/hostel");
  return { success: true };
}

export async function createHostel(formData: FormData) {
  const session = await getSession();
  if (!session) return { error: "Not authenticated" };

  const name = String(formData.get("name") || "").trim();
  const genderType = String(formData.get("gender_type") || "mixed");
  if (!name) return { error: "Hostel name is required." };

  const supabase = await createClient();
  const { error } = await supabase.from("hostels").insert({
    institution_id: session.institution.id,
    name,
    gender_type: genderType,
  });

  if (error) return { error: error.message };
  revalidatePath("/dashboard/hostel");
  return { success: true };
}

export async function createHostelRoom(formData: FormData) {
  const session = await getSession();
  if (!session) return { error: "Not authenticated" };

  const hostelId = String(formData.get("hostel_id") || "");
  const roomNumber = String(formData.get("room_number") || "").trim();
  const capacity = Number(formData.get("capacity") || 2);
  if (!hostelId || !roomNumber) return { error: "Hostel and room number are required." };

  const supabase = await createClient();
  const { error } = await supabase.from("hostel_rooms").insert({
    institution_id: session.institution.id,
    hostel_id: hostelId,
    room_number: roomNumber,
    capacity: capacity > 0 ? capacity : 2,
  });

  if (error) return { error: error.message };
  revalidatePath("/dashboard/hostel");
  return { success: true };
}

export async function createRoute(formData: FormData) {
  const session = await getSession();
  if (!session) return { error: "Not authenticated" };

  const name = String(formData.get("name") || "").trim();
  const code = String(formData.get("code") || "").trim();
  if (!name || !code) return { error: "Route name and code are required." };

  const supabase = await createClient();
  const { error } = await supabase.from("routes").insert({
    institution_id: session.institution.id,
    name,
    code,
  });

  if (error) return { error: error.message };
  revalidatePath("/dashboard/transport");
  return { success: true };
}

export async function createVehicle(formData: FormData) {
  const session = await getSession();
  if (!session) return { error: "Not authenticated" };

  const registrationNumber = String(formData.get("registration_number") || "").trim();
  const vehicleType = String(formData.get("vehicle_type") || "bus");
  const capacityRaw = formData.get("capacity");
  const capacity = capacityRaw ? Number(capacityRaw) : null;
  if (!registrationNumber) return { error: "Registration number is required." };

  const supabase = await createClient();
  const { error } = await supabase.from("vehicles").insert({
    institution_id: session.institution.id,
    registration_number: registrationNumber,
    vehicle_type: vehicleType,
    capacity,
    status: "active",
  });

  if (error) return { error: error.message };
  revalidatePath("/dashboard/transport");
  return { success: true };
}

export async function createDriver(formData: FormData) {
  const session = await getSession();
  if (!session) return { error: "Not authenticated" };

  const fullName = String(formData.get("full_name") || "").trim();
  const licenseNumber = String(formData.get("license_number") || "").trim() || null;
  const phone = String(formData.get("phone") || "").trim() || null;
  if (!fullName) return { error: "Driver name is required." };

  const supabase = await createClient();
  const { error } = await supabase.from("drivers").insert({
    institution_id: session.institution.id,
    full_name: fullName,
    license_number: licenseNumber,
    phone,
  });

  if (error) return { error: error.message };
  revalidatePath("/dashboard/transport");
  return { success: true };
}
