import { getSession } from "@/lib/data/session";
import { requireRole } from "@/lib/auth-helpers";
import { redirect } from "next/navigation";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { CreditCard, Receipt, ArrowLeft } from "lucide-react";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Badge } from "@/components/ui/badge";

export const metadata = { title: "Billing & Plans | EduOS" };

export default async function BillingSettingsPage() {
  const session = await getSession();
  if (!session) redirect("/auth/signout?reason=inactive");

  try {
    await requireRole(["super_admin", "institution_owner"]);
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
            <CreditCard className="size-7 text-green-500" />
            Billing & Plans
          </h1>
          <p className="text-muted-foreground mt-1">Manage your EduOS subscription, payment methods, and invoices.</p>
        </div>
      </div>

      <Card className="border-border/50 bg-card/50 backdrop-blur-sm max-w-3xl">
        <CardHeader>
          <CardTitle className="text-xl">Current Subscription</CardTitle>
          <CardDescription>Your plan automatically renews on the 1st of every month.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="flex justify-between items-center p-4 rounded-xl border border-indigo-100 bg-indigo-50/50">
            <div>
              <div className="flex items-center gap-3 mb-1">
                <h3 className="text-lg font-bold text-indigo-900">Professional Plan</h3>
                <Badge className="bg-indigo-600">Active</Badge>
              </div>
              <p className="text-sm text-indigo-700">Up to 2000 students and unlimited staff.</p>
            </div>
            <div className="text-right">
              <p className="text-2xl font-bold text-indigo-900">$299<span className="text-sm font-normal text-indigo-600">/mo</span></p>
            </div>
          </div>

          <div className="flex gap-4">
            <Button>Upgrade Plan</Button>
            <Button variant="outline">Cancel Subscription</Button>
          </div>
        </CardContent>
      </Card>

      <Card className="max-w-3xl border-border/50">
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Receipt className="size-5" /> Billing History</CardTitle>
          <CardDescription>View and download previous invoices.</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            <div className="flex justify-between items-center py-3 border-b border-border/50">
              <div>
                <p className="font-medium">INV-2026-09</p>
                <p className="text-xs text-muted-foreground">Sep 01, 2026</p>
              </div>
              <div className="flex items-center gap-4">
                <p className="font-medium">$299.00</p>
                <Badge variant="success">Paid</Badge>
                <Button variant="ghost" size="sm">Download</Button>
              </div>
            </div>
            <div className="flex justify-between items-center py-3 border-b border-border/50">
              <div>
                <p className="font-medium">INV-2026-08</p>
                <p className="text-xs text-muted-foreground">Aug 01, 2026</p>
              </div>
              <div className="flex items-center gap-4">
                <p className="font-medium">$299.00</p>
                <Badge variant="success">Paid</Badge>
                <Button variant="ghost" size="sm">Download</Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
