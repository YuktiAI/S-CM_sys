"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Pencil, Loader2, Trash2 } from "lucide-react";
import { updateEmployee, deactivateEmployee } from "@/lib/actions/hr";
import { useRouter } from "next/navigation";

interface EmployeeEditDialogProps {
  employee: {
    id: string;
    employee_number: string;
    designation?: string | null;
    department?: string | null;
    joining_date?: string | null;
    status: string;
    salary?: number | null;
    app_user?: { full_name: string; email?: string; role?: string } | null;
  };
}

export function EmployeeEditDialog({ employee }: EmployeeEditDialogProps) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [isDeactivating, startDeactivateTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const result = await updateEmployee(employee.id, formData);
      if (result?.error) setError(result.error);
      else { setOpen(false); router.refresh(); }
    });
  }

  function handleDeactivate() {
    if (!confirm(`${employee.status === "active" ? "Deactivate" : "Reactivate"} this employee?`)) return;
    startDeactivateTransition(async () => {
      await deactivateEmployee(employee.id, employee.status === "active" ? "inactive" : "active");
      router.refresh();
    });
  }

  return (
    <>
      <Button size="sm" variant="ghost" className="h-7 gap-1 text-xs" onClick={() => setOpen(true)}>
        <Pencil className="size-3" /> Edit
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Edit Employee — {employee.app_user?.full_name || employee.employee_number}</DialogTitle>
          </DialogHeader>
          <form action={handleSubmit} className="flex flex-col gap-4 mt-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="designation">Designation</Label>
                <Input id="designation" name="designation" defaultValue={employee.designation || ""} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="department">Department</Label>
                <Input id="department" name="department" defaultValue={employee.department || ""} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="salary">Salary (₹)</Label>
                <Input id="salary" name="salary" type="number" defaultValue={employee.salary || ""} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="joining_date">Joining Date</Label>
                <Input id="joining_date" name="joining_date" type="date" defaultValue={employee.joining_date || ""} />
              </div>
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <div className="flex justify-between gap-2 pt-2">
              <Button type="button" variant={employee.status === "active" ? "destructive" : "outline"} size="sm"
                onClick={handleDeactivate} disabled={isDeactivating} className="gap-1.5">
                {isDeactivating ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                {employee.status === "active" ? "Deactivate" : "Reactivate"}
              </Button>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" size="sm" disabled={isPending} className="gap-1.5">
                  {isPending && <Loader2 className="size-3.5 animate-spin" />}
                  Save Changes
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
