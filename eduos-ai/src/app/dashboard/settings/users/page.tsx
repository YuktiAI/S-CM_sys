import { requireRole, getCurrentContext } from "@/lib/auth-helpers";
import { createClient } from "@/lib/supabase/server";
import { UsersTable } from "./users-table";
import { AddUserDialog } from "./add-user-dialog";
import { ShieldAlert } from "lucide-react";
import { getClassesWithSections } from "@/lib/data/academics";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export const metadata = {
  title: "User Management | EduOS",
};

export default async function UsersPage() {
  const { user, institutionId } = await getCurrentContext();
  
  // Only highly privileged roles can access the user management dashboard
  if (!["super_admin", "institution_owner", "principal", "admin"].includes(user.role)) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[500px] text-center">
        <ShieldAlert className="w-16 h-16 text-destructive mb-4" />
        <h1 className="text-2xl font-bold">Access Denied</h1>
        <p className="text-muted-foreground mt-2">You do not have permission to view User Management.</p>
      </div>
    );
  }

  const supabase = await createClient();
  
  const { data: users, error } = await supabase
    .from("app_users")
    .select("*")
    .eq("institution_id", institutionId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching users:", error);
  }

  const classes = await getClassesWithSections(institutionId);

  return (
    <div className="space-y-6 animate-in fade-in zoom-in-95 duration-300 p-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">User Management</h2>
          <p className="text-muted-foreground">Manage your institution's staff and administrators.</p>
        </div>
        <AddUserDialog currentUserRole={user.role} classes={classes} />
      </div>

      <Card className="border-none shadow-xl bg-card/50 backdrop-blur-sm">
        <CardHeader>
          <CardTitle>Institution Directory</CardTitle>
          <CardDescription>
            {users?.length || 0} registered users across the platform.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <UsersTable users={users || []} currentUserRole={user.role} />
        </CardContent>
      </Card>
    </div>
  );
}
