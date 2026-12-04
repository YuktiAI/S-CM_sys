import { Suspense } from "react";
import { getSession } from "@/lib/data/session";
import { getParentProfile, getMyChildren } from "@/lib/data/parents";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Loader2, Calendar, FileText, AlertCircle, CheckCircle2 } from "lucide-react";
import { initials } from "@/lib/utils";

async function ChildrenDashboard({ userId }: { userId: string }) {
  const profile = await getParentProfile(userId);
  
  if (!profile) {
    return (
      <Card className="border-dashed border-2 bg-muted/20">
        <CardContent className="flex flex-col items-center justify-center h-64 text-center">
          <AlertCircle className="h-10 w-10 text-muted-foreground mb-4" />
          <h2 className="text-xl font-semibold">Profile Not Found</h2>
          <p className="text-muted-foreground mt-2 max-w-md">
            Your parent profile hasn't been set up properly. Please contact the institution administrator.
          </p>
        </CardContent>
      </Card>
    );
  }

  const studentLinks = await getMyChildren(profile.id);

  if (studentLinks.length === 0) {
    return (
      <Card className="border-dashed border-2 bg-muted/20">
        <CardContent className="flex flex-col items-center justify-center h-64 text-center">
          <FileText className="h-10 w-10 text-muted-foreground mb-4" />
          <h2 className="text-xl font-semibold">No Children Linked</h2>
          <p className="text-muted-foreground mt-2 max-w-md">
            There are no students linked to your account yet. If you believe this is an error, please contact the school.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      {studentLinks.map((link) => {
        const studentData = Array.isArray(link.student) ? link.student[0] : link.student;
        if (!studentData) return null;
        
        const s = studentData as any;
        
        // Ensure enrollment is an array if returned that way from supabase, or a single object.
        const enrollment = Array.isArray(s.enrollment) ? s.enrollment[0] : s.enrollment;
        const invoices = Array.isArray(s.invoices) ? s.invoices : [];
        
        const unpaidInvoices = invoices.filter((i: any) => i.status !== "paid");

        return (
          <Card key={link.id} className="overflow-hidden border-border/50 shadow-md hover:shadow-lg transition-shadow bg-card/50 backdrop-blur-sm">
            <CardHeader className="bg-muted/30 border-b border-border/50 flex flex-row items-start gap-4">
              <Avatar className="h-16 w-16 border-2 border-background shadow-sm">
                <AvatarImage src={s.photo_url || ""} />
                <AvatarFallback className="text-lg bg-primary/10 text-primary">
                  {initials(`${s.first_name} ${s.last_name || ""}`)}
                </AvatarFallback>
              </Avatar>
              <div className="flex-1">
                <div className="flex items-center justify-between">
                  <CardTitle className="text-xl">{s.first_name} {s.last_name}</CardTitle>
                  <Badge variant="outline" className="capitalize text-[10px] bg-background">
                    {link.relationship}
                  </Badge>
                </div>
                <CardDescription className="mt-1">
                  {enrollment?.class?.name} {enrollment?.section ? `- ${enrollment.section.name}` : ""}
                  <span className="mx-2">•</span> 
                  Roll No: {enrollment?.roll_number || "N/A"}
                </CardDescription>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="grid grid-cols-2 divide-x divide-y divide-border/50 border-b border-border/50 text-sm">
                <div className="p-4 flex flex-col gap-1">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5" /> Attendance
                  </span>
                  <div className="flex items-end gap-2 mt-1">
                    <span className={`text-2xl font-bold ${s.attendance_pct !== null && s.attendance_pct < 75 ? "text-destructive" : "text-green-600"}`}>
                      {s.attendance_pct !== null ? `${s.attendance_pct}%` : "—"}
                    </span>
                  </div>
                </div>
                
                <div className="p-4 flex flex-col gap-1">
                  <span className="text-xs font-medium text-muted-foreground uppercase tracking-wider flex items-center gap-1.5">
                    <FileText className="w-3.5 h-3.5" /> Pending Fees
                  </span>
                  <div className="flex items-end gap-2 mt-1">
                    {unpaidInvoices.length > 0 ? (
                      <div className="flex flex-col">
                        <span className="text-xl font-bold text-destructive">
                          {unpaidInvoices.length} Due
                        </span>
                      </div>
                    ) : (
                      <span className="text-xl font-bold text-green-600 flex items-center gap-1.5">
                        <CheckCircle2 className="w-5 h-5" /> All clear
                      </span>
                    )}
                  </div>
                </div>
              </div>
              
              <div className="p-4 bg-muted/10">
                <p className="text-xs font-medium text-muted-foreground mb-3 uppercase tracking-wider">Recent Invoices</p>
                {invoices.length > 0 ? (
                  <div className="space-y-2">
                    {invoices.slice(0, 3).map((inv: any) => (
                      <div key={inv.id} className="flex items-center justify-between text-sm p-2 rounded bg-background border border-border/50">
                        <span className="font-mono text-muted-foreground truncate w-24">{inv.id.split("-")[0]}</span>
                        <span className="font-medium">${inv.amount}</span>
                        <Badge variant="outline" className={
                          inv.status === "paid" ? "text-green-600 border-green-600/30 bg-green-600/10" :
                          inv.status === "overdue" ? "text-destructive border-destructive/30 bg-destructive/10" :
                          "text-orange-600 border-orange-600/30 bg-orange-600/10"
                        }>
                          {inv.status}
                        </Badge>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No invoices generated yet.</p>
                )}
              </div>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}

export default async function MyChildrenPage() {
  const session = await getSession();
  if (!session || session.appUser.role !== "parent") return null;

  return (
    <div className="space-y-6 animate-in fade-in zoom-in-95 duration-300">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">My Children</h1>
        <p className="text-muted-foreground mt-1">View attendance, academic progress, and fee summaries for your children.</p>
      </div>

      <Suspense fallback={
        <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-border">
          <div className="flex flex-col items-center gap-2 text-muted-foreground">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm font-medium">Loading student profiles...</p>
          </div>
        </div>
      }>
        <ChildrenDashboard userId={session.appUser.id} />
      </Suspense>
    </div>
  );
}
