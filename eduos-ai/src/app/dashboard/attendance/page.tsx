import { Suspense } from "react";
import { getSession } from "@/lib/data/session";
import { getClassesWithSections } from "@/lib/data/academics";
import { getSectionRosterWithAttendance } from "@/lib/data/attendance";
import { SectionDatePicker } from "@/components/attendance/section-date-picker";
import { AttendanceRosterForm } from "@/components/attendance/roster-form";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/page-header";
import { CalendarCheck, Loader2 } from "lucide-react";

async function AttendanceContent({ sectionId, date }: { sectionId?: string; date: string }) {
  const session = await getSession();
  if (!session) return null;

  // Both queries are independent, so run them together (audit P5).
  const [classes, roster] = await Promise.all([
    getClassesWithSections(session.institution.id),
    sectionId ? getSectionRosterWithAttendance(session.institution.id, sectionId, date) : Promise.resolve(null),
  ]);

  return (
    <div className="flex flex-col gap-5 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <SectionDatePicker classes={classes} selectedSectionId={sectionId} selectedDate={date} />

      {sectionId && roster ? (
        <AttendanceRosterForm sectionId={sectionId} date={date} roster={roster} />
      ) : (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Select a class and section above to load the roster.
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default async function AttendancePage({
  searchParams,
}: {
  searchParams: Promise<{ sectionId?: string; date?: string }>;
}) {
  const session = await getSession();
  if (!session) return null;

  const { sectionId, date } = await searchParams;
  const today = new Date().toISOString().slice(0, 10);
  const effectiveDate = date || today;

  return (
    <div className="space-y-6">
      <PageHeader
        badge="DAILY OPERATIONS"
        title="Attendance"
        description="Pick a class, section, and date to mark or review student attendance."
        icon={<CalendarCheck className="size-5" />}
      />

      <Suspense fallback={
        <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-border">
          <div className="flex flex-col items-center gap-2 text-muted-foreground">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm font-medium">Loading roster...</p>
          </div>
        </div>
      }>
        <AttendanceContent sectionId={sectionId} date={effectiveDate} />
      </Suspense>
    </div>
  );
}
