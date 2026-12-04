"use client";

import { useState } from "react";
import { Workflow, Zap, MessageSquare, Bell, FileText, CheckCircle2, ChevronRight, Plus, Activity, AlertTriangle, PlayCircle, Clock } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { NewWorkflowDialog } from "./new-workflow-dialog";
import { WorkflowStatusToggle } from "./workflow-status-toggle";

export function AutomationClient({ workflows, executions, role }: { workflows: any[], executions: any[], role: string }) {
  const [activeWorkflow, setActiveWorkflow] = useState(workflows[0] || null);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const stats = {
    success: executions.filter(e => e.status === 'success').length,
    failed: executions.filter(e => e.status === 'failed').length,
    skipped: executions.filter(e => e.status === 'skipped_condition').length,
  };

  return (
    <div className="flex flex-col gap-6 pb-10">
      
      {/* Header Area */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-slate-950 p-8 rounded-3xl text-white shadow-xl relative overflow-hidden border border-slate-800">
        <div className="absolute top-0 right-0 p-10 opacity-10 blur-sm pointer-events-none">
          <Workflow className="size-48" />
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-blue-900/40 via-transparent to-transparent pointer-events-none"></div>
        <div className="absolute -right-20 -top-20 size-64 bg-blue-600 rounded-full blur-[100px] opacity-20"></div>
        
        <div className="relative z-10">
          <Badge className="bg-blue-500 hover:bg-blue-600 text-white border-none mb-3">Real-time Engine</Badge>
          <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight flex items-center gap-2 mb-2">
            Workflow Automation
          </h1>
          <p className="text-slate-300">Set up event-driven rules to automate school operations.</p>
        </div>
        
        <div className="relative z-10 flex gap-3 mt-4 md:mt-0">
          <NewWorkflowDialog />
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        
        {/* Left Sidebar: Workflows */}
        <div className="lg:col-span-1 flex flex-col gap-4">
          <h3 className="font-bold text-slate-800 px-1 text-sm uppercase tracking-wider">Active Workflows</h3>
          
          {workflows.length === 0 ? (
            <div className="p-6 text-center border-2 border-dashed border-slate-200 rounded-xl text-slate-500 text-sm">
              No workflows configured yet.
            </div>
          ) : null}

          {workflows.map((workflow: any) => (
            <Card 
              key={workflow.id} 
              className={`cursor-pointer transition-all hover:shadow-md border-2 ${activeWorkflow?.id === workflow.id ? 'border-blue-500 shadow-sm bg-blue-50' : 'border-slate-200 hover:border-slate-300'}`}
              onClick={() => setActiveWorkflow(workflow)}
            >
              <CardContent className="p-4">
                <div className="flex justify-between items-start mb-2">
                  <div className="p-1.5 bg-white rounded-md shadow-sm border border-slate-100">
                    <Zap className={`size-4 ${workflow.status === 'active' ? 'text-amber-500' : 'text-slate-400'}`} />
                  </div>
                  {workflow.status === 'active' ? (
                    <Badge className="bg-emerald-100 text-emerald-700 border-none text-[10px]">Active</Badge>
                  ) : (
                    <Badge className="bg-slate-100 text-slate-700 border-none text-[10px]">Paused</Badge>
                  )}
                </div>
                <h4 className="font-bold text-slate-800 text-sm mb-1">{workflow.name}</h4>
                <p className="text-xs text-slate-500 line-clamp-2">{workflow.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Right Area: Engine Details & Logs */}
        <div className="lg:col-span-3 flex flex-col gap-6">
          
          {/* Top Stats */}
          <div className="grid grid-cols-3 gap-4">
            <Card className="border-slate-200 shadow-sm">
              <CardContent className="p-4 flex items-center gap-4">
                <div className="p-3 bg-emerald-50 text-emerald-600 rounded-xl"><CheckCircle2 className="size-6" /></div>
                <div>
                  <p className="text-sm font-medium text-slate-500">Successful Runs</p>
                  <p className="text-2xl font-bold text-slate-800">{stats.success}</p>
                </div>
              </CardContent>
            </Card>
            <Card className="border-slate-200 shadow-sm">
              <CardContent className="p-4 flex items-center gap-4">
                <div className="p-3 bg-slate-50 text-slate-500 rounded-xl"><ChevronRight className="size-6" /></div>
                <div>
                  <p className="text-sm font-medium text-slate-500">Skipped (Condition)</p>
                  <p className="text-2xl font-bold text-slate-800">{stats.skipped}</p>
                </div>
              </CardContent>
            </Card>
            <Card className="border-slate-200 shadow-sm">
              <CardContent className="p-4 flex items-center gap-4">
                <div className="p-3 bg-red-50 text-red-600 rounded-xl"><AlertTriangle className="size-6" /></div>
                <div>
                  <p className="text-sm font-medium text-slate-500">Failed Runs</p>
                  <p className="text-2xl font-bold text-slate-800">{stats.failed}</p>
                </div>
              </CardContent>
            </Card>
          </div>

          <Card className="border-slate-200 shadow-md bg-white flex flex-col overflow-hidden relative min-h-[400px]">
            <CardHeader className="bg-slate-50 border-b border-slate-100 py-3 flex flex-row items-center justify-between z-10">
              <CardTitle className="text-base text-slate-800 flex items-center gap-2">
                Execution History {activeWorkflow ? `— ${activeWorkflow.name}` : ''}
              </CardTitle>
            </CardHeader>

            <CardContent className="p-0 overflow-y-auto">
              {executions.length === 0 ? (
                <div className="p-10 text-center text-slate-500 text-sm">
                  No execution logs found. Events matching active workflows will appear here.
                </div>
              ) : (
                <div className="divide-y divide-slate-100">
                  {executions.map((exec: any) => (
                    <div key={exec.id} className="p-4 hover:bg-slate-50 transition-colors flex items-start gap-4">
                      <div className={`p-2 rounded-full ${
                        exec.status === 'success' ? 'bg-emerald-100 text-emerald-600' :
                        exec.status === 'failed' ? 'bg-red-100 text-red-600' :
                        'bg-slate-100 text-slate-600'
                      }`}>
                        {exec.status === 'success' ? <CheckCircle2 className="size-4" /> : 
                         exec.status === 'failed' ? <AlertTriangle className="size-4" /> : 
                         <ChevronRight className="size-4" />}
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between items-start mb-1">
                          <span className="font-bold text-slate-800 text-sm">
                            {exec.workflow?.name || "Unknown Workflow"}
                          </span>
                          <span className="text-xs text-slate-500" suppressHydrationWarning>
                            {new Date(exec.started_at).toLocaleString()}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 mb-2">{exec.detail || "Executed"}</p>
                        
                        {exec.student ? (
                          <div className="inline-flex items-center gap-1.5 px-2 py-1 rounded bg-indigo-50 text-indigo-700 text-xs font-medium">
                            <Clock className="size-3" /> Event: {exec.student.first_name} {exec.student.last_name}
                          </div>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>

      </div>
    </div>
  );
}
