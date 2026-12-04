import { getSession } from "@/lib/data/session";
import {
  getAcademicYears,
  getCampuses,
  getDepartments,
  getSubjects,
  getClassesWithSections,
} from "@/lib/data/academics";
import { getTeachers, getClassroomsForCampus, getTimeSlots, DAY_LABELS } from "@/lib/data/timetable";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { formatDate } from "@/lib/utils";
import { SimpleFormDialog } from "@/components/setup/simple-form-dialog";
import { SetCurrentYearButton } from "@/components/setup/set-current-year-button";
import { CampusFilter } from "@/components/setup/campus-filter";
import { SectionSubjectAssigner } from "@/components/setup/section-subject-assigner";
import { PeriodActions } from "@/components/setup/period-actions";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import {
  createAcademicYear,
  createCampus,
  createDepartment,
  createClass,
  createSection,
  createSubject,
  createClassroom,
  createTimeSlotAcrossWeek,
} from "@/lib/actions/setup";

export default async function SetupPage({
  searchParams,
}: {
  searchParams: Promise<{ campusId?: string }>;
}) {
  const session = await getSession();
  if (!session) return null;

  const [academicYears, campuses, departments, subjects, classes, teachers] = await Promise.all([
    getAcademicYears(session.institution.id),
    getCampuses(session.institution.id),
    getDepartments(session.institution.id),
    getSubjects(session.institution.id),
    getClassesWithSections(session.institution.id),
    getTeachers(session.institution.id),
  ]);

  const { campusId: campusIdParam } = await searchParams;
  const activeCampusId = campusIdParam || campuses[0]?.id;
  const [classrooms, timeSlots] = activeCampusId
    ? await Promise.all([
        getClassroomsForCampus(session.institution.id, activeCampusId),
        getTimeSlots(session.institution.id, activeCampusId),
      ])
    : [[], []];

  const campusOptions = campuses.map((c) => ({ value: c.id, label: c.name }));
  const departmentOptions = departments.map((d) => ({ value: d.id, label: d.name }));
  const classOptions = classes.map((c) => ({ value: c.id, label: c.name }));
  const academicYearOptions = academicYears.map((y) => ({ value: y.id, label: y.name }));

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-xl font-semibold">Academic Setup</h1>
        <p className="text-sm text-muted-foreground">
          Configure the structure everything else builds on — academic years, campuses, classes, subjects, and the
          bell schedule.
        </p>
      </div>

      <Tabs defaultValue="years">
        <TabsList>
          <TabsTrigger value="years">Academic Years</TabsTrigger>
          <TabsTrigger value="structure">Campuses &amp; Departments</TabsTrigger>
          <TabsTrigger value="classes">Classes &amp; Sections</TabsTrigger>
          <TabsTrigger value="subjects">Subjects</TabsTrigger>
          <TabsTrigger value="rooms">Classrooms &amp; Periods</TabsTrigger>
        </TabsList>

        {/* ---------------- Academic Years ---------------- */}
        <TabsContent value="years" className="flex flex-col gap-4">
          <div className="flex justify-end gap-2">
            <Button asChild variant="outline" className="gap-2">
              <Link href="/dashboard/setup/promotions">
                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="size-4"><path d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z"></path><path d="m9 12 2 2 4-4"></path></svg>
                Promote Students
              </Link>
            </Button>
            <SimpleFormDialog
              triggerLabel="New academic year"
              title="New academic year"
              action={createAcademicYear}
              fields={[
                { name: "name", label: "Name", required: true, placeholder: "2026-27" },
                { name: "startDate", label: "Start date", type: "date", required: true },
                { name: "endDate", label: "End date", type: "date", required: true },
              ]}
            />
          </div>
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Dates</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {academicYears.map((y) => (
                    <TableRow key={y.id}>
                      <TableCell className="font-medium">{y.name}</TableCell>
                      <TableCell>
                        {formatDate(y.start_date)} – {formatDate(y.end_date)}
                      </TableCell>
                      <TableCell>{y.is_current ? <Badge variant="success">Current</Badge> : null}</TableCell>
                      <TableCell>{!y.is_current ? <SetCurrentYearButton academicYearId={y.id} /> : null}</TableCell>
                    </TableRow>
                  ))}
                  {academicYears.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="py-10 text-center text-sm text-muted-foreground">
                        No academic years yet.
                      </TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ---------------- Campuses & Departments ---------------- */}
        <TabsContent value="structure" className="flex flex-col gap-6">
          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Campuses</h2>
              <SimpleFormDialog
                triggerLabel="New campus"
                title="New campus"
                action={createCampus}
                fields={[
                  { name: "name", label: "Name", required: true, placeholder: "Main Campus" },
                  { name: "code", label: "Code", required: true, placeholder: "MAIN" },
                  { name: "city", label: "City" },
                  { name: "state", label: "State" },
                ]}
              />
            </div>
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Code</TableHead>
                      <TableHead>Location</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {campuses.map((c) => (
                      <TableRow key={c.id}>
                        <TableCell className="font-medium">{c.name}</TableCell>
                        <TableCell>{c.code}</TableCell>
                        <TableCell>{[c.city, c.state].filter(Boolean).join(", ") || "—"}</TableCell>
                      </TableRow>
                    ))}
                    {campuses.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={3} className="py-10 text-center text-sm text-muted-foreground">
                          No campuses yet — add one to unlock departments, classes, and rooms.
                        </TableCell>
                      </TableRow>
                    ) : null}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>

          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Departments</h2>
              <SimpleFormDialog
                triggerLabel="New department"
                title="New department"
                action={createDepartment}
                fields={[
                  { name: "campusId", label: "Campus", type: "select", options: campusOptions, required: true },
                  { name: "name", label: "Name", required: true, placeholder: "Secondary School" },
                  { name: "code", label: "Code", required: true, placeholder: "SEC" },
                ]}
              />
            </div>
            <Card>
              <CardContent className="p-0">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Name</TableHead>
                      <TableHead>Code</TableHead>
                      <TableHead>Campus</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {departments.map((d) => (
                      <TableRow key={d.id}>
                        <TableCell className="font-medium">{d.name}</TableCell>
                        <TableCell>{d.code}</TableCell>
                        <TableCell>{campuses.find((c) => c.id === d.campus_id)?.name || "—"}</TableCell>
                      </TableRow>
                    ))}
                    {departments.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={3} className="py-10 text-center text-sm text-muted-foreground">
                          No departments yet.
                        </TableCell>
                      </TableRow>
                    ) : null}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        {/* ---------------- Classes & Sections ---------------- */}
        <TabsContent value="classes" className="flex flex-col gap-4">
          <div className="flex flex-wrap justify-end gap-2">
            <SimpleFormDialog
              triggerLabel="New class"
              title="New class"
              action={createClass}
              fields={[
                { name: "campusId", label: "Campus", type: "select", options: campusOptions, required: true },
                { name: "departmentId", label: "Department", type: "select", options: departmentOptions },
                { name: "name", label: "Name", required: true, placeholder: "Class 10" },
                { name: "yearLevel", label: "Year level", type: "number", placeholder: "10" },
              ]}
            />
            <SimpleFormDialog
              triggerLabel="New section"
              title="New section"
              action={createSection}
              fields={[
                { name: "classId", label: "Class", type: "select", options: classOptions, required: true },
                { name: "academicYearId", label: "Academic year", type: "select", options: academicYearOptions },
                { name: "name", label: "Section name", required: true, placeholder: "A" },
                { name: "capacity", label: "Capacity", type: "number", defaultValue: "60" },
              ]}
            />
          </div>
          <Card>
            <CardContent className="flex flex-col gap-4 p-5">
              {classes.map((c) => (
                <div key={c.id} className="flex items-start justify-between border-b border-border pb-3 last:border-0 last:pb-0">
                  <div>
                    <p className="font-medium">{c.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {campuses.find((cp) => cp.id === c.campus_id)?.name}
                      {c.year_level ? ` · Year ${c.year_level}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {c.sections.map((s) => (
                      <Badge key={s.id} variant="outline">
                        {s.name} ({s.capacity})
                      </Badge>
                    ))}
                    {c.sections.length === 0 ? <span className="text-xs text-muted-foreground">No sections</span> : null}
                  </div>
                </div>
              ))}
              {classes.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted-foreground">No classes yet.</p>
              ) : null}
            </CardContent>
          </Card>

          <div>
            <h2 className="mb-3 text-sm font-semibold">Subject &amp; teacher assignment per section</h2>
            <SectionSubjectAssigner classes={classes} subjects={subjects} teachers={teachers} />
          </div>
        </TabsContent>

        {/* ---------------- Subjects ---------------- */}
        <TabsContent value="subjects" className="flex flex-col gap-4">
          <div className="flex justify-end">
            <SimpleFormDialog
              triggerLabel="New subject"
              title="New subject"
              action={createSubject}
              fields={[
                { name: "departmentId", label: "Department", type: "select", options: departmentOptions },
                { name: "name", label: "Name", required: true, placeholder: "Mathematics" },
                { name: "code", label: "Code", required: true, placeholder: "MATH10" },
                { name: "credits", label: "Credits", type: "number", placeholder: "5" },
              ]}
            />
          </div>
          <Card>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Name</TableHead>
                    <TableHead>Code</TableHead>
                    <TableHead>Department</TableHead>
                    <TableHead>Credits</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {subjects.map((s) => (
                    <TableRow key={s.id}>
                      <TableCell className="font-medium">{s.name}</TableCell>
                      <TableCell>{s.code}</TableCell>
                      <TableCell>{departments.find((d) => d.id === s.department_id)?.name || "—"}</TableCell>
                      <TableCell>{s.credits ?? "—"}</TableCell>
                    </TableRow>
                  ))}
                  {subjects.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="py-10 text-center text-sm text-muted-foreground">
                        No subjects yet.
                      </TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        {/* ---------------- Classrooms & Periods ---------------- */}
        <TabsContent value="rooms" className="flex flex-col gap-4">
          <CampusFilter campuses={campuses} selectedCampusId={activeCampusId} />

          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Classrooms</h2>
              <SimpleFormDialog
                triggerLabel="New classroom"
                title="New classroom"
                action={createClassroom}
                fields={[
                  { name: "campusId", label: "Campus", type: "select", options: campusOptions, defaultValue: activeCampusId, required: true },
                  { name: "name", label: "Name", required: true, placeholder: "Room 101" },
                  { name: "capacity", label: "Capacity", type: "number" },
                  {
                    name: "roomType",
                    label: "Type",
                    type: "select",
                    defaultValue: "classroom",
                    options: [
                      { value: "classroom", label: "Classroom" },
                      { value: "lab", label: "Lab" },
                      { value: "auditorium", label: "Auditorium" },
                      { value: "other", label: "Other" },
                    ],
                  },
                ]}
              />
            </div>
            <Card>
              <CardContent className="flex flex-wrap gap-2 p-4">
                {classrooms.map((r) => (
                  <Badge key={r.id} variant="outline">
                    {r.name} {r.capacity ? `(${r.capacity})` : ""}
                  </Badge>
                ))}
                {classrooms.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No classrooms for this campus yet.</p>
                ) : null}
              </CardContent>
            </Card>
          </div>

          <div>
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-semibold">Periods (bell schedule)</h2>
              <SimpleFormDialog
                triggerLabel="New period"
                title="New period"
                action={createTimeSlotAcrossWeek}
                submitLabel="Create for the week"
                fields={[
                  { name: "campusId", label: "Campus", type: "select", options: campusOptions, defaultValue: activeCampusId, required: true },
                  { name: "periodNumber", label: "Period number", type: "number", required: true, placeholder: "1" },
                  { name: "label", label: "Label", required: true, placeholder: "Period 1" },
                  { name: "startTime", label: "Start time", type: "time", required: true },
                  { name: "endTime", label: "End time", type: "time", required: true },
                  { name: "isBreak", label: "This is a break / lunch period", type: "checkbox" },
                  { name: "includeSaturday", label: "Include Saturday", type: "checkbox", defaultValue: "true" },
                  {
                    name: "_note",
                    label: "",
                    type: "info",
                    helperText: "Creates this period across Monday–Saturday in one go — schools define one bell schedule, not one row at a time.",
                  },
                ]}
              />
            </div>
            <Card>
              <CardContent className="overflow-x-auto p-4">
                {timeSlots.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted-foreground">No periods configured for this campus yet.</p>
                ) : (
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Period</TableHead>
                        <TableHead>Time</TableHead>
                        <TableHead>Days configured</TableHead>
                        <TableHead className="w-[50px]"></TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {Array.from(new Set(timeSlots.map((s) => s.period_number)))
                        .sort((a, b) => a - b)
                        .map((period) => {
                          const rows = timeSlots.filter((s) => s.period_number === period);
                          const rep = rows[0];
                          return (
                            <TableRow key={period}>
                              <TableCell className="font-medium">{rep.label}</TableCell>
                              <TableCell>
                                {rep.start_time.slice(0, 5)}–{rep.end_time.slice(0, 5)}
                                {rep.is_break ? <Badge variant="secondary" className="ml-2">Break</Badge> : null}
                              </TableCell>
                              <TableCell>{rows.map((r) => DAY_LABELS[r.day_of_week]).join(", ")}</TableCell>
                              <TableCell>
                                <PeriodActions 
                                  campusId={activeCampusId} 
                                  periodNumber={period}
                                  initialData={{
                                    label: rep.label,
                                    startTime: rep.start_time.slice(0, 5),
                                    endTime: rep.end_time.slice(0, 5),
                                    isBreak: rep.is_break,
                                  }}
                                />
                              </TableCell>
                            </TableRow>
                          );
                        })}
                    </TableBody>
                  </Table>
                )}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
