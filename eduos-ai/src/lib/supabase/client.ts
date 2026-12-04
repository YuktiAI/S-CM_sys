import { createBrowserClient } from "@supabase/ssr";

// NOTE: intentionally untyped (no <Database> generic). This project ships
// with a hand-written src/types/database.ts for use in application code
// (see src/lib/data/*.ts, which cast query results to those types), but
// generic-Record "loose" Database types fight the Supabase query builder's
// insert/update overloads. Once you run `supabase gen types` against a
// real project, re-add the generic here for full query-level type safety.
export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}
