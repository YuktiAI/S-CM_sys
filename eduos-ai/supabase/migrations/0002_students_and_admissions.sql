-- =====================================================================
-- EduOS AI — Migration 0002: Student Information System + Admissions
-- =====================================================================

create table parents (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  user_id uuid references app_users(id) on delete set null, -- null until parent portal invite accepted
  first_name text not null,
  last_name text,
  email text,
  phone text not null,
  occupation text,
  created_at timestamptz not null default now()
);

create table students (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  user_id uuid references app_users(id) on delete set null, -- null until student portal invite accepted
  student_number text not null,
  admission_number text,
  first_name text not null,
  last_name text,
  date_of_birth date,
  gender text check (gender in ('male', 'female', 'other')),
  blood_group text,
  address text,
  photo_url text,
  status text not null default 'active' check (status in ('active', 'inactive', 'transferred', 'graduated', 'alumni')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institution_id, student_number)
);

create table student_parents (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  parent_id uuid not null references parents(id) on delete cascade,
  relationship text not null check (relationship in ('father', 'mother', 'guardian')),
  is_primary boolean not null default false,
  unique (student_id, parent_id)
);

create table student_documents (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  document_type text not null,
  file_url text not null,
  verification_status text not null default 'pending' check (verification_status in ('pending', 'verified', 'rejected')),
  uploaded_at timestamptz not null default now()
);

create table student_enrollments (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  academic_year_id uuid not null references academic_years(id) on delete cascade,
  class_id uuid not null references classes(id) on delete cascade,
  section_id uuid references sections(id) on delete set null,
  roll_number text,
  enrollment_status text not null default 'enrolled' check (enrollment_status in ('enrolled', 'promoted', 'repeated', 'transferred_out', 'dropped')),
  created_at timestamptz not null default now(),
  unique (student_id, academic_year_id)
);

create index idx_enrollments_section on student_enrollments(section_id, academic_year_id);

-- ---------------------------------------------------------------------
-- Admissions CRM (enquiry -> application -> offer -> enrollment)
-- ---------------------------------------------------------------------
create table admission_cycles (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  name text not null,
  academic_year_id uuid references academic_years(id) on delete set null,
  start_date date,
  end_date date,
  created_at timestamptz not null default now()
);

create table enquiries (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  admission_cycle_id uuid references admission_cycles(id) on delete set null,
  student_name text not null,
  parent_name text,
  email text,
  phone text not null,
  interested_class_id uuid references classes(id) on delete set null,
  source text check (source in ('website', 'walk_in', 'referral', 'phone', 'social_media', 'other')),
  status text not null default 'new' check (status in ('new', 'contacted', 'application_started', 'converted', 'lost')),
  assigned_to uuid references app_users(id) on delete set null,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table applications (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  enquiry_id uuid references enquiries(id) on delete set null,
  application_number text not null,
  applicant_name text not null,
  class_id uuid references classes(id) on delete set null,
  status text not null default 'submitted' check (status in ('submitted', 'documents_pending', 'under_review', 'interview_scheduled', 'offered', 'admitted', 'rejected', 'withdrawn')),
  submitted_at timestamptz not null default now(),
  decision_at timestamptz,
  unique (institution_id, application_number)
);

create trigger trg_students_updated_at before update on students
  for each row execute function set_updated_at();
create trigger trg_enquiries_updated_at before update on enquiries
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------
-- RLS — tenant isolation, plus scoped read policies for parents/students
-- ---------------------------------------------------------------------
alter table parents enable row level security;
alter table students enable row level security;
alter table student_parents enable row level security;
alter table student_documents enable row level security;
alter table student_enrollments enable row level security;
alter table admission_cycles enable row level security;
alter table enquiries enable row level security;
alter table applications enable row level security;

create policy "staff full access: parents" on parents
  for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "parent reads own record" on parents
  for select using (institution_id = auth_institution_id() and user_id = auth.uid());

create policy "staff full access: students" on students
  for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "student reads own record" on students
  for select using (institution_id = auth_institution_id() and user_id = auth.uid());
create policy "parent reads linked children" on students
  for select using (
    institution_id = auth_institution_id()
    and exists (
      select 1 from student_parents sp
      join parents p on p.id = sp.parent_id
      where sp.student_id = students.id and p.user_id = auth.uid()
    )
  );

create policy "tenant isolation: student_parents" on student_parents
  for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "tenant isolation: student_documents" on student_documents
  for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "tenant isolation: student_enrollments" on student_enrollments
  for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "student reads own enrollment" on student_enrollments
  for select using (institution_id = auth_institution_id() and exists (
    select 1 from students s where s.id = student_enrollments.student_id and s.user_id = auth.uid()
  ));

create policy "tenant isolation: admission_cycles" on admission_cycles
  for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "tenant isolation: enquiries" on enquiries
  for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "tenant isolation: applications" on applications
  for all using (institution_id = auth_institution_id() and auth_is_staff());
