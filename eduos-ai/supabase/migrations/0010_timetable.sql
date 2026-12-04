-- =====================================================================
-- EduOS AI — Migration 0010: Timetable
-- =====================================================================
-- One institution defines a shared set of time_slots (period 1, period
-- 2, ...) per campus; timetable_entries assigns a subject + faculty +
-- classroom to a (section, time_slot) pair for a given academic year.
-- Conflict prevention (a faculty member double-booked, or a classroom
-- double-booked) is enforced by partial unique indexes below, not just
-- application logic — the database physically won't allow the second
-- conflicting row to be inserted.

create table time_slots (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  campus_id uuid not null references campuses(id) on delete cascade,
  day_of_week int not null check (day_of_week between 1 and 7), -- 1 = Monday
  period_number int not null,
  label text not null, -- "Period 1", "9:00 - 9:45"
  start_time time not null,
  end_time time not null,
  is_break boolean not null default false,
  created_at timestamptz not null default now(),
  unique (campus_id, day_of_week, period_number)
);

create table classrooms (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  campus_id uuid not null references campuses(id) on delete cascade,
  name text not null,
  capacity int,
  room_type text check (room_type in ('classroom', 'lab', 'auditorium', 'other')),
  created_at timestamptz not null default now(),
  unique (campus_id, name)
);

create table timetable_entries (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  academic_year_id uuid not null references academic_years(id) on delete cascade,
  section_id uuid not null references sections(id) on delete cascade,
  time_slot_id uuid not null references time_slots(id) on delete cascade,
  subject_id uuid references subjects(id) on delete set null,
  faculty_id uuid references app_users(id) on delete set null,
  classroom_id uuid references classrooms(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  -- One entry per section per time slot per year (a section can't be
  -- in two places at once).
  unique (section_id, time_slot_id, academic_year_id)
);

-- A faculty member can't teach two sections in the same time slot.
create unique index idx_timetable_faculty_conflict
  on timetable_entries (faculty_id, time_slot_id, academic_year_id)
  where faculty_id is not null;

-- A classroom can't host two sections in the same time slot.
create unique index idx_timetable_classroom_conflict
  on timetable_entries (classroom_id, time_slot_id, academic_year_id)
  where classroom_id is not null;

create trigger trg_timetable_entries_updated_at before update on timetable_entries
  for each row execute function set_updated_at();

alter table time_slots enable row level security;
alter table classrooms enable row level security;
alter table timetable_entries enable row level security;

create policy "staff manage time_slots" on time_slots
  for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "everyone reads time_slots" on time_slots
  for select using (institution_id = auth_institution_id());

create policy "staff manage classrooms" on classrooms
  for all using (institution_id = auth_institution_id() and auth_is_staff());

create policy "admins manage timetable_entries" on timetable_entries
  for all using (institution_id = auth_institution_id() and auth_role() in ('super_admin', 'institution_owner', 'principal', 'admin', 'hod'));
create policy "everyone reads timetable_entries" on timetable_entries
  for select using (institution_id = auth_institution_id());
