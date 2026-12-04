-- =========================================================
-- AUTO-GENERATED: Full EduOS AI setup in one paste
-- Run this in Supabase Dashboard ? SQL Editor
-- =========================================================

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
-- =====================================================================
-- EduOS AI — Migration 0004: Fees & Finance
-- =====================================================================

create table fee_categories (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  name text not null, -- "Tuition", "Transport", "Lab", "Hostel"
  code text not null,
  created_at timestamptz not null default now(),
  unique (institution_id, code)
);

create table fee_structures (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  academic_year_id uuid not null references academic_years(id) on delete cascade,
  class_id uuid references classes(id) on delete set null,
  name text not null,
  created_at timestamptz not null default now()
);

create table fee_structure_items (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  fee_structure_id uuid not null references fee_structures(id) on delete cascade,
  fee_category_id uuid not null references fee_categories(id) on delete cascade,
  amount numeric(12,2) not null check (amount >= 0),
  due_date date,
  created_at timestamptz not null default now()
);

create table student_fee_assignments (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  fee_structure_id uuid not null references fee_structures(id) on delete cascade,
  total_amount numeric(12,2) not null,
  discount_amount numeric(12,2) not null default 0,
  scholarship_amount numeric(12,2) not null default 0,
  payable_amount numeric(12,2) generated always as (total_amount - discount_amount - scholarship_amount) stored,
  created_at timestamptz not null default now(),
  unique (student_id, fee_structure_id)
);

create table invoices (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  assignment_id uuid references student_fee_assignments(id) on delete set null,
  invoice_number text not null,
  fee_category_id uuid references fee_categories(id) on delete set null,
  total_amount numeric(12,2) not null,
  paid_amount numeric(12,2) not null default 0,
  due_amount numeric(12,2) generated always as (total_amount - paid_amount) stored,
  due_date date,
  status text not null default 'unpaid' check (status in ('unpaid', 'partially_paid', 'paid', 'overdue', 'cancelled')),
  created_at timestamptz not null default now(),
  unique (institution_id, invoice_number)
);

create table payments (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  invoice_id uuid references invoices(id) on delete set null,
  amount numeric(12,2) not null check (amount > 0),
  payment_method text not null check (payment_method in ('cash', 'card', 'upi', 'bank_transfer', 'cheque', 'online_gateway')),
  transaction_reference text,
  status text not null default 'completed' check (status in ('completed', 'pending', 'failed', 'refunded')),
  paid_at timestamptz not null default now(),
  received_by uuid references app_users(id) on delete set null
);

create table refunds (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  payment_id uuid not null references payments(id) on delete cascade,
  amount numeric(12,2) not null check (amount > 0),
  reason text,
  status text not null default 'requested' check (status in ('requested', 'approved', 'processed', 'rejected')),
  created_at timestamptz not null default now()
);

-- Keep invoice paid_amount / status in sync whenever a payment lands.
create or replace function apply_payment_to_invoice()
returns trigger as $$
begin
  if new.invoice_id is not null and new.status = 'completed' then
    update invoices
    set paid_amount = paid_amount + new.amount,
        status = case
          when paid_amount + new.amount >= total_amount then 'paid'
          else 'partially_paid'
        end
    where id = new.invoice_id;
  end if;
  return new;
end;
$$ language plpgsql;

create trigger trg_apply_payment after insert on payments
  for each row execute function apply_payment_to_invoice();

create view finance_dashboard_summary as
select
  institution_id,
  sum(total_amount) as total_billed,
  sum(paid_amount) as total_collected,
  sum(due_amount) filter (where status in ('unpaid','partially_paid','overdue')) as total_pending,
  count(*) filter (where status = 'overdue') as overdue_invoice_count
from invoices
group by institution_id;

alter table fee_categories enable row level security;
alter table fee_structures enable row level security;
alter table fee_structure_items enable row level security;
alter table student_fee_assignments enable row level security;
alter table invoices enable row level security;
alter table payments enable row level security;
alter table refunds enable row level security;

