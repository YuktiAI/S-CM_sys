import { getSession } from "@/lib/data/session";
import { getHostels, getBedAllocations } from "@/lib/data/hostel";
import { getStudents } from "@/lib/data/students";
import { AllocateBedDialog, VacateBedButton, CreateHostelDialog, CreateHostelRoomDialog } from "@/components/hostel/hostel-dialogs";
import { PageHeader } from "@/components/ui/page-header";
import { BedDouble } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";

export default async function HostelPage() {
  const session = await getSession();
  if (!session) return null;

  const [hostels, allocations, students] = await Promise.all([
    getHostels(session.institution.id),
    getBedAllocations(session.institution.id),
    getStudents(session.institution.id),
  ]);

  const roomOptions = hostels.flatMap((h) =>
    h.rooms.map((r) => ({
      id: r.id,
      room_number: r.room_number,
      capacity: r.capacity,
      occupied_beds: r.occupied_beds,
      hostel_name: h.name,
    }))
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        badge="CAMPUS LIVING"
        title="Hostel Management"
        description={`${allocations.length} students currently allocated across ${hostels.length} hostels.`}
        icon={<BedDouble className="size-5" />}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <CreateHostelDialog />
            <CreateHostelRoomDialog hostels={hostels.map((h) => ({ id: h.id, name: h.name }))} />
            <AllocateBedDialog rooms={roomOptions} students={students} />
          </div>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {hostels.map((hostel) => {
          const totalCapacity = hostel.rooms.reduce((sum, r) => sum + r.capacity, 0);
          const totalOccupied = hostel.rooms.reduce((sum, r) => sum + r.occupied_beds, 0);
          return (
            <Card key={hostel.id}>
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center justify-between text-sm">
                  {hostel.name}
                  <Badge variant="outline" className="capitalize">
                    {hostel.gender_type}
                  </Badge>
                </CardTitle>
              </CardHeader>
              <CardContent className="pt-0">
                <p className="text-sm text-muted-foreground">
                  {totalOccupied} / {totalCapacity} beds occupied
                </p>
                <Progress value={totalCapacity ? (totalOccupied / totalCapacity) * 100 : 0} className="mt-2" />
                <div className="mt-3 grid grid-cols-3 gap-2 text-xs text-muted-foreground">
                  {hostel.rooms.map((room) => (
                    <div key={room.id} className="rounded-md border border-border p-2 text-center">
                      <p className="font-medium text-foreground">{room.room_number}</p>
                      <p>
                        {room.occupied_beds}/{room.capacity}
                      </p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          );
        })}
        {hostels.length === 0 ? (
          <Card className="sm:col-span-2">
            <CardContent className="py-10 text-center text-sm text-muted-foreground">
              No hostels configured yet.
            </CardContent>
          </Card>
        ) : null}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Current allocations</CardTitle>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Student</TableHead>
                <TableHead>Hostel</TableHead>
                <TableHead>Room</TableHead>
                <TableHead>Bed</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {allocations.map((a) => (
                <TableRow key={a.id}>
                  <TableCell>
                    {a.student.first_name} {a.student.last_name}
                  </TableCell>
                  <TableCell>{a.room.hostel.name}</TableCell>
                  <TableCell>{a.room.room_number}</TableCell>
                  <TableCell>{a.bed_label}</TableCell>
                  <TableCell className="text-right">
                    <VacateBedButton allocationId={a.id} />
                  </TableCell>
                </TableRow>
              ))}
              {allocations.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="py-10 text-center text-sm text-muted-foreground">
                    No students allocated yet.
                  </TableCell>
                </TableRow>
              ) : null}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
