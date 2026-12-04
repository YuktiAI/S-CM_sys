"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Plus, UserPlus } from "lucide-react";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { createStudent } from "@/lib/actions/students";

export function AddStudentDialog({ classes }: { classes: any[] }) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const [selectedClassId, setSelectedClassId] = useState<string>("");

  const selectedClass = classes.find(c => c.id === selectedClassId);
  const sections = selectedClass?.sections || [];

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const result = await createStudent(formData);
      if (result?.error) {
        setError(result.error);
      } else {
        setOpen(false);
      }
    });
  }

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button className="gap-2 bg-blue-600 hover:bg-blue-700">
          <UserPlus className="size-4" />
          Add Student
        </Button>
      </SheetTrigger>
      <SheetContent className="sm:max-w-md overflow-y-auto">
        <SheetHeader>
          <SheetTitle>Enroll New Student</SheetTitle>
          <SheetDescription>
            Manually register a new student and assign them to a class.
          </SheetDescription>
        </SheetHeader>
        
        <form action={handleSubmit} className="flex flex-col gap-6 mt-6">
          <div className="flex flex-col gap-2">
            <Label htmlFor="student_number">Admission / Student No. <span className="text-destructive">*</span></Label>
            <Input id="student_number" name="student_number" placeholder="e.g. STU-2026-001" required />
          </div>
          
          <div className="grid grid-cols-2 gap-4">
            <div className="flex flex-col gap-2">
              <Label htmlFor="first_name">First Name <span className="text-destructive">*</span></Label>
              <Input id="first_name" name="first_name" required />
            </div>
            <div className="flex flex-col gap-2">
              <Label htmlFor="last_name">Last Name</Label>
              <Input id="last_name" name="last_name" />
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="email">Email Address</Label>
            <Input id="email" name="email" type="email" placeholder="student@example.com" />
          </div>

          <div className="flex flex-col gap-2">
            <Label htmlFor="parent_phone">Parent Phone Number</Label>
            <Input id="parent_phone" name="parent_phone" type="tel" />
          </div>

          <div className="flex flex-col gap-4 border-t pt-4">
            <h4 className="text-sm font-medium">Academic Assignment</h4>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="class_id">Class / Grade</Label>
                <Select name="class_id" onValueChange={setSelectedClassId} required>
                  <SelectTrigger>
                    <SelectValue placeholder="Select class" />
                  </SelectTrigger>
                  <SelectContent>
                    {classes.map(c => (
                      <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="flex flex-col gap-2">
                <Label htmlFor="section_id">Section</Label>
                <Select name="section_id" disabled={!selectedClassId || sections.length === 0}>
                  <SelectTrigger>
                    <SelectValue placeholder="Select section" />
                  </SelectTrigger>
                  <SelectContent>
                    {sections.map((s: any) => (
                      <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>

          {error && (
            <div className="p-3 bg-destructive/10 text-destructive text-sm rounded-md border border-destructive/20">
              {error}
            </div>
          )}

          <div className="flex gap-2 justify-end mt-4">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? "Enrolling..." : "Enroll Student"}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
