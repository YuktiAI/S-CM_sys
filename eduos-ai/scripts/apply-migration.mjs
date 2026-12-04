import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
const envLocal = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../.env.local"), "utf-8");
const SUPABASE_URL = envLocal.match(/NEXT_PUBLIC_SUPABASE_URL=(.+)/)?.[1]?.trim();
const SERVICE_ROLE_KEY = envLocal.match(/SUPABASE_SERVICE_ROLE_KEY=(.+)/)?.[1]?.trim();

if (!SERVICE_ROLE_KEY || !SUPABASE_URL) {
  console.error("Missing Supabase credentials in .env.local");
  process.exit(1);
}

const authHeaders = {
  "Content-Type": "application/json",
  Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
  apikey: SERVICE_ROLE_KEY,
};

async function runSQL(sql, label) {
  const res = await fetch(`${SUPABASE_URL}/pg/query`, {
    method: "POST",
    headers: { ...authHeaders, "Content-Profile": "public" },
    body: JSON.stringify({ query: sql }),
  });

  if (res.ok) {
    console.log(`✅ ${label}`);
    return true;
  }

  const text = await res.text();
  console.error(`❌ ${label} failed (${res.status}):`, text);
  return false;
}

async function main() {
  const sqlFile = path.join(path.dirname(fileURLToPath(import.meta.url)), "../supabase/migrations/0020_staff_attendance.sql");
  const sql = fs.readFileSync(sqlFile, "utf-8");
  await runSQL(sql, "Applying 0020_staff_attendance.sql");
}

main();
