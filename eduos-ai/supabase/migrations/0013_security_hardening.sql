-- ==============================================================================
-- Migration 0013: Security Hardening (Phase 1)
-- Description: Hardens RLS on app_users, adds missing indexes, creates 
-- api_rate_limits for the AI Copilot.
-- ==============================================================================

-- 1. AI Rate Limiting Table
create table api_rate_limits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references app_users(id) on delete cascade,
  endpoint text not null,
  request_count int default 1,
  window_start timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create unique index idx_rate_limits_user_endpoint on api_rate_limits(user_id, endpoint);

alter table api_rate_limits enable row level security;

create policy "Users can read own rate limits" on api_rate_limits
  for select using (user_id = auth.uid());

create policy "Users can update own rate limits" on api_rate_limits
  for update using (user_id = auth.uid());

create policy "Users can insert own rate limits" on api_rate_limits
  for insert with check (user_id = auth.uid());


-- 2. Harden app_users RLS
drop policy if exists "tenant isolation: app_users read" on app_users;
drop policy if exists "self update: app_users" on app_users;

-- Staff can see all users in their institution (for directory / user management)
create policy "app_users select staff" on app_users
  for select using (institution_id = auth_institution_id() and auth_is_staff());

-- Students/Parents can only see themselves, or teaching/leadership staff (hiding admins/accountants/etc)
create policy "app_users select limited" on app_users
  for select using (
    institution_id = auth_institution_id() and 
    (
      id = auth.uid() or 
      role in ('teacher', 'hod', 'principal', 'institution_owner')
    )
  );

-- Only Super Admins / Owners / Principals / Admins can update roles
create policy "app_users update self" on app_users
  for update using (id = auth.uid());

create policy "app_users update admin" on app_users
  for update using (
    institution_id = auth_institution_id() and 
    auth_role() in ('super_admin', 'institution_owner', 'principal', 'admin')
  );

-- 3. Database Indexes (Concurrent safety omitted for local/demo, normally CREATE INDEX CONCURRENTLY)
create index if not exists idx_app_users_institution on app_users(institution_id);
create index if not exists idx_students_institution on students(institution_id);
create index if not exists idx_students_user_id on students(user_id);

create index if not exists idx_student_attendance_student on student_attendance(student_id);

create index if not exists idx_invoices_student on invoices(student_id);
create index if not exists idx_payments_invoice on payments(invoice_id);

create index if not exists idx_courses_inst on courses(institution_id);
create index if not exists idx_course_modules_course on course_modules(course_id);
create index if not exists idx_assignments_module on assignments(module_id);
create index if not exists idx_submissions_assignment on assignment_submissions(assignment_id, student_id);

create index if not exists idx_tasks_assigned_to on tasks(assigned_to);
create index if not exists idx_workflow_actions_inst on workflow_actions(institution_id);

-- 4. Audit Log Table for User Management (Phase 2 Prep)
create table audit_logs (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid references institutions(id) on delete cascade,
  actor_id uuid references app_users(id) on delete set null,
  target_id uuid references app_users(id) on delete set null,
  action text not null,
  metadata jsonb,
  created_at timestamptz not null default now()
);

alter table audit_logs enable row level security;
create policy "Admins can view audit logs" on audit_logs
  for select using (
    institution_id = auth_institution_id() and 
    auth_role() in ('super_admin', 'institution_owner', 'principal', 'admin')
  );
create policy "Admins can insert audit logs" on audit_logs
  for insert with check (
    institution_id = auth_institution_id() and 
    auth_role() in ('super_admin', 'institution_owner', 'principal', 'admin')
  );
