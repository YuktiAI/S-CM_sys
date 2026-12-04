import { getSession } from "@/lib/data/session";
import { getWorkflows, getWorkflowExecutions } from "@/lib/data/workflows";
import { AutomationClient } from "@/components/automation/automation-client";

export default async function AutomationPage() {
  const session = await getSession();
  if (!session) return null;

  const [workflows, executions] = await Promise.all([
    getWorkflows(session.institution.id),
    getWorkflowExecutions(session.institution.id)
  ]);

  return <AutomationClient workflows={workflows} executions={executions} role={session.appUser.role} />;
}
