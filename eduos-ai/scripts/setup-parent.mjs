import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const envLocal = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../.env.local"), "utf-8");
const SUPABASE_URL = envLocal.match(/NEXT_PUBLIC_SUPABASE_URL=(.+)/)?.[1]?.trim();
const SERVICE_ROLE_KEY = envLocal.match(/SUPABASE_SERVICE_ROLE_KEY=(.+)/)?.[1]?.trim();

const authHeaders = {
  apikey: SERVICE_ROLE_KEY,
  Authorization: `Bearer ${SERVICE_ROLE_KEY}`,
  "Content-Type": "application/json"
};

async function api(path, method = "GET", body = null) {
  const url = `${SUPABASE_URL}/rest/v1/${path}`;
  const res = await fetch(url, {
    method,
    headers: { ...authHeaders, ...(method !== 'GET' && { Prefer: 'return=representation' }) },
    body: body ? JSON.stringify(body) : undefined
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(`API Error ${method} ${path}: ${res.status} - ${text}`);
  }
  return res.status === 204 ? null : await res.json();
}

async function run() {
  try {
    console.log("=== PARENT SETUP ===");
    
    const insts = await api("institutions?limit=1");
    const institutionId = insts[0].id;
    console.log("Institution:", institutionId);

    // Get a student to link to
    const students = await api(`students?institution_id=eq.${institutionId}&limit=1`);
    const studentId = students[0].id;
    console.log("Student:", studentId);

    // Create App User for Parent
    const parentUserId = "11111111-1111-1111-1111-111111111111"; // Note: this must exist in auth.users ideally, but app_users might just take it if we bypass FK
    // wait, app_users id is linked to auth.users id. 
    // Is it safer to pick an existing user?
    const existingUsers = await api(`app_users?institution_id=eq.${institutionId}&role=eq.parent&limit=1`);
    
    let parentAppUser;
    if (existingUsers.length > 0) {
      parentAppUser = existingUsers[0];
      console.log("Using existing parent user:", parentAppUser.id);
    } else {
      console.log("No existing parent user found. I will create a fake auth user first via Supabase Admin Auth if needed.");
      throw new Error("We need a real auth.user for the parent to log in. Please use the app UI to create a parent, or manually create one in Supabase Dashboard.");
    }

    // Ensure parents table has a record
    let parents = await api(`parents?user_id=eq.${parentAppUser.id}&institution_id=eq.${institutionId}`);
    let parentRecordId;
    if (parents.length > 0) {
      parentRecordId = parents[0].id;
    } else {
      const inserted = await api("parents", "POST", {
        institution_id: institutionId,
        user_id: parentAppUser.id,
        first_name: "Test",
        last_name: "Parent",
        email: parentAppUser.email,
        phone: "1234567890",
        occupation: "Test Parent"
      });
      parentRecordId = inserted[0].id;
    }

    // Link parent to student
    let links = await api(`student_parents?student_id=eq.${studentId}&parent_id=eq.${parentRecordId}`);
    if (links.length === 0) {
      await api("student_parents", "POST", {
        institution_id: institutionId,
        student_id: studentId,
        parent_id: parentRecordId,
        relationship: "father",
        is_primary: true
      });
      console.log("✅ Linked Parent to Student!");
    } else {
      console.log("✅ Parent already linked to Student.");
    }
    
    console.log("Parent Email to login with:", parentAppUser.email);
    console.log("Student Name:", students[0].first_name, students[0].last_name);

  } catch(e) {
    console.error("Test setup failed:", e);
  }
}

run();
