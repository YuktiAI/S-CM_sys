import { createAdminClient } from "@/lib/supabase/admin";
import { generateTemporaryPassword, newAccountMetadata } from "@/lib/security/credentials";

export interface IssuedAccount {
  userId: string;
  email: string;
  temporaryPassword: string;
}

/**
 * Creates a Supabase Auth user with a random one-time password plus its
 * app_users profile. The password is returned once so staff can hand it
 * over; the user must change it at first sign-in.
 *
 * Uses the service-role client because auth-admin calls and app_users
 * inserts have no RLS path. Callers must already have checked the role.
 */
export async function issueAccount(opts: {
  email: string;
  fullName: string;
  institutionId: string;
  role: string;
  phone?: string | null;
  campusId?: string | null;
}): Promise<IssuedAccount> {
  const admin = createAdminClient();
  const temporaryPassword = generateTemporaryPassword();

  const { data, error } = await admin.auth.admin.createUser({
    email: opts.email,
    password: temporaryPassword,
    email_confirm: true,
    user_metadata: newAccountMetadata(opts.fullName),
  });
  if (error || !data.user) throw error || new Error("Failed to create login");

  const { error: profileError } = await admin.from("app_users").insert({
    id: data.user.id,
    institution_id: opts.institutionId,
    campus_id: opts.campusId ?? null,
    full_name: opts.fullName,
    email: opts.email,
    phone: opts.phone ?? null,
    role: opts.role,
    status: "active",
  });
  if (profileError) {
    await admin.auth.admin.deleteUser(data.user.id).catch(() => null);
    throw profileError;
  }

  return { userId: data.user.id, email: opts.email, temporaryPassword };
}

/** Issues a fresh one-time password for an existing account. */
export async function resetAccountPassword(userId: string): Promise<string> {
  const admin = createAdminClient();
  const temporaryPassword = generateTemporaryPassword();
  const { data: existing } = await admin.auth.admin.getUserById(userId);
  const { error } = await admin.auth.admin.updateUserById(userId, {
    password: temporaryPassword,
    user_metadata: { ...(existing?.user?.user_metadata || {}), must_change_password: true },
  });
  if (error) throw error;
  return temporaryPassword;
}

/** Removes auth users created during a flow that later failed. */
export async function rollbackAccounts(userIds: string[]): Promise<void> {
  if (!userIds.length) return;
  const admin = createAdminClient();
  await Promise.all(userIds.map((id) => admin.auth.admin.deleteUser(id).catch(() => null)));
}

/** Blocks or restores sign-in for a user (used when deactivating staff). */
export async function setAccountBanned(userId: string, banned: boolean): Promise<void> {
  const admin = createAdminClient();
  await admin.auth.admin.updateUserById(userId, { ban_duration: banned ? "876000h" : "none" });
}
