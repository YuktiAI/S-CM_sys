"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Pencil, Loader2, Trash2 } from "lucide-react";
import { updateExam, deleteExam } from "@/lib/actions/examinations";
import { useRouter } from "next/navigation";

interface ExamEditDialogProps {
  exam: {
    id: string;
    name: string;
    exam_type: string;
    start_date: string | null;
    end_date: string | null;
  };
}

const EXAM_TYPES = [
  { value: "unit_test", label: "Unit Test" },
  { value: "mid_term", label: "Mid-Term" },
  { value: "final", label: "Final" },
  { value: "practical", label: "Practical" },
  { value: "internal_assessment", label: "Internal Assessment" },
];

export function ExamEditDialog({ exam }: ExamEditDialogProps) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [isDeleting, startDeleteTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const result = await updateExam(exam.id, formData);
      if (result?.error) setError(result.error);
      else { setOpen(false); router.refresh(); }
    });
  }

  function handleDelete() {
    if (!confirm("Delete this exam and ALL marks entered? This cannot be undone.")) return;
    startDeleteTransition(async () => {
      await deleteExam(exam.id);
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <button
        onClick={(e) => { e.preventDefault(); e.stopPropagation(); setOpen(true); }}
        className="absolute top-3 right-3 p-1.5 rounded-md bg-background/80 border border-border/50 opacity-0 group-hover:opacity-100 transition-opacity hover:bg-accent z-10"
        title="Edit exam"
      >
        <Pencil className="size-3.5 text-muted-foreground" />
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Exam</DialogTitle>
          </DialogHeader>
          <form action={handleSubmit} className="flex flex-col gap-4 mt-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="name">Exam Name</Label>
              <Input id="name" name="name" defaultValue={exam.name} required />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label>Exam Type</Label>
              <Select name="exam_type" defaultValue={exam.exam_type}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {EXAM_TYPES.map(t => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="start_date">Start Date</Label>
                <Input id="start_date" name="start_date" type="date" defaultValue={exam.start_date || ""} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="end_date">End Date</Label>
                <Input id="end_date" name="end_date" type="date" defaultValue={exam.end_date || ""} />
              </div>
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <div className="flex justify-between gap-2 pt-2">
              <Button type="button" variant="destructive" size="sm" onClick={handleDelete} disabled={isDeleting} className="gap-1.5">
                {isDeleting ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                Delete Exam
              </Button>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
                <Button type="submit" size="sm" disabled={isPending} className="gap-1.5">
                  {isPending && <Loader2 className="size-3.5 animate-spin" />}
                  Save
                </Button>
              </div>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
