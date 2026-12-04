import { notFound } from "next/navigation";
import { getSession } from "@/lib/data/session";
import { processEvent } from "@/lib/workflows/engine";

export default async function TestPage({ searchParams }: { searchParams: Promise<{ run?: string }> }) {
  if (process.env.NODE_ENV === "production") {
    notFound();
  }

  const session = await getSession();
  if (!session || !["super_admin", "institution_owner", "admin"].includes(session.appUser.role)) {
    notFound();
  }

  const params = await searchParams;
  if (params.run === "true") {
    await processEvent({
      type: "attendance_below_threshold",
      institutionId: session.institution.id,
      entityType: "student",
      entityId: "aaaaaaaa-0000-0000-0000-000000000001",
      timestamp: new Date().toISOString(),
      payload: { status: "absent", attendance_date: new Date().toISOString().slice(0, 10) },
    });
    return <div>Workflow Triggered</div>;
  }
  return <div>Ready</div>;
}
