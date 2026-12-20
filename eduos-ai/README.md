# EduOS AI

An AI-native School & College ERP — Phase 1 (MVP) build, scoped down from
the full platform blueprint to what the blueprint itself recommends
starting with: a modular monolith covering Admissions, Students,
Attendance, Fees, Examinations, and Communication, with an AI Insights
feed as the seed of the "AI Intelligence Layer."

## Stack

- **Next.js 15** (App Router, Server Components, Server Actions)
- **Supabase** (Postgres + Auth + Row Level Security) — no separate backend
- **Tailwind CSS v4** with a hand-built, shadcn-style component library
  (the shadcn CLI's registry isn't reachable from this build environment,
  so the primitives in `src/components/ui` are written by hand in the
  same style — drop-in compatible if you later run the CLI yourself)
- **TypeScript** throughout

## What's built (Phase 1 scope)

| Module | Status |
| --- | --- |
| Auth (email/password, parent phone + password, forced password change on first login, `/signup` onboarding, `/forgot-password`) | Done |
| Multi-tenant institution + RBAC schema, enforced via Postgres RLS | Done |
| Role-aware dashboard shell + live DB charts + role-specific home dashboards | Done |
| Student Information System (list, search, 360° profile, CSV import, printable ID/TC/Report Card) | Done |
| Attendance (student section/date roster + staff daily attendance) | Done |
| Fees & Finance (invoices, record payments, auto status sync) | Done |
| Admissions CRM (enquiry pipeline, stage management, convert to student) | Done |
| Examinations (create/edit exams, marks entry, auto-grading, live Gemini AI Question Generator) | Done |
| Communication & Tasks (announcements + full tasks CRUD) | Done |
| AI Insights & Copilot (live DB risk/fee analytics, Gemini 2.5 Flash chat copilot & board report) | Done |
| Parent portal (My Children — linked via RLS) & Student portal (My Profile) | Done |
| HR & Payroll (employee directory, CSV import, leave approvals, monthly payroll processing UI) | Done |
| Transport (add vehicles, drivers, routes, stops, student route assignment) | Done |
| Hostel (add hostels, rooms, bed allocation & vacate/check-out) | Done |
| Library (catalog, issue/return workflow with copy-status sync) | Done |
| LMS (courses, modules, materials, assignments, student submissions) | Done |
| Reports (role-guarded CSV exports for Attendance, Fees, Exams, and Payroll) | Done |
| Automation (event-driven workflow engine: `notify_parent`, `create_counselling_task`, execution logs) | Done |
| Timetable (weekly grid builder with faculty/classroom conflict prevention) | Done |
| Academic Setup & Promotions (academic years, campuses, classes/sections, subjects, bell schedule, promotions) | Done |
| Settings (institution profile, persistent notification prefs, security/API keys, integrations, user management) | Done |

Still left for future phases: inventory/assets management, a *visual drag-and-drop* workflow canvas, trained ML predictive models, online payment gateway checkout (Razorpay/Stripe), live GPS bus telemetry, and regenerating strict `src/types/database.ts` types via Supabase CLI.

## Local setup

1. **Create a Supabase project** at supabase.com (free tier is fine for
   development), or run Supabase locally with the Supabase CLI
   (`supabase init && supabase start`).

2. **Copy environment variables**:
   ```bash
   cp .env.local.example .env.local
   # fill in NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY
   # from Project Settings -> API in the Supabase dashboard.
   # Server-only (never prefix with NEXT_PUBLIC_):
   #   SUPABASE_SERVICE_ROLE_KEY  - account creation, login throttle
   #   GEMINI_API_KEY             - AI copilot
   # Edge functions (set with `supabase secrets set`):
   #   INSIGHTS_FUNCTION_SECRET   - required; the functions refuse calls without it
   # Scripts only:
   #   E2E_EMAIL / E2E_PASSWORD           - scripts/e2e-smoke.mjs
   #   SETUP_ADMIN_EMAIL / _PASSWORD / _NAME - scripts/setup-db.mjs
   ```

