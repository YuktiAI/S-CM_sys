import Link from "next/link";
import { getSession } from "@/lib/data/session";
import { getExams, getExamOverviewCounts } from "@/lib/data/examinations";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatDate } from "@/lib/utils";
import { ExamEditDialog } from "@/components/examinations/exam-edit-dialog";
import { ExamCreateDialog } from "@/components/examinations/exam-create-dialog";
import { AiQuestionGeneratorDialog } from "@/components/examinations/ai-question-generator-dialog";
import { PageHeader } from "@/components/ui/page-header";
import { BookOpen, Calendar, Trophy, Users } from "lucide-react";

const TYPE_LABEL: Record<string, string> = {
  unit_test: "Unit Test",
  mid_term: "Mid-Term",
  final: "Final",
  practical: "Practical",
  internal_assessment: "Internal Assessment",
};

export default async function ExaminationsPage() {
  const session = await getSession();
  if (!session) return null;

  const [exams, counts] = await Promise.all([
    getExams(session.institution.id),
    getExamOverviewCounts(session.institution.id),
  ]);

  return (
    <div className="flex flex-col gap-6 pb-10">
      <PageHeader
        badge="ACADEMICS"
        title="Examinations"
        description="Manage examination schedules, student report cards, and generate question papers with EduOS AI."
        icon={<Trophy className="size-5" />}
        actions={
          session.appUser.role !== "student" && session.appUser.role !== "parent" ? (
            <>
              <ExamCreateDialog />
              <AiQuestionGeneratorDialog />
            </>
          ) : undefined
        }
      />

      {/* Stats Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card className="border-indigo-100/50 shadow-sm bg-white/50 hover:bg-white transition-colors">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="bg-indigo-100 p-3 rounded-xl text-indigo-600">
              <BookOpen className="size-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Active Exams</p>
              <p className="text-2xl font-bold text-slate-800">{exams.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-emerald-100/50 shadow-sm bg-white/50 hover:bg-white transition-colors">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="bg-emerald-100 p-3 rounded-xl text-emerald-600">
              <Users className="size-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Results Published</p>
              <p className="text-2xl font-bold text-slate-800">{counts.resultsPublished.toLocaleString("en-IN")}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-amber-100/50 shadow-sm bg-white/50 hover:bg-white transition-colors">
          <CardContent className="p-5 flex items-center gap-4">
            <div className="bg-amber-100 p-3 rounded-xl text-amber-600">
              <Calendar className="size-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-slate-500">Upcoming Tests</p>
              <p className="text-2xl font-bold text-slate-800">{counts.upcomingExams}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Upcoming Exams Grid */}
      <div>
        <h2 className="text-lg font-bold text-slate-800 mb-4 px-1">Examination Schedules</h2>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {exams.map((exam) => (
            <div key={exam.id} className="relative group">
              <div className="absolute top-3 right-3 z-20">
                <ExamEditDialog exam={exam} />
              </div>
              <Link href={`/dashboard/examinations/${exam.id}`}>
                <Card className="h-full border-slate-200 shadow-sm transition-all hover:shadow-md hover:border-indigo-300 bg-white group-hover:-translate-y-1 duration-300">
                  <div className="h-2 w-full bg-gradient-to-r from-indigo-500 to-purple-500 rounded-t-xl" />
                  <CardContent className="p-5">
                    <div className="flex items-start justify-between mb-4">
                      <div className="pr-8">
                        <p className="font-bold text-slate-800 text-lg leading-tight">{exam.name}</p>
                        <Badge variant="secondary" className="mt-2 bg-slate-100 text-slate-600 border-slate-200">
                          {TYPE_LABEL[exam.exam_type]}
                        </Badge>
                      </div>
                    </div>
                    
                    <div className="flex items-center text-sm text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-100">
                      <Calendar className="size-4 mr-2 text-indigo-500" />
                      <span className="font-medium">
                        {exam.start_date ? formatDate(exam.start_date) : "—"}
                        {exam.end_date ? ` to ${formatDate(exam.end_date)}` : ""}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </Link>
            </div>
          ))}
          {exams.length === 0 ? (
            <Card className="sm:col-span-2 lg:col-span-3 border-dashed bg-slate-50">
              <CardContent className="py-16 text-center">
                <Trophy className="size-12 text-slate-300 mx-auto mb-3" />
                <h3 className="text-lg font-medium text-slate-700">No exams scheduled</h3>
                <p className="text-sm text-slate-500 mt-1">Click the + button to schedule your first examination.</p>
              </CardContent>
            </Card>
          ) : null}
        </div>
      </div>
    </div>
  );
}
