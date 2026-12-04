import { notFound } from "next/navigation";
import { getSession } from "@/lib/data/session";
import { getCourseById, getCourseModules, getCourseAssignments } from "@/lib/data/lms";
import { CourseDetailClient } from "@/components/lms/course-detail-client";

export default async function CourseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const session = await getSession();
  if (!session) return null;

  const { id } = await params;

  const [course, modules, assignments] = await Promise.all([
    getCourseById(id),
    getCourseModules(id),
    getCourseAssignments(id),
  ]);

  if (!course) {
    notFound();
  }

  // Security check: if student, they can only see published courses
  if (session.appUser.role === "student" && course.status !== "published") {
    notFound();
  }

  return (
    <CourseDetailClient
      course={course}
      modules={modules}
      assignments={assignments}
      role={session.appUser.role}
    />
  );
}
