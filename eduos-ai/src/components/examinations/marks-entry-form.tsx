"use client";

import { useState, useTransition } from "react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { initials } from "@/lib/utils";
import { submitMarks } from "@/lib/actions/examinations";
import type { ExamSubjectRow, MarksRosterRow } from "@/lib/data/examinations";

type EntryState = { marksObtained: string; status: "evaluated" | "absent" };

export function MarksEntryForm({
  examId,
  examSubject,
  roster,
}: {
  examId: string;
  examSubject: ExamSubjectRow;
  roster: MarksRosterRow[];
}) {
  const [entries, setEntries] = useState<Record<string, EntryState>>(() =>
    Object.fromEntries(
      roster.map((r) => [
        r.student.id,
        {
          marksObtained: r.existingMark?.marks_obtained?.toString() ?? "",
          status: r.existingMark?.status === "absent" ? "absent" : "evaluated",
        },
      ])
    )
  );
  const [isPending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);

  function updateEntry(studentId: string, patch: Partial<EntryState>) {
    setSaved(false);
    setEntries((prev) => ({ ...prev, [studentId]: { ...prev[studentId], ...patch } }));
  }

  function handleSubmit() {
    setSaved(false);
    startTransition(async () => {
      const payload = Object.entries(entries).map(([studentId, e]) => ({
        studentId,
        status: e.status,
        marksObtained: e.status === "absent" || e.marksObtained === "" ? null : Number(e.marksObtained),
      }));
      const result = await submitMarks({
        examId,
        examSubjectId: examSubject.id,
        maxMarks: examSubject.max_marks,
        passMarks: examSubject.pass_marks,
        entries: payload,
      });
      if (result.success) setSaved(true);
    });
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          {examSubject.subject?.name} — max {examSubject.max_marks}, pass {examSubject.pass_marks}
        </CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col divide-y divide-border p-0">
        {roster.map((row) => {
          const entry = entries[row.student.id];
          const fullName = `${row.student.first_name} ${row.student.last_name || ""}`.trim();
          const isAbsent = entry.status === "absent";
          const numeric = Number(entry.marksObtained);
          const belowPass =
            !isAbsent && entry.marksObtained !== "" && !Number.isNaN(numeric) && numeric < examSubject.pass_marks;

          return (
            <div key={row.student.id} className="flex items-center justify-between gap-4 px-5 py-3">
              <div className="flex items-center gap-3">
                <Avatar>
                  <AvatarFallback>{initials(fullName)}</AvatarFallback>
                </Avatar>
                <div>
                  <p className="text-sm font-medium">{fullName}</p>
                  <p className="text-xs text-muted-foreground">Roll no. {row.rollNumber || "—"}</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  min={0}
                  max={examSubject.max_marks}
                  step="0.5"
                  disabled={isAbsent}
                  value={entry.marksObtained}
                  onChange={(e) => updateEntry(row.student.id, { marksObtained: e.target.value })}
                  className={`w-24 ${belowPass ? "border-destructive text-destructive" : ""}`}
                  placeholder="Marks"
                />
                <Button
                  type="button"
                  size="sm"
                  variant={isAbsent ? "destructive" : "outline"}
                  onClick={() => updateEntry(row.student.id, { status: isAbsent ? "evaluated" : "absent" })}
                >
                  {isAbsent ? "Absent" : "Mark absent"}
                </Button>
              </div>
            </div>
          );
        })}
        {roster.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground">
            No students enrolled in this class yet.
          </p>
        ) : null}
      </CardContent>
      {roster.length > 0 ? (
        <CardFooter className="justify-between">
          <p className="text-sm text-muted-foreground">{saved ? "Saved." : ""}</p>
          <Button onClick={handleSubmit} disabled={isPending}>
            {isPending ? "Saving..." : "Save marks"}
          </Button>
        </CardFooter>
      ) : null}
    </Card>
  );
}
