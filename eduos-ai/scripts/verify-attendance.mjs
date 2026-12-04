import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const envLocal = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../.env.local"), "utf-8");
const SUPABASE_URL = envLocal.match(/NEXT_PUBLIC_SUPABASE_URL=(.+)/)?.[1]?.trim();
const SERVICE_ROLE_KEY = envLocal.match(/SUPABASE_SERVICE_ROLE_KEY=(.+)/)?.[1]?.trim();

async function runTest() {
  console.log("1. Checking if staff_attendance table exists in PostgREST...");
  const res = await fetch(`${SUPABASE_URL}/rest/v1/staff_attendance?limit=1`, {
    headers: {
      apikey: SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SERVICE_ROLE_KEY}`
    }
  });

  if (res.ok) {
    console.log("✅ Table exists!");
    const data = await res.json();
    console.log("Data:", data);
  } else {
    console.log("❌ Failed to fetch:", res.status, await res.text());
  }
}

runTest();
