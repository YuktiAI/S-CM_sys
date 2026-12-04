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
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  const { data: appUser } = await supabase
    .from("app_users")
    .select("*, institution:institutions(*)")
    .eq("id", user.id)
    .single();

  if (!appUser) return null;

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
