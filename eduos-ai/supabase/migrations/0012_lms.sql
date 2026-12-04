-- =====================================================================
-- EduOS AI — Migration 0012: Learning Management System (LMS)
-- =====================================================================

create table courses (
  id uuid primary key default gen_random_uuid(),
  institution_id uuid not null references institutions(id) on delete cascade,
  title text not null,
  description text,
  teacher_id uuid references app_users(id) on delete set null,
  subject_id uuid references subjects(id) on delete set null,
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table course_modules (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references courses(id) on delete cascade,
  title text not null,
  description text,
  sequence_number integer not null default 0,
  created_at timestamptz not null default now()
);

create table course_materials (
  id uuid primary key default gen_random_uuid(),
  module_id uuid not null references course_modules(id) on delete cascade,
  title text not null,
  material_type text not null check (material_type in ('document', 'video', 'link', 'text')),
  content text, -- URL for document/video/link, markdown for text
  sequence_number integer not null default 0,
  created_at timestamptz not null default now()
);

create table assignments (
  id uuid primary key default gen_random_uuid(),
  course_id uuid not null references courses(id) on delete cascade,
  module_id uuid references course_modules(id) on delete set null,
  title text not null,
  description text,
  due_date timestamptz,
  max_marks integer,
  created_at timestamptz not null default now()
);

create table assignment_submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references assignments(id) on delete cascade,
  student_id uuid not null references students(id) on delete cascade,
  content text,
  status text not null default 'submitted' check (status in ('submitted', 'graded', 'returned')),
  marks_obtained numeric(5,2),
  feedback text,
  submitted_at timestamptz not null default now(),
  graded_at timestamptz,
  unique(assignment_id, student_id)
);

-- RLS Policies for LMS
alter table courses enable row level security;
alter table course_modules enable row level security;
alter table course_materials enable row level security;
alter table assignments enable row level security;
alter table assignment_submissions enable row level security;

-- Course visibility: Staff can see all, students can see published courses (in a real app, limit to enrolled classes)
create policy "Staff manage courses" on courses
  for all using (institution_id = auth_institution_id() and auth_role() in ('super_admin','institution_owner','principal','admin','hod','teacher'));
create policy "Students view published courses" on courses
  for select using (institution_id = auth_institution_id() and status = 'published' and auth_role() = 'student');

create policy "Staff manage course_modules" on course_modules
  for all using (exists (select 1 from courses c where c.id = course_modules.course_id and c.institution_id = auth_institution_id() and auth_role() in ('super_admin','institution_owner','principal','admin','hod','teacher')));
create policy "Students view course_modules" on course_modules
  for select using (exists (select 1 from courses c where c.id = course_modules.course_id and c.institution_id = auth_institution_id() and c.status = 'published'));

create policy "Staff manage course_materials" on course_materials
  for all using (exists (
    select 1 from course_modules m join courses c on m.course_id = c.id 
    where m.id = course_materials.module_id and c.institution_id = auth_institution_id() and auth_role() in ('super_admin','institution_owner','principal','admin','hod','teacher')
  ));
create policy "Students view course_materials" on course_materials
  for select using (exists (
    select 1 from course_modules m join courses c on m.course_id = c.id 
    where m.id = course_materials.module_id and c.institution_id = auth_institution_id() and c.status = 'published'
  ));

create policy "Staff manage assignments" on assignments
  for all using (exists (select 1 from courses c where c.id = assignments.course_id and c.institution_id = auth_institution_id() and auth_role() in ('super_admin','institution_owner','principal','admin','hod','teacher')));
create policy "Students view assignments" on assignments
  for select using (exists (select 1 from courses c where c.id = assignments.course_id and c.institution_id = auth_institution_id() and c.status = 'published'));

create policy "Staff manage assignment_submissions" on assignment_submissions
  for all using (exists (
    select 1 from assignments a join courses c on a.course_id = c.id 
    where a.id = assignment_submissions.assignment_id and c.institution_id = auth_institution_id() and auth_role() in ('super_admin','institution_owner','principal','admin','hod','teacher')
  ));
create policy "Students manage own submissions" on assignment_submissions
  for all using (
    exists (select 1 from students s where s.id = assignment_submissions.student_id and s.user_id = auth.uid() and s.institution_id = auth_institution_id())
  );
