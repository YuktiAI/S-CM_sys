"use server";

import { z } from "zod";
import { redirect } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { isLockedOut, recordFailure } from "@/lib/security/throttle";

const onboardingSchema = z.object({
  institutionName: z.string().trim().min(2, "Institution name is required"),
  institutionType: z.enum(["school", "college", "university_group"]),
  campusName: z.string().trim().min(2, "Campus name is required"),
  fullName: z.string().trim().min(2, "Your full name is required"),
  email: z.string().trim().email("Valid email is required"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .regex(/[A-Za-z]/, "Password must contain a letter")
    .regex(/\d/, "Password must contain a number"),
});

export async function registerInstitution(formData: FormData) {
  const parsed = onboardingSchema.safeParse({
    institutionName: formData.get("institutionName"),
    institutionType: formData.get("institutionType") || "school",
    campusName: formData.get("campusName") || "Main Campus",
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message || "Invalid input." };
  }

  const { institutionName, institutionType, campusName, fullName, email, password } = parsed.data;

  // Bots fill hidden fields; humans never see this one.
  if (String(formData.get("website_url") || "").trim()) {
    return { error: "Invalid input." };
  }
  // Throttle repeated signups per email to slow down abuse.
  const throttleKey = `signup:${email.toLowerCase()}`;
  if (await isLockedOut(throttleKey)) {
    return { error: "Too many attempts. Please try again later." };
  }
  await recordFailure(throttleKey);

  const admin = createAdminClient();

  // 1. Create Supabase Auth user
  const { data: authData, error: authError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName },
  });

  if (authError || !authData.user) {
    return { error: authError?.message || "Failed to create user account." };
  }

  const userId = authData.user.id;

  // 2. Create Institution
  const { data: institution, error: instError } = await admin
    .from("institutions")
    .insert({
      name: institutionName,
      institution_type: institutionType,
      email,
      subscription_plan: "starter",
      status: "trial",
    })
    .select("id")
    .single();

  if (instError || !institution) {
    await admin.auth.admin.deleteUser(userId);
    return { error: instError?.message || "Failed to create institution." };
  }

  const institutionId = institution.id;

  // 3. Create initial campus & current academic year
  const yearStart = new Date().getFullYear();
  const [{ data: campus, error: campusError }, { error: yearError }] = await Promise.all([
    admin
      .from("campuses")
      .insert({
        institution_id: institutionId,
        name: campusName,
        code: "MAIN",
      })
      .select("id")
      .single(),
    admin.from("academic_years").insert({
      institution_id: institutionId,
      name: `${yearStart}-${String((yearStart + 1) % 100).padStart(2, "0")}`,
      start_date: `${yearStart}-04-01`,
      end_date: `${yearStart + 1}-03-31`,
      is_current: true,
    }),
  ]);

  if (campusError || yearError || !campus) {
    await admin.from("institutions").delete().eq("id", institutionId);
    await admin.auth.admin.deleteUser(userId);
    return { error: campusError?.message || yearError?.message || "Failed to initialize campus." };
  }

  // 4. Create app_users profile as institution_owner
  const { error: appUserError } = await admin.from("app_users").insert({
    id: userId,
    institution_id: institutionId,
    campus_id: campus.id,
    role: "institution_owner",
    full_name: fullName,
    email,
    status: "active",
  });

  if (appUserError) {
    await admin.from("institutions").delete().eq("id", institutionId);
    await admin.auth.admin.deleteUser(userId);
    return { error: appUserError.message };
  }

  // 5. Sign the new owner in
  const supabase = await createClient();
  const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
  if (signInError) {
    redirect("/login");
  }

  redirect("/dashboard");
}
