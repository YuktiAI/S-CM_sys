import { createClient } from "@/lib/supabase/server";
import type { Announcement } from "@/types/database";

export async function getAnnouncements(institutionId: string): Promise<Announcement[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("announcements")
    .select("*")
    .eq("institution_id", institutionId)
    .order("created_at", { ascending: false });

  return (data as unknown as Announcement[]) || [];
}
