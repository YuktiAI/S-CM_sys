import { getSession } from "./data/session";
import type { AppUser, Institution } from "@/types/database";

export class AuthorizationError extends Error {
  constructor(message: string = "Unauthorized") {
    super(message);
    this.name = "AuthorizationError";
  }
}

/**
 * Ensures the user is authenticated and returns their session data.
 * Throws an AuthorizationError if not logged in.
 */
export async function requireAuth() {
  const session = await getSession();
  if (!session) {
    throw new AuthorizationError("You must be logged in to perform this action.");
  }
  return session;
}

/**
 * Ensures the user is authenticated AND has one of the allowed roles.
 * @param allowedRoles Array of roles that can access this resource
 */
export async function requireRole(allowedRoles: string[]) {
  const session = await requireAuth();
  if (!allowedRoles.includes(session.appUser.role)) {
    throw new AuthorizationError(`Your role (${session.appUser.role}) does not have permission for this action.`);
  }
  return session;
}

/**
 * Ensures the user is a staff member (not a student or parent).
 */
export async function requireStaff() {
  const session = await requireAuth();
  if (session.appUser.role === "student" || session.appUser.role === "parent") {
    throw new AuthorizationError("This action requires staff permissions.");
  }
  return session;
}

/**
 * Helper to quickly grab the current AppUser and Institution.
 * Useful for validating client-provided IDs against the current institution.
 */
export async function getCurrentContext() {
  const session = await requireAuth();
  return {
    user: session.appUser,
    institutionId: session.institution.id,
  };
}

/**
 * Role hierarchy for user management (audit H6). A user may only grant or
 * modify roles strictly below their own level; super_admin is platform-only.
 */
const ROLE_LEVEL: Record<string, number> = {
  super_admin: 100,
  institution_owner: 90,
  principal: 80,
  admin: 70,
  hod: 50,
  teacher: 40,
  accountant: 40,
  admission_officer: 40,
  transport_manager: 40,
  hostel_warden: 40,
  librarian: 40,
  parent: 10,
  student: 10,
};

export function isKnownRole(role: string): boolean {
  return role in ROLE_LEVEL;
}

export function canManageRole(actorRole: string, targetRole: string): boolean {
  if (!isKnownRole(targetRole)) return false;
  if (targetRole === "super_admin") return actorRole === "super_admin";
  return (ROLE_LEVEL[actorRole] ?? 0) > (ROLE_LEVEL[targetRole] ?? 0);
}

export const ROLE_GROUPS = {
  admin: ["super_admin", "institution_owner", "principal", "admin"],
  academic: ["super_admin", "institution_owner", "principal", "admin", "hod", "teacher"],
  timetable: ["super_admin", "institution_owner", "principal", "admin", "hod"],
  library: ["super_admin", "institution_owner", "principal", "admin", "librarian"],
  transport: ["super_admin", "institution_owner", "principal", "admin", "transport_manager"],
  hostel: ["super_admin", "institution_owner", "principal", "admin", "hostel_warden"],
  staff: [
    "super_admin", "institution_owner", "principal", "admin", "hod", "teacher", "accountant",
    "admission_officer", "transport_manager", "hostel_warden", "librarian",
  ],
} as const;

/**
 * Non-throwing guard for actions that return `{ error }` objects:
 * returns the session only if the user is signed in, active and has
 * one of the roles.
 */
export async function sessionWithRole(roles: readonly string[]) {
  const session = await getSession();
  if (!session || !roles.includes(session.appUser.role)) return null;
  return session;
}
