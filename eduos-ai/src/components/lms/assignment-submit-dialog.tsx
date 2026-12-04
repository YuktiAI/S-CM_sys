"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { Upload, Loader2, CheckCircle, FileText, Calendar, BookOpen } from "lucide-react";
import { submitAssignment } from "@/lib/actions/lms";
import { useRouter } from "next/navigation";

interface AssignmentSubmitDialogProps {
  assignment: {
    id: string;
    title: string;
    description: string | null;
    due_date: string | null;
    max_marks: number | null;
    course?: { title: string } | null;
  };
  existingSubmission?: {
    id: string;
    content: string | null;
    submitted_at: string;
    marks_obtained: number | null;
    feedback: string | null;
    status: string;
  } | null;
}

export function AssignmentSubmitDialog({ assignment, existingSubmission }: AssignmentSubmitDialogProps) {
  const [open, setOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();

  const isOverdue = assignment.due_date && new Date(assignment.due_date) < new Date();
  const isGraded = existingSubmission?.status === "graded";
  const isSubmitted = !!existingSubmission;

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const result = await submitAssignment(assignment.id, formData);
      if (result?.error) setError(result.error);
      else { setOpen(false); router.refresh(); }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          size="sm"
          variant={isSubmitted ? "outline" : "default"}
          className="gap-1.5"
        >
          {isSubmitted ? (
            isGraded ? <><CheckCircle className="size-3.5 text-green-500" /> View Grade</> : <><FileText className="size-3.5" /> View Submission</>
          ) : (
            <><Upload className="size-3.5" /> Submit</>
          )}
        </Button>
      </DialogTrigger>

      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <BookOpen className="size-5" /> {assignment.title}
          </DialogTitle>
          <div className="flex flex-wrap gap-2 mt-1">
            {assignment.course && (
              <Badge variant="outline" className="text-xs">{assignment.course.title}</Badge>
            )}
            {assignment.max_marks && (
              <Badge variant="outline" className="text-xs">Max: {assignment.max_marks} marks</Badge>
            )}
            {assignment.due_date && (
              <Badge variant={isOverdue ? "destructive" : "secondary"} className="text-xs">
                <Calendar className="size-3 mr-1" />
                Due: {new Date(assignment.due_date).toLocaleDateString("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}
              </Badge>
            )}
          </div>
        </DialogHeader>

        {assignment.description && (
          <div className="rounded-md bg-muted/40 border p-3 text-sm text-muted-foreground">
            {assignment.description}
          </div>
        )}

        {/* Show existing graded result */}
        {isGraded && existingSubmission && (
          <div className="rounded-md bg-green-50 border border-green-200 p-4 space-y-2">
            <div className="flex items-center justify-between">
              <p className="font-semibold text-green-800 flex items-center gap-2">
                <CheckCircle className="size-4" /> Graded
              </p>
              {existingSubmission.marks_obtained !== null && (
                <Badge className="bg-green-100 text-green-800 border-green-300">
                  {existingSubmission.marks_obtained} / {assignment.max_marks} marks
                </Badge>
              )}
            </div>
            {existingSubmission.feedback && (
              <p className="text-sm text-green-700">
                <span className="font-medium">Feedback:</span> {existingSubmission.feedback}
              </p>
            )}
            {existingSubmission.content && (
              <div className="mt-2 pt-2 border-t border-green-200">
                <p className="text-xs font-medium text-green-700 mb-1">Your submission:</p>
                <p className="text-sm text-green-800 whitespace-pre-line">{existingSubmission.content}</p>
              </div>
            )}
          </div>
        )}

        {/* Show submitted but not graded */}
        {isSubmitted && !isGraded && existingSubmission && (
          <div className="rounded-md bg-blue-50 border border-blue-200 p-4 space-y-2">
            <p className="font-semibold text-blue-800">Submitted — Awaiting Grade</p>
            <p className="text-xs text-blue-600">
              Submitted on {new Date(existingSubmission.submitted_at).toLocaleString("en-IN")}
            </p>
            {existingSubmission.content && (
              <p className="text-sm text-blue-800 whitespace-pre-line border-t border-blue-200 pt-2 mt-2">
                {existingSubmission.content}
              </p>
            )}
          </div>
        )}

        {/* Submit form — only shown if not yet submitted */}
        {!isSubmitted && (
          <form action={handleSubmit} className="space-y-4">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="submission_text">Your Answer / Response</Label>
              <Textarea
                id="submission_text"
                name="submission_text"
                placeholder="Write your answer here, or describe your attached work…"
                rows={5}
                required
              />
            </div>
            <div className="flex flex-col gap-1">
              <Label htmlFor="file_url" className="text-sm">Attachment URL <span className="text-muted-foreground">(optional)</span></Label>
              <input
                id="file_url"
                name="file_url"
                type="url"
                placeholder="https://drive.google.com/..."
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            {isOverdue && (
              <p className="text-xs text-destructive">⚠ This assignment is past due. Late submissions may not be accepted.</p>
            )}
            {error && <p className="text-sm text-destructive">{error}</p>}

            <div className="flex justify-end gap-2 pt-1">
              <Button type="button" variant="outline" size="sm" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="submit" size="sm" disabled={isPending} className="gap-1.5">
                {isPending ? <Loader2 className="size-3.5 animate-spin" /> : <Upload className="size-3.5" />}
                {isPending ? "Submitting…" : "Submit Assignment"}
              </Button>
            </div>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
