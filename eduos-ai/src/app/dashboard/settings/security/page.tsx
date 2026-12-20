import { getSession } from "@/lib/data/session";
import { requireRole } from "@/lib/auth-helpers";
import { redirect } from "next/navigation";
import { Shield, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { SecuritySettingsClient } from "@/components/settings/security-settings-client";

export const metadata = { title: "Security Settings | EduOS" };

export default async function SecuritySettingsPage() {
  const session = await getSession();
  if (!session) redirect("/auth/signout?reason=inactive");

  try {
    await requireRole(["super_admin", "institution_owner", "admin", "principal"]);
  } catch {
    redirect("/dashboard/settings");
  }

  const branding = (session.institution.branding as Record<string, unknown> | null) || {};
  const policies = (branding.security_policies as { require_2fa?: boolean; strict_password?: boolean } | undefined) || {};
  const maskedKey = (branding.api_key_masked as string | undefined) || "sk_live_****************";

  return (
    <div className="space-y-6 animate-in fade-in zoom-in-95 duration-300">
      <div className="flex items-center gap-4">
        <Link
          href="/dashboard/settings"
          className="inline-flex items-center justify-center rounded-md border border-input bg-background p-2 hover:bg-accent transition-colors"
        >
          <ArrowLeft className="size-4" />
        </Link>
        <div>
          <h1 className="text-3xl font-bold tracking-tight flex items-center gap-3">
            <Shield className="size-7 text-red-500" />
            Security &amp; Roles
          </h1>
          <p className="text-muted-foreground mt-1">Manage password policies, 2FA, and global permissions.</p>
        </div>
      </div>

      <SecuritySettingsClient
        initialPolicies={{
          require_2fa: Boolean(policies.require_2fa),
          strict_password: policies.strict_password !== false,
        }}
        initialMaskedKey={maskedKey}
      />
    </div>
  );
}
