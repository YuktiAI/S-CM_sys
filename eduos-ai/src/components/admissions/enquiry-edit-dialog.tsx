"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Pencil, Loader2, Trash2, X } from "lucide-react";
import { updateEnquiry, deleteEnquiry } from "@/lib/actions/admissions";
import { useRouter } from "next/navigation";

interface EnquiryEditDialogProps {
  enquiry: {
    id: string;
    student_name: string;
    parent_name: string | null;
    phone: string;
    email: string | null;
    source: string | null;
  };
}

export function EnquiryEditDialog({ enquiry }: EnquiryEditDialogProps) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [isDeleting, startDeleteTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const result = await updateEnquiry(enquiry.id, formData);
      if (result?.error) setError(result.error);
      else { setOpen(false); router.refresh(); }
    });
  }

  function handleDelete() {
    if (!confirm("Delete this enquiry? This cannot be undone.")) return;
    startDeleteTransition(async () => {
      await deleteEnquiry(enquiry.id);
      router.refresh();
    });
  }

  return (
    <>
      <Button size="icon" variant="ghost" className="size-6" onClick={() => setOpen(true)}>
        <Pencil className="size-3" />
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Edit Enquiry</DialogTitle>
          </DialogHeader>
          <form action={handleSubmit} className="flex flex-col gap-4 mt-2">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="student_name">Student Name</Label>
              <Input id="student_name" name="student_name" defaultValue={enquiry.student_name} required />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="parent_name">Parent Name</Label>
                <Input id="parent_name" name="parent_name" defaultValue={enquiry.parent_name || ""} />
              </div>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="phone">Phone</Label>
                <Input id="phone" name="phone" type="tel" defaultValue={enquiry.phone} required />
              </div>
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email">Email</Label>
              <Input id="email" name="email" type="email" defaultValue={enquiry.email || ""} />
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <div className="flex gap-2 justify-between pt-2">
              <Button type="button" variant="destructive" size="sm" onClick={handleDelete} disabled={isDeleting} className="gap-1.5">
                {isDeleting ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                Delete
              </Button>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>
                  <X className="size-3.5 mr-1" /> Cancel
                </Button>
                <Button type="submit" size="sm" disabled={isPending} className="gap-1.5">
                  {isPending ? <Loader2 className="size-3.5 animate-spin" /> : null}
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
