"use client";

import { BookOpen, Calendar, CheckCircle, ArrowRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { AssignmentSubmitDialog } from "./assignment-submit-dialog";

const DUE_STATUS = (due: string | null) => {
  if (!due) return null;
  const d = new Date(due);
  const now = new Date();
  const diffDays = Math.ceil((d.getTime() - now.getTime()) / 86400000);
  if (diffDays < 0) return { label: "Overdue", variant: "destructive" as const };
  if (diffDays <= 2) return { label: `Due in ${diffDays}d`, variant: "warning" as const };
  return { label: `Due ${d.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`, variant: "secondary" as const };
};

export function AssignmentsClient({
  assignments,
  role,
  submissionsMap = {},
}: {
  assignments: any[];
  role: string;
  submissionsMap?: Record<string, any>;
}) {
  const isStudent = role === "student";
  const isStaff = !isStudent;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold flex items-center gap-2">
            <BookOpen className="size-5" /> Assignments
          </h1>
          <p className="text-sm text-muted-foreground">{assignments.length} assignments found</p>
        </div>
        {isStaff && (
          <Link href="/dashboard/lms">
            <Button variant="outline" className="gap-2">
              <ArrowRight className="size-4" /> Go to Courses to add assignments
            </Button>
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {assignments.map((assignment) => {
          const dueStatus = DUE_STATUS(assignment.due_date);
          const submission = submissionsMap[assignment.id] || null;
          const isSubmitted = !!submission;
          const isGraded = submission?.status === "graded";

          return (
            <Card key={assignment.id} className="flex flex-col hover:shadow-md transition-shadow">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-base line-clamp-2 leading-snug">{assignment.title}</CardTitle>
                  {isSubmitted && (
                    <CheckCircle className={`size-4 flex-shrink-0 mt-0.5 ${isGraded ? "text-green-500" : "text-blue-400"}`} />
                  )}
                </div>
                <div className="text-xs text-muted-foreground mt-1 font-medium text-primary line-clamp-1">
                  {assignment.course?.title}
                </div>
              </CardHeader>

              <CardContent className="flex-1 pb-3">
                <p className="text-sm text-muted-foreground line-clamp-2 mb-4">
                  {assignment.description || "No description provided."}
                </p>
                <div className="flex flex-wrap gap-2 text-xs">
                  {assignment.max_marks && (
                    <Badge variant="outline">{assignment.max_marks} marks</Badge>
                  )}
                  {dueStatus && (
                    <Badge variant={dueStatus.variant}>
                      <Calendar className="size-3 mr-1" />
                      {dueStatus.label}
                    </Badge>
                  )}
                  {isGraded && submission?.marks_awarded !== null && (
                    <Badge className="bg-green-100 text-green-800 border-green-300">
                      Graded: {submission.marks_awarded}/{assignment.max_marks}
                    </Badge>
                  )}
                </div>
              </CardContent>

              {isStudent && (
                <CardFooter className="pt-0 border-t mt-2 py-3">
                  <AssignmentSubmitDialog
                    assignment={assignment}
                    existingSubmission={submission}
                  />
                </CardFooter>
              )}
            </Card>
          );
        })}

        {assignments.length === 0 && (
          <Card className="sm:col-span-2 lg:col-span-3">
            <CardContent className="py-12 text-center text-sm text-muted-foreground">
              No assignments found.
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
