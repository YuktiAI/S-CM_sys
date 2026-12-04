import { notFound } from "next/navigation";
import { getSession } from "@/lib/data/session";
import { getExam, getExamSubjects, getMarksRoster } from "@/lib/data/examinations";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { MarksEntryForm } from "@/components/examinations/marks-entry-form";

export default async function ExamDetailPage({ params }: { params: Promise<{ examId: string }> }) {
  const session = await getSession();
  if (!session) return null;

  const { examId } = await params;
  const exam = await getExam(session.institution.id, examId);
  if (!exam) notFound();

  const examSubjects = await getExamSubjects(session.institution.id, examId);

  const rosters = await Promise.all(
    examSubjects.map((es) => getMarksRoster(session.institution.id, es))
  );

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-xl font-semibold">{exam.name}</h1>
        <p className="text-sm text-muted-foreground">Enter marks for each subject below.</p>
      </div>

      {examSubjects.length === 0 ? (
        <Card>
          <CardContent className="py-10 text-center text-sm text-muted-foreground">
            No subjects configured for this exam yet.
          </CardContent>
        </Card>
      ) : (
        <Tabs defaultValue={examSubjects[0].id}>
          <TabsList>
            {examSubjects.map((es) => (
              <TabsTrigger key={es.id} value={es.id}>
                {es.subject?.name || "Subject"}
              </TabsTrigger>
            ))}
          </TabsList>
          {examSubjects.map((es, idx) => (
            <TabsContent key={es.id} value={es.id}>
              <MarksEntryForm examId={examId} examSubject={es} roster={rosters[idx]} />
            </TabsContent>
          ))}
        </Tabs>
      )}
    </div>
  );
}
