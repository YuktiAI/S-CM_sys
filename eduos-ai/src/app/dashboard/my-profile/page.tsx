import { notFound } from "next/navigation";
import { getSession } from "@/lib/data/session";
import { getMyStudentRecord } from "@/lib/data/portal";
import { getStudentProfile } from "@/lib/data/students";
import { StudentProfileView } from "@/components/students/student-profile-view";
import { UserCircle, Mail, Briefcase, Building, Key } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";

export default async function MyProfilePage() {
  const session = await getSession();
  if (!session) return null;

  if (session.appUser.role === "student") {
    const own = await getMyStudentRecord(session.institution.id);
    if (!own) {
      return (
        <div className="flex h-[50vh] flex-col items-center justify-center text-center">
          <UserCircle className="size-16 text-muted-foreground/50 mb-4" />
          <h2 className="text-xl font-semibold">Profile Not Linked</h2>
          <p className="text-muted-foreground mt-2 max-w-md">
            Your account has not been linked to a student record yet. Please contact the school office to complete your enrollment.
          </p>
        </div>
      );
    }

    const student = await getStudentProfile(session.institution.id, own.id);
    if (!student) {
      return (
        <div className="flex h-[50vh] flex-col items-center justify-center text-center">
          <h2 className="text-xl font-semibold text-destructive">Error Loading Profile</h2>
          <p className="text-muted-foreground mt-2">Could not fetch your student details.</p>
        </div>
      );
    }

    return <StudentProfileView student={student} />;
  }

  // Staff Profile View
  const { appUser, institution } = session;
  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      <div>
        <h1 className="text-xl font-semibold">My Profile</h1>
        <p className="text-sm text-muted-foreground">Manage your personal information and preferences.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <div className="md:col-span-1">
          <Card>
            <CardContent className="pt-6 flex flex-col items-center text-center gap-4">
              <Avatar className="h-24 w-24">
                <AvatarFallback className="text-3xl bg-primary/10 text-primary">
                  {appUser.full_name.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <div>
                <h2 className="text-xl font-semibold">{appUser.full_name}</h2>
                <p className="text-sm text-muted-foreground capitalize">{appUser.role.replace(/_/g, " ")}</p>
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="md:col-span-2 flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Personal Information</CardTitle>
              <CardDescription>Your contact and identity details.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                    <UserCircle className="h-3.5 w-3.5" /> Full Name
                  </label>
                  <p className="text-sm font-medium">{appUser.full_name}</p>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5" /> Email Address
                  </label>
                  <p className="text-sm font-medium">{appUser.email}</p>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                    <Briefcase className="h-3.5 w-3.5" /> Role
                  </label>
                  <p className="text-sm font-medium capitalize">{appUser.role.replace(/_/g, " ")}</p>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                    <Key className="h-3.5 w-3.5" /> User ID
                  </label>
                  <p className="text-xs font-mono bg-muted p-1 rounded inline-block truncate max-w-[200px]">
                    {appUser.id}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Institution Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground flex items-center gap-1.5">
                    <Building className="h-3.5 w-3.5" /> Institution Name
                  </label>
                  <p className="text-sm font-medium">{institution.name}</p>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-muted-foreground">Type</label>
                  <p className="text-sm font-medium capitalize">{institution.institution_type}</p>
                </div>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
