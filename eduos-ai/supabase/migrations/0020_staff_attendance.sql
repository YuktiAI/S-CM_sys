-- =====================================================================
-- EduOS AI — Migration 0020: Staff Attendance
-- =====================================================================

create table staff_attendance (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  employee_id uuid not null references employees(id) on delete cascade,
  attendance_date date not null,
  check_in time,
  check_out time,
  status text not null check (status in ('present', 'absent', 'late', 'on_leave')),
  source text not null check (source in ('manual', 'biometric', 'import', 'api')),
  device_id text,
  notes text,
  recorded_by uuid references app_users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, employee_id, attendance_date)
);

-- RLS
alter table staff_attendance enable row level security;

create policy "Institution isolation for staff_attendance"
on staff_attendance for all
to authenticated
using (institution_id = (select institution_id from app_users where id = auth.uid()))
with check (institution_id = (select institution_id from app_users where id = auth.uid()));

-- Indexes
create index idx_staff_attendance_inst_date on staff_attendance(institution_id, attendance_date);
create index idx_staff_attendance_emp_date on staff_attendance(employee_id, attendance_date);

-- Trigger to update updated_at
create trigger update_staff_attendance_updated_at
before update on staff_attendance
for each row execute function set_updated_at();
