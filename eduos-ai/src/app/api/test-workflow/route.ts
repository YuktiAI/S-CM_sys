import { NextResponse } from "next/server";
import { getSession } from "@/lib/data/session";
import { processEvent } from "@/lib/workflows/engine";

export async function GET(req: Request) {
  if (process.env.NODE_ENV === "production") {
    return NextResponse.json({ error: "Not available in production" }, { status: 404 });
  }

  const session = await getSession();
  if (!session || !["super_admin", "institution_owner", "admin"].includes(session.appUser.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const { searchParams } = new URL(req.url);
    const student = searchParams.get("student") || "aaaaaaaa-0000-0000-0000-000000000001";

    await processEvent({
      type: "attendance_below_threshold",
      institutionId: session.institution.id,
      entityType: "student",
      entityId: student,
      timestamp: new Date().toISOString(),
      payload: { status: "absent", attendance_date: new Date().toISOString().slice(0, 10) },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Unknown error" },
      { status: 500 }
    );
  }
}
