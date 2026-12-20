import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

/**
 * Refreshes the Supabase auth session on every request and redirects
 * unauthenticated users away from protected routes. Public routes
 * (marketing, login, signup, auth callbacks) are excluded.
 */
export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  const { data: claimsData } = await supabase.auth.getClaims();
  const claims = claimsData?.claims;
  const user = claims?.sub ? { id: claims.sub } : null;
  const pathname = request.nextUrl.pathname;

  const publicPaths = ["/login", "/signup", "/auth", "/forgot-password"];
  const isPublicPath = publicPaths.some((p) => pathname === p || pathname.startsWith(`${p}/`));
  const isRootPath = pathname === "/";
  const isApiPath = pathname.startsWith("/api/");

  // API routes do their own auth and must answer with JSON, not a redirect
  // to the login page (mobile clients send a Bearer token, not cookies).
  if (isApiPath) {
    return supabaseResponse;
  }

  if (!user && !isPublicPath && !isRootPath && pathname !== "/change-password") {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    url.searchParams.set("redirectTo", pathname);
    return NextResponse.redirect(url);
  }

  if (!user && pathname === "/change-password") {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }

  // Accounts created by staff carry a temporary password: force a change first.
  const mustChange = Boolean(
    (claims?.user_metadata as { must_change_password?: boolean } | undefined)?.must_change_password
  );
  if (user && mustChange && pathname !== "/change-password" && !pathname.startsWith("/auth")) {
    const url = request.nextUrl.clone();
    url.pathname = "/change-password";
    url.search = "";
    return NextResponse.redirect(url);
  }

  if (user && isPublicPath && !pathname.startsWith("/auth")) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return supabaseResponse;
}
