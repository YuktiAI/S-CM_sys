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
