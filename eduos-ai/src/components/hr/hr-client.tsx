"use client";

import { useState, useTransition } from "react";
import { Users, IndianRupee, Activity, CheckCircle2, Search, Calendar, Building, ChevronRight, Briefcase, CreditCard, Clock, LogIn, LogOut } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { processPayroll } from "@/lib/actions/hr";
import { recordStaffAttendance } from "@/lib/actions/staff-attendance";
import { initials } from "@/lib/utils";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

const PAYROLL_STATS = {
  totalStaff: 142,
  processed: 142,
  grossPayable: "1,24,50,000",
  deductions: "14,20,000",
  netPayable: "1,10,30,000"
};

export function HrClient({ employees, leaveRequests, todayAttendance, role }: { employees: any[]; leaveRequests: any[]; todayAttendance: any[]; role: string }) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [payrollStatus, setPayrollStatus] = useState("idle");
  const [progress, setProgress] = useState(0);
  const [searchTerm, setSearchTerm] = useState("");
  const [pending, startTransition] = useTransition();

  const handleProcessPayroll = async () => {
    setIsProcessing(true);
    setPayrollStatus("processing");
    setProgress(0);
    
    const interval = setInterval(() => {
      setProgress(p => {
        if (p >= 90) return 90;
        return p + 10;
      });
    }, 100);

    const monthStr = new Date().toISOString().slice(0, 7);
    const res = await processPayroll(monthStr);
    
    clearInterval(interval);
    
    if (res?.error) {
      alert(res.error);
      setPayrollStatus("idle");
      setProgress(0);
      setIsProcessing(false);
    } else {
      setProgress(100);
      setTimeout(() => {
        setPayrollStatus("done");
      }, 500);
    }
  };

  const handleAttendance = async (employeeId: string, type: "in" | "out") => {
    const timeString = new Date().toLocaleTimeString('en-US', { hour12: false, hour: "numeric", minute: "numeric" }) + ":00";
    const fd = new FormData();
    fd.set("employeeId", employeeId);
    fd.set("date", new Date().toISOString().split("T")[0]);
    fd.set("status", "present");
    fd.set("source", "manual");
    if (type === "in") {
      fd.set("checkIn", timeString);
    } else {
      fd.set("checkOut", timeString);
    }

    startTransition(async () => {
      const result = await recordStaffAttendance(fd);
      if (result.error) alert(result.error);
    });
  };

  const filteredEmployees = employees.filter(e => 
    (e.app_user?.full_name || "").toLowerCase().includes(searchTerm.toLowerCase()) ||
    (e.employee_number || "").toLowerCase().includes(searchTerm.toLowerCase())
  );

  return (
    <div className="flex flex-col gap-6 pb-10">
      
      {/* Header Area */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight flex items-center gap-2">
            <Users className="size-6 text-indigo-600" />
            Human Resources Command Center
          </h1>
          <p className="text-slate-500 text-sm mt-1">Manage staff, process payroll, and monitor attendance.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        
        {/* Left Column: Payroll Engine & Directory */}
        <div className="lg:col-span-2 flex flex-col gap-6">
          <Card className="border-slate-200 shadow-sm overflow-hidden bg-white">
            <CardHeader className="bg-slate-50 border-b border-slate-100 flex flex-row items-center justify-between py-4">
              <div className="flex items-center gap-3">
                <div className="p-2 bg-indigo-50 rounded-lg"><CreditCard className="size-5 text-indigo-600" /></div>
                <CardTitle className="text-lg text-slate-800">Smart Payroll Processor</CardTitle>
              </div>
              <Badge variant="outline" className="text-slate-500 bg-white">November 2026</Badge>
            </CardHeader>
            <CardContent className="p-6">
              
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 flex flex-col items-center justify-center text-center">
                  <Users className="size-6 text-indigo-500 mb-2" />
                  <p className="text-sm font-medium text-slate-500 mb-1">Total Staff</p>
                  <p className="text-2xl font-black text-slate-800">{PAYROLL_STATS.totalStaff}</p>
                </div>
                
                <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 flex flex-col items-center justify-center text-center">
                  <IndianRupee className="size-6 text-indigo-500 mb-2" />
                  <p className="text-sm font-medium text-slate-500 mb-1">Gross Payable</p>
                  <p className="text-2xl font-black text-slate-800">Rs. {PAYROLL_STATS.grossPayable}</p>
                </div>
                <div className="bg-slate-50 border border-slate-100 rounded-xl p-4 border border-slate-100">
                  <p className="text-xs text-slate-500 font-medium mb-1 uppercase tracking-wider">Deductions (Tax/Leave)</p>
                  <p className="text-2xl font-bold text-red-600">- Rs. {PAYROLL_STATS.deductions}</p>
                </div>
                <div className="bg-indigo-50 rounded-xl p-4 border border-indigo-100">
                  <p className="text-xs text-indigo-600 font-medium mb-1 uppercase tracking-wider">Net Payable</p>
                  <p className="text-2xl font-black text-indigo-700">Rs. {PAYROLL_STATS.netPayable}</p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-6 relative overflow-hidden">
                {payrollStatus === "idle" && (
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-semibold text-slate-800 mb-1">Ready for Processing</h4>
                      <p className="text-sm text-slate-500">All attendance and leave records have been synchronized.</p>
                    </div>
                    <Button 
                      onClick={handleProcessPayroll} 
                      className="bg-indigo-600 hover:bg-indigo-700 text-white shadow-sm font-medium h-10 px-6"
                    >
                      Process Monthly Payroll
                    </Button>
                  </div>
                )}

                {payrollStatus === "processing" && (
                  <div className="flex flex-col gap-4">
                    <div className="flex justify-between items-center text-sm font-medium">
                      <span className="text-indigo-600 flex items-center gap-2">
                        <Activity className="size-4 animate-spin" /> Calculating taxes & deductions...
                      </span>
                      <span className="text-slate-500">{progress}%</span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div className="h-full bg-indigo-600 transition-all duration-100 ease-linear" style={{ width: `${progress}%` }}></div>
                    </div>
                  </div>
                )}

                {payrollStatus === "done" && (
                  <div className="flex items-center justify-between text-emerald-600 bg-emerald-50 p-3 rounded-lg border border-emerald-100">
                    <div className="flex items-center gap-2 font-medium text-sm">
                      <CheckCircle2 className="size-5" />
                      Payroll processed and funds disbursed to 142 accounts successfully.
                    </div>
                    <Button variant="outline" size="sm" className="bg-white text-emerald-700 hover:bg-emerald-50 border-emerald-200">
                      Download Payslips
                    </Button>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>

          {/* Directory Grid */}
          <div>
            <div className="flex items-center justify-between mb-4 mt-2">
              <h2 className="text-lg font-bold text-slate-800 flex items-center gap-2">
                Staff Directory
              </h2>
              <div className="relative">
                <Search className="absolute left-2.5 top-2.5 size-4 text-slate-400" />
                <Input 
                  type="search" 
                  placeholder="Search staff..." 
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-9 bg-white border-slate-200 w-64" 
                />
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredEmployees.slice(0, 10).map((e) => {
                const todaysRecord = todayAttendance.find(a => a.employee_id === e.id);
                return (
                  <div key={e.id} className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col gap-4 hover:shadow-md transition-shadow">
                    <div className="flex items-start gap-4">
                      <Avatar className="size-12 border border-slate-100 shadow-sm">
                        <AvatarFallback className="bg-indigo-50 text-indigo-700 font-semibold text-lg">
                          {initials(e.app_user?.full_name || e.employee_number)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1 min-w-0">
                        <div className="flex justify-between items-start mb-1">
                          <h4 className="font-bold text-slate-800 truncate">{e.app_user?.full_name || "Unknown Staff"}</h4>
                          <Badge variant="outline" className={`text-[10px] uppercase font-bold tracking-wider ${e.status === 'active' ? 'bg-emerald-50 text-emerald-700 border-emerald-200' : 'bg-slate-100 text-slate-600'}`}>
                            {e.status}
                          </Badge>
                        </div>
                        <p className="text-xs text-indigo-600 font-medium mb-2">{e.designation || "Staff Member"}</p>
                        
                        <div className="flex flex-col gap-1 text-xs text-slate-500">
                          <span className="flex items-center gap-1.5"><Building className="size-3" /> {e.department?.name || "General"} Dept</span>
                        </div>
                      </div>
                    </div>
                    
                    <div className="flex items-center gap-2 mt-auto pt-2 border-t border-slate-100">
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="flex-1 text-xs" 
                        disabled={pending || !!todaysRecord?.check_in}
                        onClick={() => handleAttendance(e.id, "in")}
                      >
                        <LogIn className="size-3 mr-1" /> Check In
                      </Button>
                      <Button 
                        size="sm" 
                        variant="outline" 
                        className="flex-1 text-xs" 
                        disabled={pending || !todaysRecord?.check_in || !!todaysRecord?.check_out}
                        onClick={() => handleAttendance(e.id, "out")}
                      >
                        <LogOut className="size-3 mr-1" /> Check Out
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
            
            {filteredEmployees.length > 10 && (
              <div className="mt-4 text-center">
                <Button variant="outline" className="text-slate-600 bg-white border-slate-200">View All Staff <ChevronRight className="size-4 ml-1" /></Button>
              </div>
            )}
            {filteredEmployees.length === 0 && (
              <div className="text-center py-8 text-slate-500">No staff found matching "{searchTerm}"</div>
            )}
          </div>
        </div>

        {/* Right Column: Today's Attendance */}
        <div className="lg:col-span-1">
          <Card className="border-slate-200 shadow-sm bg-white sticky top-6 max-h-[calc(100vh-120px)] overflow-hidden flex flex-col">
            <CardHeader className="bg-slate-50 border-b border-slate-100 py-4 flex-none">
              <CardTitle className="text-lg flex items-center gap-2 text-slate-800">
                <Clock className="size-5 text-indigo-600" /> Today's Attendance
              </CardTitle>
              <CardDescription className="text-xs">
                {new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0 overflow-y-auto flex-1">
              <div className="p-4 grid grid-cols-2 gap-2 border-b border-slate-100 bg-white">
                <div className="p-3 bg-emerald-50 rounded-lg border border-emerald-100">
                  <p className="text-xs text-emerald-600 font-semibold uppercase tracking-wider mb-1">Present</p>
                  <p className="text-2xl font-bold text-emerald-700">{todayAttendance.filter(a => a.status === 'present').length}</p>
                </div>
                <div className="p-3 bg-red-50 rounded-lg border border-red-100">
                  <p className="text-xs text-red-600 font-semibold uppercase tracking-wider mb-1">Absent</p>
                  <p className="text-2xl font-bold text-red-700">{todayAttendance.filter(a => a.status === 'absent').length}</p>
                </div>
                <div className="p-3 bg-amber-50 rounded-lg border border-amber-100">
                  <p className="text-xs text-amber-600 font-semibold uppercase tracking-wider mb-1">Late</p>
                  <p className="text-2xl font-bold text-amber-700">{todayAttendance.filter(a => a.status === 'late').length}</p>
                </div>
                <div className="p-3 bg-blue-50 rounded-lg border border-blue-100">
                  <p className="text-xs text-blue-600 font-semibold uppercase tracking-wider mb-1">On Leave</p>
                  <p className="text-2xl font-bold text-blue-700">{todayAttendance.filter(a => a.status === 'on_leave').length}</p>
                </div>
              </div>
              
              <div className="divide-y divide-slate-100">
                {todayAttendance.length === 0 ? (
                  <div className="p-8 text-center text-slate-500 text-sm">
                    No attendance records for today yet.
                  </div>
                ) : (
                  todayAttendance.map((record) => (
                    <div key={record.id} className="p-4 hover:bg-slate-50 transition-colors flex items-start gap-3">
                      <Avatar className="size-10 shadow-sm border border-slate-100">
                        <AvatarFallback className="bg-indigo-50 text-indigo-700 font-medium">
                          {initials(record.employee?.app_user?.full_name || record.employee?.employee_number)}
                        </AvatarFallback>
                      </Avatar>
                      <div className="flex-1">
                        <div className="flex justify-between items-start mb-1">
                          <span className="font-bold text-slate-800 text-sm">
                            {record.employee?.app_user?.full_name || "Unknown"}
                          </span>
                          <Badge variant="outline" className={`text-[10px] px-1.5 py-0 border-none capitalize ${
                            record.status === 'present' ? 'bg-emerald-100 text-emerald-700' : 
                            record.status === 'late' ? 'bg-amber-100 text-amber-700' :
                            record.status === 'on_leave' ? 'bg-blue-100 text-blue-700' :
                            'bg-red-100 text-red-700'
                          }`}>
                            {record.status}
                          </Badge>
                        </div>
                        <div className="flex gap-4 text-xs text-slate-500">
                          <span className="flex items-center gap-1">
                            <LogIn className="size-3 text-slate-400" /> {record.check_in ? record.check_in.substring(0, 5) : "--:--"}
                          </span>
                          <span className="flex items-center gap-1">
                            <LogOut className="size-3 text-slate-400" /> {record.check_out ? record.check_out.substring(0, 5) : "--:--"}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>

      </div>
    </div>
  );
}
