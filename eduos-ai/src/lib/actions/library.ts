"use server";

import { revalidatePath } from "next/cache";
import { sessionWithRole, ROLE_GROUPS } from "@/lib/auth-helpers";
import { createClient } from "@/lib/supabase/server";
import { getSession } from "@/lib/data/session";
import { requireRole, getCurrentContext } from "@/lib/auth-helpers";

export async function issueBook(formData: FormData) {
  const session = await sessionWithRole(ROLE_GROUPS.library);
  if (!session) return { error: "You do not have permission for this action." };

  const bookId = String(formData.get("bookId"));
  const studentId = String(formData.get("studentId"));
  const dueDate = String(formData.get("dueDate"));

  const supabase = await createClient();

  const { data: availableCopy } = await supabase
    .from("book_copies")
    .select("id")
    .eq("institution_id", session.institution.id)
    .eq("book_id", bookId)
    .eq("status", "available")
    .limit(1)
    .maybeSingle();

  if (!availableCopy) return { error: "No available copies of this book" };

  const { error } = await supabase.from("book_issues").insert({
    institution_id: session.institution.id,
    copy_id: (availableCopy as unknown as { id: string }).id,
    student_id: studentId,
    due_date: dueDate,
  });

  if (error) return { error: error.message };

  revalidatePath("/dashboard/library");
  return { success: true };
}

export async function returnBook(issueId: string) {
  const session = await sessionWithRole(ROLE_GROUPS.library);
  if (!session) return { error: "You do not have permission for this action." };

  const supabase = await createClient();
  const { error } = await supabase
    .from("book_issues")
    .update({ return_date: new Date().toISOString().slice(0, 10) })
    .eq("id", issueId)
    .eq("institution_id", session.institution.id);

  if (error) return { error: error.message };

  revalidatePath("/dashboard/library");
  return { success: true };
}

export async function addBook(formData: FormData) {
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(["super_admin", "institution_owner", "principal", "admin", "librarian"]);

    const title = String(formData.get("title") || "").trim();
    const author = String(formData.get("author") || "").trim();
    const isbn = String(formData.get("isbn") || "").trim() || null;
    const copies = parseInt(String(formData.get("copies") || "1"), 10);
    const category = String(formData.get("category") || "").trim() || null;
    const publisher = String(formData.get("publisher") || "").trim() || null;

    if (!title || !author) return { error: "Title and author are required." };

    const supabase = await createClient();

    const { data: book, error: bookError } = await supabase
      .from("books")
      .insert({ institution_id: institutionId, title, author, isbn, category, publisher, total_copies: copies, available_copies: copies })
      .select("id")
      .single();

    if (bookError) return { error: bookError.message };

    // Insert book copies
    const copyRows = Array.from({ length: copies }, (_, i) => ({
      institution_id: institutionId,
      book_id: book.id,
      copy_number: i + 1,
      status: "available",
    }));

    await supabase.from("book_copies").insert(copyRows);

    revalidatePath("/dashboard/library");
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}
