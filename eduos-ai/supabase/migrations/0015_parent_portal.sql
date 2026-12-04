-- ==============================================================================
-- Migration 0015: Parent Portal Security & Access
-- ==============================================================================

-- 1. Parents can view their own profile
create policy "Parents can view own profile" on parents
  for select using (user_id = auth.uid());

-- 2. Staff can view all parents
create policy "Staff can view all parents" on parents
  for select using (institution_id = auth_institution_id() and auth_is_staff());

-- 3. Staff can manage parent links
create policy "Staff can insert student_parents" on student_parents
  for insert with check (institution_id = auth_institution_id() and auth_is_staff());

create policy "Staff can update student_parents" on student_parents
  for update using (institution_id = auth_institution_id() and auth_is_staff());

create policy "Staff can delete student_parents" on student_parents
  for delete using (institution_id = auth_institution_id() and auth_is_staff());

-- 4. Parents can see their student links
create policy "Parents can view student_parents" on student_parents
  for select using (
    parent_id in (select id from parents where user_id = auth.uid())
  );

-- 5. Give parents access to their children's data
-- Note: RLS policies on students/attendance/etc need to allow parents.

-- Update students policy
drop policy if exists "tenant isolation: students read" on students;
create policy "tenant isolation: students read" on students
  for select using (
    institution_id = auth_institution_id() and
    (
      auth_is_staff() or 
      user_id = auth.uid() or
      id in (select student_id from student_parents where parent_id in (select id from parents where user_id = auth.uid()))
    )
  );

-- Update student_attendance policy
drop policy if exists "tenant isolation: student_attendance read" on student_attendance;
create policy "tenant isolation: student_attendance read" on student_attendance
  for select using (
    institution_id = auth_institution_id() and
    (
      auth_is_staff() or 
      student_id in (select id from students where user_id = auth.uid()) or
      student_id in (select student_id from student_parents where parent_id in (select id from parents where user_id = auth.uid()))
    )
  );

-- Update invoices policy
drop policy if exists "tenant isolation: invoices read" on invoices;
create policy "tenant isolation: invoices read" on invoices
  for select using (
    institution_id = auth_institution_id() and
    (
      auth_is_staff() or 
      student_id in (select id from students where user_id = auth.uid()) or
      student_id in (select student_id from student_parents where parent_id in (select id from parents where user_id = auth.uid()))
    )
  );

-- Update payments policy
drop policy if exists "tenant isolation: payments read" on payments;
create policy "tenant isolation: payments read" on payments
  for select using (
    institution_id = auth_institution_id() and
    (
      auth_is_staff() or 
      student_id in (select id from students where user_id = auth.uid()) or
      student_id in (select student_id from student_parents where parent_id in (select id from parents where user_id = auth.uid()))
    )
  );
