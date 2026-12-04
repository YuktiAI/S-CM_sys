"use client";

import { useState, useTransition } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Label } from "@/components/ui/label";
import { DAY_LABELS } from "@/lib/constants/timetable";
import { assignTimetableSlot, clearTimetableSlot } from "@/lib/actions/timetable";
import type { TimeSlot, Subject, AppUser, Classroom } from "@/types/database";
import type { TimetableEntryRow } from "@/lib/data/timetable";

const NONE = "__none__";

const SUBJECT_COLORS: Record<string, string> = {
  "Mathematics": "bg-blue-100 text-blue-800 border-blue-200",
  "Science": "bg-emerald-100 text-emerald-800 border-emerald-200",
  "Physics": "bg-emerald-100 text-emerald-800 border-emerald-200",
  "Chemistry": "bg-cyan-100 text-cyan-800 border-cyan-200",
  "Biology": "bg-green-100 text-green-800 border-green-200",
  "Social Science": "bg-amber-100 text-amber-800 border-amber-200",
  "History": "bg-orange-100 text-orange-800 border-orange-200",
  "English": "bg-violet-100 text-violet-800 border-violet-200",
  "Hindi": "bg-fuchsia-100 text-fuchsia-800 border-fuchsia-200",
  "Computer Science": "bg-indigo-100 text-indigo-800 border-indigo-200",
  "Physical Education": "bg-rose-100 text-rose-800 border-rose-200",
  "Art": "bg-pink-100 text-pink-800 border-pink-200",
};

const DEFAULT_COLOR = "bg-slate-100 text-slate-800 border-slate-200 hover:border-slate-300";

