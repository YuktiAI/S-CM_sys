"use server";

import { randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { requireRole, getCurrentContext } from "@/lib/auth-helpers";

async function mergeInstitutionBranding(institutionId: string, patch: Record<string, unknown>) {
  // Uses admin client after RBAC check because institutions RLS update policy restricts to institution_owner/super_admin
  const admin = createAdminClient();
  const { error: rpcError } = await admin.rpc("merge_institution_branding", {
    p_institution_id: institutionId,
    p_patch: patch,
  });
  if (!rpcError) return null;

  // Fallback if migration 0021 has not been applied yet
  const { data: inst } = await admin
    .from("institutions")
    .select("branding")
    .eq("id", institutionId)
    .single();

  const existing = (inst?.branding as Record<string, unknown> | null) || {};
  const { error } = await admin
    .from("institutions")
    .update({ branding: { ...existing, ...patch } })
    .eq("id", institutionId);

  return error;
}

export async function updateInstitutionProfile(formData: FormData) {
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(["super_admin", "institution_owner", "admin"]);

    const name = String(formData.get("name") || "").trim();
    if (!name) return { error: "Institution name is required." };

    const email = formData.get("email") ? String(formData.get("email")) : null;
    const phone = formData.get("phone") ? String(formData.get("phone")) : null;
    const website = formData.get("website") ? String(formData.get("website")) : null;
    const address = formData.get("address") ? String(formData.get("address")) : null;
    const tagline = formData.get("tagline") ? String(formData.get("tagline")) : null;
    const logo_url = formData.get("logo_url") ? String(formData.get("logo_url")) : null;
    const primary_color = formData.get("primary_color") ? String(formData.get("primary_color")) : null;

    const supabase = await createClient();
    const { data: existingInst } = await supabase
      .from("institutions")
      .select("branding")
      .eq("id", institutionId)
      .single();

    const existingBranding = (existingInst?.branding as Record<string, unknown> | null) || {};

    const { error } = await supabase
      .from("institutions")
      .update({
        name,
        email,
        phone,
        website,
        address,
        branding: {
          ...existingBranding,
          ...(tagline ? { tagline } : {}),
          ...(logo_url ? { logo: logo_url } : {}),
          ...(primary_color ? { primary_color } : {}),
        },
      })
      .eq("id", institutionId);

    if (error) return { error: error.message };

    revalidatePath("/dashboard/settings/institution");
    revalidatePath("/dashboard");
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to update institution profile" };
  }
}

export async function updateNotificationSettings(prefs: Record<string, boolean>) {
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(["super_admin", "institution_owner", "admin", "principal"]);

    const error = await mergeInstitutionBranding(institutionId, { notifications_prefs: prefs });
    if (error) return { error: error.message };

    revalidatePath("/dashboard/settings/notifications");
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to save notification settings" };
  }
}

export async function updateSecuritySettings(policies: { require_2fa: boolean; strict_password: boolean }) {
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(["super_admin", "institution_owner", "admin", "principal"]);

    const error = await mergeInstitutionBranding(institutionId, { security_policies: policies });
    if (error) return { error: error.message };

    revalidatePath("/dashboard/settings/security");
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to save security policies" };
  }
}

export async function regenerateInstitutionApiKey() {
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(["super_admin", "institution_owner", "admin", "principal"]);

    const rawSecret = randomBytes(16).toString("hex");
    const fullKey = `sk_live_${rawSecret}`;
    const maskedKey = `sk_live_${rawSecret.slice(0, 4)}************${rawSecret.slice(-4)}`;

    const error = await mergeInstitutionBranding(institutionId, {
      api_key_masked: maskedKey,
      api_key_rotated_at: new Date().toISOString(),
    });
    if (error) return { error: error.message };

    revalidatePath("/dashboard/settings/security");
    return { success: true, apiKey: fullKey, maskedKey };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to regenerate API key" };
  }
}

export async function updateIntegrationSettings(integrations: Record<string, boolean>) {
  try {
    const { institutionId } = await getCurrentContext();
    await requireRole(["super_admin", "institution_owner", "admin", "principal"]);

    const error = await mergeInstitutionBranding(institutionId, { integrations });
    if (error) return { error: error.message };

    revalidatePath("/dashboard/settings/integrations");
    return { success: true };
  } catch (error) {
    return { error: error instanceof Error ? error.message : "Failed to save integration settings" };
  }
}
