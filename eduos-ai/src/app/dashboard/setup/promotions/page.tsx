import { Suspense } from "react";
import { getSession } from "@/lib/data/session";
import { getAcademicYears, getClassesWithSections } from "@/lib/data/academics";
import { PromotionForm } from "./promotion-form";
import { Loader2 } from "lucide-react";

export const metadata = {
  title: "Academic Promotions | EduOS",
};

export default async function PromotionsPage() {
  const session = await getSession();
  if (!session) return null;

  const [academicYears, classes] = await Promise.all([
    getAcademicYears(session.institution.id),
    getClassesWithSections(session.institution.id),
  ]);

  return (
    <div className="space-y-6 animate-in fade-in zoom-in-95 duration-300">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Academic Promotions</h1>
        <p className="text-muted-foreground mt-1">
          Bulk promote students from one class and academic year to the next.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Suspense fallback={<div className="h-64 flex items-center justify-center border border-dashed rounded-lg bg-muted/20"><Loader2 className="h-8 w-8 animate-spin text-muted-foreground" /></div>}>
          <PromotionForm academicYears={academicYears} classes={classes} />
        </Suspense>

        <div className="bg-muted/30 border border-border rounded-lg p-6 space-y-4">
          <h3 className="font-semibold text-lg flex items-center gap-2">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-primary size-5"><path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z"></path><path d="m9 12 2 2 4-4"></path></svg>
            How it works
          </h3>
          <p className="text-sm text-muted-foreground leading-relaxed">
            The promotion workflow transitions active student enrollments to a new academic year.
          </p>
          <ul className="text-sm text-muted-foreground list-disc pl-5 space-y-2">
            <li>Select the <strong>Source</strong> academic year and class (e.g. 2024-2025, Grade 9).</li>
            <li>Select the <strong>Target</strong> academic year and class (e.g. 2025-2026, Grade 10).</li>
            <li>All students currently "enrolled" in the source will be given a new "enrolled" record in the target.</li>
            <li>Their old enrollment status is updated to "promoted".</li>
          </ul>
          <div className="bg-warning/20 text-warning-foreground p-3 rounded text-xs font-medium border border-warning/30 mt-4">
            Note: This action is bulk and immediate. Ensure you have selected the correct years and classes before confirming.
          </div>
        </div>
      </div>
    </div>
  );
}
