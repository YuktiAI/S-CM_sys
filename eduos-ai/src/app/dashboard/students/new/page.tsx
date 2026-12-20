import { redirect } from "next/navigation";
import Link from "next/link";
import { ChevronLeft, UserPlus } from "lucide-react";
import { getSession } from "@/lib/data/session";
import { getClassesWithSections, getAcademicYears } from "@/lib/data/academics";
import { PageHeader } from "@/components/ui/page-header";
import { Button } from "@/components/ui/button";
import { AddStudentForm } from "./add-student-form";

export const metadata = {
  title: "New Student Enrollment | EduOS",
};

export default async function AddStudentPage() {
  const session = await getSession();
  if (!session) redirect("/auth/signout?reason=inactive");

  if (!["super_admin", "institution_owner", "principal", "admin", "admission_officer"].includes(session.appUser.role)) {
    redirect("/dashboard/students");
  }

  const [classes, academicYears] = await Promise.all([
    getClassesWithSections(session.institution.id),
    getAcademicYears(session.institution.id),
  ]);

  return (
    <div className="space-y-6 max-w-4xl mx-auto w-full">
      <PageHeader
        badge="ADMISSIONS & SIS"
        title="New Student Enrollment"
        description="Complete all mandatory steps to enroll a student, link their guardian, and provision portal access."
        icon={<UserPlus className="size-5" />}
        actions={
          <Button variant="outline" asChild>
            <Link href="/dashboard/students" className="gap-1.5">
              <ChevronLeft className="size-4" /> Back to Directory
            </Link>
          </Button>
        }
      />
      <AddStudentForm classes={classes} academicYears={academicYears} />
    </div>
  );
}