create policy "staff manage fee_categories" on fee_categories
  for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "staff manage fee_structures" on fee_structures
  for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "staff manage fee_structure_items" on fee_structure_items
  for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "staff manage student_fee_assignments" on student_fee_assignments
  for all using (institution_id = auth_institution_id() and auth_is_staff());

create policy "staff manage invoices" on invoices
  for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "student reads own invoices" on invoices
  for select using (institution_id = auth_institution_id() and exists (
    select 1 from students s where s.id = invoices.student_id and s.user_id = auth.uid()
  ));
create policy "parent reads child invoices" on invoices
  for select using (institution_id = auth_institution_id() and exists (
    select 1 from student_parents sp join parents p on p.id = sp.parent_id
    where sp.student_id = invoices.student_id and p.user_id = auth.uid()
  ));

create policy "staff manage payments" on payments
  for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "parent/student reads own payments" on payments
  for select using (institution_id = auth_institution_id() and (
    exists (select 1 from students s where s.id = payments.student_id and s.user_id = auth.uid())
    or exists (
      select 1 from student_parents sp join parents p on p.id = sp.parent_id
      where sp.student_id = payments.student_id and p.user_id = auth.uid()
    )
  ));

create policy "staff manage refunds" on refunds
  for all using (institution_id = auth_institution_id() and auth_is_staff());
-- =====================================================================
-- EduOS AI — Migration 0005: Examination & Performance
-- =====================================================================

create table exams (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  academic_year_id uuid not null references academic_years(id) on delete cascade,
  name text not null, -- "Mid-Term", "Final Semester Exam"
  exam_type text not null check (exam_type in ('unit_test', 'mid_term', 'final', 'practical', 'internal_assessment')),
  start_date date,
  end_date date,
  created_at timestamptz not null default now()
);

create table exam_subjects (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  exam_id uuid not null references exams(id) on delete cascade,
  subject_id uuid not null references subjects(id) on delete cascade,
  class_id uuid references classes(id) on delete set null,
  max_marks numeric(6,2) not null default 100,
  pass_marks numeric(6,2) not null default 35,
  exam_datetime timestamptz,
  created_at timestamptz not null default now(),
  unique (exam_id, subject_id, class_id)
);

create table student_marks (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  exam_subject_id uuid not null references exam_subjects(id) on delete cascade,
  marks_obtained numeric(6,2),
  grade text,
  status text not null default 'pending' check (status in ('pending', 'evaluated', 'absent', 'withheld')),
  entered_by uuid references app_users(id) on delete set null,
  entered_at timestamptz not null default now(),
  unique (student_id, exam_subject_id)
);

create table report_cards (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  exam_id uuid not null references exams(id) on delete cascade,
  percentage numeric(5,2),
  gpa numeric(4,2),
  rank_in_section int,
  result_status text check (result_status in ('pass', 'fail', 'compartment', 'pending')),
  generated_at timestamptz,
  created_at timestamptz not null default now(),
  unique (student_id, exam_id)
);

create view student_exam_performance as
select
  sm.institution_id,
  sm.student_id,
  es.exam_id,
  count(*) as subjects_count,
  avg(sm.marks_obtained / nullif(es.max_marks,0) * 100) as avg_percentage,
  count(*) filter (where sm.marks_obtained < es.pass_marks) as subjects_failed
from student_marks sm
join exam_subjects es on es.id = sm.exam_subject_id
where sm.status = 'evaluated'
group by sm.institution_id, sm.student_id, es.exam_id;

alter table exams enable row level security;
alter table exam_subjects enable row level security;
alter table student_marks enable row level security;
alter table report_cards enable row level security;

create policy "staff manage exams" on exams
  for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "staff manage exam_subjects" on exam_subjects
  for all using (institution_id = auth_institution_id() and auth_is_staff());

create policy "staff manage marks" on student_marks
  for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "student reads own marks" on student_marks
  for select using (institution_id = auth_institution_id() and exists (
    select 1 from students s where s.id = student_marks.student_id and s.user_id = auth.uid()
  ));
