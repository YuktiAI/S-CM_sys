import { createClient } from "@/lib/supabase/server";

export async function getParentProfile(userId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("parents")
    .select("*")
    .eq("user_id", userId)
    .single();
  return data;
}

export async function getMyChildren(parentId: string) {
  const supabase = await createClient();
  
  const { data } = await supabase
    .from("student_parents")
    .select(`
      id,
      relationship,
      is_primary,
      student:students (
        id,
        first_name,
        last_name,
        student_number,
        photo_url,
        attendance_pct,
        enrollment:student_enrollments (
          class:classes (name),
          section:sections (name),
          roll_number
        ),
        invoices:invoices (
          id,
          amount,
          status,
          due_date
        )
      )
    `)
    .eq("parent_id", parentId);
    
  return data || [];
}
