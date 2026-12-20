import { redirect } from "next/navigation";
import { getSession } from "@/lib/data/session";
import { AddEmployeeForm } from "./add-employee-form";
import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export const metadata = {
  title: "Add New Employee | EduOS",
};

export default async function AddEmployeePage() {
  const session = await getSession();
  if (!session) redirect("/auth/signout?reason=inactive");

  if (!["super_admin", "institution_owner", "principal", "admin", "hr_manager"].includes(session.appUser.role)) {
    redirect("/dashboard/hr");
  }

  return (
    <div className="space-y-6 max-w-3xl mx-auto animate-in fade-in zoom-in-95 duration-300">
      <div className="flex items-center gap-4">
        <Button variant="outline" size="icon" asChild>
          <Link href="/dashboard/hr">
            <ChevronLeft className="h-4 w-4" />
          </Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">New Employee Registration</h1>
          <p className="text-muted-foreground mt-1">Register a new staff member and generate their credentials.</p>
        </div>
      </div>
      <AddEmployeeForm />
    </div>
  );
}
