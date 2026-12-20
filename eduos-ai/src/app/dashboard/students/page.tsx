import { Suspense } from "react";
import Link from "next/link";
import { Search, Loader2, Plus, FileUp, Users } from "lucide-react";
import { PageHeader } from "@/components/ui/page-header";
import { getSession } from "@/lib/data/session";
import { getStudentsPage } from "@/lib/data/students";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { initials } from "@/lib/utils";

async function StudentsList({ institutionId, q, page }: { institutionId: string; q?: string; page: number }) {
  const { rows: students, total, pageSize } = await getStudentsPage(institutionId, q, page);
  const lastPage = Math.max(1, Math.ceil(total / pageSize));
  const pageHref = (p: number) => {
    const params = new URLSearchParams();
    if (q) params.set("q", q);
    if (p > 1) params.set("page", String(p));
    const qs = params.toString();
    return qs ? `/dashboard/students?${qs}` : "/dashboard/students";
  };

  return (
    <Card className="animate-in fade-in slide-in-from-bottom-4 duration-500 border-border/50 shadow-sm bg-card/50 backdrop-blur-sm">
      <CardContent className="p-0">
        <Table>
          <TableHeader className="bg-muted/30">
            <TableRow>
              <TableHead className="w-[300px]">Student</TableHead>
              <TableHead>Class</TableHead>
              <TableHead>Roll no.</TableHead>
              <TableHead>Attendance</TableHead>
              <TableHead className="text-right">Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {students.map((s) => (
              <TableRow key={s.id} className="cursor-pointer hover:bg-muted/20 transition-colors">
                <TableCell>
                  <Link href={`/dashboard/students/${s.id}`} className="flex items-center gap-3 w-full">
                    <Avatar className="border border-border/50 shadow-sm">
                      <AvatarFallback className="bg-primary/5 text-primary text-xs font-semibold">
                        {initials(`${s.first_name} ${s.last_name || ""}`)}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex flex-col">
                      <p className="font-semibold text-sm">
                        {s.first_name} {s.last_name}
                      </p>
                      <p className="text-[11px] text-muted-foreground font-medium">{s.student_number}</p>
                    </div>
                  </Link>
                </TableCell>
                <TableCell className="text-sm font-medium">
                  {s.enrollment?.class?.name}
                  {s.enrollment?.section ? ` - ${s.enrollment.section.name}` : ""}
                </TableCell>
                <TableCell className="text-muted-foreground">{s.enrollment?.roll_number || "—"}</TableCell>
                <TableCell>
                  {s.attendance_pct !== null ? (
                    <Badge variant="outline" className={s.attendance_pct < 75 ? "text-destructive border-destructive/30 bg-destructive/10" : "text-green-600 border-green-600/30 bg-green-600/10"}>
                      {s.attendance_pct}%
                    </Badge>
                  ) : (
                    "—"
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <Badge variant={s.status === "active" ? "success" : "secondary"} className="capitalize shadow-sm">
                    {s.status}
                  </Badge>
                </TableCell>
              </TableRow>
            ))}
            {students.length === 0 ? (
              <TableRow>
                <TableCell colSpan={5} className="py-12 text-center">
                  <div className="flex flex-col items-center justify-center text-muted-foreground">
                    <p className="font-medium text-sm">No students found.</p>
                  </div>
                </TableCell>
              </TableRow>
            ) : null}
          </TableBody>
        </Table>
        {total > pageSize ? (
          <div className="flex items-center justify-between border-t border-border/50 px-4 py-3 text-sm text-muted-foreground">
            <span>
              Page {Math.min(page, lastPage)} of {lastPage} · {total} students
            </span>
            <div className="flex gap-2">
              {page > 1 ? (
                <Button asChild variant="outline" size="sm">
                  <Link href={pageHref(page - 1)}>Previous</Link>
                </Button>
              ) : null}
              {page < lastPage ? (
                <Button asChild variant="outline" size="sm">
                  <Link href={pageHref(page + 1)}>Next</Link>
                </Button>
              ) : null}
            </div>
          </div>
        ) : null}
      </CardContent>
    </Card>
  );
}

export default async function StudentsPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; page?: string }>;
}) {
  const session = await getSession();
  if (!session) return null;

  const { q, page } = await searchParams;
  const pageNumber = Math.max(1, Number.parseInt(page ?? "1", 10) || 1);

  return (
    <div className="space-y-6">
      <PageHeader
        badge="SIS"
        title="Student Directory"
        description="Manage and view all enrolled students across classes and sections."
        icon={<Users className="size-5" />}
        actions={
          ["super_admin", "institution_owner", "principal", "admin", "admission_officer"].includes(session.appUser.role) ? (
            <>
              <Button asChild variant="outline">
                <Link href="/dashboard/students/import">
                  <FileUp className="size-4 text-slate-500" />
                  Import CSV
                </Link>
              </Button>
              <Button asChild variant="gradient">
                <Link href="/dashboard/students/new">
                  <Plus className="size-4" />
                  Add Student
                </Link>
              </Button>
            </>
          ) : undefined
        }
      />

      <form className="max-w-md w-full">
        <div className="relative group">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground group-hover:text-primary transition-colors" />
          <Input 
            name="q" 
            placeholder="Search by name or student number..." 
            defaultValue={q} 
            className="pl-9 h-10 shadow-sm border-border/50 bg-card/50 backdrop-blur-sm focus-visible:ring-1" 
          />
        </div>
      </form>

      <Suspense fallback={
        <div className="flex h-64 items-center justify-center rounded-xl border border-dashed border-border">
          <div className="flex flex-col items-center gap-2 text-muted-foreground">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm font-medium">Loading students...</p>
          </div>
        </div>
      }>
        <StudentsList key={`${q ?? ""}:${pageNumber}`} institutionId={session.institution.id} q={q} page={pageNumber} />
      </Suspense>
    </div>
  );
}