export function TimetableBuilder({
  sectionId,
  academicYearId,
  timeSlots,
  entries,
  subjects,
  teachers,
  classrooms,
}: {
  sectionId: string;
  academicYearId: string;
  timeSlots: TimeSlot[];
  entries: TimetableEntryRow[];
  subjects: Subject[];
  teachers: AppUser[];
  classrooms: Classroom[];
}) {
  const [entryMap, setEntryMap] = useState<Record<string, TimetableEntryRow>>(() =>
    Object.fromEntries(entries.map((e) => [e.time_slot_id, e]))
  );
  const [activeSlot, setActiveSlot] = useState<TimeSlot | null>(null);
  const [draft, setDraft] = useState<{ subjectId: string; facultyId: string; classroomId: string }>({
    subjectId: NONE,
    facultyId: NONE,
    classroomId: NONE,
  });
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const periods = Array.from(new Set(timeSlots.map((s) => s.period_number))).sort((a, b) => a - b);
  const days = Array.from(new Set(timeSlots.map((s) => s.day_of_week))).sort((a, b) => a - b);

  function slotFor(day: number, period: number) {
    return timeSlots.find((s) => s.day_of_week === day && s.period_number === period);
  }

  function openCell(slot: TimeSlot) {
    const existing = entryMap[slot.id];
    setDraft({
      subjectId: existing?.subject_id || NONE,
      facultyId: existing?.faculty_id || NONE,
      classroomId: existing?.classroom_id || NONE,
    });
    setError(null);
    setActiveSlot(slot);
  }

  function handleSave() {
    if (!activeSlot) return;
    setError(null);
    startTransition(async () => {
      const result = await assignTimetableSlot({
        sectionId,
        timeSlotId: activeSlot.id,
        academicYearId,
        subjectId: draft.subjectId === NONE ? null : draft.subjectId,
        facultyId: draft.facultyId === NONE ? null : draft.facultyId,
        classroomId: draft.classroomId === NONE ? null : draft.classroomId,
      });
      if (result?.error) {
        setError(result.error);
        return;
      }
      const subject = subjects.find((s) => s.id === draft.subjectId);
      const faculty = teachers.find((t) => t.id === draft.facultyId);
      const classroom = classrooms.find((c) => c.id === draft.classroomId);
      setEntryMap((prev) => ({
        ...prev,
        [activeSlot.id]: {
          id: prev[activeSlot.id]?.id || "temp",
          institution_id: "",
          academic_year_id: academicYearId,
          section_id: sectionId,
          time_slot_id: activeSlot.id,
          subject_id: draft.subjectId === NONE ? null : draft.subjectId,
          faculty_id: draft.facultyId === NONE ? null : draft.facultyId,
          classroom_id: draft.classroomId === NONE ? null : draft.classroomId,
          subject: subject || null,
          faculty: faculty || null,
          classroom: classroom || null,
        },
      }));
      setActiveSlot(null);
    });
  }

  function handleClear() {
    if (!activeSlot) return;
    setError(null);
    startTransition(async () => {
      const result = await clearTimetableSlot(sectionId, activeSlot.id, academicYearId);
      if (result?.error) {
        setError(result.error);
        return;
      }
      setEntryMap((prev) => {
        const next = { ...prev };
        delete next[activeSlot.id];
        return next;
      });
      setActiveSlot(null);
    });
  }

  return (
    <>
      <Card className="shadow-lg border-slate-200/60 overflow-hidden bg-white">
        <CardContent className="overflow-x-auto p-0">
          <table className="w-full border-collapse text-sm min-w-[800px]">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200">
                <th className="w-28 p-4 text-left font-semibold text-slate-600">Time / Day</th>
                {days.map((d) => (
                  <th key={d} className="p-4 text-center font-bold text-slate-700 border-l border-slate-100">
                    {DAY_LABELS[d]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {periods.map((period, idx) => {
                const representative = timeSlots.find((s) => s.period_number === period);
                const isLast = idx === periods.length - 1;
                return (
                  <tr key={period} className={`group ${isLast ? '' : 'border-b border-slate-100'} hover:bg-slate-50/50 transition-colors`}>
                    <td className="p-4 align-middle bg-slate-50/30 border-r border-slate-100">
                      <div className="flex flex-col">
                        <span className="font-semibold text-slate-700">{representative?.label}</span>
                        <span className="text-xs text-slate-500 font-medium">
                          {representative?.start_time?.slice(0, 5)} - {representative?.end_time?.slice(0, 5)}
                        </span>
                      </div>
                    </td>
                    {days.map((day) => {
                      const slot = slotFor(day, period);
                      const entry = slot ? entryMap[slot.id] : undefined;
                      
                      if (!slot) return <td key={day} className="p-2 align-middle border-l border-slate-100" />;
                      
                      if (slot.is_break) {
                        return (
                          <td key={day} className="p-2 align-middle border-l border-slate-100 bg-slate-50/50">
                            <div className="flex items-center justify-center h-full">
                              <span className="text-xs font-medium tracking-widest uppercase text-slate-400">Break</span>
                            </div>
                          </td>
                        );
                      }

                      const subjectName = entry?.subject?.name;
                      const teacherName = entry?.faculty?.full_name;
                      const colorClass = subjectName && SUBJECT_COLORS[subjectName] ? SUBJECT_COLORS[subjectName] : DEFAULT_COLOR;

                      return (
                        <td
                          key={day}
                          onClick={() => openCell(slot)}
                          className="p-2 align-middle border-l border-slate-100 cursor-pointer group/cell relative"
                        >
                          <div className={`h-full w-full min-h-[70px] rounded-xl p-3 border ${entry ? colorClass : 'border-dashed border-slate-200 bg-slate-50/30 text-slate-400 hover:bg-slate-100/50 hover:border-indigo-300 hover:text-indigo-500'} flex flex-col justify-center items-center text-center shadow-sm transition-all duration-200`}>
                            {entry ? (
                              <>
                                <p className="font-bold text-[13px] leading-tight mb-1 truncate w-full">{subjectName || "—"}</p>
                                <p className="text-[11px] opacity-80 font-medium w-full truncate">{teacherName || "—"}</p>
                                {/* Edit overlay on hover */}
                                <div className="absolute inset-2 bg-indigo-900/10 rounded-xl opacity-0 group-hover/cell:opacity-100 transition-opacity flex items-center justify-center backdrop-blur-[1px]">
                                  <span className="bg-white text-indigo-700 text-[10px] font-bold px-2 py-1 rounded shadow-sm">Edit</span>
                                </div>
                              </>
                            ) : (
                              <span className="text-xs font-medium transition-colors">+ Assign</span>
                            )}
                          </div>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <Dialog open={!!activeSlot} onOpenChange={(v) => !v && setActiveSlot(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{activeSlot?.label}</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5">
              <Label>Subject</Label>
              <Select value={draft.subjectId} onValueChange={(v) => setDraft((d) => ({ ...d, subjectId: v }))}>
                <SelectTrigger>
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>None</SelectItem>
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
              <Select value={draft.facultyId} onValueChange={(v) => setDraft((d) => ({ ...d, facultyId: v }))}>
                <SelectTrigger>
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>None</SelectItem>
                  {teachers.map((t) => (
                    <SelectItem key={t.id} value={t.id}>
                      {t.full_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Classroom</Label>
              <Select value={draft.classroomId} onValueChange={(v) => setDraft((d) => ({ ...d, classroomId: v }))}>
                <SelectTrigger>
                  <SelectValue placeholder="None" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>None</SelectItem>
                  {classrooms.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {error ? <p className="text-sm text-destructive">{error}</p> : null}
          </div>
          <DialogFooter className="sm:justify-between">
            <Button variant="outline" onClick={handleClear} disabled={isPending}>
              Clear slot
            </Button>
            <Button onClick={handleSave} disabled={isPending}>
              {isPending ? "Saving..." : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
