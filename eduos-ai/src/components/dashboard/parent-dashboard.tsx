import Link from "next/link";
import { Heart } from "lucide-react";
import { getMyChildren } from "@/lib/data/portal";
import { Card, CardContent } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { formatCurrencyINR, initials } from "@/lib/utils";
import type { Session } from "@/lib/data/session";

export async function ParentDashboard({ session }: { session: Session }) {
  const children = await getMyChildren(session.institution.id);

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Welcome, {session.appUser.full_name.split(" ")[0]}</h1>
        <p className="text-sm text-muted-foreground">A quick look at how your children are doing.</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {children.map((child) => {
          const fullName = `${child.first_name} ${child.last_name || ""}`.trim();
          return (
            <Link key={child.id} href={`/dashboard/my-children/${child.id}`}>
              <Card className="transition-colors hover:border-primary/40">
                <CardContent className="flex items-center gap-4 p-5">
                  <Avatar className="size-12">
                    <AvatarFallback>{initials(fullName)}</AvatarFallback>
                  </Avatar>
                  <div className="flex-1">
                    <p className="font-medium">{fullName}</p>
                    <p className="text-xs text-muted-foreground">
                      {child.enrollment?.class?.name}
                      {child.enrollment?.section ? ` - ${child.enrollment.section.name}` : ""}
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <Progress value={child.attendance_pct ?? 0} className="h-1.5 w-24" />
                      <span className="text-xs text-muted-foreground">{child.attendance_pct ?? "—"}%</span>
                    </div>
                  </div>
                  {child.due_amount > 0 ? (
                    <div className="text-right">
                      <p className="text-xs text-muted-foreground">Due</p>
                      <p className="text-sm font-medium text-destructive">{formatCurrencyINR(child.due_amount)}</p>
                    </div>
                  ) : null}
                </CardContent>
              </Card>
            </Link>
          );
        })}
        {children.length === 0 ? (
          <Card className="sm:col-span-2">
            <CardContent className="flex flex-col items-center gap-2 py-10 text-center text-sm text-muted-foreground">
              <Heart className="size-5" />
              No children linked to your account yet. Contact the school office to get linked.
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
