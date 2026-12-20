# Audit fixes – 2026-12-20

This log covers the fixes for the audit report
(https://claude.ai/artifact/Tbpfi58m3Nq7mNKBXAMqde). The IDs below (C1, H4,
P6 and so on) match the report.

A backup of the project from before any change is at
`_backup_original_2026-12-20.tar.gz` in the project folder.

**Nothing has been applied to a live database.** All database changes are
in `supabase/migrations/0022_audit_security_fixes.sql`. They were tested
on a local Postgres 16 with `supabase/tests/00_local_stub.sql` and
`supabase/tests/rls_smoke.sql`.

**Checks run:**
- `tsc --noEmit` passes.
- `eslint src --quiet` passes.
- `next build` passes.
- Migrations 0001–0022 apply cleanly.
- The RLS smoke test passes.

## Critical

| ID | Fix |
|----|-----|
| C1 | Removed `password123`. Every new account (student, parent or staff) gets a random one-time password (`src/lib/security/credentials.ts`). The admin sees it once. The user must change it at first login (`/change-password`, enforced in middleware). |
| C2 | Parent PIN login removed. Parents sign in with phone + password. Failed sign-ins are throttled: 5 failures lock the account for 15 minutes (`auth_attempts` table, `src/lib/security/throttle.ts`). The `students.parent_pin` column is dropped. |
| C3 | The parent login email is scoped per school (`parent.<phone>.<school>@parent.eduos.local`). The parent-access action checks that the student belongs to the admin's school. |
| C4 | `merge_institution_branding` and `allocate_hostel_bed_atomic` now check the caller's role and school. Anonymous users can no longer execute them. |
| C5 | The three summary views now use `security_invoker`, so RLS applies. |
| C6 | Students and parents can only read core setup tables. Writes are limited by role on every core table. |
| C7 | Students can only insert, or update, their own submissions while ungraded. They can't set marks or feedback. |
| C8 | `scripts/e2e-smoke.mjs` and `scripts/setup-db.mjs` read credentials only from env vars. **The old password must still be rotated.** |

## High

| ID | Fix |
|----|-----|
| H1 | Finance, marks and student writes are limited to the right roles: accountant for payments and invoices, academic roles for marks, admissions and admin for students. |
| H2 | Inactive users are signed out. The RLS helpers require `status = 'active'`. Deactivating a user also bans their auth account. |
| H3 | The AI rate limit moved to the `consume_rate_limit()` function. Users can no longer update their own counters. |
| H4 | The documents bucket is private, with per-school folder policies. Files are served through `/api/files/...`, which checks the school and redirects to a 60-second signed URL. |
| H5 | Only approver roles can approve leave, and nobody can approve their own. Employees can only file or cancel their own requests. |
| H6 | Role hierarchy: you can't grant or change a role at or above your own, and you can't change yourself. This is enforced in the actions and in RLS. |
| H7 | `addStudentDocument` takes the school from the session and runs through the user client. |
| H8 | The service-role client is now used only to create or ban auth users, read the login throttle and fetch numbers for service flows. Ordinary reads and writes run as the user. |
| H9 | Same-school guard triggers on 10 tables reject foreign ids from another school. The actions check them too. |
| H10 | One payroll implementation. It skips employees without a salary structure and reports them. It never overwrites paid months. |
| H11 | Assignment submission looks up the `students.id`. It also checks the course is published and the due date. |
| H12 | Redirect after login accepts only safe relative paths. |

## Medium

