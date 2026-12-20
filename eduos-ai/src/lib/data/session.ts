import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { AppUser, Institution } from "@/types/database";

export interface Session {
  authUserId: string;
  appUser: AppUser;
  institution: Institution;
}

/**
 * Loads the signed-in user's domain profile + institution.
 * Wrapped in React cache() so layout + page calls in the same render
 * share one network round-trip instead of making duplicate requests.
 */
export const getSession = cache(async (): Promise<Session | null> => {
  const supabase = await createClient();
  // getClaims() verifies the JWT locally when the project uses asymmetric
  // signing keys, avoiding a second network round trip to Supabase Auth on
  // every render (middleware has already refreshed the session).
  const { data: claimsData } = await supabase.auth.getClaims();
  const userId = claimsData?.claims?.sub;
  if (!userId) return null;
  const user = { id: userId };

  const { data: appUser } = await supabase
    .from("app_users")
    .select("*, institution:institutions(*)")
    .eq("id", user.id)
    .maybeSingle();

  if (!appUser) return null;
  // Deactivated accounts lose access immediately.
  if ((appUser as { status?: string }).status !== "active") return null;

  const { institution, ...appUserRow } = appUser as any;
  if (!institution) return null;

  return {
    authUserId: user.id,
    appUser: appUserRow as AppUser,
    institution: institution as Institution,
  };
});

export const STAFF_ROLES = new Set([
  "super_admin",
  "institution_owner",
  "principal",
  "admin",
  "hod",
  "teacher",
  "accountant",
  "admission_officer",
  "transport_manager",
  "hostel_warden",
  "librarian",
]);
