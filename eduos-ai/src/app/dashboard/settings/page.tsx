import { getSession } from "@/lib/data/session";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { Building2, Users, Shield, Bell, CreditCard, Laptop } from "lucide-react";

export default async function SettingsPage() {
  const session = await getSession();
  if (!session) return null;

  const { institution, appUser } = session;

  const SETTINGS_LINKS = [
    {
      title: "User Management",
      description: "Add, remove, and manage roles for staff and administrators.",
      icon: <Users className="w-6 h-6 text-blue-500" />,
      href: "/dashboard/settings/users",
      roles: ["super_admin", "institution_owner", "principal", "admin"],
    },
    {
      title: "Institution Profile",
      description: "Manage institution details, logo, and contact information.",
      icon: <Building2 className="w-6 h-6 text-purple-500" />,
      href: "/dashboard/settings/institution",
      roles: ["super_admin", "institution_owner", "admin"],
    },
    {
      title: "Security & Roles",
      description: "Configure global security settings and role permissions.",
      icon: <Shield className="w-6 h-6 text-red-500" />,
      href: "/dashboard/settings/security",
      roles: ["super_admin", "institution_owner"],
    },
    {
      title: "Billing & Plans",
      description: "View your active subscription plan and payment history.",
      icon: <CreditCard className="w-6 h-6 text-green-500" />,
      href: "/dashboard/settings/billing",
      roles: ["super_admin", "institution_owner"],
    },
    {
      title: "Notifications",
      description: "Configure email, SMS, and push notification preferences.",
      icon: <Bell className="w-6 h-6 text-orange-500" />,
      href: "/dashboard/settings/notifications",
      roles: ["super_admin", "institution_owner", "admin", "principal"],
    },
    {
      title: "Integrations",
      description: "Connect third-party services, APIs, and webhooks.",
      icon: <Laptop className="w-6 h-6 text-indigo-500" />,
      href: "/dashboard/settings/integrations",
      roles: ["super_admin", "institution_owner"],
    },
  ];

  const visibleLinks = SETTINGS_LINKS.filter((link) => link.roles.includes(appUser.role));

  return (
    <div className="space-y-8 animate-in fade-in zoom-in-95 duration-300 p-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground mt-1">Manage your institution preferences and system configurations.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {visibleLinks.map((link) => (
          <Link key={link.href} href={link.href}>
            <Card className="h-full hover:shadow-lg transition-all hover:-translate-y-1 cursor-pointer border-border/50 bg-card/50 backdrop-blur-sm group">
              <CardHeader className="flex flex-row items-center gap-4 space-y-0">
                <div className="p-3 rounded-xl bg-background shadow-sm border border-border/50 group-hover:scale-110 transition-transform">
                  {link.icon}
                </div>
                <div>
                  <CardTitle className="text-lg">{link.title}</CardTitle>
                </div>
              </CardHeader>
              <CardContent>
                <CardDescription className="text-sm">
                  {link.description}
                </CardDescription>
              </CardContent>
            </Card>
          </Link>
        ))}
      </div>

      <Card className="border-border/50 bg-card/50 backdrop-blur-sm mt-8">
        <CardHeader>
          <CardTitle className="text-xl">Current Plan Overview</CardTitle>
          <CardDescription>Details about your current EduOS subscription.</CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Institution Name</p>
            <p className="font-medium text-base">{institution.name}</p>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Plan</p>
            <Badge variant="outline" className="capitalize text-sm py-1 bg-primary/10 text-primary border-primary/20">
              {institution.subscription_plan}
            </Badge>
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Status</p>
            <Badge variant="outline" className={`capitalize text-sm py-1 ${institution.status === "active" ? "bg-green-500/10 text-green-500 border-green-500/20" : "bg-muted text-muted-foreground"}`}>
              {institution.status}
            </Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
