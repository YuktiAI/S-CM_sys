-- =====================================================================
-- EduOS AI — Migration 0011: Tasks Table
-- Real tasks backing the workflow automation counselling action.
-- =====================================================================

create table tasks (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  title text not null,
  description text,
  task_type text not null default 'general'
    check (task_type in ('counselling', 'follow_up', 'admin', 'general')),
  status text not null default 'open'
    check (status in ('open', 'in_progress', 'completed', 'cancelled')),
  priority text not null default 'medium'
    check (priority in ('low', 'medium', 'high', 'urgent')),
  assigned_to uuid references app_users(id) on delete set null,
  created_by uuid references app_users(id) on delete set null,
  student_id uuid references students(id) on delete set null,
  due_date date,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_tasks_institution on tasks(institution_id);
create index idx_tasks_assigned_to on tasks(assigned_to);
create index idx_tasks_student_id on tasks(student_id);
create index idx_tasks_status on tasks(institution_id, status);

alter table tasks enable row level security;

-- Staff can see and manage tasks for their institution
create policy "staff manage tasks" on tasks
  for all using (
    institution_id = auth_institution_id()
    and auth_role() in (
      'super_admin','institution_owner','principal','admin','hod','teacher',
      'accountant','admission_officer','transport_manager','hostel_warden','librarian'
    )
  );
