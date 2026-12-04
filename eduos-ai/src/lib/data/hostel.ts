import { createClient } from "@/lib/supabase/server";
import type { Hostel, HostelRoom, HostelBedAllocation, Student } from "@/types/database";

export interface HostelWithRooms extends Hostel {
  rooms: (HostelRoom & { occupied_beds: number })[];
}

export async function getHostels(institutionId: string): Promise<HostelWithRooms[]> {
  const supabase = await createClient();
  const { data: hostels } = await supabase
    .from("hostels")
    .select("*, rooms:hostel_rooms(*)")
    .eq("institution_id", institutionId)
    .order("name");

  const { data: allocations } = await supabase
    .from("hostel_bed_allocations")
    .select("room_id")
    .eq("institution_id", institutionId)
    .eq("status", "active");

  const occupiedByRoom = new Map<string, number>();
  ((allocations as unknown as { room_id: string }[]) || []).forEach((a) => {
    occupiedByRoom.set(a.room_id, (occupiedByRoom.get(a.room_id) || 0) + 1);
  });

  return ((hostels as unknown as (Hostel & { rooms: HostelRoom[] })[]) || []).map((h) => ({
    ...h,
    rooms: h.rooms.map((r) => ({ ...r, occupied_beds: occupiedByRoom.get(r.id) || 0 })),
  }));
}

export interface AllocationRow extends HostelBedAllocation {
  student: Student;
  room: HostelRoom & { hostel: Hostel };
}

export async function getBedAllocations(institutionId: string): Promise<AllocationRow[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("hostel_bed_allocations")
    .select("*, student:students(*), room:hostel_rooms(*, hostel:hostels(*))")
    .eq("institution_id", institutionId)
    .eq("status", "active");

  return (data as unknown as AllocationRow[]) || [];
}