3. **Run the migrations** against your project (in order — they're
   numbered because later files depend on earlier ones). Migration
   `0022_audit_security_fixes.sql` tightens RLS, makes the documents
   bucket private and drops `students.parent_pin`; read
   `CHANGELOG-audit-fixes.md` before applying it to a database with data.
   You can test all migrations on a throwaway local Postgres with
   `supabase/tests/00_local_stub.sql` followed by the migrations and
   `supabase/tests/rls_smoke.sql`:
   ```bash
   # Using the Supabase CLI, linked to your project:
   supabase link --project-ref your-project-ref
   supabase db push

   # Or paste each file in supabase/migrations/*.sql, in order,
   # into the Supabase dashboard's SQL Editor.
   ```

4. **Seed demo data** (optional, for trying the UI immediately):
   ```bash
   # paste supabase/seed.sql into the SQL Editor after migrations
   ```
   The seed data creates one demo institution with 3 students, sample
   invoices, enquiries, and AI insights — but no login-capable users,
   since Supabase Auth users can't be created via plain SQL. To log in:

5. **Create your first user** (this links Supabase Auth to the
   `app_users` table):
   - In the Supabase dashboard: Authentication -> Users -> Add user
     (set an email + password).
   - Then in the SQL Editor, link that auth user to an `app_users` row:
     ```sql
     insert into app_users (id, institution_id, role, full_name, email)
     values (
       '<the-auth-user-uuid-from-the-dashboard>',
       '11111111-1111-1111-1111-111111111111', -- demo institution id from seed.sql
       'principal',
       'Your Name',
       'you@example.com'
     );
     ```
   - Repeat with different roles (`teacher`, `accountant`,
     `admission_officer`, etc.) to see how the sidebar nav changes.

6. **Install dependencies and run**:
   ```bash
   npm install
   npm run dev
   ```
   Visit http://localhost:3000 (or the active port shown in the console) — you'll be redirected to `/login`, or visit `/signup` to onboard a new institution.

7. **Typecheck, Lint, Build & E2E Smoke Tests**:
   ```bash
   npx tsc --noEmit
   npm run lint -- --quiet
   npm run build
   npm run test:e2e
   ```

## Project structure

```
src/
  app/
    login/                  # public auth page
    dashboard/              # everything behind the auth guard
      page.tsx              # KPI dashboard
      students/
      attendance/
      fees/
      admissions/
      examinations/
      communication/
      ai-insights/
      settings/
  components/
    ui/                     # hand-built shadcn-style primitives
    layout/                 # sidebar, topbar
    attendance/ fees/ admissions/ communication/   # module-specific client components
  lib/
    supabase/               # browser/server/middleware Supabase clients
    data/                   # server-side read queries, one file per module
    actions/                # "use server" mutations, one file per module
    nav-config.ts           # role -> visible nav items
  types/database.ts         # hand-written types matching the SQL schema
supabase/
  migrations/               # numbered SQL migrations, run in order
  seed.sql                  # demo data
```

## Design decisions worth knowing about

