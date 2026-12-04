import { getSession } from "@/lib/data/session";
import { getTasks, getTaskCounts } from "@/lib/data/tasks";
import { TasksClient } from "@/components/tasks/tasks-client";

export default async function TasksPage() {
  const session = await getSession();
  if (!session) return null;

  const [tasks, counts] = await Promise.all([
    getTasks(session.institution.id),
    getTaskCounts(session.institution.id),
  ]);

  return <TasksClient tasks={tasks} counts={counts} userId={session.authUserId} />;
}
