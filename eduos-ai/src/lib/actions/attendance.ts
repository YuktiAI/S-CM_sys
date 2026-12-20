"use server";

import { revalidatePath } from "next/cache";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { requireRole, getCurrentContext } from "@/lib/auth-helpers";
import { submitAttendanceSchema } from "@/lib/validations/attendance";
import type { AttendanceStatus } from "@/types/database";

interface SubmitAttendanceInput {
  sectionId: string;
  date: string; // YYYY-MM-DD
  entries: { studentId: string; status: AttendanceStatus }[];
}

const ATTENDANCE_ROLES = ["super_admin", "institution_owner", "principal", "admin", "hod", "teacher"];

export async function submitAttendance(input: SubmitAttendanceInput) {
  try {
    const { user, institutionId } = await getCurrentContext();
    await requireRole(ATTENDANCE_ROLES);

    const parsed = submitAttendanceSchema.parse(input);

    const supabase = await createClient();
    
    // Verify section belongs to institution
    const { data: section } = await supabase
      .from("sections")
      .select("id")
      .eq("id", parsed.sectionId)
      .eq("institution_id", institutionId)
      .single();
    if (!section) return { error: "Section not found or unauthorized" };

    // Upsert the session (one per section+date for whole-day attendance).
    const { data: existingSession } = await supabase
      .from("attendance_sessions")
      .select("id")
      .eq("institution_id", institutionId)
      .eq("section_id", parsed.sectionId)
      .eq("attendance_date", parsed.date)
      .is("subject_id", null)
      .maybeSingle();

    let sessionId = (existingSession as unknown as { id: string } | null)?.id;

    if (!sessionId) {
      const { data: created, error } = await supabase
        .from("attendance_sessions")
        .insert({
          institution_id: institutionId,
          section_id: parsed.sectionId,
          attendance_date: parsed.date,
          faculty_id: user.id,
        })
        .select("id")
        .single();

      if (error) return { error: error.message };
      sessionId = (created as unknown as { id: string }).id;
    }

    const rows = parsed.entries.map((e) => ({
      institution_id: institutionId,
      attendance_session_id: sessionId,
      student_id: e.studentId,
      status: e.status,
      marked_by: user.id,
    }));

    const { error: upsertError } = await supabase
      .from("student_attendance")
      .upsert(rows, { onConflict: "attendance_session_id,student_id" });

    if (upsertError) return { error: upsertError.message };

    // Run workflow automation after the response is sent. `after()` keeps the
    // work alive on serverless hosts, unlike a floating promise.
    const flagged = parsed.entries.filter((e) => e.status === "absent" || e.status === "late");
    if (flagged.length) {
      after(async () => {
        const { processEvent } = await import("@/lib/workflows/engine");
        for (const e of flagged) {
          await processEvent({
            type: "attendance_below_threshold",
            institutionId,
            entityType: "student",
            entityId: e.studentId,
            timestamp: new Date().toISOString(),
            payload: { status: e.status, attendance_date: parsed.date },
          }).catch((err) => console.error("Workflow execution failed:", err));
        }
      });
    }

    revalidatePath("/dashboard/attendance");
    return { success: true };
  } catch (error: any) {
    return { error: error.message };
  }
}
