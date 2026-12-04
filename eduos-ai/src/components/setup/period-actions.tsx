"use client";

import { useState, useTransition } from "react";
import { MoreHorizontal, Pencil, Trash2 } from "lucide-react";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { deletePeriodAcrossWeek, updatePeriodAcrossWeek } from "@/lib/actions/setup";

export function PeriodActions({
  campusId,
  periodNumber,
  initialData,
}: {
  campusId: string;
  periodNumber: number;
  initialData?: {
    label: string;
    startTime: string;
    endTime: string;
    isBreak: boolean;
  };
}) {
  const [isPending, startTransition] = useTransition();
  const [isEditOpen, setIsEditOpen] = useState(false);

  function handleDelete() {
    if (!confirm("Are you sure you want to delete this period across all days? This will also remove any timetable assignments for this period.")) return;
    
    startTransition(async () => {
      await deletePeriodAcrossWeek(campusId, periodNumber);
    });
  }

  async function handleEditSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    formData.append("campusId", campusId);
    formData.append("periodNumber", periodNumber.toString());
    
    startTransition(async () => {
      await updatePeriodAcrossWeek(formData);
      setIsEditOpen(false);
    });
  }

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="ghost" size="icon" className="h-8 w-8" disabled={isPending}>
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => setIsEditOpen(true)}>
            <Pencil className="mr-2 h-4 w-4" />
            Edit
          </DropdownMenuItem>
          <DropdownMenuItem 
            className="text-destructive focus:bg-destructive/10 focus:text-destructive"
            onClick={handleDelete}
          >
            <Trash2 className="mr-2 h-4 w-4" />
            Delete
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={isEditOpen} onOpenChange={setIsEditOpen}>
        <DialogContent>
          <form onSubmit={handleEditSubmit}>
            <DialogHeader>
              <DialogTitle>Edit Period {periodNumber}</DialogTitle>
              <DialogDescription>
                Update the timing and details for this period across the entire week.
              </DialogDescription>
            </DialogHeader>
            <div className="grid gap-4 py-4">
              <div className="grid gap-2">
                <Label htmlFor={`edit-label-${periodNumber}`}>Period label</Label>
                <Input id={`edit-label-${periodNumber}`} name="label" defaultValue={initialData?.label} required />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="grid gap-2">
                  <Label htmlFor={`edit-start-${periodNumber}`}>Start time</Label>
                  <Input id={`edit-start-${periodNumber}`} name="startTime" type="time" defaultValue={initialData?.startTime} required />
                </div>
                <div className="grid gap-2">
                  <Label htmlFor={`edit-end-${periodNumber}`}>End time</Label>
                  <Input id={`edit-end-${periodNumber}`} name="endTime" type="time" defaultValue={initialData?.endTime} required />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input 
                  type="checkbox" 
                  id={`edit-isBreak-${periodNumber}`} 
                  name="isBreak" 
                  defaultChecked={initialData?.isBreak}
                  className="rounded border-gray-300"
                />
                <Label htmlFor={`edit-isBreak-${periodNumber}`}>This is a break (Lunch, Recess)</Label>
              </div>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsEditOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={isPending}>Save Changes</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
