import Link from "next/link";
import { getMyStudentRecord } from "@/lib/data/portal";
import { getStudentProfile } from "@/lib/data/students";
import { Card, CardContent } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { formatCurrencyINR } from "@/lib/utils";
import type { Session } from "@/lib/data/session";

export async function StudentDashboard({ session }: { session: Session }) {
  const own = await getMyStudentRecord(session.institution.id);
  const student = own ? await getStudentProfile(session.institution.id, own.id) : null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-xl font-semibold">Hi, {session.appUser.full_name.split(" ")[0]}</h1>
        <p className="text-sm text-muted-foreground">Here&apos;s a snapshot of your academic year so far.</p>
      </div>

      {student ? (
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
          <Card className="flex items-center justify-center p-5">
            <Button asChild variant="outline">
              <Link href="/dashboard/my-profile">View full profile</Link>
            </Button>
          </Card>
        </div>
      ) : (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            Your student record hasn&apos;t been linked yet. Contact the school office.
          </CardContent>
        </Card>
      )}
    </div>
  );
}
