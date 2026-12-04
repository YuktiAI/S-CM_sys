import { createClient } from "@/lib/supabase/server";
import type { Enquiry } from "@/types/database";

export { ENQUIRY_STAGES } from "@/lib/constants/admissions";

export async function getEnquiries(institutionId: string): Promise<Enquiry[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("enquiries")
    .select("*")
    .eq("institution_id", institutionId)
    .order("created_at", { ascending: false });

  return (data as unknown as Enquiry[]) || [];
}
