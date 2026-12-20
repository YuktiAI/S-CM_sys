import { redirect } from "next/navigation";
import { getSession } from "@/lib/data/session";
import { requireRole } from "@/lib/auth-helpers";
import { NotificationsForm } from "@/components/settings/notifications-form";
import { ArrowLeft, Bell } from "lucide-react";
import Link from "next/link";

export const metadata = { title: "Notifications | EduOS Settings" };

export default async function NotificationsSettingsPage() {
  const session = await getSession();
  if (!session) redirect("/auth/signout?reason=inactive");

  try {
    await requireRole(["super_admin", "institution_owner", "admin", "principal"]);
  } catch {
    redirect("/dashboard/settings");
  }

  const branding = (session.institution.branding as Record<string, unknown> | null) || {};
  const initialPrefs = (branding.notifications_prefs as Record<string, boolean> | undefined) || undefined;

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
            <Bell className="size-7 text-orange-500" />
            Notifications
          </h1>
          <p className="text-muted-foreground mt-1">
            Configure which email, SMS, and in-app notifications are sent to staff and parents.
          </p>
        </div>
      </div>

      <NotificationsForm initialPrefs={initialPrefs} />
    </div>
  );
}
