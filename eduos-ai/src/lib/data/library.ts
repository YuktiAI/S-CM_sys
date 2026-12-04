import { createClient } from "@/lib/supabase/server";
import type { Book, BookCopy, BookIssue, Student } from "@/types/database";

export interface BookWithCopies extends Book {
  copies: BookCopy[];
  available_count: number;
}

export async function getBooks(institutionId: string, search?: string): Promise<BookWithCopies[]> {
  const supabase = await createClient();
  let query = supabase
    .from("books")
    .select("*, copies:book_copies(*)")
    .eq("institution_id", institutionId)
    .order("title");

  if (search) {
    query = query.or(`title.ilike.%${search}%,author.ilike.%${search}%`);
  }

  const { data } = await query;
  return ((data as unknown as (Book & { copies: BookCopy[] })[]) || []).map((b) => ({
    ...b,
    available_count: b.copies.filter((c) => c.status === "available").length,
  }));
}

export interface IssueRow extends BookIssue {
  student: Student | null;
  copy: BookCopy & { book: Book };
}

export async function getActiveIssues(institutionId: string): Promise<IssueRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("book_issues")
    .select("*, student:students(*), copy:book_copies(*, book:books(*))")
    .eq("institution_id", institutionId)
    .is("return_date", null)
    .order("due_date");

  return (data as unknown as IssueRow[]) || [];
}
