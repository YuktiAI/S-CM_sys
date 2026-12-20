import { redirect } from "next/navigation";
import { getSession } from "@/lib/data/session";
import { requireRole } from "@/lib/auth-helpers";
import { InstitutionProfileForm } from "@/components/settings/institution-profile-form";
import { ArrowLeft, Building2 } from "lucide-react";
import Link from "next/link";

export const metadata = { title: "Institution Profile | EduOS Settings" };

export default async function InstitutionProfilePage() {
  const session = await getSession();
  if (!session) redirect("/auth/signout?reason=inactive");

  try {
    await requireRole(["super_admin", "institution_owner", "admin"]);
  } catch {
    redirect("/dashboard/settings");
  }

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
            <Building2 className="size-7 text-purple-500" />
            Institution Profile
          </h1>
          <p className="text-muted-foreground mt-1">Manage your institution's details, contact info, and branding.</p>
        </div>
      </div>

      <InstitutionProfileForm institution={session.institution as any} />
    </div>
  );
}
