import { z } from "zod";

const relaxedUuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Invalid UUID");

export const createCourseSchema = z.object({
  title: z.string().min(3, "Title must be at least 3 characters").max(100),
  description: z.string().max(500).optional().nullable(),
});

export const updateCourseStatusSchema = z.object({
  courseId: relaxedUuid,
  status: z.enum(["draft", "published", "archived"]),
});

export const addModuleSchema = z.object({
  course_id: relaxedUuid,
  title: z.string().min(2, "Title must be at least 2 characters").max(100),
  description: z.string().max(500).optional().nullable(),
  sequence_number: z.coerce.number().int().min(0).default(0),
});

export const addMaterialSchema = z.object({
  course_id: relaxedUuid,
  module_id: relaxedUuid,
  title: z.string().min(2, "Title must be at least 2 characters").max(100),
  material_type: z.enum(["document", "video", "link", "text"]),
  content: z.string().min(1, "Content cannot be empty"),
  sequence_number: z.coerce.number().int().min(0).default(0),
});

export const createAssignmentSchema = z.object({
  course_id: relaxedUuid,
  module_id: relaxedUuid.optional().nullable(),
  title: z.string().min(3, "Title must be at least 3 characters").max(100),
  description: z.string().max(2000).optional().nullable(),
  due_date: z.string().optional().nullable(),
  max_marks: z.coerce.number().int().min(1).max(1000).optional().nullable(),
});
