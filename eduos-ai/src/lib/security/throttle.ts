import { createAdminClient } from "@/lib/supabase/admin";

const MAX_FAILURES = 5;
const LOCK_MINUTES = 15;

/**
 * Simple per-identifier lockout for sign-in and signup, stored in the
 * service-role-only `auth_attempts` table (migration 0022).
 * Fails open (allows the attempt) if the table is not there yet, so a
 * missing migration never locks everyone out.
 */
export async function isLockedOut(identifier: string): Promise<boolean> {
  try {
    const admin = createAdminClient();
    const { data } = await admin
      .from("auth_attempts")
      .select("locked_until")
      .eq("identifier", identifier.toLowerCase())
      .maybeSingle();
    return Boolean(data?.locked_until && new Date(data.locked_until) > new Date());
  } catch {
    return false;
  }
}

export async function recordFailure(identifier: string): Promise<void> {
  try {
    const admin = createAdminClient();
    const id = identifier.toLowerCase();
    const { data } = await admin.from("auth_attempts").select("failures, locked_until").eq("identifier", id).maybeSingle();
    const expired = data?.locked_until && new Date(data.locked_until) <= new Date();
    const failures = (expired ? 0 : data?.failures || 0) + 1;
    await admin.from("auth_attempts").upsert({
      identifier: id,
      failures,
      locked_until: failures >= MAX_FAILURES ? new Date(Date.now() + LOCK_MINUTES * 60_000).toISOString() : null,
      updated_at: new Date().toISOString(),
    });
  } catch {
    // best effort
  }
}

export async function clearFailures(identifier: string): Promise<void> {
  try {
    const admin = createAdminClient();
    await admin.from("auth_attempts").delete().eq("identifier", identifier.toLowerCase());
  } catch {
    // best effort
  }
}
