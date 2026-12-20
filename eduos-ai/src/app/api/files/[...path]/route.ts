import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/data/session";
import { createClient } from "@/lib/supabase/server";

/**
 * Serves files from the private `eduos_documents` bucket.
 * The first path segment must be the caller's institution id; the storage
 * RLS policy enforces the same rule, and the signed URL expires in 60 s.
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  const session = await getSession();
  if (!session) return NextResponse.json({ error: "Not authenticated" }, { status: 401 });

  const { path } = await params;
  if (!path?.length || path.some((p) => p === ".." || p === "")) {
    return NextResponse.json({ error: "Invalid path" }, { status: 400 });
  }
  if (path[0] !== session.institution.id) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase.storage.from("eduos_documents").createSignedUrl(path.join("/"), 60);
  if (error || !data?.signedUrl) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }
  return NextResponse.redirect(data.signedUrl);
}
