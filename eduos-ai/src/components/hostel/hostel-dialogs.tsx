"use client";

import { useState, useTransition } from "react";
import { Plus, BedDouble, LogOut, Building2, DoorOpen } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { allocateBed, vacateBed, createHostel, createHostelRoom } from "@/lib/actions/tasks-payroll";

export interface HostelRoomOption {
  id: string;
  room_number: string;
  capacity: number;
  occupied_beds: number;
  hostel_name: string;
}

export interface HostelStudentOption {
  id: string;
  first_name: string;
  last_name: string | null;
  student_number: string;
}

export function AllocateBedDialog({
  rooms,
  students,
}: {
  rooms: HostelRoomOption[];
  students: HostelStudentOption[];
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [roomId, setRoomId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [bedLabel, setBedLabel] = useState("A");
  const [error, setError] = useState<string | null>(null);

  const availableRooms = rooms.filter((r) => r.occupied_beds < r.capacity);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!roomId || !studentId) {
      setError("Student and room are required.");
      return;
    }
    setError(null);
    const fd = new FormData(e.currentTarget);
    fd.set("room_id", roomId);
    fd.set("student_id", studentId);
    fd.set("bed_label", bedLabel.trim() || "A");
    startTransition(async () => {
      const result = await allocateBed(fd);
      if (result.error) {
        setError(result.error);
        return;
      }
      setOpen(false);
      setRoomId("");
      setStudentId("");
      setBedLabel("A");
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-2">
          <Plus className="size-4" /> Allocate Bed
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BedDouble className="size-4" /> Allocate Bed to Student
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-2">
          <div className="flex flex-col gap-1.5">
            <Label>Student *</Label>
            <Select value={studentId} onValueChange={setStudentId}>
              <SelectTrigger>
                <SelectValue placeholder="Select student..." />
              </SelectTrigger>
              <SelectContent>
                {students.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.first_name} {s.last_name || ""} ({s.student_number})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Room *</Label>
            <Select value={roomId} onValueChange={setRoomId}>
              <SelectTrigger>
                <SelectValue placeholder={availableRooms.length ? "Select available room..." : "No vacant rooms"} />
              </SelectTrigger>
              <SelectContent>
                {availableRooms.map((r) => (
                  <SelectItem key={r.id} value={r.id}>
                    {r.hostel_name} — Room {r.room_number} ({r.occupied_beds}/{r.capacity})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="bed_label">Bed Label *</Label>
              <Input
                id="bed_label"
                name="bed_label"
                value={bedLabel}
                onChange={(e) => setBedLabel(e.target.value)}
                placeholder="e.g. A, B, 1"
                required
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="check_in_date">Check-in Date *</Label>
              <Input
                id="check_in_date"
                name="check_in_date"
                type="date"
                required
                defaultValue={new Date().toISOString().slice(0, 10)}
              />
            </div>
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending || availableRooms.length === 0}>
              {pending ? "Allocating..." : "Allocate"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function VacateBedButton({ allocationId }: { allocationId: string }) {
  const [pending, startTransition] = useTransition();

  return (
    <Button
      size="sm"
      variant="ghost"
      className="text-destructive hover:text-destructive hover:bg-destructive/10 gap-1.5"
      disabled={pending}
      onClick={() => {
        startTransition(async () => {
          await vacateBed(allocationId);
        });
      }}
    >
      <LogOut className="size-3.5" />
      {pending ? "Vacating..." : "Vacate"}
    </Button>
  );
}

export function CreateHostelDialog() {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [genderType, setGenderType] = useState("mixed");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    fd.set("gender_type", genderType);
    startTransition(async () => {
      const result = await createHostel(fd);
      if (result.error) {
        setError(result.error);
        return;
      }
      setOpen(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="gap-2">
          <Building2 className="size-4" /> Add Hostel
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Add Hostel Building</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="hostel-name">Hostel Name *</Label>
            <Input id="hostel-name" name="name" placeholder="e.g. North Boys Hostel" required />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Category *</Label>
            <Select value={genderType} onValueChange={setGenderType}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="boys">Boys</SelectItem>
                <SelectItem value="girls">Girls</SelectItem>
                <SelectItem value="mixed">Mixed</SelectItem>
              </SelectContent>
            </Select>
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Creating..." : "Create Hostel"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function CreateHostelRoomDialog({ hostels }: { hostels: { id: string; name: string }[] }) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [hostelId, setHostelId] = useState(hostels[0]?.id || "");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!hostelId) {
      setError("Please select a hostel.");
      return;
    }
    setError(null);
    const fd = new FormData(e.currentTarget);
    fd.set("hostel_id", hostelId);
    startTransition(async () => {
      const result = await createHostelRoom(fd);
      if (result.error) {
        setError(result.error);
        return;
      }
      setOpen(false);
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline" className="gap-2" disabled={hostels.length === 0}>
          <DoorOpen className="size-4" /> Add Room
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Add Hostel Room</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-2">
          <div className="flex flex-col gap-1.5">
            <Label>Hostel *</Label>
            <Select value={hostelId} onValueChange={setHostelId}>
              <SelectTrigger>
                <SelectValue placeholder="Select hostel..." />
              </SelectTrigger>
              <SelectContent>
                {hostels.map((h) => (
                  <SelectItem key={h.id} value={h.id}>
                    {h.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="room_number">Room No. *</Label>
              <Input id="room_number" name="room_number" placeholder="e.g. 101" required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="capacity">Capacity *</Label>
              <Input id="capacity" name="capacity" type="number" min="1" defaultValue="2" required />
            </div>
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Adding..." : "Add Room"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
