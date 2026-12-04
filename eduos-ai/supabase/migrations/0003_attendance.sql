-- =====================================================================
-- EduOS AI — Migration 0003: Attendance
-- =====================================================================
-- Session-based model (not one giant flat table): a session represents
-- one class/subject/day instance; each student gets one attendance row
-- per session. This is what makes subject-wise + daily + monthly
-- rollups all derivable from the same data.
-- =====================================================================

create table attendance_sessions (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  section_id uuid not null references sections(id) on delete cascade,
  subject_id uuid references subjects(id) on delete set null, -- null = whole-day attendance (schools)
  faculty_id uuid references app_users(id) on delete set null,
  attendance_date date not null,
  session_label text default 'Full Day', -- "Period 3", "Morning"
  created_at timestamptz not null default now(),
  unique (section_id, subject_id, attendance_date, session_label)
);

create table student_attendance (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  attendance_session_id uuid not null references attendance_sessions(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  status text not null check (status in ('present', 'absent', 'late', 'excused')),
  marked_by uuid references app_users(id) on delete set null,
  marked_at timestamptz not null default now(),
  unique (attendance_session_id, student_id)
);

create index idx_student_attendance_student on student_attendance(student_id, marked_at);

create table attendance_corrections (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  student_attendance_id uuid not null references student_attendance(id) on delete cascade,
  requested_status text not null check (requested_status in ('present', 'absent', 'late', 'excused')),
  reason text,
  requested_by uuid references app_users(id) on delete set null,
  approval_status text not null default 'pending' check (approval_status in ('pending', 'approved', 'rejected')),
  approved_by uuid references app_users(id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Convenience view: per-student attendance % for the current academic
-- year, used directly by dashboards and the low-attendance alert list.
-- ---------------------------------------------------------------------
create view student_attendance_summary as
select
  sa.institution_id,
  sa.student_id,
  count(*) filter (where sa.status in ('present','late')) as present_count,
  count(*) as total_count,
  round(
    100.0 * count(*) filter (where sa.status in ('present','late')) / nullif(count(*), 0),
    1
  ) as attendance_pct
from student_attendance sa
group by sa.institution_id, sa.student_id;

alter table attendance_sessions enable row level security;
alter table student_attendance enable row level security;
alter table attendance_corrections enable row level security;

create policy "staff manage sessions" on attendance_sessions
  for all using (institution_id = auth_institution_id() and auth_is_staff());

create policy "staff manage attendance" on student_attendance
  for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "student reads own attendance" on student_attendance
  for select using (institution_id = auth_institution_id() and exists (
    select 1 from students s where s.id = student_attendance.student_id and s.user_id = auth.uid()
  ));
create policy "parent reads child attendance" on student_attendance
  for select using (institution_id = auth_institution_id() and exists (
    select 1 from student_parents sp join parents p on p.id = sp.parent_id
    where sp.student_id = student_attendance.student_id and p.user_id = auth.uid()
  ));

create policy "staff manage corrections" on attendance_corrections
  for all using (institution_id = auth_institution_id() and auth_is_staff());
