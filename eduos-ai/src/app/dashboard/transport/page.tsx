import { getSession } from "@/lib/data/session";
import { getRoutes, getVehicles } from "@/lib/data/transport";
import { createClient } from "@/lib/supabase/server";
import { Card, CardContent } from "@/components/ui/card";
import { AssignStudentDialog, AddRouteDialog, AddVehicleDialog, AddDriverDialog } from "@/components/transport/transport-dialogs";
import { TransportLiveMap } from "@/components/transport/transport-live-map";
import { PageHeader } from "@/components/ui/page-header";
import { Bus, Map, Users, AlertTriangle } from "lucide-react";

async function getStudentsSimple(institutionId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("students")
    .select("id, first_name, last_name, student_number")
    .eq("institution_id", institutionId)
    .eq("status", "active")
    .order("first_name");
  return (data as { id: string; first_name: string; last_name: string; student_number: string }[]) || [];
}

export default async function TransportPage() {
  const session = await getSession();
  if (!session) return null;

  const [routes, students] = await Promise.all([
    getRoutes(session.institution.id),
    getStudentsSimple(session.institution.id),
  ]);

  const routeOptions = routes.map((r) => ({
    id: r.id,
    name: r.name,
    code: r.code,
    stops: r.stops.map((s) => ({ id: s.id, stop_name: s.stop_name })),
  }));

  const totalStudents = routes.reduce((acc, r) => acc + r.student_count, 0);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        badge="FLEET & ROUTES"
        title="Transport Command Center"
        description="Manage vehicles, drivers, routes, stops, and student transit assignments."
        icon={<Bus className="size-5" />}
        actions={
          <div className="flex flex-wrap gap-2">
            <AddVehicleDialog />
            <AddDriverDialog />
            <AddRouteDialog />
            <AssignStudentDialog routes={routeOptions} students={students} />
          </div>
        }
      />

      {/* Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="bg-gradient-to-br from-indigo-500 to-indigo-600 text-white border-none shadow-md">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-indigo-100 font-medium text-sm">Active Fleet</p>
                <h3 className="text-3xl font-bold mt-1">{routes.length}</h3>
              </div>
              <div className="size-12 bg-white/20 rounded-full flex items-center justify-center">
                <Bus className="size-6 text-white" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-emerald-500 to-emerald-600 text-white border-none shadow-md">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-emerald-100 font-medium text-sm">Students in Transit</p>
                <h3 className="text-3xl font-bold mt-1">{totalStudents}</h3>
              </div>
              <div className="size-12 bg-white/20 rounded-full flex items-center justify-center">
                <Users className="size-6 text-white" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-blue-500 to-blue-600 text-white border-none shadow-md">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-blue-100 font-medium text-sm">Total Distance (Today)</p>
                <h3 className="text-3xl font-bold mt-1">124 km</h3>
              </div>
              <div className="size-12 bg-white/20 rounded-full flex items-center justify-center">
                <Map className="size-6 text-white" />
              </div>
            </div>
          </CardContent>
        </Card>
        <Card className="bg-gradient-to-br from-amber-500 to-amber-600 text-white border-none shadow-md">
          <CardContent className="p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-amber-100 font-medium text-sm">Active Alerts</p>
                <h3 className="text-3xl font-bold mt-1">0</h3>
              </div>
              <div className="size-12 bg-white/20 rounded-full flex items-center justify-center">
                <AlertTriangle className="size-6 text-white" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Live Map Section */}
      <TransportLiveMap routes={routeOptions} />
      
    </div>
  );
}

