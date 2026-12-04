"use client";

import { useState, useTransition } from "react";
import { Sparkles, MessageSquare, TrendingUp, AlertTriangle, DollarSign, Users, Download, Activity, Target, Zap, CheckCircle2, ChevronRight, BarChart } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { AiChatPanel } from "@/components/ai/ai-chat-panel";
import { PageHeader } from "@/components/ui/page-header";
import type { AiInsight, InsightSeverity } from "@/types/database";
import type { AiAnalyticsData } from "@/lib/data/dashboard";
import { formatCurrencyINR } from "@/lib/utils";
import { generateBoardReport } from "@/lib/actions/insights";
import { useRouter } from "next/navigation";

const SEVERITY_COLORS: Record<InsightSeverity, string> = {
  critical: "border-l-4 border-l-red-500 bg-red-500/10 text-red-700",
  high: "border-l-4 border-l-orange-500 bg-orange-500/10 text-orange-700",
  medium: "border-l-4 border-l-amber-500 bg-amber-500/10 text-amber-700",
  low: "border-l-4 border-l-blue-500 bg-blue-500/10 text-blue-700",
  info: "border-l-4 border-l-slate-500 bg-slate-500/10 text-slate-700",
};

export function AiInsightsClient({
  insights,
  analytics,
  institutionName,
}: {
  insights: AiInsight[];
  analytics: AiAnalyticsData;
  institutionName: string;
}) {
  const [reportReady, setReportReady] = useState(false);
  const [isPending, startTransition] = useTransition();
  const router = useRouter();

  const handleGenerateReport = () => {
    setReportReady(false);
    startTransition(async () => {
      const res = await generateBoardReport();
      if (res?.error) {
        alert(res.error);
      } else {
        setReportReady(true);
        router.refresh();
        setTimeout(() => setReportReady(false), 5000); // Hide toast after 5s
      }
    });
  };

  return (
    <div className="flex flex-col gap-6 pb-10">
      <PageHeader
        badge="INTELLIGENCE LAYER"
        title="School Health Intelligence"
        description={`Predictive risk analytics, fee monitoring, and board summaries for ${institutionName}.`}
        icon={<BarChart className="size-5" />}
        actions={
          <div className="flex flex-col items-end gap-1">
            <Button
              variant="gradient"
              onClick={handleGenerateReport}
              disabled={isPending}
              className="gap-2"
            >
              {isPending ? (
                <><Activity className="size-4 animate-pulse" /> Compiling Data...</>
              ) : reportReady ? (
                <><CheckCircle2 className="size-4" /> Report Ready</>
              ) : (
                <><Download className="size-4" /> Generate Board Report</>
              )}
            </Button>
            {reportReady ? (
              <p className="text-xs font-medium text-emerald-600">Board report saved to insights feed</p>
            ) : null}
          </div>
        }
      />

      {/* KPI Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <Card className="hover:shadow-md transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-3">
              <p className="text-slate-500 text-sm font-medium">Pending Fee Receivables</p>
              <div className="p-2 rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100">
                <DollarSign className="size-4" />
              </div>
            </div>
            <h3 className="text-3xl font-bold mb-2 text-slate-900">{formatCurrencyINR(analytics.pendingFeesTotal)}</h3>
            <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 w-fit px-2.5 py-1 rounded-full">
              <TrendingUp className="size-3.5" /> Collected: {formatCurrencyINR(analytics.collectedFeesTotal)}
            </div>
          </CardContent>
        </Card>

        <Card className="hover:shadow-md transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-3">
              <p className="text-slate-500 text-sm font-medium">Students At Risk (&lt;75% Attendance)</p>
              <div className="p-2 rounded-xl bg-amber-50 text-amber-600 border border-amber-100">
                <Users className="size-4" />
              </div>
            </div>
            <h3 className="text-3xl font-bold mb-2 text-slate-900">{analytics.atRiskStudentsCount}</h3>
            <div className="flex items-center gap-1.5 text-xs font-medium text-amber-700 bg-amber-50 w-fit px-2.5 py-1 rounded-full">
              <AlertTriangle className="size-3.5" /> {analytics.atRiskStudentsCount > 0 ? "Needs immediate intervention" : "All students above threshold"}
            </div>
          </CardContent>
        </Card>

        <Card className="hover:shadow-md transition-shadow">
          <CardContent className="p-6">
            <div className="flex items-center justify-between mb-3">
              <p className="text-slate-500 text-sm font-medium">Overall Institutional Health</p>
              <div className="p-2 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
                <Target className="size-4" />
              </div>
            </div>
            <h3 className="text-3xl font-bold mb-2 text-slate-900">{analytics.healthScore}/100</h3>
            <div className="flex items-center gap-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 w-fit px-2.5 py-1 rounded-full">
              <Sparkles className="size-3.5" /> Live attendance &amp; collection score
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Predictive Analytics */}
        <div className="lg:col-span-2 flex flex-col gap-8">
          
          {/* Fee Defaults Predictor */}
          <Card className="border-slate-200 shadow-sm overflow-hidden border-t-4 border-t-red-500">
            <CardHeader className="bg-slate-50 border-b border-slate-100 flex flex-row items-center justify-between py-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-red-100 rounded-lg"><AlertTriangle className="size-5 text-red-600" /></div>
                <CardTitle className="text-lg">AI Predicted Fee Defaults</CardTitle>
              </div>
              <Badge variant="outline" className="text-slate-500">Upcoming Month</Badge>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-slate-100">
                {analytics.feeDefaults.length === 0 ? (
                  <div className="p-6 text-center text-sm text-slate-500">
                    No overdue or pending fee invoices found.
                  </div>
                ) : (
                  analytics.feeDefaults.map((item) => (
                    <div key={item.id} className="p-5 flex items-center justify-between hover:bg-slate-50 transition-colors">
                      <div className="flex flex-col gap-1">
                        <span className="font-bold text-slate-800">{item.name}</span>
                        <span className="text-xs text-slate-500">{item.studentNumber} • Due {item.dueDate}</span>
                      </div>
                      <div className="flex items-center gap-6">
                        <div className="text-right">
                          <div className="font-bold text-slate-700">{formatCurrencyINR(item.balance)}</div>
                          <div className={`text-xs font-bold capitalize ${
                            item.status === "overdue" ? "text-red-500" :
                            item.status === "partial" ? "text-orange-500" : "text-blue-500"
                          }`}>{item.status}</div>
                        </div>
                        <Button asChild variant="outline" size="sm" className="hidden sm:flex border-slate-200 text-slate-600 hover:bg-slate-100">
                          <Link href="/dashboard/fees">Review Invoice</Link>
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          {/* Academic Risk Radar */}
          <Card className="border-slate-200 shadow-sm overflow-hidden border-t-4 border-t-blue-500">
            <CardHeader className="bg-slate-50 border-b border-slate-100 flex flex-row items-center justify-between py-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-blue-100 rounded-lg"><Zap className="size-5 text-blue-600" /></div>
                <CardTitle className="text-lg">Academic Risk Radar</CardTitle>
              </div>
              <Badge variant="outline" className="text-slate-500 bg-white">Live Exam Marks</Badge>
            </CardHeader>
            <CardContent className="p-6">
              <div className="space-y-6">
                {analytics.academicRisk.length === 0 ? (
                  <p className="text-sm text-slate-500 text-center py-2">No exam marks recorded yet to evaluate subject risk.</p>
                ) : (
                  analytics.academicRisk.map((item) => (
                    <div key={item.subject}>
                      <div className="flex justify-between text-sm font-medium mb-2">
                        <span className="text-slate-700 font-bold">{item.subject}</span>
                        <span className="text-slate-500">Below pass threshold: <span className="font-black text-slate-900">{item.failRate}%</span> ({item.evaluatedCount} graded)</span>
                      </div>
                      <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden shadow-inner">
                        <div
                          className={`h-full rounded-full ${item.failRate > 20 ? "bg-red-500 shadow-[0_0_10px_rgba(239,68,68,0.5)]" : item.failRate > 15 ? "bg-orange-500" : "bg-blue-500"} transition-all duration-1000 ease-out`}
                          style={{ width: `${item.failRate}%` }}
                        ></div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>

          {/* Raw System Insights */}
          <Card className="border-slate-200 shadow-sm overflow-hidden border-t-4 border-t-violet-500">
            <CardHeader className="bg-slate-50 border-b border-slate-100 py-4">
              <CardTitle className="text-lg flex items-center gap-2"><Sparkles className="size-5 text-violet-600" /> Real-time System Insights</CardTitle>
            </CardHeader>
            <CardContent className="p-0">
              {insights.length === 0 ? (
                <div className="p-8 text-center text-slate-500 text-sm">No new insights generated.</div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {insights.map((insight) => (
                    <div key={insight.id} className={`p-5 ${SEVERITY_COLORS[insight.severity as InsightSeverity] || SEVERITY_COLORS.info} bg-opacity-5 border-b-0 m-3 rounded-lg`}>
                      <div className="flex items-start justify-between gap-4">
                        <div className="flex-1">
                          <h4 className="font-bold text-sm mb-1">{insight.title}</h4>
                          <p className="text-sm opacity-90">{insight.description}</p>
                        </div>
                        <Badge variant="outline" className="capitalize shrink-0 bg-white/50 font-bold">{insight.severity}</Badge>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>

        </div>

        {/* Right Column: AI Analytics Copilot */}
        <div className="lg:col-span-1">
          <div className="sticky top-6 flex flex-col gap-4 h-[calc(100vh-120px)]">
            <div className="bg-slate-900 rounded-2xl p-5 text-white shadow-xl shrink-0 border border-slate-800 relative overflow-hidden">
              <div className="absolute right-0 top-0 w-32 h-32 bg-cyan-500 rounded-full blur-[60px] opacity-20"></div>
              <h3 className="font-extrabold flex items-center gap-2 mb-2 text-lg relative z-10">
                <MessageSquare className="size-5 text-cyan-400" /> Ask EduOS Analytics
              </h3>
              <p className="text-sm text-slate-400 relative z-10">
                Ask me anything about your school&apos;s data, financial projections, or student performance.
              </p>
            </div>
            
            <div className="flex-1 min-h-0 bg-white rounded-2xl border border-slate-200 shadow-xl overflow-hidden flex flex-col">
              <AiChatPanel institutionName={institutionName} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
