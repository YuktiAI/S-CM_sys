import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/data/session";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { navForRole } from "@/lib/nav-config";
import { SessionProvider } from "@/lib/session-context";
import { PageTransition } from "@/components/ui/page-transition";
import { NavigationProgress } from "@/components/ui/navigation-progress";
import { AiCopilotFab } from "@/components/ai/ai-copilot-fab";
import { createClient } from "@/lib/supabase/server";
import { getAiInsights } from "@/lib/data/dashboard";
import type { AppUser, Institution } from "@/types/database";

async function TopbarWithNotifications({
  user,
  institution,
}: {
  user: AppUser;
  institution: Institution;
}) {
  const supabase = await createClient();
  const isStaff = !["parent", "student"].includes(user.role);

  const [{ data: userNotifications }, insights] = await Promise.all([
    supabase
      .from("notifications")
      .select("id, title, message, created_at")
      .eq("institution_id", institution.id)
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(5),
    isStaff ? getAiInsights(institution.id, 3) : Promise.resolve([]),
  ]);

  const notifications = [
    ...(userNotifications || []).map((n) => ({
      id: n.id,
      title: n.title,
      description: n.message,
    })),
    ...insights,
  ].slice(0, 6);

  return <Topbar user={user} institution={institution} notifications={notifications} />;
}

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/auth/signout?reason=inactive");

  const items = navForRole(session.appUser.role);

  return (
    <SessionProvider session={session}>
      <NavigationProgress />
      <div className="flex h-screen overflow-hidden bg-gradient-to-br from-[#f8f7ff] via-[#f8fafc] to-[#f1f5f9]">
        <Sidebar items={items} institutionName={session.institution.name} />
        <div className="flex min-w-0 flex-1 flex-col">
          <Suspense fallback={<Topbar user={session.appUser} institution={session.institution} notifications={[]} />}>
            <TopbarWithNotifications user={session.appUser} institution={session.institution} />
          </Suspense>
          <main className="flex-1 overflow-y-auto p-4 md:p-6 flex flex-col">
            <PageTransition>
              <div className="mx-auto w-full max-w-7xl flex flex-col gap-6">
                {children}
              </div>
            </PageTransition>
          </main>
        </div>
        <AiCopilotFab user={session.appUser} institution={session.institution} />
      </div>
    </SessionProvider>
  );
}
