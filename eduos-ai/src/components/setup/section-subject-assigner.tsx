"use client";

import { useState, useTransition } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { assignSectionSubject } from "@/lib/actions/setup";
import type { ClassRow, Section, Subject, AppUser } from "@/types/database";

interface ClassWithSections extends ClassRow {
  sections: Section[];
}

const NONE = "__none__";

export function SectionSubjectAssigner({
  classes,
  subjects,
  teachers,
}: {
  classes: ClassWithSections[];
  subjects: Subject[];
  teachers: AppUser[];
}) {
  const [sectionId, setSectionId] = useState<string>("");
  const [subjectId, setSubjectId] = useState<string>("");
  const [facultyId, setFacultyId] = useState<string>(NONE);
  const [isPending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);

  const allSections = classes.flatMap((c) => c.sections.map((s) => ({ ...s, className: c.name })));

  function handleAssign() {
    if (!sectionId || !subjectId) return;
    setMessage(null);
    const formData = new FormData();
    formData.set("sectionId", sectionId);
    formData.set("subjectId", subjectId);
    formData.set("facultyId", facultyId === NONE ? "" : facultyId);
    startTransition(async () => {
      const result = await assignSectionSubject(formData);
      setMessage(result?.error || "Assigned.");
    });
  }

  return (
    <Card>
      <CardContent className="flex flex-wrap items-end gap-3 p-4">
        <div className="flex flex-col gap-1.5">
          <Label>Section</Label>
          <Select value={sectionId} onValueChange={setSectionId}>
            <SelectTrigger className="w-44">
              <SelectValue placeholder="Select section" />
            </SelectTrigger>
            <SelectContent>
              {allSections.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.className} - {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Subject</Label>
          <Select value={subjectId} onValueChange={setSubjectId}>
            <SelectTrigger className="w-44">
              <SelectValue placeholder="Select subject" />
            </SelectTrigger>
            <SelectContent>
              {subjects.map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label>Faculty</Label>
          <Select value={facultyId} onValueChange={setFacultyId}>
            <SelectTrigger className="w-44">
              <SelectValue placeholder="Select teacher" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NONE}>Unassigned</SelectItem>
              {teachers.map((t) => (
                <SelectItem key={t.id} value={t.id}>
                  {t.full_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <Button onClick={handleAssign} disabled={isPending || !sectionId || !subjectId}>
          {isPending ? "Assigning..." : "Assign"}
        </Button>
        {message ? <p className="w-full text-sm text-muted-foreground">{message}</p> : null}
      </CardContent>
    </Card>
  );
}
