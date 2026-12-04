-- =====================================================================
-- EduOS AI — Migration 0008: Transport, Hostel, Library (Phase 2)
-- =====================================================================

-- ---------------------------------------------------------------------
-- Transport
-- ---------------------------------------------------------------------
create table vehicles (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  campus_id uuid references campuses(id) on delete set null,
  registration_number text not null,
  vehicle_type text check (vehicle_type in ('bus', 'van', 'minibus')),
  capacity int,
  status text not null default 'active' check (status in ('active', 'maintenance', 'retired')),
  created_at timestamptz not null default now(),
  unique (institution_id, registration_number)
);

create table drivers (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  employee_id uuid references employees(id) on delete set null,
  full_name text not null,
  license_number text,
  phone text,
  created_at timestamptz not null default now()
);

create table routes (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  campus_id uuid references campuses(id) on delete set null,
  name text not null,
  code text not null,
  vehicle_id uuid references vehicles(id) on delete set null,
  driver_id uuid references drivers(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (institution_id, code)
);

create table route_stops (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  route_id uuid not null references routes(id) on delete cascade,
  stop_name text not null,
  sequence_number int not null,
  pickup_time time,
  created_at timestamptz not null default now(),
  unique (route_id, sequence_number)
);

create table student_transport (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  route_id uuid not null references routes(id) on delete cascade,
  route_stop_id uuid references route_stops(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (student_id)
);

-- ---------------------------------------------------------------------
-- Hostel
-- ---------------------------------------------------------------------
create table hostels (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  campus_id uuid references campuses(id) on delete set null,
  name text not null,
  gender_type text check (gender_type in ('boys', 'girls', 'mixed')),
  created_at timestamptz not null default now()
);

create table hostel_rooms (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  hostel_id uuid not null references hostels(id) on delete cascade,
  room_number text not null,
  capacity int not null default 2,
  created_at timestamptz not null default now(),
  unique (hostel_id, room_number)
);

create table hostel_bed_allocations (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  room_id uuid not null references hostel_rooms(id) on delete cascade,
  bed_label text not null default 'A',
  allocated_from date not null default current_date,
  allocated_to date,
  status text not null default 'active' check (status in ('active', 'vacated')),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Library
-- ---------------------------------------------------------------------
create table book_categories (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  name text not null
);

create table books (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  category_id uuid references book_categories(id) on delete set null,
  isbn text,
  title text not null,
  author text,
  publisher text,
  total_copies int not null default 1,
  created_at timestamptz not null default now()
);

create table book_copies (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  book_id uuid not null references books(id) on delete cascade,
  barcode text not null,
  status text not null default 'available' check (status in ('available', 'issued', 'lost', 'damaged')),
  unique (institution_id, barcode)
);

create table book_issues (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  copy_id uuid not null references book_copies(id) on delete cascade,
  student_id uuid references students(id) on delete cascade,
  employee_id uuid references employees(id) on delete cascade,
  issue_date date not null default current_date,
  due_date date not null,
  return_date date,
  fine_amount numeric(8,2) not null default 0,
  created_at timestamptz not null default now(),
  check (student_id is not null or employee_id is not null)
);

-- Keep the copy's status in sync with issue/return.
create or replace function sync_book_copy_status()
returns trigger as $$
begin
  if new.return_date is null then
    update book_copies set status = 'issued' where id = new.copy_id;
  else
    update book_copies set status = 'available' where id = new.copy_id;
  end if;
  return new;
end;
$$ language plpgsql;

create trigger trg_book_issue_sync after insert or update on book_issues
  for each row execute function sync_book_copy_status();

-- ---------------------------------------------------------------------
-- RLS
-- ---------------------------------------------------------------------
alter table vehicles enable row level security;
alter table drivers enable row level security;
alter table routes enable row level security;
alter table route_stops enable row level security;
alter table student_transport enable row level security;
alter table hostels enable row level security;
alter table hostel_rooms enable row level security;
alter table hostel_bed_allocations enable row level security;
alter table book_categories enable row level security;
alter table books enable row level security;
alter table book_copies enable row level security;
alter table book_issues enable row level security;

create policy "staff manage vehicles" on vehicles for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "staff manage drivers" on drivers for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "staff manage routes" on routes for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "staff manage route_stops" on route_stops for all using (institution_id = auth_institution_id() and auth_is_staff());

create policy "staff manage student_transport" on student_transport
  for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "parent reads child transport" on student_transport
  for select using (institution_id = auth_institution_id() and exists (
    select 1 from student_parents sp join parents p on p.id = sp.parent_id
    where sp.student_id = student_transport.student_id and p.user_id = auth.uid()
  ));
create policy "student reads own transport" on student_transport
  for select using (institution_id = auth_institution_id() and exists (
    select 1 from students s where s.id = student_transport.student_id and s.user_id = auth.uid()
  ));

create policy "staff manage hostels" on hostels for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "staff manage hostel_rooms" on hostel_rooms for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "staff manage hostel_bed_allocations" on hostel_bed_allocations
  for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "parent reads child hostel" on hostel_bed_allocations
  for select using (institution_id = auth_institution_id() and exists (
    select 1 from student_parents sp join parents p on p.id = sp.parent_id
    where sp.student_id = hostel_bed_allocations.student_id and p.user_id = auth.uid()
  ));

create policy "staff manage book_categories" on book_categories for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "staff manage books" on books for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "everyone reads books" on books for select using (institution_id = auth_institution_id());
create policy "staff manage book_copies" on book_copies for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "staff manage book_issues" on book_issues for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "student reads own book_issues" on book_issues
  for select using (institution_id = auth_institution_id() and exists (
    select 1 from students s where s.id = book_issues.student_id and s.user_id = auth.uid()
  ));
