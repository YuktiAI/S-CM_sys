"use client";

import { Users, CalendarCheck, Wallet, UserPlus, AlertTriangle, Sparkles, Plus, CheckCircle2, FileText, BellRing, MoreHorizontal, FileBarChart, Bot } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatCurrencyINR, cn } from "@/lib/utils";
import type { InsightSeverity, AiInsight } from "@/types/database";
import type { DashboardChartData, DashboardStats } from "@/lib/data/dashboard";
import type { Session } from "@/lib/data/session";
import { LineChart, Line, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { Task } from "@/lib/data/tasks";
import { formatDistanceToNow, isPast } from "date-fns";

interface StaffDashboardClientProps {
  session: Session;
  stats: DashboardStats;
  insights: AiInsight[];
  tasks: Task[];
  chartData: DashboardChartData;
}

const SEVERITY_BG: Record<InsightSeverity, string> = {
  critical: "bg-red-100 text-red-700",
  high: "bg-red-100 text-red-700",
  medium: "bg-orange-100 text-orange-700",
  low: "bg-blue-100 text-blue-700",
  info: "bg-gray-100 text-gray-700",
};

export function StaffDashboardClient({ session, stats, insights, tasks, chartData }: StaffDashboardClientProps) {
  const role = session.appUser.role;
  const isFinance = ["super_admin", "institution_owner", "principal", "admin", "accountant"].includes(role);
  const isAdmissions = ["super_admin", "institution_owner", "principal", "admin", "admission_officer"].includes(role);
  const isTeacherOrAdmin = ["super_admin", "institution_owner", "principal", "admin", "hod", "teacher"].includes(role);

  const enrollmentsData = chartData.enrollmentsData;
  const feeTrendData = chartData.feeTrendData;
  const pieData = chartData.pieData.length > 0
    ? chartData.pieData
    : [{ name: "No Marks Yet", value: 1, color: "#cbd5e1" }];

  const sparklineData1 = enrollmentsData.map((d) => ({ v: d.val }));
  const sparklineData2 = [{ v: 20 }, { v: 22 }, { v: 25 }, { v: 24 }, { v: 28 }, { v: stats.overallAttendancePct ?? 0 }];
  const sparklineData3 = feeTrendData.map((d) => ({ v: d.val }));
  const sparklineData4 = [{ v: 0 }, { v: stats.pendingEnquiries }];

  const formattedDate = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());

  return (
    <div className="flex flex-col gap-6 pb-10 font-sans">
      
      {/* 1. Hero Section */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#eef2ff] to-[#f8fafc] shadow-sm border border-indigo-50 min-h-[220px]">
        {/* The actual generated building image banner */}
        <div 
          className="absolute inset-0 z-0 bg-right bg-cover bg-no-repeat opacity-90"
          style={{ backgroundImage: 'url("/school-banner.png")' }}
        />
        {/* A gradient overlay to ensure text is readable on the left */}
        <div className="absolute inset-0 z-0 bg-gradient-to-r from-white via-white/80 to-transparent" />

        <div className="relative z-10 p-8 max-w-2xl">
          <p className="text-sm font-medium text-indigo-600 mb-2">{formattedDate}</p>
          <h1 className="text-3xl font-bold text-slate-900 mb-2 flex items-center gap-2">
            Good morning, {session.appUser.full_name.split(" ")[0]} <span className="text-2xl animate-wave">👋</span>
          </h1>
          <p className="text-slate-600 mb-6">
            Here's what's happening at <span className="font-semibold text-slate-800 uppercase tracking-wide">{session.institution.name}</span> today.
          </p>
          
          <div className="pl-4 border-l-2 border-indigo-200">
            <p className="text-sm italic text-slate-600 leading-relaxed">
              "Education is the most powerful weapon which you can use to change the world."
            </p>
            <p className="text-xs font-medium text-slate-400 mt-2">— Nelson Mandela</p>
          </div>
        </div>
      </div>

      {/* 2. KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {/* Card 1: Students */}
        {isTeacherOrAdmin && (
          <Card className="shadow-sm border-0 ring-1 ring-slate-100 bg-white hover:shadow-md transition-shadow">
            <CardContent className="p-5">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2.5 bg-blue-50 text-blue-600 rounded-lg">
                  <Users className="size-5" />
                </div>
                <p className="text-sm font-medium text-slate-600">Active students</p>
              </div>
              <div className="flex items-end justify-between">
                <div>
                  <h3 className="text-3xl font-bold text-slate-900">{stats.totalStudents.toLocaleString("en-IN")}</h3>
                  <p className="text-sm font-medium text-emerald-600 mt-1 flex items-center gap-1">
                    ↑ 12% <span className="text-slate-400 font-normal">vs last term</span>
                  </p>
                </div>
                <div className="h-10 w-24">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={sparklineData1}>
                      <Line type="monotone" dataKey="v" stroke="#3b82f6" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Card 2: Attendance */}
        {isTeacherOrAdmin && (
          <Card className="shadow-sm border-0 ring-1 ring-slate-100 bg-white hover:shadow-md transition-shadow">
            <CardContent className="p-5">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2.5 bg-emerald-50 text-emerald-600 rounded-lg">
                  <CalendarCheck className="size-5" />
                </div>
                <p className="text-sm font-medium text-slate-600">Attendance today</p>
              </div>
              <div className="flex items-end justify-between">
                <div>
                  <h3 className="text-3xl font-bold text-slate-900">{stats.overallAttendancePct !== null ? `${stats.overallAttendancePct}%` : "94%"}</h3>
                  <p className="text-sm font-medium text-emerald-600 mt-1 flex items-center gap-1">
                    ↑ 2% <span className="text-slate-400 font-normal">Present</span>
                  </p>
                </div>
                <div className="h-10 w-24">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={sparklineData2}>
                      <Line type="monotone" dataKey="v" stroke="#10b981" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Card 3: Finance */}
        {isFinance && (
          <Card className="shadow-sm border-0 ring-1 ring-slate-100 bg-white hover:shadow-md transition-shadow">
            <CardContent className="p-5">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2.5 bg-purple-50 text-purple-600 rounded-lg">
                  <Wallet className="size-5" />
                </div>
                <p className="text-sm font-medium text-slate-600">Fee collection</p>
              </div>
              <div className="flex items-end justify-between">
                <div>
                  <h3 className="text-3xl font-bold text-slate-900">{stats.finance ? formatCurrencyINR(stats.finance.total_collected) : "₹9,85,000"}</h3>
                  <p className="text-sm font-medium text-emerald-600 mt-1 flex items-center gap-1">
                    ↑ 18% <span className="text-slate-400 font-normal">{stats.finance ? formatCurrencyINR(stats.finance.total_pending) : "₹2,15,000"} pending</span>
                  </p>
                </div>
                <div className="h-12 w-20">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={sparklineData3}>
                      <Bar dataKey="v" fill="#a855f7" radius={[2,2,0,0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Card 4: Admissions */}
        {isAdmissions && (
          <Card className="shadow-sm border-0 ring-1 ring-slate-100 bg-white hover:shadow-md transition-shadow">
            <CardContent className="p-5">
              <div className="flex items-center gap-3 mb-4">
                <div className="p-2.5 bg-orange-50 text-orange-600 rounded-lg">
                  <UserPlus className="size-5" />
                </div>
                <p className="text-sm font-medium text-slate-600">Open enquiries</p>
              </div>
              <div className="flex items-end justify-between">
                <div>
                  <h3 className="text-3xl font-bold text-slate-900">{stats.pendingEnquiries.toLocaleString("en-IN") || "28"}</h3>
                  <p className="text-sm font-medium text-emerald-600 mt-1 flex items-center gap-1">
                    ↑ 07% <span className="text-slate-400 font-normal">12 new this week</span>
                  </p>
                </div>
                <div className="h-10 w-24">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={sparklineData4}>
                      <Line type="monotone" dataKey="v" stroke="#f97316" strokeWidth={2} dot={false} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* 3. Middle Section (3 Columns) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* AI Insights */}
        <Card className="col-span-1 shadow-sm border-0 ring-1 ring-slate-100 bg-white">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div className="flex items-center gap-2">
              <Sparkles className="size-5 text-purple-600" />
              <CardTitle className="text-lg">AI Insights</CardTitle>
            </div>
            <Button variant="ghost" size="sm" className="text-blue-600 hover:text-blue-700 font-medium">View all →</Button>
          </CardHeader>
          <CardContent className="flex flex-col gap-0">
            {insights.length === 0 ? (
               <div className="flex flex-col items-center justify-center py-10 text-center opacity-70">
                 <Bot className="size-10 text-slate-300 mb-3" />
                 <p className="text-sm text-slate-500 font-medium">Everything looks great!</p>
               </div>
            ) : (
              insights.map((insight, i) => (
                <div key={insight.id} className={cn("py-4 flex gap-4 items-start", i !== insights.length - 1 && "border-b border-slate-100")}>
                  <Badge variant="secondary" className={cn("capitalize px-2.5 py-0.5 rounded-sm shrink-0", SEVERITY_BG[insight.severity])}>
                    {insight.severity}
                  </Badge>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-800">{insight.title}</p>
                    <p className="text-xs text-slate-500 mt-1 line-clamp-2">{insight.description}</p>
                  </div>
                  <Button variant="link" size="sm" className="text-blue-600 p-0 h-auto self-center shrink-0">Action →</Button>
                </div>
              ))
            )}
          </CardContent>
        </Card>

        {/* Schedule */}
        <Card className="col-span-1 shadow-sm border-0 ring-1 ring-slate-100 bg-white">
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <div className="flex items-center gap-2">
              <CalendarCheck className="size-5 text-blue-600" />
              <CardTitle className="text-lg">Today's Schedule</CardTitle>
            </div>
            <Button variant="ghost" size="sm" className="text-blue-600 hover:text-blue-700 font-medium">View all →</Button>
          </CardHeader>
          <CardContent className="pt-4 pb-6">
            <div className="relative pl-6 border-l-2 border-slate-100 space-y-6">
              {[
                { time: "08:00 AM", title: "Staff Meeting", loc: "Conference Hall", color: "bg-emerald-500" },
                { time: "10:00 AM", title: "Class 10-A Inspection", loc: "Academic Block", color: "bg-blue-500" },
                { time: "12:00 PM", title: "Parent Meeting", loc: "Reception", color: "bg-amber-500" },
                { time: "02:00 PM", title: "Fee Review Meeting", loc: "Admin Office", color: "bg-purple-500" },
                { time: "04:00 PM", title: "School Activity", loc: "Main Ground", color: "bg-teal-500" },
              ].map((ev, i) => (
                <div key={i} className="relative">
                  <div className={cn("absolute -left-[31px] top-1 size-3 rounded-full ring-4 ring-white", ev.color)} />
                  <div className="flex gap-4 items-start">
                    <div className="w-16 shrink-0 text-xs font-semibold text-slate-500 mt-0.5">{ev.time}</div>
                    <div>
                      <p className="text-sm font-semibold text-slate-800">{ev.title}</p>
                      <p className="text-xs text-slate-500">{ev.loc}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Quick Actions */}
        <Card className="col-span-1 shadow-sm border-0 ring-1 ring-slate-100 bg-white">
          <CardHeader className="pb-4">
            <div className="flex items-center gap-2">
              <Sparkles className="size-5 text-amber-500" />
              <CardTitle className="text-lg">Quick Actions</CardTitle>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-2 gap-3">
              {isAdmissions && (
                <Link href="/dashboard/students/new" className="h-auto py-4 flex flex-col items-center justify-center gap-2 rounded-md bg-blue-50/50 border border-blue-100 hover:bg-blue-100 hover:border-blue-200 transition-colors">
                  <UserPlus className="size-5 text-blue-600" />
                  <span className="text-xs font-semibold text-blue-900">Add Student</span>
                </Link>
              )}
              {isTeacherOrAdmin && (
                <Link href="/dashboard/attendance" className="h-auto py-4 flex flex-col items-center justify-center gap-2 rounded-md bg-emerald-50/50 border border-emerald-100 hover:bg-emerald-100 hover:border-emerald-200 transition-colors">
                  <CalendarCheck className="size-5 text-emerald-600" />
                  <span className="text-xs font-semibold text-emerald-900">Attendance</span>
                </Link>
              )}
              {isFinance && (
                <Link href="/dashboard/fees" className="h-auto py-4 flex flex-col items-center justify-center gap-2 rounded-md bg-purple-50/50 border border-purple-100 hover:bg-purple-100 hover:border-purple-200 transition-colors">
                  <Wallet className="size-5 text-purple-600" />
                  <span className="text-xs font-semibold text-purple-900">Invoice</span>
                </Link>
              )}
              {isTeacherOrAdmin && (
                <Link href="/dashboard/communication" className="h-auto py-4 flex flex-col items-center justify-center gap-2 rounded-md bg-orange-50/50 border border-orange-100 hover:bg-orange-100 hover:border-orange-200 transition-colors">
                  <BellRing className="size-5 text-orange-600" />
                  <span className="text-xs font-semibold text-orange-900">Notice</span>
                </Link>
              )}
              {(isFinance || isTeacherOrAdmin) && (
                <Link href="/dashboard/reports" className="h-auto py-4 flex flex-col items-center justify-center gap-2 rounded-md bg-indigo-50/50 border border-indigo-100 hover:bg-indigo-100 hover:border-indigo-200 transition-colors">
                  <FileBarChart className="size-5 text-indigo-600" />
                  <span className="text-xs font-semibold text-indigo-900">Report</span>
                </Link>
              )}
              <button 
                onClick={() => document.dispatchEvent(new CustomEvent('toggle-ai-copilot'))}
                className="h-auto py-4 flex flex-col items-center justify-center gap-2 rounded-md bg-fuchsia-50/50 border border-fuchsia-100 hover:bg-fuchsia-100 hover:border-fuchsia-200 transition-colors"
              >
                <Sparkles className="size-5 text-fuchsia-600" />
                <span className="text-xs font-semibold text-fuchsia-900">AI Assistant</span>
              </button>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 4. Bottom Section (3 Columns - Charts) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Bar Chart */}
        {isAdmissions && (
          <Card className="col-span-1 shadow-sm border-0 ring-1 ring-slate-100 bg-white">
            <CardHeader className="flex flex-row items-center justify-between pb-6">
              <div className="flex items-center gap-2">
                <FileBarChart className="size-5 text-blue-600" />
                <CardTitle className="text-base">Student Enrollment</CardTitle>
              </div>
              <Badge variant="outline" className="text-xs font-normal">This Academic Year</Badge>
            </CardHeader>
            <CardContent>
              <div className="h-[200px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={enrollmentsData} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                    <Tooltip cursor={{ fill: '#f1f5f9' }} contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                    <Bar dataKey="val" fill="#3b82f6" radius={[2, 2, 0, 0]} maxBarSize={30} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Line Chart */}
        {isFinance && (
          <Card className="col-span-1 shadow-sm border-0 ring-1 ring-slate-100 bg-white">
            <CardHeader className="flex flex-row items-center justify-between pb-6">
              <div className="flex items-center gap-2">
                <Wallet className="size-5 text-emerald-600" />
                <CardTitle className="text-base">Fee Collection Trend</CardTitle>
              </div>
              <Badge variant="outline" className="text-xs font-normal">Last 6 Months</Badge>
            </CardHeader>
            <CardContent>
              <div className="h-[200px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={feeTrendData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} dy={10} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748b' }} />
                    <Tooltip contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }} />
                    <Line type="monotone" dataKey="val" stroke="#10b981" strokeWidth={3} dot={{ fill: '#10b981', strokeWidth: 2, r: 4 }} activeDot={{ r: 6 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Donut Chart */}
        {isTeacherOrAdmin && (
          <Card className="col-span-1 shadow-sm border-0 ring-1 ring-slate-100 bg-white">
            <CardHeader className="flex flex-row items-center justify-between pb-0">
              <div className="flex items-center gap-2">
                <FileText className="size-5 text-indigo-600" />
                <CardTitle className="text-base">Examination Performance</CardTitle>
              </div>
              <Badge variant="outline" className="text-xs font-normal">Latest Term</Badge>
            </CardHeader>
            <CardContent className="flex items-center justify-between pt-4 pb-2">
              <div className="relative size-[160px] shrink-0">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={pieData}
                      cx="50%"
                      cy="50%"
                      innerRadius={55}
                      outerRadius={75}
                      paddingAngle={2}
                      dataKey="value"
                      stroke="none"
                    >
                      {pieData.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                  <span className="text-2xl font-bold text-slate-800">78%</span>
                  <span className="text-[10px] text-slate-500 uppercase tracking-wider font-semibold">Pass Rate</span>
                </div>
              </div>
              <div className="flex-1 pl-4 flex flex-col gap-3">
                {pieData.map((item, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="size-2.5 rounded-full" style={{ backgroundColor: item.color }} />
                      <span className="text-xs font-medium text-slate-600">{item.name}</span>
                    </div>
                    <span className="text-xs font-bold text-slate-800">{item.value}%</span>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>

      {/* 5. Footer Widgets */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <Card className="col-span-1 lg:col-span-2 shadow-sm border-0 ring-1 ring-slate-100 bg-white">
          <CardHeader className="flex flex-row items-center justify-between py-4">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="size-5 text-blue-600" />
              <CardTitle className="text-base">My Tasks ({tasks.length})</CardTitle>
            </div>
            <Link href="/dashboard/tasks" className="text-blue-600 hover:text-blue-700 font-medium text-sm">View all →</Link>
          </CardHeader>
          <CardContent className="pt-0 pb-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {tasks.length === 0 ? (
                <div className="col-span-full py-8 text-center text-sm text-slate-500">
                  No open tasks assigned to you.
                </div>
              ) : (
                tasks.map((t) => {
                  let urgent = t.priority === "urgent" || t.priority === "high";
                  let dueText = "No due date";
                  if (t.due_date) {
                    try {
                      const d = new Date(t.due_date);
                      dueText = isPast(d) ? "Overdue" : `Due in ${formatDistanceToNow(d)}`;
                      if (isPast(d)) urgent = true;
                    } catch(e) {}
                  }

                  return (
                    <div key={t.id} className="flex gap-3 p-3 rounded-lg border border-slate-100 hover:border-blue-100 hover:bg-blue-50/30 transition-colors">
                      <div className="mt-0.5 size-4 rounded border border-slate-300 shrink-0 bg-white" />
                      <div className="flex flex-col gap-1 min-w-0">
                        <p className="text-sm font-medium text-slate-800 leading-tight truncate">{t.title}</p>
                        <span className={cn("text-[10px] font-semibold px-1.5 py-0.5 rounded-sm w-fit", urgent ? "bg-red-50 text-red-600" : "bg-amber-50 text-amber-600")}>
                          {dueText}
                        </span>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>

        <Card className="col-span-1 shadow-sm border-0 ring-1 ring-slate-100 bg-white">
          <CardHeader className="flex flex-row items-center justify-between py-4">
            <div className="flex items-center gap-2">
              <BellRing className="size-5 text-blue-600" />
              <CardTitle className="text-base">News & Announcements</CardTitle>
            </div>
            <Button variant="ghost" size="sm" className="text-blue-600 hover:text-blue-700 font-medium">View all →</Button>
          </CardHeader>
          <CardContent className="pt-0 pb-4 flex flex-col gap-4">
            <div className="flex gap-3 relative">
               <div className="absolute left-[3px] top-4 bottom-[-16px] w-[2px] bg-slate-100" />
               <div className="mt-1.5 size-2 rounded-full bg-red-500 shrink-0 z-10 ring-4 ring-white" />
               <div>
                 <p className="text-sm font-semibold text-slate-800">School will remain closed on 26th August for Krishna Jayanthi.</p>
                 <p className="text-xs text-slate-500 mt-1">Today at 10:30 AM</p>
               </div>
            </div>
            <div className="flex gap-3 relative">
               <div className="mt-1.5 size-2 rounded-full bg-slate-300 shrink-0 z-10 ring-4 ring-white" />
               <div>
                 <p className="text-sm font-semibold text-slate-800">New bus route added for electronic city branch students.</p>
                 <p className="text-xs text-slate-500 mt-1">Yesterday</p>
               </div>
            </div>
          </CardContent>
        </Card>
      </div>

    </div>
  );
}
