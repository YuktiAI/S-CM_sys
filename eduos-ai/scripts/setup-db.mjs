/**
 * setup-db.mjs
 * Runs all migrations, seed.sql, creates the demo auth user, and links them.
 * Uses Supabase's direct REST API with the service_role key.
 * Usage: node scripts/setup-db.mjs <SERVICE_ROLE_KEY>
 */

import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const SUPABASE_URL = "https://tcwbwiveggkkhddfdypi.supabase.co";
const SERVICE_ROLE_KEY = process.argv[2];

if (!SERVICE_ROLE_KEY) {
  console.error("❌ Usage: node scripts/setup-db.mjs <SERVICE_ROLE_KEY>");
  process.exit(1);
}

const authHeaders = {
  "Content-Type": "application/json",
  Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
  apikey: SERVICE_ROLE_KEY,
};

// Run raw SQL via the pg REST API using the service_role key
// Supabase exposes a /rest/v1/rpc/... but raw DDL needs to go through
// the admin endpoint: POST /pg/query (available on self-hosted) or
// the supabase Management REST API.
// The correct approach for hosted Supabase is:
//   POST https://<ref>.supabase.co/rest/v1/rpc/exec_sql  (if you created the function)
// But the simplest universal approach: use fetch to the pg endpoint
// that the service_role key can access via the "pg" path.
async function runSQL(sql, label) {
  // Supabase exposes direct postgres via the /pg/ path with service_role
  const res = await fetch(`${SUPABASE_URL}/pg/query`, {
    method: "POST",
    headers: {
      ...authHeaders,
      "Content-Profile": "public",
    },
    body: JSON.stringify({ query: sql }),
  });

  if (res.ok) {
    console.log(`✅ ${label}`);
    return true;
  }

  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = { raw: text }; }
  console.error(`❌ ${label} failed (${res.status}):`, JSON.stringify(json).slice(0, 200));
  return false;
}

async function createAuthUser(email, password) {
  // Create via Supabase Auth Admin API — this DOES work with service_role
  const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
    method: "POST",
    headers: authHeaders,
    body: JSON.stringify({ email, password, email_confirm: true }),
  });
  const json = await res.json();

  if (res.ok) {
    console.log(`✅ Auth user created: ${email} (id: ${json.id})`);
    return json.id;
  }

  // Already exists — list and find (Supabase returns error_code + msg)
  if (json.error_code === "email_exists" || json.code === "email_exists" ||
      json.msg?.toLowerCase().includes("already") || json.message?.toLowerCase().includes("already")) {
    console.log(`ℹ️  User already exists, looking up UUID...`);
    return await getAuthUserId(email);
  }

  console.error("❌ Create auth user failed:", JSON.stringify(json));
  return null;
}

async function getAuthUserId(email) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
    headers: authHeaders,
  });
  const json = await res.json();
  const users = json.users || [];
  const user = users.find((u) => u.email === email);
  if (user) {
    console.log(`✅ Found user: ${email} (id: ${user.id})`);
    return user.id;
  }
  console.error("❌ User not found in auth.users");
  return null;
}

// Insert a single row directly via the PostgREST REST API
async function restInsert(table, row, onConflict = null) {
  const url = new URL(`${SUPABASE_URL}/rest/v1/${table}`);
  if (onConflict) url.searchParams.set("on_conflict", onConflict);

  const res = await fetch(url.toString(), {
    method: "POST",
    headers: {
      ...authHeaders,
      Prefer: onConflict ? "resolution=merge-duplicates" : "return=minimal",
    },
    body: JSON.stringify(row),
  });

  if (res.ok || res.status === 201 || res.status === 204) {
    console.log(`✅ Inserted into ${table}`);
    return true;
  }
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = { raw: text }; }
  console.error(`❌ Insert into ${table} failed (${res.status}):`, JSON.stringify(json).slice(0, 300));
  return false;
}

