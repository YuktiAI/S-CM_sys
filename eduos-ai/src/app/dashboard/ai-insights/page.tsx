import { getSession } from "@/lib/data/session";
import { getAiInsights, getAiAnalytics } from "@/lib/data/dashboard";
import { AiInsightsClient } from "@/components/ai/ai-insights-client";

export default async function AiInsightsPage() {
  const session = await getSession();
  if (!session) return null;

  const [insights, analytics] = await Promise.all([
    getAiInsights(session.institution.id, 50),
    getAiAnalytics(session.institution.id),
  ]);

  return (
    <AiInsightsClient
      insights={insights}
      analytics={analytics}
      institutionName={session.institution.name}
    />
  );
}
