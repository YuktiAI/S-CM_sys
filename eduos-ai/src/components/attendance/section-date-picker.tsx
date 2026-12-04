"use client";

import { useTransition } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ClassRow, Section } from "@/types/database";

interface ClassWithSections extends ClassRow {
  sections: Section[];
}

export function SectionDatePicker({
  classes,
  selectedSectionId,
  selectedDate,
}: {
  classes: ClassWithSections[];
  selectedSectionId?: string;
  selectedDate: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const selectedClass = classes.find((c) => c.sections.some((s) => s.id === selectedSectionId));

  function updateParams(next: Record<string, string | undefined>) {
    const params = new URLSearchParams(searchParams.toString());
    Object.entries(next).forEach(([key, value]) => {
      if (value) params.set(key, value);
      else params.delete(key);
    });
    startTransition(() => {
      router.push(`/dashboard/attendance?${params.toString()}`);
    });
  }

  return (
    <Card className={isPending ? "opacity-80 transition-opacity" : "transition-opacity"}>
      <CardContent className="flex flex-wrap items-end gap-4 p-4">
        <div className="flex flex-col gap-1.5">
          <Label>Class</Label>
          <Select
            value={selectedClass?.id}
            onValueChange={(classId) => {
              const cls = classes.find((c) => c.id === classId);
              updateParams({ sectionId: cls?.sections[0]?.id });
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
            onValueChange={(sectionId) => updateParams({ sectionId })}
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

        <div className="flex flex-col gap-1.5">
          <Label>Date</Label>
          <Input
            type="date"
            value={selectedDate}
            onChange={(e) => updateParams({ date: e.target.value })}
            className="w-40"
          />
        </div>
      </CardContent>
    </Card>
  );
}
