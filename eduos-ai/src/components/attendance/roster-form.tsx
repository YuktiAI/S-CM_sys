"use client";

import { useState, useTransition } from "react";
import { Check, X, Clock, FileText } from "lucide-react";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { cn, initials } from "@/lib/utils";
import { submitAttendance } from "@/lib/actions/attendance";
import type { AttendanceStatus } from "@/types/database";
import type { RosterRow } from "@/lib/data/attendance";

const STATUS_OPTIONS: { value: AttendanceStatus; label: string; icon: typeof Check }[] = [
  { value: "present", label: "Present", icon: Check },
  { value: "absent", label: "Absent", icon: X },
  { value: "late", label: "Late", icon: Clock },
  { value: "excused", label: "Excused", icon: FileText },
];

const STATUS_ACTIVE_CLASS: Record<AttendanceStatus, string> = {
  present: "bg-success/15 text-success border-success/40",
  absent: "bg-destructive/10 text-destructive border-destructive/40",
  late: "bg-warning/20 text-warning-foreground border-warning/50",
  excused: "bg-secondary text-secondary-foreground border-border",
};

export function AttendanceRosterForm({
  sectionId,
  date,
  roster,
}: {
  sectionId: string;
  date: string;
  roster: RosterRow[];
}) {
  const [statuses, setStatuses] = useState<Record<string, AttendanceStatus>>(() =>
    Object.fromEntries(roster.map((r) => [r.student.id, r.existingStatus || "present"]))
  );
  const [isPending, startTransition] = useTransition();
  const [saved, setSaved] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  function markAll(status: AttendanceStatus) {
    setStatuses(Object.fromEntries(roster.map((r) => [r.student.id, status])));
    setSaved(false);
    setErrorMsg(null);
  }

  function handleSubmit() {
    setSaved(false);
    setErrorMsg(null);
    startTransition(async () => {
      const entries = Object.entries(statuses).map(([studentId, status]) => ({ studentId, status }));
      const result = await submitAttendance({ sectionId, date, entries });
      if (result.success) {
        setSaved(true);
      } else {
        setErrorMsg(result.error || "Failed to save attendance");
        console.error("Save failed:", result.error);
      }
    });
  }

  const presentCount = Object.values(statuses).filter((s) => s === "present" || s === "late").length;

  return (
    <Card>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <div>
          <CardTitle>Roster</CardTitle>
          <p className="mt-1 text-sm text-muted-foreground">
            {presentCount} of {roster.length} marked present
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => markAll("present")} type="button">
            Mark all present
          </Button>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col divide-y divide-border p-0">
        {roster.map((row) => {
          const status = statuses[row.student.id];
          const fullName = `${row.student.first_name} ${row.student.last_name || ""}`.trim();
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
              <div className="flex gap-1.5">
                {STATUS_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => {
                      setStatuses((prev) => ({ ...prev, [row.student.id]: opt.value }));
                      setSaved(false);
                    }}
                    className={cn(
                      "flex size-8 items-center justify-center rounded-md border text-muted-foreground transition-colors",
                      status === opt.value ? STATUS_ACTIVE_CLASS[opt.value] : "border-border hover:bg-secondary"
                    )}
                    title={opt.label}
                  >
                    <opt.icon className="size-4" />
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        {roster.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground">
            No students enrolled in this section yet.
          </p>
        ) : null}
      </CardContent>
      {roster.length > 0 ? (
        <CardFooter className="flex items-center justify-between p-4 border-t bg-slate-50/50">
          <div>
            {errorMsg && <p className="text-sm font-medium text-red-500">{errorMsg}</p>}
          </div>
          <div className="flex items-center gap-3">
            {saved && !errorMsg && <p className="text-sm font-medium text-emerald-600">Saved successfully!</p>}
            <Button onClick={handleSubmit} disabled={isPending}>
              {isPending ? "Saving..." : "Save attendance"}
            </Button>
          </div>
        </CardFooter>
      ) : null}
    </Card>
  );
}