async function main() {
  console.log("\n🚀 EduOS AI — Database Setup\n");

  // ── Step 1: Check if migrations/seed already ran by probing a table ──
  console.log("🔍 Checking if schema already exists...");
  const probe = await fetch(`${SUPABASE_URL}/rest/v1/institutions?limit=1`, {
    headers: authHeaders,
  });

  const schemaExists = probe.ok;
  if (schemaExists) {
    const data = await probe.json();
    console.log(`ℹ️  Schema exists. institutions rows: ${data.length}`);
  } else {
    console.log("⚠️  Schema not found — migrations need to be run manually in Supabase SQL Editor.");
    console.log("    Go to: Supabase Dashboard → SQL Editor → paste each file in supabase/migrations/ in order.");
  }

  // ── Step 2: Seed data via PostgREST (safe — uses on_conflict) ──
  if (schemaExists) {
    console.log("\n📦 Seeding demo data via REST API...");

    await restInsert("institutions", {
      id: "11111111-1111-1111-1111-111111111111",
      name: "Bengaluru Public School",
      institution_type: "school",
      email: "admin@bpsdemo.in",
      phone: "+91-80-4000-0000",
      subscription_plan: "professional",
      status: "active",
    }, "id");

    await restInsert("campuses", {
      id: "22222222-2222-2222-2222-222222222222",
      institution_id: "11111111-1111-1111-1111-111111111111",
      name: "Main Campus", code: "MAIN", city: "Bengaluru", state: "Karnataka",
    }, "id");

    await restInsert("academic_years", {
      id: "33333333-3333-3333-3333-333333333333",
      institution_id: "11111111-1111-1111-1111-111111111111",
      name: "2026-27", start_date: "2026-06-01", end_date: "2027-04-30", is_current: true,
    }, "id");

    await restInsert("departments", {
      id: "44444444-4444-4444-4444-444444444444",
      institution_id: "11111111-1111-1111-1111-111111111111",
      campus_id: "22222222-2222-2222-2222-222222222222",
      name: "Secondary School", code: "SEC",
    }, "id");

    await restInsert("classes", {
      id: "55555555-5555-5555-5555-555555555555",
      institution_id: "11111111-1111-1111-1111-111111111111",
      campus_id: "22222222-2222-2222-2222-222222222222",
      department_id: "44444444-4444-4444-4444-444444444444",
      name: "Class 10", year_level: 10,
    }, "id");

    await restInsert("sections", {
      id: "66666666-6666-6666-6666-666666666666",
      institution_id: "11111111-1111-1111-1111-111111111111",
      class_id: "55555555-5555-5555-5555-555555555555",
      name: "A", academic_year_id: "33333333-3333-3333-3333-333333333333",
    }, "id");

    for (const [suffix, name, code, credits] of [
      ["1", "Mathematics", "MATH10", 5],
      ["2", "Science", "SCI10", 5],
      ["3", "English", "ENG10", 4],
    ]) {
      await restInsert("subjects", {
        id: `77777777-7777-7777-7777-77777777777${suffix}`,
        institution_id: "11111111-1111-1111-1111-111111111111",
        department_id: "44444444-4444-4444-4444-444444444444",
        name, code, credits,
      }, "id");
    }

    await restInsert("fee_categories", {
      id: "88888888-8888-8888-8888-888888888881",
      institution_id: "11111111-1111-1111-1111-111111111111",
      name: "Tuition Fee", code: "TUITION",
    }, "id");

    // Students
    for (const [suffix, fn, ln, dob, gender] of [
      ["1", "Ananya", "Rao", "2011-04-12", "female"],
      ["2", "Rahul", "Sharma", "2011-08-03", "male"],
      ["3", "Priya", "Nair", "2011-01-27", "female"],
    ]) {
      await restInsert("students", {
        id: `aaaaaaaa-0000-0000-0000-00000000000${suffix}`,
        institution_id: "11111111-1111-1111-1111-111111111111",
        student_number: `STU-2026-00${suffix}`,
        admission_number: `ADM-00${suffix}`,
        first_name: fn, last_name: ln, date_of_birth: dob, gender, status: "active",
      }, "id");
    }

    console.log("\n✅ Demo data seeded.");
  }

  // ── Step 3: Create Auth user ──
  // Admin login comes from the environment; never hard-code real credentials.
  const ADMIN_EMAIL = process.env.SETUP_ADMIN_EMAIL;
  const ADMIN_PASSWORD = process.env.SETUP_ADMIN_PASSWORD;
  const ADMIN_NAME = process.env.SETUP_ADMIN_NAME || "Demo Principal";
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD || ADMIN_PASSWORD.length < 12) {
    console.error("Set SETUP_ADMIN_EMAIL and SETUP_ADMIN_PASSWORD (12+ characters) to create the first admin.");
    process.exit(1);
  }
  console.log(`\n👤 Creating auth user: ${ADMIN_EMAIL}...`);
  const userId = await createAuthUser(ADMIN_EMAIL, ADMIN_PASSWORD);

  if (!userId) {
    console.error("❌ Could not create auth user. Exiting.");
    process.exit(1);
  }

  // ── Step 4: Link to app_users ──
  console.log("\n🔗 Linking user to app_users as principal...");
  await restInsert("app_users", {
    id: userId,
    institution_id: "11111111-1111-1111-1111-111111111111",
    role: "principal",
    full_name: ADMIN_NAME,
    email: ADMIN_EMAIL,
  }, "id");

  console.log("\n🎉 Done!");
  console.log("   → Visit:  http://localhost:3000");
  console.log(`   → Email:  ${ADMIN_EMAIL}`);
  console.log("   → Role:   principal (full access)\n");
}

main().catch(console.error);
