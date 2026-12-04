"use client";

import { useRouter } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import type { ClassRow, Section } from "@/types/database";

interface ClassWithSections extends ClassRow {
  sections: Section[];
}

export function SectionPicker({
  classes,
  selectedSectionId,
}: {
  classes: ClassWithSections[];
  selectedSectionId?: string;
}) {
  const router = useRouter();
  const selectedClass = classes.find((c) => c.sections.some((s) => s.id === selectedSectionId));

  return (
    <Card>
      <CardContent className="flex flex-wrap items-end gap-4 p-4">
        <div className="flex flex-col gap-1.5">
          <Label>Class</Label>
          <Select
            value={selectedClass?.id}
            onValueChange={(classId) => {
              const cls = classes.find((c) => c.id === classId);
              const firstSection = cls?.sections[0]?.id;
              router.push(firstSection ? `/dashboard/timetable?sectionId=${firstSection}` : "/dashboard/timetable");
            }}
          >
            <SelectTrigger className="w-44">
              <SelectValue placeholder="Select class" />
            </SelectTrigger>
            <SelectContent>
              {classes.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex flex-col gap-1.5">
          <Label>Section</Label>
          <Select
            value={selectedSectionId}
            onValueChange={(sectionId) => router.push(`/dashboard/timetable?sectionId=${sectionId}`)}
            disabled={!selectedClass}
          >
            <SelectTrigger className="w-32">
              <SelectValue placeholder="Section" />
            </SelectTrigger>
            <SelectContent>
              {(selectedClass?.sections || []).map((s) => (
                <SelectItem key={s.id} value={s.id}>
                  {s.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </CardContent>
    </Card>
  );
}
