import { getDashboardStats, getAiInsights, getDashboardChartData } from "@/lib/data/dashboard";
import { getTasks } from "@/lib/data/tasks";
import type { Session } from "@/lib/data/session";
import { StaffDashboardClient } from "./staff-dashboard-client";

export async function StaffDashboard({ session }: { session: Session }) {
  const [stats, insights, myTasks, chartData] = await Promise.all([
    getDashboardStats(session.institution.id),
    getAiInsights(session.institution.id),
    getTasks(session.institution.id, { assignedTo: session.appUser.id, status: "open" }),
    getDashboardChartData(session.institution.id),
  ]);

  // Limit tasks to top 4 for the dashboard widget
  const recentTasks = myTasks.slice(0, 4);

  return <StaffDashboardClient session={session} stats={stats} insights={insights} tasks={recentTasks} chartData={chartData} />;
}
