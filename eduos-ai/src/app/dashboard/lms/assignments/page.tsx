import { getSession } from "@/lib/data/session";
import { createClient } from "@/lib/supabase/server";
import { AssignmentsClient } from "@/components/lms/assignments-client";

export default async function AssignmentsPage() {
  const session = await getSession();
  if (!session) return null;

  const supabase = await createClient();
  
  // Fetch assignments with course data
  const { data: rawAssignments } = await supabase
    .from("assignments")
    .select("*, course:courses(title, institution_id)")
    .order("due_date", { ascending: true });

  const filteredAssignments = (rawAssignments || []).filter(
    (d: any) => d.course && d.course.institution_id === session.institution.id
  );

  // For students: fetch their existing submissions
  let submissionsMap: Record<string, any> = {};
  if (session.appUser.role === "student") {
    const assignmentIds = filteredAssignments.map((a: any) => a.id);
    if (assignmentIds.length > 0) {
      const { data: submissions } = await supabase
        .from("assignment_submissions")
        .select("*")
        .eq("student_id", session.appUser.id)
        .in("assignment_id", assignmentIds);

      submissionsMap = Object.fromEntries(
        (submissions || []).map((s: any) => [s.assignment_id, s])
      );
    }
  }

  return (
    <AssignmentsClient
      assignments={filteredAssignments as any}
      role={session.appUser.role}
      submissionsMap={submissionsMap}
    />
  );
}
