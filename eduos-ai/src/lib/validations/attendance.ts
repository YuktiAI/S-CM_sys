import { z } from "zod";

// We use a relaxed UUID regex to allow mock/seed data UUIDs (like aaaaaaaa-0000-0000-0000-000000000002)
const relaxedUuid = z.string().regex(/^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$/, "Invalid UUID format");

export const submitAttendanceSchema = z.object({
  sectionId: relaxedUuid,
  date: z.string().date("Invalid date format, expected YYYY-MM-DD"),
  entries: z.array(
    z.object({
      studentId: relaxedUuid,
      status: z.enum(["present", "absent", "late", "excused", "half_day"]),
    })
  ).min(1, "Must have at least one attendance entry"),
});
