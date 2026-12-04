import { notFound } from "next/navigation";
import { getSession } from "@/lib/data/session";
import { getStudentProfile } from "@/lib/data/students";
import { getStudentExams } from "@/lib/data/examinations";
import { StudentProfileView } from "@/components/students/student-profile-view";

export default async function StudentProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return null;

  const { id } = await params;
  const [student, exams] = await Promise.all([
    getStudentProfile(session.institution.id, id),
    getStudentExams(id)
  ]);
  
  if (!student) notFound();

  return <StudentProfileView student={student} exams={exams} />;
}
