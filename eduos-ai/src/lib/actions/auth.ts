"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { safeRedirectPath } from "@/lib/security/safe-redirect";
import { clearFailures, isLockedOut, recordFailure } from "@/lib/security/throttle";
import { normalizePhone } from "@/lib/security/credentials";

const GENERIC_LOGIN_ERROR = "Invalid login credentials";
const LOCKED_ERROR = "Too many failed attempts. Please wait 15 minutes and try again.";

export async function signIn(formData: FormData) {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  const redirectTo = safeRedirectPath(formData.get("redirectTo"));

  if (await isLockedOut(email)) {
    redirect(`/login?error=${encodeURIComponent(LOCKED_ERROR)}`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });

  if (error) {
    await recordFailure(email);
    redirect(`/login?error=${encodeURIComponent(GENERIC_LOGIN_ERROR)}`);
  }

  await clearFailures(email);
  revalidatePath("/", "layout");
  redirect(redirectTo);
}

/**
 * Parent sign-in with registered phone number + password.
 * Parent accounts are per institution, so the same phone may map to more
 * than one account; each candidate is tried in turn.
 */
export async function signInParent(formData: FormData) {
  const phone = normalizePhone(String(formData.get("phone") || ""));
  const password = String(formData.get("password") || "");
  const redirectTo = safeRedirectPath(formData.get("redirectTo"));
  const throttleKey = `parent:${phone}`;
  const fail = (msg: string) => redirect(`/login?tab=parent&error=${encodeURIComponent(`Phone login: ${msg}`)}`);

  if (phone.length < 7 || !password) fail(GENERIC_LOGIN_ERROR);
  if (await isLockedOut(throttleKey)) fail(LOCKED_ERROR);

  const admin = createAdminClient();
  const { data: parentRows } = await admin
    .from("parents")
    .select("user_id")
    .like("phone", `%${phone}`)
    .not("user_id", "is", null)
    .limit(5);

  const userIds = Array.from(new Set((parentRows || []).map((p) => p.user_id as string)));
  const { data: users } = userIds.length
    ? await admin.from("app_users").select("email").in("id", userIds).eq("status", "active")
    : { data: [] as { email: string }[] };

  const supabase = await createClient();
  for (const u of users || []) {
    const { error } = await supabase.auth.signInWithPassword({ email: u.email, password });
    if (!error) {
      await clearFailures(throttleKey);
      revalidatePath("/", "layout");
      redirect(redirectTo);
    }
  }

  await recordFailure(throttleKey);
  fail(GENERIC_LOGIN_ERROR);
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  revalidatePath("/", "layout");
  redirect("/login");
}

/** First-login (and reset-link) password change. */
export async function changePassword(formData: FormData) {
  const password = String(formData.get("password") || "");
  const confirm = String(formData.get("confirm") || "");

  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    redirect(`/change-password?error=${encodeURIComponent("Use at least 8 characters with letters and numbers.")}`);
  }
  if (password !== confirm) {
    redirect(`/change-password?error=${encodeURIComponent("The two passwords do not match.")}`);
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password, data: { must_change_password: false } });
  if (error) {
    redirect(`/change-password?error=${encodeURIComponent(error.message)}`);
  }
  // Refresh so the new JWT no longer carries must_change_password.
  await supabase.auth.refreshSession();
  revalidatePath("/", "layout");
  redirect("/dashboard");
}
