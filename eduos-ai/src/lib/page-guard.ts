import { redirect } from "next/navigation";
import { getSession } from "@/lib/data/session";

/**
 * Server-side page guard (audit M1). The sidebar only hides links; this
 * stops a user from opening a module's URL directly. RLS still protects
 * the data underneath.
 */
export async function requirePageRole(roles: readonly string[]) {
  const session = await getSession();
  if (!session) redirect("/auth/signout?reason=inactive");
  if (!roles.includes(session.appUser.role)) redirect("/dashboard?denied=1");
  return session;
}
