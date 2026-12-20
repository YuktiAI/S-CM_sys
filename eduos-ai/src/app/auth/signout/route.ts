import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Signs the current user out and returns to the login page.
 * Used when a signed-in account has no active profile (deactivated or
 * never linked), which would otherwise bounce between /login and /dashboard.
 */
export async function GET(request: NextRequest) {
  const supabase = await createClient();
  await supabase.auth.signOut();
  const reason = request.nextUrl.searchParams.get("reason") === "inactive"
    ? "Your account is inactive. Please contact your school administrator."
    : "Please sign in again.";
  return NextResponse.redirect(new URL(`/login?error=${encodeURIComponent(reason)}`, request.nextUrl.origin));
}
