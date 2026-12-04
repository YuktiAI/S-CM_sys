import { getSession } from "@/lib/data/session";
import { getCourses } from "@/lib/data/lms";
import { CoursesClient } from "@/components/lms/courses-client";

export default async function CoursesPage() {
  const session = await getSession();
  if (!session) return null;

  const courses = await getCourses(session.institution.id, session.appUser.role);

  return <CoursesClient courses={courses} role={session.appUser.role} />;
}
