"use client";

import { useState } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { formatCurrencyINR, formatDate, initials } from "@/lib/utils";
import type { StudentProfile } from "@/lib/data/students";
import { LinkParentDialog } from "./link-parent-dialog";
import Link from "next/link";
import { Printer, FileText } from "lucide-react";
import { FileUpload } from "@/components/ui/file-upload";
import { StudentEditForm } from "./student-edit-form";

const INVOICE_VARIANT: Record<string, "success" | "warning" | "destructive" | "secondary"> = {
  paid: "success",
  partially_paid: "warning",
  overdue: "destructive",
  unpaid: "secondary",
  cancelled: "secondary",
};

export function StudentProfileView({ 
  student, 
  exams = [] 
}: { 
  student: StudentProfile;
  exams?: any[];
}) {
  const fullName = `${student.first_name} ${student.last_name || ""}`.trim();

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-4">
        <Avatar className="size-14">
          <AvatarFallback className="text-lg">{initials(fullName)}</AvatarFallback>
        </Avatar>
        <div>
          <h1 className="text-xl font-semibold">{fullName}</h1>
          <p className="text-sm text-muted-foreground">
            {student.student_number}
            {student.enrollment?.class ? ` · ${student.enrollment.class.name}` : ""}
            {student.enrollment?.section ? ` - ${student.enrollment.section.name}` : ""}
            {student.enrollment?.roll_number ? ` · Roll no. ${student.enrollment.roll_number}` : ""}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-3">
          <Badge variant={student.status === "active" ? "success" : "secondary"}>
            {student.status}
          </Badge>
          <Link 
            href={`/print/id-card/${student.id}`} 
            target="_blank"
            className="inline-flex items-center justify-center gap-2 rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent hover:text-accent-foreground"
          >
            <Printer className="h-3.5 w-3.5" />
            Print ID Card
          </Link>
          <Link 
            href={`/print/tc/${student.id}`} 
            target="_blank"
            className="inline-flex items-center justify-center gap-2 rounded-md border border-input bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent hover:text-accent-foreground"
          >
            <FileText className="h-3.5 w-3.5" />
            Print TC
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Attendance</p>
            <p className="mt-1 text-2xl font-semibold">{student.attendance_pct ?? "—"}%</p>
            <Progress value={student.attendance_pct ?? 0} className="mt-3" />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Fees outstanding</p>
            <p className="mt-1 text-2xl font-semibold">
              {formatCurrencyINR(student.invoices.reduce((sum, i) => sum + i.due_amount, 0))}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-xs text-muted-foreground">Date of birth</p>
            <p className="mt-1 text-2xl font-semibold">
              {student.date_of_birth ? formatDate(student.date_of_birth) : "—"}
            </p>
          </CardContent>
        </Card>
      </div>

      <Tabs defaultValue="details">
        <TabsList>
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="parents">Parents & Guardians</TabsTrigger>
          <TabsTrigger value="fees">Fees & Invoices</TabsTrigger>
          <TabsTrigger value="exams">Exams & Reports</TabsTrigger>
          <TabsTrigger value="documents">Documents</TabsTrigger>
        </TabsList>
        <TabsContent value="exams">
          <Card>
            <CardHeader>
              <CardTitle>Academic Reports</CardTitle>
            </CardHeader>
            <CardContent>
              {exams.length === 0 ? (
                <p className="text-sm text-muted-foreground py-4">No examination records found for this student.</p>
              ) : (
                <div className="flex flex-col gap-3">
                  {exams.map((exam) => (
                    <div key={exam.exam_id} className="flex items-center justify-between p-4 border rounded-lg bg-card">
                      <div>
                        <p className="font-medium">{exam.exam_name}</p>
                        <p className="text-xs text-muted-foreground">{exam.start_date ? new Date(exam.start_date).toLocaleDateString() : "No Date"}</p>
                      </div>
                      <Link 
                        href={`/print/report-card/${student.id}/${exam.exam_id}`} 
                        target="_blank"
                        className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium shadow-sm hover:bg-accent hover:text-accent-foreground"
                      >
                        <FileText className="mr-2 h-4 w-4" />
                        Print Report
                      </Link>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="fees">
          <Card>
            <CardHeader>
              <CardTitle>Invoices</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Invoice</TableHead>
                    <TableHead>Due date</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Paid</TableHead>
                    <TableHead>Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {student.invoices.map((inv) => (
                    <TableRow key={inv.id}>
                      <TableCell className="font-medium">{inv.invoice_number}</TableCell>
                      <TableCell>{inv.due_date ? formatDate(inv.due_date) : "—"}</TableCell>
                      <TableCell>{formatCurrencyINR(inv.total_amount)}</TableCell>
                      <TableCell>{formatCurrencyINR(inv.paid_amount)}</TableCell>
                      <TableCell>
                        <Badge variant={INVOICE_VARIANT[inv.status]}>{inv.status.replace("_", " ")}</Badge>
                      </TableCell>
                    </TableRow>
                  ))}
                  {student.invoices.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={5} className="py-8 text-center text-sm text-muted-foreground">
                        No invoices yet.
                      </TableCell>
                    </TableRow>
                  ) : null}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="details">
          <Card>
            <CardContent className="p-5">
              <StudentEditForm student={{ ...student, parent_phone: student.parent_phone ?? null }} />
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="parents">
          <Card>
            <CardHeader>
              <CardTitle>Parent / Guardian Portal Access</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground mb-4">
                Set a Phone Number and a 4-digit PIN. The parent can use these credentials to log in and view their child's attendance and fees.
              </p>
              <form action={async (formData) => {
                const { updateStudentParentAuth } = await import("@/lib/actions/students");
                await updateStudentParentAuth(student.id, formData);
              }} className="flex items-end gap-4 max-w-lg">
                <div className="grid gap-2 flex-1">
                  <label className="text-sm font-medium">Parent Phone Number</label>
                  <input 
                    name="phone"
                    defaultValue={student.parent_phone || ""}
                    placeholder="e.g. 9876543210"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background" 
                    required 
                  />
                </div>
                <div className="grid gap-2 w-32">
                  <label className="text-sm font-medium">4-Digit PIN</label>
                  <input 
                    name="pin"
                    type="password"
                    maxLength={4}
                    defaultValue={student.parent_pin || ""}
                    placeholder="****"
                    className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background" 
                    required 
                  />
                </div>
                <button 
                  type="submit"
                  className="h-10 px-4 py-2 bg-primary text-primary-foreground hover:bg-primary/90 inline-flex items-center justify-center whitespace-nowrap rounded-md text-sm font-medium"
                >
                  Save Access
                </button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="documents">
          <Card>
            <CardHeader>
              <CardTitle>Student Documents</CardTitle>
            </CardHeader>
            <CardContent>
              <form action={async (formData) => {
                const { addStudentDocument } = await import("@/lib/actions/students");
                await addStudentDocument(student.institution_id, student.id, formData);
              }}>
                <div className="flex flex-col gap-4 max-w-md">
                  <div className="border border-border rounded-lg p-4 bg-muted/20">
                    <p className="text-sm font-medium mb-3">Upload New Document</p>
                    <FileUpload 
                      onUploadSuccess={() => {}} 
                      folder={`student-docs/${student.id}`} 
                    />
                    <input type="hidden" name="file_url" id="hidden_file_url" />
                    <button 
                      type="submit" 
                      onClick={(e) => {
                        const fileEl = e.currentTarget.parentElement?.querySelector('a[target="_blank"]') as HTMLAnchorElement;
                        if (!fileEl) {
                          e.preventDefault();
                          alert("Please upload a file first");
                          return;
                        }
                        (document.getElementById('hidden_file_url') as HTMLInputElement).value = fileEl.href;
                      }}
                      className="mt-4 w-full inline-flex h-9 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
                    >
                      Save Document
                    </button>
                  </div>
                </div>
              </form>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
