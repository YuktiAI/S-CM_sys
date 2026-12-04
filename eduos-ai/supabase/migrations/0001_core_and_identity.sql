-- =====================================================================
-- EduOS AI — Migration 0001: Core multi-tenancy + identity + RBAC
-- =====================================================================
-- Every tenant-owned table carries institution_id and is protected by
-- row-level security scoped to the caller's institution. auth.users
-- (Supabase Auth) is the identity root; app_users is our domain profile
-- layer, one row per authenticated person, linked 1:1 to auth.users.
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- Institutions & campuses
-- ---------------------------------------------------------------------
create table institutions (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  institution_type text not null check (institution_type in ('school', 'college', 'university_group')),
  registration_number text,
  email text,
  phone text,
  website text,
  subscription_plan text not null default 'starter' check (subscription_plan in ('starter', 'professional', 'enterprise')),
  status text not null default 'trial' check (status in ('trial', 'active', 'suspended', 'cancelled')),
  branding jsonb not null default '{}'::jsonb, -- { logo, primary_color, secondary_color, domain }
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table campuses (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  name text not null,
  code text not null,
  address text,
  city text,
  state text,
  country text default 'India',
  created_at timestamptz not null default now(),
  unique (institution_id, code)
);

create table academic_years (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  name text not null, -- e.g. "2026-27"
  start_date date not null,
  end_date date not null,
  is_current boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Identity & RBAC
-- app_users mirrors auth.users; role is a simple enum for MVP speed —
-- graduate to a full roles/permissions join table only once a
-- customer actually needs custom roles (Enterprise tier).
-- ---------------------------------------------------------------------
create type app_role as enum (
  'super_admin',       -- platform operator (us)
  'institution_owner',
  'principal',
  'admin',
  'hod',
  'teacher',
  'accountant',
  'admission_officer',
  'transport_manager',
  'hostel_warden',
  'librarian',
  'parent',
  'student'
);

create table app_users (
  id uuid primary key references auth.users(id) on delete cascade,
  institution_id uuid references institutions(id) on delete cascade,
  campus_id uuid references campuses(id) on delete set null,
  role app_role not null,
  full_name text not null,
  email text not null,
  phone text,
  avatar_url text,
  status text not null default 'active' check (status in ('active', 'inactive', 'invited')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index idx_app_users_institution on app_users(institution_id);
create index idx_app_users_role on app_users(institution_id, role);

-- ---------------------------------------------------------------------
-- Academic structure: departments, programs, classes, sections, subjects
-- ---------------------------------------------------------------------
create table departments (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  campus_id uuid not null references campuses(id) on delete cascade,
  name text not null,
  code text not null,
  hod_id uuid references app_users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table classes (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  campus_id uuid not null references campuses(id) on delete cascade,
  department_id uuid references departments(id) on delete set null,
  name text not null, -- "Class 10", "B.E. 3rd Year"
  year_level int,
  created_at timestamptz not null default now()
);

create table sections (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  class_id uuid not null references classes(id) on delete cascade,
  name text not null, -- "A", "B"
  capacity int default 60,
  class_teacher_id uuid references app_users(id) on delete set null,
  academic_year_id uuid references academic_years(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (class_id, name, academic_year_id)
);

create table subjects (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  department_id uuid references departments(id) on delete set null,
  name text not null,
  code text not null,
  credits numeric(4,1),
  created_at timestamptz not null default now()
);

create table section_subjects (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  section_id uuid not null references sections(id) on delete cascade,
  subject_id uuid not null references subjects(id) on delete cascade,
  faculty_id uuid references app_users(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (section_id, subject_id)
);

-- ---------------------------------------------------------------------
-- updated_at trigger helper (reused by every module migration)
-- ---------------------------------------------------------------------
create or replace function set_updated_at()
returns trigger as $$
begin
  new.updated_at = now();
  return new;
end;
$$ language plpgsql;

create trigger trg_institutions_updated_at before update on institutions
  for each row execute function set_updated_at();
create trigger trg_app_users_updated_at before update on app_users
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------
-- Helper: current caller's institution_id and role, used by every
-- RLS policy across every module. STABLE + security definer so it can
-- read app_users without recursive RLS evaluation.
-- ---------------------------------------------------------------------
create or replace function auth_institution_id()
returns uuid
language sql stable security definer
set search_path = public
as $$
  select institution_id from app_users where id = auth.uid();
$$;

create or replace function auth_role()
returns app_role
language sql stable security definer
set search_path = public
as $$
  select role from app_users where id = auth.uid();
$$;

create or replace function auth_is_staff()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select role in (
    'super_admin','institution_owner','principal','admin','hod',
    'teacher','accountant','admission_officer','transport_manager',
    'hostel_warden','librarian'
  ) from app_users where id = auth.uid();
$$;

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table institutions enable row level security;
alter table campuses enable row level security;
alter table academic_years enable row level security;
alter table app_users enable row level security;
alter table departments enable row level security;
alter table classes enable row level security;
alter table sections enable row level security;
alter table subjects enable row level security;
alter table section_subjects enable row level security;

create policy "own institution readable" on institutions
  for select using (id = auth_institution_id());
create policy "owner can update institution" on institutions
  for update using (id = auth_institution_id() and auth_role() in ('institution_owner','super_admin'));

create policy "tenant isolation: campuses" on campuses
  for all using (institution_id = auth_institution_id());
create policy "tenant isolation: academic_years" on academic_years
  for all using (institution_id = auth_institution_id());
create policy "tenant isolation: app_users read" on app_users
  for select using (institution_id = auth_institution_id());
create policy "self update: app_users" on app_users
  for update using (id = auth.uid() or (institution_id = auth_institution_id() and auth_is_staff()));
create policy "tenant isolation: departments" on departments
  for all using (institution_id = auth_institution_id());
create policy "tenant isolation: classes" on classes
  for all using (institution_id = auth_institution_id());
create policy "tenant isolation: sections" on sections
  for all using (institution_id = auth_institution_id());
create policy "tenant isolation: subjects" on subjects
  for all using (institution_id = auth_institution_id());
create policy "tenant isolation: section_subjects" on section_subjects
  for all using (institution_id = auth_institution_id());
