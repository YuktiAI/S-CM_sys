"use client";

import { useState, useEffect } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { MapPin, Bus, AlertTriangle, Send, CheckCircle2, Clock, Users, Navigation } from "lucide-react";

interface Route {
  id: string;
  name: string;
  code: string;
  stops: { id: string; stop_name: string }[];
}

export function TransportLiveMap({ routes }: { routes: Route[] }) {
  const [activeRouteId, setActiveRouteId] = useState<string>(routes[0]?.id || "");
  const [progress, setProgress] = useState(0);
  const [isAlerting, setIsAlerting] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const activeRoute = routes.find(r => r.id === activeRouteId);

  // Simulate bus movement
  useEffect(() => {
    setProgress(0);
    const interval = setInterval(() => {
      setProgress((prev) => {
        if (prev >= 100) return 0; // Loop back for demo
        return prev + 0.5;
      });
    }, 100);
    return () => clearInterval(interval);
  }, [activeRouteId]);

  const handleSendAlert = () => {
    setIsAlerting(true);
    setTimeout(() => {
      setIsAlerting(false);
      setShowToast(true);
      setTimeout(() => setShowToast(false), 4000);
    }, 1500);
  };

  if (!routes.length) {
    return (
      <Card className="border-dashed bg-slate-50">
        <CardContent className="py-16 text-center text-slate-500">
          <Navigation className="size-12 mx-auto mb-4 opacity-50" />
          <p className="text-lg font-medium text-slate-700">No Routes Available</p>
          <p className="text-sm mt-1">Add routes to view the Live Tracking Command Center.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
      {/* Left Sidebar: Fleet Selection */}
      <div className="lg:col-span-1 flex flex-col gap-3 h-[600px] overflow-y-auto pr-2">
        <h3 className="font-semibold text-slate-800 mb-2 px-1">Active Fleet</h3>
        {routes.map(route => {
          const isActive = route.id === activeRouteId;
          return (
            <Card 
              key={route.id} 
              className={`cursor-pointer transition-all duration-200 border-l-4 ${isActive ? 'border-l-blue-600 bg-blue-50/50 shadow-md ring-1 ring-blue-600/20' : 'border-l-slate-200 hover:border-l-blue-300 hover:bg-slate-50'}`}
              onClick={() => setActiveRouteId(route.id)}
            >
              <CardContent className="p-4 flex items-center justify-between">
                <div>
                  <div className="font-bold text-slate-800">{route.code}</div>
                  <div className="text-xs text-slate-500 mt-1">{route.name}</div>
                </div>
                {isActive ? (
                  <span className="relative flex h-3 w-3">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-3 w-3 bg-blue-500"></span>
                  </span>
                ) : (
                  <div className="size-2 rounded-full bg-slate-200" />
                )}
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Right Area: The "Live Map" */}
      <div className="lg:col-span-3">
        <Card className="h-[600px] flex flex-col overflow-hidden border-slate-200/60 shadow-lg relative bg-slate-50">
          {/* Dashboard Header Overlay */}
          <div className="absolute top-4 left-4 right-4 z-20 flex justify-between items-start pointer-events-none">
            <div className="bg-white/90 backdrop-blur-md shadow-sm rounded-xl p-4 border border-slate-200/50 pointer-events-auto">
              <div className="flex items-center gap-3 mb-2">
                <Badge className="bg-emerald-500 hover:bg-emerald-600 shadow-sm animate-pulse">ON TIME</Badge>
                <h2 className="font-bold text-lg text-slate-800">{activeRoute?.code}</h2>
              </div>
              <div className="text-sm text-slate-600 font-medium">{activeRoute?.name}</div>
              <div className="flex items-center gap-4 mt-3 text-xs font-medium text-slate-500">
                <span className="flex items-center gap-1.5"><Clock className="size-3.5 text-blue-500" /> 45 mins remaining</span>
                <span className="flex items-center gap-1.5"><Users className="size-3.5 text-amber-500" /> 42 Students Aboard</span>
              </div>
            </div>

            <Button 
              size="sm" 
              variant="outline" 
              className="bg-white/90 backdrop-blur-md border-amber-200 text-amber-700 hover:bg-amber-50 hover:text-amber-800 shadow-sm pointer-events-auto gap-2"
              onClick={handleSendAlert}
              disabled={isAlerting}
            >
              {isAlerting ? <span className="animate-spin size-4 border-2 border-amber-700 border-t-transparent rounded-full" /> : <AlertTriangle className="size-4" />}
              {isAlerting ? "Broadcasting..." : "Broadcast Delay Alert"}
            </Button>
          </div>

          {/* The CSS Map Simulation */}
          <div className="flex-1 relative bg-[#e5e3df] overflow-hidden" style={{ backgroundImage: 'url("data:image/svg+xml,%3Csvg width=\\"20\\" height=\\"20\\" viewBox=\\"0 0 20 20\\" xmlns=\\"http://www.w3.org/2000/svg\\"%3E%3Cg fill=\\"%23d1cec7\\" fill-opacity=\\"0.4\\" fill-rule=\\"evenodd\\"%3E%3Ccircle cx=\\"3\\" cy=\\"3\\" r=\\"3\\"/%3E%3Ccircle cx=\\"13\\" cy=\\"13\\" r=\\"3\\"/%3E%3C/g%3E%3C/svg%3E")' }}>
            
            {/* Fake map roads */}
            <svg className="absolute inset-0 w-full h-full" preserveAspectRatio="none">
              {/* Complex road network */}
              <path d="M -100 100 Q 200 300 400 150 T 800 300 T 1200 100" fill="none" stroke="#ffffff" strokeWidth="12" strokeLinecap="round" />
              <path d="M 100 -100 Q 300 200 200 500 T 500 800" fill="none" stroke="#ffffff" strokeWidth="8" strokeLinecap="round" />
              <path d="M -100 400 Q 400 400 600 200 T 1000 -100" fill="none" stroke="#ffffff" strokeWidth="10" strokeLinecap="round" />
              
              {/* The Active Route Line */}
              <path 
                id="active-route-path"
                d="M 100 500 C 300 500, 400 300, 500 250 S 700 350, 900 150" 
                fill="none" 
                stroke="#3b82f6" 
                strokeWidth="6" 
                strokeLinecap="round" 
                strokeDasharray="10, 10"
                className="animate-[dash_20s_linear_infinite]"
              />
            </svg>

            <style dangerouslySetInnerHTML={{__html: `
              @keyframes dash {
                to { stroke-dashoffset: -1000; }
              }
            `}} />

            {/* Stops */}
            <div className="absolute inset-0">
              <div className="absolute top-[250px] left-[500px] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
                <div className="size-4 bg-white border-4 border-indigo-600 rounded-full shadow-md z-10" />
                <div className="mt-2 bg-white/90 backdrop-blur px-2 py-1 rounded text-[10px] font-bold text-slate-700 shadow-sm whitespace-nowrap">School Campus</div>
              </div>
              <div className="absolute top-[500px] left-[100px] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
                <div className="size-4 bg-white border-4 border-slate-400 rounded-full shadow-md z-10" />
                <div className="mt-2 bg-white/90 backdrop-blur px-2 py-1 rounded text-[10px] font-bold text-slate-700 shadow-sm whitespace-nowrap">First Stop</div>
              </div>
              <div className="absolute top-[150px] left-[900px] -translate-x-1/2 -translate-y-1/2 flex flex-col items-center">
                <div className="size-4 bg-white border-4 border-slate-400 rounded-full shadow-md z-10" />
                <div className="mt-2 bg-white/90 backdrop-blur px-2 py-1 rounded text-[10px] font-bold text-slate-700 shadow-sm whitespace-nowrap">Last Stop</div>
              </div>
            </div>

            {/* The Moving Bus */}
            <div 
              className="absolute z-30 transition-all duration-300 ease-linear shadow-xl"
              style={{
                left: `${100 + (progress / 100) * 800}px`,
                top: `${500 - (progress / 100) * 350 + Math.sin(progress / 15) * 50}px`,
                transform: 'translate(-50%, -50%)'
              }}
            >
              <div className="relative">
                <div className="absolute -inset-4 bg-blue-500/20 rounded-full animate-ping" />
                <div className="bg-blue-600 text-white p-2 rounded-full shadow-lg relative">
                  <Bus className="size-5" />
                </div>
                <div className="absolute -top-10 left-1/2 -translate-x-1/2 bg-slate-800 text-white text-[10px] font-bold px-2 py-1 rounded shadow-lg whitespace-nowrap pointer-events-none">
                  {Math.max(0, Math.round(45 - (progress / 100) * 45))} mins away
                  <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 border-4 border-transparent border-t-slate-800" />
                </div>
              </div>
            </div>
          </div>
        </Card>
      </div>

      {/* Custom Toast Overlay */}
      {showToast && (
        <div className="fixed bottom-4 right-4 z-50 bg-slate-800 text-white p-4 rounded-xl shadow-2xl flex items-start gap-3 w-80 animate-in slide-in-from-bottom-5">
          <CheckCircle2 className="size-5 text-emerald-400 shrink-0 mt-0.5" />
          <div className="flex flex-col gap-1">
            <p className="font-bold text-sm">SMS Alert Sent!</p>
            <p className="text-xs text-slate-300">Message broadcasted to 42 parents on {activeRoute?.name}: "Bus is slightly delayed due to traffic..."</p>
          </div>
        </div>
      )}
    </div>
  );
}
