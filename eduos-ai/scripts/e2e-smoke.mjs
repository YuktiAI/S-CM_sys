import puppeteer from "puppeteer";

const BASE_URL = process.env.BASE_URL || "http://localhost:3000";
// Credentials come only from the environment. Never commit real logins.
const TEST_EMAIL = process.env.E2E_EMAIL;
const TEST_PASSWORD = process.env.E2E_PASSWORD;
if (!TEST_EMAIL || !TEST_PASSWORD) {
  console.error("Set E2E_EMAIL and E2E_PASSWORD (a dedicated test account) before running the smoke test.");
  process.exit(1);
}

const PUBLIC_ROUTES = ["/login", "/signup", "/forgot-password"];
const AUTH_ROUTES = [
  "/dashboard",
  "/dashboard/admissions",
  "/dashboard/students",
  "/dashboard/attendance",
  "/dashboard/timetable",
  "/dashboard/fees",
  "/dashboard/examinations",
  "/dashboard/hr",
  "/dashboard/transport",
  "/dashboard/hostel",
  "/dashboard/library",
  "/dashboard/lms/courses",
  "/dashboard/communication",
  "/dashboard/tasks",
  "/dashboard/automation",
  "/dashboard/ai-insights",
  "/dashboard/reports",
  "/dashboard/setup",
  "/dashboard/settings",
];

async function run() {
  const browser = await puppeteer.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });
  const page = await browser.newPage();

  const consoleErrors = [];
  const pageErrors = [];
  const failedRequests = [];

  page.on("console", (msg) => {
    if (msg.type() === "error") consoleErrors.push(msg.text());
  });
  page.on("pageerror", (err) => {
    pageErrors.push(`${page.url()}: ${err.message}`);
  });
  page.on("response", (res) => {
    if (res.status() >= 400 && !res.url().includes("favicon.ico")) {
      failedRequests.push(`${res.status()} ${res.url()}`);
    }
  });

  let failures = 0;

  try {
    // 1. Public routes
    for (const route of PUBLIC_ROUTES) {
      const t0 = Date.now();
      const res = await page.goto(`${BASE_URL}${route}`, { waitUntil: "networkidle2", timeout: 30000 });
      const ms = Date.now() - t0;
      const ok = res && res.status() === 200;
      if (!ok) failures++;
      console.log(`${ok ? "PASS" : "FAIL"} [PUBLIC] ${route} -> HTTP ${res?.status()} (${ms}ms)`);
    }

    // 2. Login flow
    const tLogin = Date.now();
    await page.goto(`${BASE_URL}/login`, { waitUntil: "networkidle2", timeout: 30000 });
    await page.type("#email", TEST_EMAIL);
    await page.type("#password", TEST_PASSWORD);
    await Promise.all([
      page.waitForNavigation({ waitUntil: "networkidle2", timeout: 30000 }),
      page.click('button[type="submit"]'),
    ]);
    const loggedIn = page.url().includes("/dashboard");
    if (!loggedIn) failures++;
    console.log(`${loggedIn ? "PASS" : "FAIL"} [AUTH]   /login -> ${page.url()} (${Date.now() - tLogin}ms)`);

    // 3. Authenticated ERP routes
    for (const route of AUTH_ROUTES) {
      const t0 = Date.now();
      const res = await page.goto(`${BASE_URL}${route}`, { waitUntil: "networkidle2", timeout: 30000 });
      const ms = Date.now() - t0;
      const textLen = await page.evaluate(() => document.body.innerText.trim().length);
      const ok = res && res.status() === 200 && textLen > 20;
      if (!ok) failures++;
      console.log(`${ok ? "PASS" : "FAIL"} [ERP]    ${route} -> HTTP ${res?.status()}, textLen=${textLen} (${ms}ms)`);
    }
  } finally {
    await browser.close();
  }

  console.log("\n--- Summary ---");
  console.log(`Route failures:  ${failures}`);
  console.log(`Console errors:  ${consoleErrors.length}`);
  console.log(`Page errors:     ${pageErrors.length}`);
  console.log(`Failed requests: ${failedRequests.length}`);

  if (consoleErrors.length) console.error("Console errors:", consoleErrors);
  if (pageErrors.length) console.error("Page errors:", pageErrors);
  if (failedRequests.length) console.error("Failed requests:", failedRequests);

  if (failures > 0 || consoleErrors.length > 0 || pageErrors.length > 0 || failedRequests.length > 0) {
    process.exit(1);
  }
}

run().catch((err) => {
  console.error("E2E smoke failed:", err);
  process.exit(1);
});