- **RLS does the tenant isolation**, not application code. Every table
  has `institution_id` and a policy scoped to
  `auth_institution_id()` (a `security definer` SQL function that reads
  the caller's `app_users` row). This means even a bug in a query can't
  leak another institution's data — the database refuses the row.
- **Attendance is session-based**, not one flat table. A session equals
  one section + date (+ optional subject). This is what makes daily,
  subject-wise, and monthly attendance percentages all derivable from
  the same data, per the blueprint's Module 5 design.
- **Invoice `paid_amount`/`status` sync automatically** via a Postgres
  trigger on `payments` inserts — the app never manually keeps these
  in sync, which is a common source of drift bugs in fee-collection
  features.
- **`src/types/database.ts` is hand-written**, not generated. Once you
  have a live Supabase project, regenerate it properly:
  ```bash
  npx supabase gen types typescript --project-id <ref> > src/types/database.ts
  ```
  and remove the loose `Database` fallback type at the bottom of that
  file — it currently allows any query to compile, which trades type
  safety for being able to build this without a live project connected.

## AI Insights: how it actually works today

`ai_insights` is intentionally decoupled from any LLM, per the
blueprint's "AI never queries the database directly" rule. The
dashboard and `/dashboard/ai-insights` page only ever *read* from this
table; `supabase/functions/generate-insights/index.ts` is the only
thing that writes to it.

**Important honesty note:** what's shipped is rule-based (attendance
< 75%, overdue invoices, marks below pass threshold), not a trained
predictive model — "AI insights" in Phase 1/2 means "automated,
explainable rules," which is both more trustworthy and much cheaper to
run than an LLM call per insight. A real ML risk-scoring model (the
blueprint's `dropout_risk_score`, etc.) is a Phase 3+ undertaking that
needs labeled historical outcomes to train against, which you won't
have until this system has been running for at least a full academic
year.

To deploy the function:
```bash
supabase functions deploy generate-insights
supabase secrets set INSIGHTS_FUNCTION_SECRET=<a-random-string>
```
Then schedule it (see the comment block at the top of the function
file for the exact `pg_cron` SQL to run once, nightly).

## How the automation engine works

`/dashboard/automation` lets admins/principals build workflows as a
structured form: pick a trigger event, add conditions (all ANDed), add
one or more actions run in sequence. This is deliberately NOT a visual
drag-and-drop canvas — that's the blueprint's Phase 4 "Platform"
feature — but the schema (`workflows`, `workflow_conditions`,
`workflow_actions`, `workflow_executions`) is the same one a visual
builder would sit on top of later, so no migration changes needed when
you get there.

`supabase/functions/run-workflows/index.ts` is what actually evaluates
workflows and executes their actions (writing to `notifications`).
Deploy and schedule it the same way as `generate-insights`:
```bash
supabase functions deploy run-workflows
```
Run it in the same cron job, after `generate-insights`, if you want
`ai_insight_created` workflows to see insights generated in the same
run. Every attempt is logged to `workflow_executions` (visible in the
Automation page's "Execution log" tab) — including skipped ones, so
you can debug why a workflow didn't fire.

**Known limitation:** `create_counselling_task` doesn't have a real
tasks table yet — it currently just sends a high-visibility
notification to admins/principals. A proper `tasks` table with
assignment, due dates, and status is a natural Phase 4 addition.

## How the timetable module works

`timetable_entries` links a `(section, time_slot)` pair to a subject,
faculty member, and classroom for the current academic year. The
important part isn't the UI — it's two partial unique indexes in the
migration:
```sql
create unique index idx_timetable_faculty_conflict
  on timetable_entries (faculty_id, time_slot_id, academic_year_id)
  where faculty_id is not null;
```
This means a faculty (or classroom) double-booking is impossible at
the database level, not just caught by application code — insert the
second conflicting row and Postgres rejects it. The server action in
`lib/actions/timetable.ts` catches that specific error code (`23505`)
and turns it into a message a non-technical admin can act on
("This faculty member is already teaching another section in this
time slot") instead of a raw constraint-violation string.

## How Academic Setup closes the gap

`/dashboard/setup` (Academic Setup, admin/owner-only) is where a real
school configures itself without touching SQL: academic years
(with a "set as current" toggle that unsets the previous one — only
one year can be current, since attendance/exams/fees all key off it),
campuses, departments, classes and sections, subjects, classrooms, the
bell schedule (periods), and which teacher covers which subject for
which section.

Two implementation notes worth knowing:
- **`SimpleFormDialog`** (`components/setup/simple-form-dialog.tsx`) is
  a single reusable, field-definition-driven dialog used for every "Add
  X" flow on this page — adding a ninth entity type later means adding
  a field array and a server action, not a ninth bespoke dialog
  component.
- **Periods are created across the whole week in one submission**
  (`createTimeSlotAcrossWeek`), not one day at a time — a school
  defines "Period 1 is 9:00-9:45" once, not six times. Saturday is
  optional via a checkbox.

**What's still SQL-only:** creating the *first* institution, its first
campus, and its owner account — i.e. signup. Academic Setup assumes an
institution already exists (which the seed data or a manually-run
`insert into institutions ...` provides). Building real self-serve
signup means SaaS concerns this project hasn't touched yet: email
verification, subscription plan selection, and payment — a
meaningfully different feature from anything else built so far.

## Next Maintenance Priorities

1. Regenerate strict types in `src/types/database.ts` (`npx supabase gen types typescript --project-id <ref>`) and remove the loose `Database` fallback type.
2. Clean up remaining ESLint warnings (`@typescript-eslint/no-explicit-any` and `no-unused-vars`) in legacy files.
3. Add Inventory/Assets module, online fee gateway checkout, and real GPS telemetry feed if required.
