import { z } from "zod";

export const createUserSchema = z.object({
  fullName: z.string().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().email("Invalid email address"),
  password: z.string().min(8, "Password must be at least 8 characters").max(72),
  role: z.enum([
    "super_admin",
    "institution_owner",
    "principal",
    "admin",
    "hod",
    "teacher",
    "accountant",
    "admission_officer",
    "transport_manager",
    "hostel_warden",
    "librarian",
    "student",
    "parent"
  ]),
});

const relaxedUuid = z.string().regex(/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "Invalid UUID");

export const updateUserStatusSchema = z.object({
  userId: relaxedUuid,
  status: z.enum(["active", "inactive"]),
});

export const updateUserRoleSchema = z.object({
  userId: relaxedUuid,
  role: z.enum([
    "super_admin",
    "institution_owner",
    "principal",
    "admin",
    "hod",
    "teacher",
    "accountant",
    "admission_officer",
    "transport_manager",
    "hostel_warden",
    "librarian",
    "student",
    "parent"
  ]),
});
