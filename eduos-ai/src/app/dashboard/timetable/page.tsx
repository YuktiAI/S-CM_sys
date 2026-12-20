import { Suspense } from "react";
import { getSession } from "@/lib/data/session";
import { getClassesWithSections } from "@/lib/data/academics";
import {
  getTimeSlots,
  getSectionTimetable,
  getSubjectsForSection,
  getTeachers,
  getClassroomsForCampus,
} from "@/lib/data/timetable";
import { getCurrentAcademicYear } from "@/lib/data/academics";
import { getMyStudentRecord } from "@/lib/data/portal";
import { getMyChildren } from "@/lib/data/portal";
import { Card, CardContent } from "@/components/ui/card";
import { SectionPicker } from "@/components/timetable/section-picker";
import { TimetableBuilder } from "@/components/timetable/timetable-builder";
import { ReadOnlyTimetableGrid } from "@/components/timetable/read-only-grid";
import { Loader2 } from "lucide-react";

const EDITOR_ROLES = new Set(["super_admin", "institution_owner", "principal", "admin", "hod"]);

async function TimetableContent({ sectionId }: { sectionId?: string }) {
  const session = await getSession();
  if (!session) return null;

  const academicYear = await getCurrentAcademicYear(session.institution.id);
  if (!academicYear) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          No current academic year is configured yet.
        </CardContent>
      </Card>
    );
  }

  // --- Teacher: read-only view of their own schedule -------------------
  if (session.appUser.role === "teacher") {
    const timeSlots = await getTimeSlots(session.institution.id, session.appUser.campus_id || "");
    const { getFacultyTimetable } = await import("@/lib/data/timetable");
    const facultyEntries = (await getFacultyTimetable(session.institution.id, session.appUser.id, academicYear.id)) as unknown as {
      time_slot_id: string;
      subject: { name: string } | null;
      section: { name: string; class: { name: string } | null } | null;
    }[];

    const cells: Record<string, string[]> = {};
    for (const e of facultyEntries) {
      cells[e.time_slot_id] = [
        e.subject?.name || "—",
        e.section ? `${e.section.class?.name || ""} - ${e.section.name}` : "",
      ];
    }

    return (
      <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
        <ReadOnlyTimetableGrid timeSlots={timeSlots} cells={cells} />
      </div>
    );
  }

  // --- Parent/Student: read-only view of the child's / own section -----
  if (session.appUser.role === "parent" || session.appUser.role === "student") {
    let targetSectionId: string | null = null;
    let campusId: string | null = null;

    if (session.appUser.role === "student") {
      const own = await getMyStudentRecord(session.institution.id);
      if (own) {
        const { getStudentProfile } = await import("@/lib/data/students");
        const profile = await getStudentProfile(session.institution.id, own.id);
        targetSectionId = profile?.enrollment?.section_id || null;
      }
    } else {
      const children = await getMyChildren(session.institution.id);
      targetSectionId = children[0]?.enrollment?.section_id || null;
    }

    campusId = session.appUser.campus_id;
    const timeSlots = campusId ? await getTimeSlots(session.institution.id, campusId) : [];
    const entries = targetSectionId ? await getSectionTimetable(session.institution.id, targetSectionId, academicYear.id) : [];
    const cells: Record<string, string[]> = {};
    for (const e of entries) {
      cells[e.time_slot_id] = [e.subject?.name || "—", e.faculty?.full_name || ""];
    }

    if (targetSectionId) {
      return (
        <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
          <ReadOnlyTimetableGrid timeSlots={timeSlots} cells={cells} />
        </div>
      );
    } else {
      return (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No section enrollment found yet.
          </CardContent>
        </Card>
      );
    }
  }

  // --- Admin/HOD/Principal: full editable builder -----------------------
  if (!EDITOR_ROLES.has(session.appUser.role)) return null;

  const inst = session.institution.id;
  // Independent queries run in parallel (audit P5).
  const [classes, entries, subjects, teachers] = await Promise.all([
    getClassesWithSections(inst),
    sectionId ? getSectionTimetable(inst, sectionId, academicYear.id) : Promise.resolve([]),
    sectionId ? getSubjectsForSection(inst, sectionId) : Promise.resolve([]),
    getTeachers(inst),
  ]);
  const selectedSection = classes.flatMap((c) => c.sections).find((s) => s.id === sectionId);
  const campusId = selectedSection ? classes.find((c) => c.sections.some((s) => s.id === sectionId))?.campus_id : null;

  const [timeSlots, classrooms] = await Promise.all([
    campusId ? getTimeSlots(inst, campusId) : Promise.resolve([]),
    campusId ? getClassroomsForCampus(inst, campusId) : Promise.resolve([]),
  ]);

  return (
    <div className="flex flex-col gap-5 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <SectionPicker classes={classes} selectedSectionId={sectionId} />

      {sectionId && timeSlots.length > 0 ? (
        <TimetableBuilder
          sectionId={sectionId}
          academicYearId={academicYear.id}
          timeSlots={timeSlots}
          entries={entries}
          subjects={subjects}
          teachers={teachers}
          classrooms={classrooms}
        />
      ) : sectionId ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No time slots configured for this campus yet. Time slots (periods) are set up via SQL for now.
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Select a class and section above to build its timetable.
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default async function TimetablePage({
  searchParams,
}: {
  searchParams: Promise<{ sectionId?: string }>;
}) {
  const session = await getSession();
  if (!session) return null;

  const { sectionId } = await searchParams;

  return (
    <div className="space-y-6 animate-in fade-in zoom-in-95 duration-300">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">
          {session.appUser.role === "teacher" ? "My Timetable" : "Timetable"}
        </h1>
        <p className="text-muted-foreground mt-1">
          {session.appUser.role === "teacher" 
            ? "Your weekly teaching schedule." 
            : "Pick a class and section to manage its weekly schedule."}
        </p>
      </div>

      <Suspense fallback={
        <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-border">
          <div className="flex flex-col items-center gap-2 text-muted-foreground">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm font-medium">Loading schedule...</p>
          </div>
        </div>
      }>
        <TimetableContent sectionId={sectionId} />
      </Suspense>
    </div>
  );
}
