"use server";

import { createHash, randomBytes } from "crypto";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { requireRole, getCurrentContext } from "@/lib/auth-helpers";

async function mergeInstitutionBranding(institutionId: string, patch: Record<string, unknown>) {
  // The RPC itself checks that the caller belongs to this institution and
  // has an admin role (migration 0022), so the user-scoped client is enough.
  const supabase = await createClient();
  const { error } = await supabase.rpc("merge_institution_branding", {
    p_institution_id: institutionId,
    p_patch: patch,
  });
  return error;
}

const HEX_COLOR = /^#[0-9a-fA-F]{6}$/;

export async function updateInstitutionProfile(formData: FormData) {
  try {
    await requireRole(["super_admin", "institution_owner", "principal", "admin"]);

    const field = (key: string, max = 200) => String(formData.get(key) || "").trim().slice(0, max);
    const name = field("name");
    if (!name) return { error: "Institution name is required." };

    const website = field("website");
    if (website && !/^https?:\/\//i.test(website)) return { error: "Website must start with http:// or https://" };
    const logoUrl = field("logo_url", 500);
    if (logoUrl && !/^(https:\/\/|\/)/i.test(logoUrl)) return { error: "Logo URL must be an https link." };
    const primaryColor = field("primary_color", 7);
    if (primaryColor && !HEX_COLOR.test(primaryColor)) return { error: "Colour must look like #1e3a8a." };
    const tagline = field("tagline", 160);

    const supabase = await createClient();
    const { error } = await supabase.rpc("update_institution_profile", {
      p_name: name,
      p_email: field("email"),
      p_phone: field("phone", 30),
      p_website: website,
      p_address: field("address", 500),
      p_branding_patch: {
        ...(tagline ? { tagline } : {}),
        ...(logoUrl ? { logo: logoUrl } : {}),
        ...(primaryColor ? { primary_color: primaryColor } : {}),
      },
    });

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
      // Only a SHA-256 hash is stored; the full key is shown once to the admin.
      api_key_hash: createHash("sha256").update(fullKey).digest("hex"),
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
