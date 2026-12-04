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
