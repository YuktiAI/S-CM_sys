"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Pencil, Loader2, Save, X } from "lucide-react";
import { updateStudent } from "@/lib/actions/students";
import { useRouter } from "next/navigation";

interface StudentEditFormProps {
  student: {
    id: string;
    first_name: string;
    last_name: string | null;
    date_of_birth: string | null;
    gender: string | null;
    blood_group: string | null;
    address: string | null;
    admission_number: string | null;
    parent_phone: string | null;
  };
}

export function StudentEditForm({ student }: StudentEditFormProps) {
  const [editing, setEditing] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const result = await updateStudent(student.id, formData);
      if (result?.error) {
        setError(result.error);
      } else {
        setEditing(false);
        router.refresh();
      }
    });
  }

  if (!editing) {
    return (
      <div className="relative">
        <Button
          size="sm"
          variant="outline"
          className="absolute top-0 right-0 gap-1.5"
          onClick={() => setEditing(true)}
        >
          <Pencil className="size-3.5" /> Edit
        </Button>
        <div className="grid grid-cols-2 gap-4 text-sm pt-2">
          {[
            ["Admission Number", student.admission_number],
            ["Gender", student.gender],
            ["Blood Group", student.blood_group],
            ["Date of Birth", student.date_of_birth],
            ["Parent Phone", student.parent_phone],
            ["Address", student.address],
          ].map(([label, value]) => (
            <div key={label as string}>
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="capitalize">{value || "—"}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <form action={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-2 gap-4">
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="first_name">First Name</Label>
          <Input id="first_name" name="first_name" defaultValue={student.first_name} required />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="last_name">Last Name</Label>
          <Input id="last_name" name="last_name" defaultValue={student.last_name || ""} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="admission_number">Admission Number</Label>
          <Input id="admission_number" name="admission_number" defaultValue={student.admission_number || ""} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="date_of_birth">Date of Birth</Label>
          <Input id="date_of_birth" name="date_of_birth" type="date" defaultValue={student.date_of_birth || ""} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="gender">Gender</Label>
          <Select name="gender" defaultValue={student.gender || ""}>
            <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
            <SelectContent>
              <SelectItem value="male">Male</SelectItem>
              <SelectItem value="female">Female</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="blood_group">Blood Group</Label>
          <Select name="blood_group" defaultValue={student.blood_group || ""}>
            <SelectTrigger><SelectValue placeholder="Select" /></SelectTrigger>
            <SelectContent>
              {["A+", "A-", "B+", "B-", "O+", "O-", "AB+", "AB-"].map(bg => (
                <SelectItem key={bg} value={bg}>{bg}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="parent_phone">Parent Phone</Label>
          <Input id="parent_phone" name="parent_phone" type="tel" defaultValue={student.parent_phone || ""} />
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="address">Address</Label>
          <Input id="address" name="address" defaultValue={student.address || ""} />
        </div>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="flex gap-2 justify-end">
        <Button type="button" variant="outline" size="sm" onClick={() => setEditing(false)} className="gap-1.5">
          <X className="size-3.5" /> Cancel
        </Button>
        <Button type="submit" size="sm" disabled={isPending} className="gap-1.5">
          {isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Save className="size-3.5" />}
          Save Changes
        </Button>
      </div>
    </form>
  );
}
