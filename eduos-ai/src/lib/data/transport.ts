import { createClient } from "@/lib/supabase/server";
import type { Vehicle, RouteRow, Driver, RouteStop } from "@/types/database";

export interface RouteWithDetails extends RouteRow {
  vehicle: Vehicle | null;
  driver: Driver | null;
  stops: RouteStop[];
  student_count: number;
}

export async function getRoutes(institutionId: string): Promise<RouteWithDetails[]> {
  const supabase = await createClient();
  const { data: routes } = await supabase
    .from("routes")
    .select("*, vehicle:vehicles(*), driver:drivers(*), stops:route_stops(*)")
    .eq("institution_id", institutionId)
    .order("name");

  const { data: counts } = await supabase.from("student_transport").select("route_id").eq("institution_id", institutionId);

  const countMap = new Map<string, number>();
  ((counts as unknown as { route_id: string }[]) || []).forEach((c) => {
    countMap.set(c.route_id, (countMap.get(c.route_id) || 0) + 1);
  });

  return ((routes as unknown as RouteWithDetails[]) || []).map((r) => ({
    ...r,
    student_count: countMap.get(r.id) || 0,
  }));
}

export async function getVehicles(institutionId: string): Promise<Vehicle[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("vehicles").select("*").eq("institution_id", institutionId).order("registration_number");
  return (data as unknown as Vehicle[]) || [];
}
