import { notFound } from "next/navigation";
import { getSession } from "@/lib/data/session";
import { getStudentProfile } from "@/lib/data/students";
import { StudentProfileView } from "@/components/students/student-profile-view";

export default async function MyChildProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return null;

  const { id } = await params;
  // RLS's "parent reads linked children" policy is what actually
  // guards this — a parent requesting a student_id they aren't linked
  // to gets null back from every underlying query, not an error.
  const student = await getStudentProfile(session.institution.id, id);
  if (!student) notFound();

  return <StudentProfileView student={student} />;
}
