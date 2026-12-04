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
