"use client";

import { useState, useTransition } from "react";
import { Plus, Bus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { assignStudentToRoute, createRoute, createVehicle, createDriver } from "@/lib/actions/tasks-payroll";

interface RouteOption { id: string; name: string; code: string; stops: { id: string; stop_name: string }[] }
interface StudentOption { id: string; first_name: string; last_name: string; student_number: string }

export function AssignStudentDialog({
  routes,
  students,
}: {
  routes: RouteOption[];
  students: StudentOption[];
}) {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [routeId, setRouteId] = useState("");
  const [studentId, setStudentId] = useState("");
  const [stopId, setStopId] = useState("");
  const [error, setError] = useState<string | null>(null);

  const selectedRoute = routes.find((r) => r.id === routeId);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId || !routeId) { setError("Student and route are required"); return; }
    setError(null);
    const fd = new FormData();
    fd.set("student_id", studentId);
    fd.set("route_id", routeId);
    if (stopId) fd.set("stop_id", stopId);
    startTransition(async () => {
      const result = await assignStudentToRoute(fd);
      if (result.error) { setError(result.error); return; }
      setOpen(false);
      setStudentId(""); setRouteId(""); setStopId("");
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" className="gap-2"><Plus className="size-4" /> Assign Student</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2"><Bus className="size-4" /> Assign Student to Route</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-2">
          <div className="flex flex-col gap-1.5">
            <Label>Student *</Label>
            <Select value={studentId} onValueChange={setStudentId}>
              <SelectTrigger><SelectValue placeholder="Select student…" /></SelectTrigger>
              <SelectContent>
                {students.map((s) => (
                  <SelectItem key={s.id} value={s.id}>
                    {s.first_name} {s.last_name} ({s.student_number})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="flex flex-col gap-1.5">
            <Label>Route *</Label>
            <Select value={routeId} onValueChange={(v) => { setRouteId(v); setStopId(""); }}>
              <SelectTrigger><SelectValue placeholder="Select route…" /></SelectTrigger>
              <SelectContent>
                {routes.map((r) => (
                  <SelectItem key={r.id} value={r.id}>{r.name} ({r.code})</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          {selectedRoute && selectedRoute.stops.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <Label>Pickup Stop</Label>
              <Select value={stopId} onValueChange={setStopId}>
                <SelectTrigger><SelectValue placeholder="Select stop (optional)…" /></SelectTrigger>
                <SelectContent>
                  {selectedRoute.stops.map((s) => (
                    <SelectItem key={s.id} value={s.id}>{s.stop_name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Assign"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddRouteDialog() {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = await createRoute(fd);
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
        <Button size="sm" variant="outline" className="gap-2"><Plus className="size-4" /> Add Route</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Add Transport Route</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="name">Route Name *</Label>
            <Input id="name" name="name" required placeholder="e.g. North Campus Route" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="code">Code *</Label>
            <Input id="code" name="code" required placeholder="e.g. NC-01" />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Add Route"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddVehicleDialog() {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [vehicleType, setVehicleType] = useState("bus");
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    fd.set("vehicle_type", vehicleType);
    startTransition(async () => {
      const result = await createVehicle(fd);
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
          <Plus className="size-4" /> Add Vehicle
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Register Fleet Vehicle</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="registration_number">Registration Number *</Label>
            <Input id="registration_number" name="registration_number" required placeholder="e.g. KA-01-AB-1234" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-1.5">
              <Label>Type *</Label>
              <Select value={vehicleType} onValueChange={setVehicleType}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bus">Bus</SelectItem>
                  <SelectItem value="minibus">Minibus</SelectItem>
                  <SelectItem value="van">Van</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="vehicle-capacity">Capacity</Label>
              <Input id="vehicle-capacity" name="capacity" type="number" min="1" defaultValue="40" />
            </div>
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending ? "Saving..." : "Add Vehicle"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

export function AddDriverDialog() {
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = await createDriver(fd);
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
          <Plus className="size-4" /> Add Driver
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Add Transport Driver</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4 pt-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="driver-name">Full Name *</Label>
            <Input id="driver-name" name="full_name" required placeholder="e.g. Ramesh Kumar" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="license_number">License Number</Label>
            <Input id="license_number" name="license_number" placeholder="e.g. DL-04-2021001" />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="driver-phone">Phone</Label>
            <Input id="driver-phone" name="phone" placeholder="e.g. 9876543210" />
          </div>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={pending}>{pending ? "Saving..." : "Add Driver"}</Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
