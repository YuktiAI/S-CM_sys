-- =====================================================================
-- EduOS AI — Migration 0007: HR & Payroll (Phase 2)
-- =====================================================================
-- Employees extend app_users (same identity root as everyone else) with
-- HR-specific fields. Payroll/salary figures are staff-only data —
-- there is deliberately no parent/student read policy on these tables.

create table employees (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  user_id uuid not null references app_users(id) on delete cascade,
  campus_id uuid references campuses(id) on delete set null,
  department_id uuid references departments(id) on delete set null,
  employee_number text not null,
  designation text,
  joining_date date,
  status text not null default 'active' check (status in ('active', 'inactive', 'on_leave', 'terminated')),
  created_at timestamptz not null default now(),
  unique (institution_id, employee_number)
);

create table leave_types (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  name text not null,
  max_days_per_year int,
  created_at timestamptz not null default now()
);

create table leave_requests (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  employee_id uuid not null references employees(id) on delete cascade,
  leave_type_id uuid references leave_types(id) on delete set null,
  start_date date not null,
  end_date date not null,
  reason text,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'cancelled')),
  approved_by uuid references app_users(id) on delete set null,
  created_at timestamptz not null default now(),
  check (end_date >= start_date)
);

create table employee_attendance (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  employee_id uuid not null references employees(id) on delete cascade,
  attendance_date date not null,
  check_in time,
  check_out time,
  status text not null default 'present' check (status in ('present', 'absent', 'half_day', 'on_leave')),
  unique (employee_id, attendance_date)
);

create table salary_structures (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  employee_id uuid not null references employees(id) on delete cascade,
  basic_salary numeric(12,2) not null,
  allowances numeric(12,2) not null default 0,
  deductions numeric(12,2) not null default 0,
  effective_from date not null default current_date,
  created_at timestamptz not null default now()
);

create table payrolls (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  employee_id uuid not null references employees(id) on delete cascade,
  month text not null, -- "2026-06"
  gross_salary numeric(12,2) not null,
  deductions numeric(12,2) not null default 0,
  net_salary numeric(12,2) generated always as (gross_salary - deductions) stored,
  status text not null default 'draft' check (status in ('draft', 'processed', 'paid')),
  processed_at timestamptz,
  unique (employee_id, month)
);

-- ---------------------------------------------------------------------
-- RLS: HR data is staff-only. Employees can additionally read/manage
-- their own leave requests and attendance (self-service).
-- ---------------------------------------------------------------------
alter table employees enable row level security;
alter table leave_types enable row level security;
alter table leave_requests enable row level security;
alter table employee_attendance enable row level security;
alter table salary_structures enable row level security;
alter table payrolls enable row level security;

create policy "hr staff manage employees" on employees
  for all using (institution_id = auth_institution_id() and auth_role() in ('super_admin','institution_owner','principal','admin','hod'));
create policy "employee reads own record" on employees
  for select using (institution_id = auth_institution_id() and user_id = auth.uid());

create policy "hr staff manage leave_types" on leave_types
  for all using (institution_id = auth_institution_id() and auth_role() in ('super_admin','institution_owner','principal','admin'));
create policy "staff read leave_types" on leave_types
  for select using (institution_id = auth_institution_id());

create policy "hr staff manage leave_requests" on leave_requests
  for all using (institution_id = auth_institution_id() and auth_role() in ('super_admin','institution_owner','principal','admin','hod'));
create policy "employee manages own leave_requests" on leave_requests
  for all using (institution_id = auth_institution_id() and exists (
    select 1 from employees e where e.id = leave_requests.employee_id and e.user_id = auth.uid()
  ));

create policy "hr staff manage employee_attendance" on employee_attendance
  for all using (institution_id = auth_institution_id() and auth_role() in ('super_admin','institution_owner','principal','admin','hod'));
create policy "employee reads own attendance" on employee_attendance
  for select using (institution_id = auth_institution_id() and exists (
    select 1 from employees e where e.id = employee_attendance.employee_id and e.user_id = auth.uid()
  ));

create policy "hr staff only: salary_structures" on salary_structures
  for all using (institution_id = auth_institution_id() and auth_role() in ('super_admin','institution_owner','principal','admin'));
create policy "hr staff only: payrolls" on payrolls
  for all using (institution_id = auth_institution_id() and auth_role() in ('super_admin','institution_owner','principal','admin'));