create policy "parent reads child marks" on student_marks
  for select using (institution_id = auth_institution_id() and exists (
    select 1 from student_parents sp join parents p on p.id = sp.parent_id
    where sp.student_id = student_marks.student_id and p.user_id = auth.uid()
  ));

create policy "staff manage report_cards" on report_cards
  for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "student reads own report_card" on report_cards
  for select using (institution_id = auth_institution_id() and exists (
    select 1 from students s where s.id = report_cards.student_id and s.user_id = auth.uid()
  ));
create policy "parent reads child report_card" on report_cards
  for select using (institution_id = auth_institution_id() and exists (
    select 1 from student_parents sp join parents p on p.id = sp.parent_id
    where sp.student_id = report_cards.student_id and p.user_id = auth.uid()
  ));
-- =====================================================================
-- EduOS AI — Migration 0006: Communication + AI Insights
-- =====================================================================
-- AI insights table is intentionally simple for Phase 1: it's populated
-- by a scheduled Edge Function (see /supabase/functions/generate-insights)
-- that scans attendance + fees + marks and writes rows here. The
-- dashboard just reads this table — no direct LLM/DB coupling at
-- request time, per the blueprint's "AI never queries the DB directly"
-- rule.
-- =====================================================================

create table announcements (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  created_by uuid references app_users(id) on delete set null,
  title text not null,
  body text not null,
  audience text not null check (audience in ('all', 'staff', 'teachers', 'parents', 'students', 'class', 'section')),
  class_id uuid references classes(id) on delete set null,
  section_id uuid references sections(id) on delete set null,
  published_at timestamptz,
  created_at timestamptz not null default now()
);

create table notifications (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  user_id uuid not null references app_users(id) on delete cascade,
  title text not null,
  message text not null,
  category text check (category in ('attendance', 'fees', 'exam', 'announcement', 'admission', 'ai_insight', 'general')),
  is_read boolean not null default false,
  related_entity_type text,
  related_entity_id uuid,
  created_at timestamptz not null default now()
);

create index idx_notifications_user on notifications(user_id, is_read, created_at desc);

create type insight_severity as enum ('info', 'low', 'medium', 'high', 'critical');

create table ai_insights (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  student_id uuid references students(id) on delete cascade, -- null for institution-wide insights
  insight_type text not null, -- 'attendance_risk','fee_default_risk','academic_risk','dropout_risk'
  severity insight_severity not null default 'info',
  title text not null,
  description text not null,
  recommendation jsonb, -- [{ label, action_type, payload }]
  is_resolved boolean not null default false,
  generated_at timestamptz not null default now()
);

create index idx_ai_insights_institution on ai_insights(institution_id, is_resolved, severity);

create table ai_conversations (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  user_id uuid not null references app_users(id) on delete cascade,
  title text,
  created_at timestamptz not null default now()
);

create table ai_messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references ai_conversations(id) on delete cascade,
  role text not null check (role in ('user', 'assistant', 'tool')),
  content text not null,
  metadata jsonb default '{}'::jsonb,
  created_at timestamptz not null default now()
);

alter table announcements enable row level security;
alter table notifications enable row level security;
alter table ai_insights enable row level security;
alter table ai_conversations enable row level security;
alter table ai_messages enable row level security;

create policy "staff manage announcements" on announcements
  for all using (institution_id = auth_institution_id() and auth_is_staff());
create policy "everyone reads published announcements" on announcements
  for select using (institution_id = auth_institution_id() and published_at is not null);

create policy "users read own notifications" on notifications
  for select using (institution_id = auth_institution_id() and user_id = auth.uid());
create policy "users update own notifications" on notifications
  for update using (institution_id = auth_institution_id() and user_id = auth.uid());
create policy "staff create notifications" on notifications
  for insert with check (institution_id = auth_institution_id() and auth_is_staff());

create policy "staff read ai_insights" on ai_insights
  for select using (institution_id = auth_institution_id() and auth_is_staff());