| ID | Status |
|----|--------|
| M1 | Done. Every server action checks the role (`sessionWithRole`), and module pages have server-side guards (`src/lib/page-guard.ts` plus section `layout.tsx` files). |
| M2 | Done. `enroll_student()` and `promote_students()` run in one transaction. Enquiry conversion uses them. |
| M3 | Done. Dashboard numbers come from SQL (`dashboard_chart_data`, `institution_attendance_pct`). |
| M4 | Done. Per-school document counters, for example `INV-2026-00001`. |
| M5 | Done. Invoice paid amount and status are recomputed on payment insert, update and delete. Overpayment is rejected, and invoice totals must be above 0. |
| M6 | Partly done. Role check, max marks read from the database, and range validation. **Not done:** a lock after results are published. |
| M7 | Done. Allowed relationship values are used and every insert's error is checked. |
| M8 | Done. Workflow events run in `after()`. |
| M9 | Partly done. Duplicate payroll and branding paths removed. **Not done:** two workflow engines remain (Next.js and edge function). |
| M10 | Done. History capped at 12 messages × 4,000 characters. School-wide figures go only to leadership and finance roles. Errors are generic. |
| M11 | Done. Edge functions refuse calls when the secret is missing and compare it in constant time. |
| M12 | Done. `/api/*` is excluded from the login redirect. |
| M13 | Done. The institution profile saves through `update_institution_profile()`. **Not done:** the "Require 2FA" toggle is still saved but not enforced. |
| M14 | Done. Signup has a honeypot field, a throttle and a stronger password rule. Turning on email confirmation is a Supabase setting. |
| M15 | Not done. Generated types need the live project (`supabase gen types`). |
| M16 | Not done. Campus scoping needs a product decision on which roles are campus-level. |

## Low

| ID | Status |
|----|--------|
| L1 | Next upgraded to 15.5.31. 20 → 5 vulnerabilities remain; they need Next 16. |
| L2 | Done. `puppeteer` moved to devDependencies; `rehype-raw` and `framer-motion` removed. |
| L3 | Done. `0018_parent_auth.sql` converted to UTF-8. |
| L4 | Done. Stale SQL copies, debug scripts and the test-workflow page were moved to `_to_delete/`. |
| L5 | Your action: put the project under git. |
| L6 | Done. Debug logs removed from the workflow engine. |
| L7 | Done. Announcements respect their audience. |
| L8 | Done. README updated: parent login, env vars and migration 0022. |

## Page speed

| ID | Status |
|----|--------|
| P1 | Done. `getSession` uses `getClaims()`, which verifies locally with asymmetric JWT keys. Switch the project to asymmetric keys to get the full gain. |
| P2 | Done. New policies wrap helper calls in `(select …)`, so they run once per query. |
| P3 | Done. About 23 indexes added. |
| P4 | Partly done. Covered by the indexes, and the students list reads attendance only for the rows on screen. The view is still computed per request. |
| P5 | Done. Timetable and attendance queries run in parallel. |
| P6 | Done. Dashboard charts are one SQL call. |
| P7 | Not done. Caching reference data is the next step. |
| P8 | Done. The AI copilot is loaded only when opened. Recharts is still bundled with the staff dashboard. |
| P9 | Not done. This is a larger refactor. |
| P10 | Done. Students list is paginated (50 a page), and search text is escaped. |

## What you need to do

1. Rotate the password that was in the old `scripts/e2e-smoke.mjs`. It is in the backup and in any copy that was shared.
2. Review `0022_audit_security_fixes.sql`, then apply it to staging and test before production.
3. Existing parents need new logins, because PINs are gone. Open each student and use "Parent access".
4. Files uploaded before this change have public URLs that will stop working. Move them under `<institution_id>/…` in the bucket, or re-upload them.
5. Set `INSIGHTS_FUNCTION_SECRET` for the edge functions, and `SUPABASE_SERVICE_ROLE_KEY` on the server.
6. In Supabase:
   - switch to asymmetric JWT signing keys
   - configure SMTP
   - turn on email confirmation for signup
7. Run `npm install`, because the lockfile changed.
8. Regenerate types with `supabase gen types typescript`.
9. Delete `_to_delete/` and `_backup_before_audit_fixes_2026-12-20.tar.gz`. The second file is an incomplete first backup attempt.
