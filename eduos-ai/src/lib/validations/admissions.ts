import { z } from "zod";

export const createEnquirySchema = z.object({
  studentName: z.string().min(2, "Student name must be at least 2 characters").max(100),
  parentName: z.string().max(100).optional().nullable(),
  phone: z.string().min(7, "Valid phone number required").max(20),
  email: z.union([z.literal(""), z.string().email()]).optional().nullable(),
  source: z.string().max(50).default("other"),
});

export const updateEnquiryStageSchema = z.object({
  enquiryId: z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Invalid enquiry ID"),
  status: z.enum(["new", "contacted", "application_started", "converted", "lost"]),
});