create policy "staff resolve ai_insights" on ai_insights
  for update using (institution_id = auth_institution_id() and auth_is_staff());

create policy "users manage own conversations" on ai_conversations
  for all using (institution_id = auth_institution_id() and user_id = auth.uid());
create policy "users manage own messages" on ai_messages
  for all using (exists (
    select 1 from ai_conversations c
    where c.id = ai_messages.conversation_id and c.user_id = auth.uid()
  ));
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
-- =====================================================================
-- EduOS AI — Migration 0009: Workflow Automation Engine
-- =====================================================================
-- Deliberately NOT a visual drag-and-drop builder (that's the
-- blueprint's Phase 4 "Platform" feature). This is the data model and
-- execution engine underneath one: a workflow has exactly one trigger
-- event, zero or more conditions (all must pass — AND semantics), and
-- one or more actions run in sequence. The UI is a structured form,
-- not a canvas — same underlying schema will support a visual builder
-- later without migration changes.
--
-- Execution model: workflows are evaluated by a Supabase Edge Function
-- (supabase/functions/run-workflows) on the same schedule as
-- generate-insights, or event-driven later via database webhooks.
-- Every run is logged in workflow_executions for auditability — a
-- school needs to be able to answer "why did this parent get texted?"

create table workflows (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  name text not null,
  description text,
  trigger_event text not null check (trigger_event in (
    'attendance_below_threshold',
    'fee_overdue',
    'academic_risk_detected',
    'ai_insight_created'
  )),
  status text not null default 'active' check (status in ('active', 'paused', 'draft')),
  created_by uuid references app_users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- All conditions on a workflow are ANDed together. field/operator/value
-- is a small DSL evaluated by the Edge Function — e.g.
-- { field: 'attendance_pct', operator: 'lt', value: 75 }
create table workflow_conditions (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  workflow_id uuid not null references workflows(id) on delete cascade,
  field text not null,
  operator text not null check (operator in ('eq', 'neq', 'lt', 'lte', 'gt', 'gte')),
  value text not null,
  created_at timestamptz not null default now()
);

-- Actions run in `sequence` order. config shape depends on action_type,
-- e.g. notify_parent: { template: '...' }, create_task: { assignee_role, title }
create table workflow_actions (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  workflow_id uuid not null references workflows(id) on delete cascade,
  action_type text not null check (action_type in (
    'notify_parent',
    'notify_student',
    'notify_staff_role',
    'create_counselling_task',
    'resolve_insight'
  )),
  config jsonb not null default '{}'::jsonb,
  sequence int not null default 0,
  created_at timestamptz not null default now()
);

create table workflow_executions (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  workflow_id uuid not null references workflows(id) on delete cascade,
  student_id uuid references students(id) on delete set null,
  status text not null default 'success' check (status in ('success', 'skipped_condition', 'failed')),
  detail text,
  actions_run jsonb not null default '[]'::jsonb,
  started_at timestamptz not null default now(),
  completed_at timestamptz
);

create index idx_workflow_executions_workflow on workflow_executions(workflow_id, started_at desc);

create trigger trg_workflows_updated_at before update on workflows
  for each row execute function set_updated_at();

-- ---------------------------------------------------------------------
-- RLS — workflow configuration is an admin/principal concern; execution
-- history is staff-readable so teachers/HODs can see why a
-- notification went out, without being able to edit the workflow itself.
-- ---------------------------------------------------------------------
alter table workflows enable row level security;
alter table workflow_conditions enable row level security;
alter table workflow_actions enable row level security;
alter table workflow_executions enable row level security;

create policy "admins manage workflows" on workflows
  for all using (institution_id = auth_institution_id() and auth_role() in ('super_admin', 'institution_owner', 'principal', 'admin'));
create policy "staff read workflows" on workflows
  for select using (institution_id = auth_institution_id() and auth_is_staff());

create policy "admins manage workflow_conditions" on workflow_conditions
  for all using (institution_id = auth_institution_id() and auth_role() in ('super_admin', 'institution_owner', 'principal', 'admin'));
create policy "staff read workflow_conditions" on workflow_conditions
  for select using (institution_id = auth_institution_id() and auth_is_staff());

create policy "admins manage workflow_actions" on workflow_actions
  for all using (institution_id = auth_institution_id() and auth_role() in ('super_admin', 'institution_owner', 'principal', 'admin'));
create policy "staff read workflow_actions" on workflow_actions
  for select using (institution_id = auth_institution_id() and auth_is_staff());

create policy "staff read workflow_executions" on workflow_executions
  for select using (institution_id = auth_institution_id() and auth_is_staff());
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
-- =====================================================================
-- Seed data for local development / demo. Run after migrations with:
--   supabase db reset   (applies migrations then this file automatically
--                         if placed at supabase/seed.sql)
-- NOTE: app_users rows require matching auth.users rows to exist first
-- (create them via Supabase Auth — see README "Local setup").
-- =====================================================================

insert into institutions (id, name, institution_type, email, phone, subscription_plan, status)
values ('11111111-1111-1111-1111-111111111111', 'Bengaluru Public School', 'school', 'admin@bpsdemo.in', '+91-80-4000-0000', 'professional', 'active');

insert into campuses (id, institution_id, name, code, city, state)
values ('22222222-2222-2222-2222-222222222222', '11111111-1111-1111-1111-111111111111', 'Main Campus', 'MAIN', 'Bengaluru', 'Karnataka');

insert into academic_years (id, institution_id, name, start_date, end_date, is_current)
values ('33333333-3333-3333-3333-333333333333', '11111111-1111-1111-1111-111111111111', '2026-27', '2026-06-01', '2027-04-30', true);

insert into departments (id, institution_id, campus_id, name, code)
values ('44444444-4444-4444-4444-444444444444', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', 'Secondary School', 'SEC');

insert into classes (id, institution_id, campus_id, department_id, name, year_level)
values ('55555555-5555-5555-5555-555555555555', '11111111-1111-1111-1111-111111111111', '22222222-2222-2222-2222-222222222222', '44444444-4444-4444-4444-444444444444', 'Class 10', 10);

insert into sections (id, institution_id, class_id, name, academic_year_id)
values ('66666666-6666-6666-6666-666666666666', '11111111-1111-1111-1111-111111111111', '55555555-5555-5555-5555-555555555555', 'A', '33333333-3333-3333-3333-333333333333');

insert into subjects (id, institution_id, department_id, name, code, credits)
values
  ('77777777-7777-7777-7777-777777777771', '11111111-1111-1111-1111-111111111111', '44444444-4444-4444-4444-444444444444', 'Mathematics', 'MATH10', 5),
  ('77777777-7777-7777-7777-777777777772', '11111111-1111-1111-1111-111111111111', '44444444-4444-4444-4444-444444444444', 'Science', 'SCI10', 5),
  ('77777777-7777-7777-7777-777777777773', '11111111-1111-1111-1111-111111111111', '44444444-4444-4444-4444-444444444444', 'English', 'ENG10', 4);

insert into fee_categories (id, institution_id, name, code)
values ('88888888-8888-8888-8888-888888888881', '11111111-1111-1111-1111-111111111111', 'Tuition Fee', 'TUITION');

insert into fee_structures (id, institution_id, academic_year_id, class_id, name)
values ('99999999-9999-9999-9999-999999999991', '11111111-1111-1111-1111-111111111111', '33333333-3333-3333-3333-333333333333', '55555555-5555-5555-5555-555555555555', 'Class 10 Fee Structure 2026-27');

insert into fee_structure_items (institution_id, fee_structure_id, fee_category_id, amount, due_date)
values ('11111111-1111-1111-1111-111111111111', '99999999-9999-9999-9999-999999999991', '88888888-8888-8888-8888-888888888881', 45000, '2026-06-15');

-- Demo students (no auth.users linkage — staff-only records for the demo)
insert into students (id, institution_id, student_number, admission_number, first_name, last_name, date_of_birth, gender, status)
values
  ('aaaaaaaa-0000-0000-0000-000000000001', '11111111-1111-1111-1111-111111111111', 'STU-2026-001', 'ADM-001', 'Ananya', 'Rao', '2011-04-12', 'female', 'active'),
  ('aaaaaaaa-0000-0000-0000-000000000002', '11111111-1111-1111-1111-111111111111', 'STU-2026-002', 'ADM-002', 'Rahul', 'Sharma', '2011-08-03', 'male', 'active'),
  ('aaaaaaaa-0000-0000-0000-000000000003', '11111111-1111-1111-1111-111111111111', 'STU-2026-003', 'ADM-003', 'Priya', 'Nair', '2011-01-27', 'female', 'active');

insert into student_enrollments (institution_id, student_id, academic_year_id, class_id, section_id, roll_number)
values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001', '33333333-3333-3333-3333-333333333333', '55555555-5555-5555-5555-555555555555', '66666666-6666-6666-6666-666666666666', '01'),
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002', '33333333-3333-3333-3333-333333333333', '55555555-5555-5555-5555-555555555555', '66666666-6666-6666-6666-666666666666', '02'),
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000003', '33333333-3333-3333-3333-333333333333', '55555555-5555-5555-5555-555555555555', '66666666-6666-6666-6666-666666666666', '03');

insert into student_fee_assignments (institution_id, student_id, fee_structure_id, total_amount)
select '11111111-1111-1111-1111-111111111111', id, '99999999-9999-9999-9999-999999999991', 45000 from students where institution_id = '11111111-1111-1111-1111-111111111111';

insert into invoices (institution_id, student_id, invoice_number, fee_category_id, total_amount, paid_amount, due_date, status)
values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000001', 'INV-2026-001', '88888888-8888-8888-8888-888888888881', 45000, 45000, '2026-06-15', 'paid'),
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000002', 'INV-2026-002', '88888888-8888-8888-8888-888888888881', 45000, 20000, '2026-06-15', 'partially_paid'),
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000003', 'INV-2026-003', '88888888-8888-8888-8888-888888888881', 45000, 0, '2026-06-15', 'overdue');

insert into enquiries (institution_id, student_name, parent_name, phone, source, status)
values
  ('11111111-1111-1111-1111-111111111111', 'Kabir Mehta', 'Suresh Mehta', '+91-98450-11111', 'website', 'new'),
  ('11111111-1111-1111-1111-111111111111', 'Ishita Verma', 'Anjali Verma', '+91-98450-22222', 'walk_in', 'contacted'),
  ('11111111-1111-1111-1111-111111111111', 'Aarav Gupta', 'Vikram Gupta', '+91-98450-33333', 'referral', 'application_started');

insert into ai_insights (institution_id, student_id, insight_type, severity, title, description, recommendation)
values
  ('11111111-1111-1111-1111-111111111111', 'aaaaaaaa-0000-0000-0000-000000000003', 'fee_default_risk', 'high', 'Fee overdue', 'Invoice INV-2026-003 is overdue with the full amount outstanding.', '[{"label":"Send Reminder","action_type":"notify_parent"}]'),
  ('11111111-1111-1111-1111-111111111111', null, 'attendance_risk', 'medium', 'Attendance trending down', 'Section 10-A attendance has dropped compared to last month.', '[{"label":"View Section","action_type":"view_section"}]');

-- =========================================================
-- Link auth user to app_users (principal role)
-- Auth user UUID: b1f55e8d-529b-47b6-a7b0-751fb9b91a11
-- =========================================================
insert into app_users (id, institution_id, role, full_name, email)
values (
  'b1f55e8d-529b-47b6-a7b0-751fb9b91a11',
  '11111111-1111-1111-1111-111111111111',
  'principal',
  'Nitish Rhonnali',
  'nitishrhonnali@gmail.com'
)
on conflict (id) do update set
  institution_id = excluded.institution_id,
  role = excluded.role,
  full_name = excluded.full_name,
  email = excluded.email;
