-- =====================================================================
-- EduOS AI — Migration 0022: Security audit fixes (2026-12-20)
-- =====================================================================
-- Fixes from the security / architecture audit. Apply AFTER 0001-0021.
-- Review on a staging project first; nothing here has been run against
-- a live database yet.
--
--   C4  SECURITY DEFINER RPCs callable across tenants
--   C5  Summary views bypassing RLS (security_invoker)
--   C6  Core setup tables writable by students / parents
--   C7  Students able to grade their own LMS submissions
--   C2  Plain-text parent PIN column
--   H1  Coarse "any staff" write access on finance / marks / students
--   H2  Deactivated users keep access (helpers ignore status)
--   H3  Users able to reset their own AI rate limit
--   H4  Public, cross-tenant storage bucket
--   H5  Teachers approving their own leave
--   H6  Admins granting owner / super_admin roles
--   H9  Cross-tenant foreign ids (same-institution guard trigger)
--   M4  Random document numbers -> per-institution counters
--   M5  Invoice totals out of sync on payment update / delete
--   L7  Announcements ignoring audience
--   P2  RLS helper calls evaluated per row; overlapping select policies
--   P3  Missing indexes
--   P6  Dashboard chart aggregation moved into SQL
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Helpers. Inactive users resolve to no institution and no role, so
--    every RLS policy denies them (H2).
-- ---------------------------------------------------------------------
create or replace function auth_institution_id()
returns uuid
language sql stable security definer
set search_path = public
as $$
  select institution_id from app_users where id = auth.uid() and status = 'active';
$$;

create or replace function auth_role()
returns app_role
language sql stable security definer
set search_path = public
as $$
  select role from app_users where id = auth.uid() and status = 'active';
$$;

create or replace function auth_is_staff()
returns boolean
language sql stable security definer
set search_path = public
as $$
  select coalesce((
    select role in (
      'super_admin','institution_owner','principal','admin','hod',
      'teacher','accountant','admission_officer','transport_manager',
      'hostel_warden','librarian'
    ) from app_users where id = auth.uid() and status = 'active'
  ), false);
$$;

create or replace function auth_has_role(variadic roles app_role[])
returns boolean
language sql stable security definer
set search_path = public
as $$
  select coalesce((
    select role = any(roles) from app_users where id = auth.uid() and status = 'active'
  ), false);
$$;

-- Student ids the caller may see as a student (self) or parent (children).
create or replace function auth_family_student_ids()
returns setof uuid
language sql stable security definer
set search_path = public
as $$
  select s.id from students s
   where s.user_id = auth.uid()
  union
  select sp.student_id
    from student_parents sp
    join parents p on p.id = sp.parent_id
   where p.user_id = auth.uid();
$$;

revoke execute on function auth_has_role(app_role[]) from public, anon;
revoke execute on function auth_family_student_ids() from public, anon;
grant execute on function auth_has_role(app_role[]) to authenticated, service_role;
grant execute on function auth_family_student_ids() to authenticated, service_role;

-- ---------------------------------------------------------------------
-- 2. C4: lock down the SECURITY DEFINER RPCs from 0021.
-- ---------------------------------------------------------------------
create or replace function merge_institution_branding(
  p_institution_id uuid,
  p_patch jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  -- auth.uid() is null only for the service role (trusted server code).
  if auth.uid() is not null then
    if p_institution_id is distinct from auth_institution_id()
       or not auth_has_role('super_admin','institution_owner','principal','admin') then
      raise exception 'Not allowed to update this institution' using errcode = '42501';
    end if;
  end if;

  update institutions
     set branding = coalesce(branding, '{}'::jsonb) || coalesce(p_patch, '{}'::jsonb),
         updated_at = now()
   where id = p_institution_id;
end;
$$;

create or replace function allocate_hostel_bed_atomic(
  p_institution_id uuid,
  p_student_id uuid,
  p_room_id uuid,
  p_bed_label text,
  p_allocated_from date
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  v_capacity int;
  v_occupied int;
  v_existing uuid;
  v_new_id uuid;
begin
  if auth.uid() is not null then
    if p_institution_id is distinct from auth_institution_id()
       or not auth_has_role('super_admin','institution_owner','principal','admin','hostel_warden') then
      raise exception 'Not allowed to allocate beds' using errcode = '42501';
    end if;
  end if;

  if not exists (select 1 from students where id = p_student_id and institution_id = p_institution_id) then
    raise exception 'Student not found.';
  end if;

  select capacity into v_capacity
    from hostel_rooms
   where id = p_room_id and institution_id = p_institution_id
   for update;

  if v_capacity is null then
    raise exception 'Selected room not found.';
  end if;

  select id into v_existing
    from hostel_bed_allocations
   where student_id = p_student_id
     and institution_id = p_institution_id
     and status = 'active'
   limit 1;

  if v_existing is not null then
    raise exception 'Student already has an active bed allocation.';
  end if;

  select count(*) into v_occupied
    from hostel_bed_allocations
   where room_id = p_room_id
     and institution_id = p_institution_id
     and status = 'active';

  if v_occupied >= v_capacity then
    raise exception 'Selected room is already at full capacity.';
  end if;

  insert into hostel_bed_allocations (
    institution_id, student_id, room_id, bed_label, allocated_from, status
  ) values (
    p_institution_id, p_student_id, p_room_id,
    coalesce(nullif(trim(p_bed_label), ''), 'A'), p_allocated_from, 'active'
  )
  returning id into v_new_id;

  return v_new_id;
end;
$$;

revoke execute on function merge_institution_branding(uuid, jsonb) from public, anon;
revoke execute on function allocate_hostel_bed_atomic(uuid, uuid, uuid, text, date) from public, anon;
grant execute on function merge_institution_branding(uuid, jsonb) to authenticated, service_role;
grant execute on function allocate_hostel_bed_atomic(uuid, uuid, uuid, text, date) to authenticated, service_role;

-- ---------------------------------------------------------------------
-- 3. C5: views run with the caller's rights so RLS applies.
-- ---------------------------------------------------------------------
alter view student_attendance_summary set (security_invoker = true);
alter view finance_dashboard_summary set (security_invoker = true);
alter view student_exam_performance set (security_invoker = true);

-- ---------------------------------------------------------------------
-- 4. C6: core academic setup — everyone in the tenant reads, admins write.
-- ---------------------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['campuses','academic_years','departments','classes','sections','subjects','section_subjects']
  loop
    execute format('drop policy if exists %I on %I', 'tenant isolation: ' || t, t);
    execute format('drop policy if exists %I on %I', 'tenant read: ' || t, t);
    execute format('drop policy if exists %I on %I', 'admin write: ' || t, t);
    execute format(
      'create policy %I on %I for select using (institution_id = (select auth_institution_id()))',
      'tenant read: ' || t, t);
    execute format(
      'create policy %I on %I for all using (institution_id = (select auth_institution_id()) and (select auth_has_role(''super_admin'',''institution_owner'',''principal'',''admin''))) with check (institution_id = (select auth_institution_id()) and (select auth_has_role(''super_admin'',''institution_owner'',''principal'',''admin'')))',
      'admin write: ' || t, t);
  end loop;
end $$;

-- staff_attendance (0020): staff read, HR roles write.
drop policy if exists "Institution isolation for staff_attendance" on staff_attendance;
create policy "staff read staff_attendance" on staff_attendance
  for select using (institution_id = (select auth_institution_id()) and (select auth_is_staff()));
create policy "hr write staff_attendance" on staff_attendance
  for all using (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','hod')))
  with check (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','hod')));

-- ---------------------------------------------------------------------
-- 5. C7: LMS submissions — students submit, teachers grade.
-- ---------------------------------------------------------------------
drop policy if exists "Students manage own submissions" on assignment_submissions;
create policy "Students read own submissions" on assignment_submissions
  for select using (student_id in (select auth_family_student_ids()));
create policy "Students insert own submissions" on assignment_submissions
  for insert with check (
    student_id in (select s.id from students s where s.user_id = (select auth.uid()))
    and status = 'submitted' and marks_obtained is null and feedback is null and graded_at is null
  );
create policy "Students update own ungraded submissions" on assignment_submissions
  for update using (
    student_id in (select s.id from students s where s.user_id = (select auth.uid()))
    and status = 'submitted'
  ) with check (
    student_id in (select s.id from students s where s.user_id = (select auth.uid()))
    and status = 'submitted' and marks_obtained is null and feedback is null and graded_at is null
  );

-- ---------------------------------------------------------------------
-- 6. C2: remove the plain-text parent PIN.
-- ---------------------------------------------------------------------
alter table students drop column if exists parent_pin;

-- ---------------------------------------------------------------------
-- 7. H1 + P2: role-scoped writes and one consolidated read policy per table.
-- ---------------------------------------------------------------------

-- Students & guardians ------------------------------------------------
drop policy if exists "staff full access: students" on students;
drop policy if exists "student reads own record" on students;
drop policy if exists "parent reads linked children" on students;
drop policy if exists "tenant isolation: students read" on students;
create policy "students read" on students
  for select using (
    institution_id = (select auth_institution_id())
    and ((select auth_is_staff()) or id in (select auth_family_student_ids()))
  );
create policy "students write" on students
  for all using (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','admission_officer')))
  with check (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','admission_officer')));

drop policy if exists "staff full access: parents" on parents;
drop policy if exists "parent reads own record" on parents;
drop policy if exists "Parents can view own profile" on parents;
drop policy if exists "Staff can view all parents" on parents;
create policy "parents read" on parents
  for select using (
    institution_id = (select auth_institution_id())
    and ((select auth_is_staff()) or user_id = (select auth.uid()))
  );
create policy "parents write" on parents
  for all using (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','admission_officer')))
  with check (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','admission_officer')));

drop policy if exists "tenant isolation: student_parents" on student_parents;
drop policy if exists "Staff can insert student_parents" on student_parents;
drop policy if exists "Staff can update student_parents" on student_parents;
drop policy if exists "Staff can delete student_parents" on student_parents;
drop policy if exists "Parents can view student_parents" on student_parents;
create policy "student_parents read" on student_parents
  for select using (
    institution_id = (select auth_institution_id())
    and ((select auth_is_staff()) or student_id in (select auth_family_student_ids()))
  );
create policy "student_parents write" on student_parents
  for all using (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','admission_officer')))
  with check (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','admission_officer')));

drop policy if exists "tenant isolation: student_documents" on student_documents;
create policy "student_documents read" on student_documents
  for select using (institution_id = (select auth_institution_id()) and (select auth_is_staff()));
create policy "student_documents write" on student_documents
  for all using (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','admission_officer')))
  with check (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','admission_officer')));

drop policy if exists "tenant isolation: student_enrollments" on student_enrollments;
drop policy if exists "student reads own enrollment" on student_enrollments;
create policy "student_enrollments read" on student_enrollments
  for select using (
    institution_id = (select auth_institution_id())
    and ((select auth_is_staff()) or student_id in (select auth_family_student_ids()))
  );
create policy "student_enrollments write" on student_enrollments
  for all using (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','admission_officer')))
  with check (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','admission_officer')));

do $$
declare
  t text;
begin
  foreach t in array array['admission_cycles','enquiries','applications']
  loop
    execute format('drop policy if exists %I on %I', 'tenant isolation: ' || t, t);
    execute format(
      'create policy %I on %I for all using (institution_id = (select auth_institution_id()) and (select auth_has_role(''super_admin'',''institution_owner'',''principal'',''admin'',''admission_officer''))) with check (institution_id = (select auth_institution_id()) and (select auth_has_role(''super_admin'',''institution_owner'',''principal'',''admin'',''admission_officer'')))',
      'admissions manage: ' || t, t);
  end loop;
end $$;

-- Attendance ------------------------------------------------------------
drop policy if exists "staff manage sessions" on attendance_sessions;
create policy "attendance_sessions read" on attendance_sessions
  for select using (institution_id = (select auth_institution_id()) and (select auth_is_staff()));
create policy "attendance_sessions write" on attendance_sessions
  for all using (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','hod','teacher')))
  with check (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','hod','teacher')));

drop policy if exists "staff manage attendance" on student_attendance;
drop policy if exists "student reads own attendance" on student_attendance;
drop policy if exists "parent reads child attendance" on student_attendance;
drop policy if exists "tenant isolation: student_attendance read" on student_attendance;
create policy "student_attendance read" on student_attendance
  for select using (
    institution_id = (select auth_institution_id())
    and ((select auth_is_staff()) or student_id in (select auth_family_student_ids()))
  );
create policy "student_attendance write" on student_attendance
  for all using (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','hod','teacher')))
  with check (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','hod','teacher')));

drop policy if exists "staff manage corrections" on attendance_corrections;
create policy "attendance_corrections manage" on attendance_corrections
  for all using (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','hod','teacher')))
  with check (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','hod','teacher')));

-- The attendance form offers "half_day"; the original constraint rejected it.
alter table student_attendance drop constraint if exists student_attendance_status_check;
alter table student_attendance add constraint student_attendance_status_check
  check (status in ('present', 'absent', 'late', 'excused', 'half_day'));

-- Fees & finance ---------------------------------------------------------
do $$
declare
  t text;
begin
  foreach t in array array['fee_categories','fee_structures','fee_structure_items','student_fee_assignments','refunds']
  loop
    execute format('drop policy if exists %I on %I', 'staff manage ' || t, t);
    execute format(
      'create policy %I on %I for select using (institution_id = (select auth_institution_id()) and (select auth_is_staff()))',
      'staff read ' || t, t);
    execute format(
      'create policy %I on %I for all using (institution_id = (select auth_institution_id()) and (select auth_has_role(''super_admin'',''institution_owner'',''principal'',''admin'',''accountant''))) with check (institution_id = (select auth_institution_id()) and (select auth_has_role(''super_admin'',''institution_owner'',''principal'',''admin'',''accountant'')))',
      'finance write ' || t, t);
  end loop;
end $$;

drop policy if exists "staff manage invoices" on invoices;
drop policy if exists "student reads own invoices" on invoices;
drop policy if exists "parent reads child invoices" on invoices;
drop policy if exists "tenant isolation: invoices read" on invoices;
create policy "invoices read" on invoices
  for select using (
    institution_id = (select auth_institution_id())
    and ((select auth_is_staff()) or student_id in (select auth_family_student_ids()))
  );
create policy "invoices write" on invoices
  for all using (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','accountant')))
  with check (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','accountant')));

drop policy if exists "staff manage payments" on payments;
drop policy if exists "parent/student reads own payments" on payments;
drop policy if exists "tenant isolation: payments read" on payments;
create policy "payments read" on payments
  for select using (
    institution_id = (select auth_institution_id())
    and ((select auth_is_staff()) or student_id in (select auth_family_student_ids()))
  );
create policy "payments write" on payments
  for all using (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','accountant')))
  with check (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','accountant')));

alter table invoices drop constraint if exists invoices_total_amount_positive;
alter table invoices add constraint invoices_total_amount_positive check (total_amount > 0) not valid;

-- Examinations -------------------------------------------------------------
drop policy if exists "staff manage exams" on exams;
create policy "exams read" on exams
  for select using (institution_id = (select auth_institution_id()));
create policy "exams write" on exams
  for all using (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','hod','teacher')))
  with check (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','hod','teacher')));

drop policy if exists "staff manage exam_subjects" on exam_subjects;
create policy "exam_subjects read" on exam_subjects
  for select using (institution_id = (select auth_institution_id()));
create policy "exam_subjects write" on exam_subjects
  for all using (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','hod','teacher')))
  with check (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','hod','teacher')));

drop policy if exists "staff manage marks" on student_marks;
drop policy if exists "student reads own marks" on student_marks;
drop policy if exists "parent reads child marks" on student_marks;
create policy "student_marks read" on student_marks
  for select using (
    institution_id = (select auth_institution_id())
    and ((select auth_is_staff()) or student_id in (select auth_family_student_ids()))
  );
create policy "student_marks write" on student_marks
  for all using (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','hod','teacher')))
  with check (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','hod','teacher')));

drop policy if exists "staff manage report_cards" on report_cards;
drop policy if exists "student reads own report_card" on report_cards;
drop policy if exists "parent reads child report_card" on report_cards;
create policy "report_cards read" on report_cards
  for select using (
    institution_id = (select auth_institution_id())
    and ((select auth_is_staff()) or student_id in (select auth_family_student_ids()))
  );
create policy "report_cards write" on report_cards
  for all using (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','hod','teacher')))
  with check (institution_id = (select auth_institution_id()) and (select auth_has_role('super_admin','institution_owner','principal','admin','hod','teacher')));

-- Transport, hostel, library: staff read, owning role writes ----------------
do $$
declare
  rec record;
begin
  for rec in
    select * from (values
      ('vehicles',               'staff manage vehicles',               'transport_manager'),
      ('drivers',                'staff manage drivers',                'transport_manager'),
      ('routes',                 'staff manage routes',                 'transport_manager'),
      ('route_stops',            'staff manage route_stops',            'transport_manager'),
      ('student_transport',      'staff manage student_transport',      'transport_manager'),
      ('hostels',                'staff manage hostels',                'hostel_warden'),
      ('hostel_rooms',           'staff manage hostel_rooms',           'hostel_warden'),
      ('hostel_bed_allocations', 'staff manage hostel_bed_allocations', 'hostel_warden'),
      ('book_categories',        'staff manage book_categories',        'librarian'),
      ('books',                  'staff manage books',                  'librarian'),
      ('book_copies',            'staff manage book_copies',            'librarian'),
      ('book_issues',            'staff manage book_issues',            'librarian'),
      ('time_slots',             'staff manage time_slots',             'hod'),
      ('classrooms',             'staff manage classrooms',             'hod')
    ) as v(tbl, old_policy, extra_role)
  loop
    execute format('drop policy if exists %I on %I', rec.old_policy, rec.tbl);
    execute format(
      'create policy %I on %I for select using (institution_id = (select auth_institution_id()) and (select auth_is_staff()))',
      'staff read ' || rec.tbl, rec.tbl);
    execute format(
      'create policy %I on %I for all using (institution_id = (select auth_institution_id()) and (select auth_has_role(''super_admin'',''institution_owner'',''principal'',''admin'', %L::app_role))) with check (institution_id = (select auth_institution_id()) and (select auth_has_role(''super_admin'',''institution_owner'',''principal'',''admin'', %L::app_role)))',
      'role write ' || rec.tbl, rec.tbl, rec.extra_role, rec.extra_role);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 8. H3: AI rate limit is server-managed only, consumed atomically.
-- ---------------------------------------------------------------------
drop policy if exists "Users can update own rate limits" on api_rate_limits;
drop policy if exists "Users can insert own rate limits" on api_rate_limits;

create or replace function consume_rate_limit(
  p_endpoint text,
  p_max_requests int,
  p_window_hours int
)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  v_uid uuid := auth.uid();
  v_count int;
begin
  if v_uid is null then
    return false;
  end if;

  insert into api_rate_limits as r (user_id, endpoint, request_count, window_start)
  values (v_uid, p_endpoint, 1, now())
  on conflict (user_id, endpoint) do update
    set request_count = case
          when r.window_start < now() - make_interval(hours => p_window_hours) then 1
          else r.request_count + 1
        end,
        window_start = case
          when r.window_start < now() - make_interval(hours => p_window_hours) then now()
          else r.window_start
        end
  returning request_count into v_count;

  return v_count <= p_max_requests;
end;
$$;

revoke execute on function consume_rate_limit(text, int, int) from public, anon;
grant execute on function consume_rate_limit(text, int, int) to authenticated, service_role;

-- ---------------------------------------------------------------------
-- 9. H4: private storage, one folder per institution.
--    Object paths are "<institution_id>/<folder>/<file>". Files are
--    served through /api/files (signed URLs), never public URLs.
-- ---------------------------------------------------------------------
update storage.buckets set public = false where id = 'eduos_documents';

drop policy if exists "Public access for authenticated users" on storage.objects;
drop policy if exists "Authenticated users can upload" on storage.objects;
drop policy if exists "Users can update their uploads" on storage.objects;
drop policy if exists "Users can delete their uploads" on storage.objects;

create policy "eduos_documents read own institution" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'eduos_documents'
    and (storage.foldername(name))[1] = (select auth_institution_id())::text
  );
create policy "eduos_documents staff upload" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'eduos_documents'
    and (storage.foldername(name))[1] = (select auth_institution_id())::text
    and (select auth_is_staff())
  );
create policy "eduos_documents owner update" on storage.objects
  for update to authenticated
  using (bucket_id = 'eduos_documents' and owner = (select auth.uid()))
  with check (bucket_id = 'eduos_documents' and (storage.foldername(name))[1] = (select auth_institution_id())::text);
create policy "eduos_documents owner delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'eduos_documents' and owner = (select auth.uid()));

-- ---------------------------------------------------------------------
-- 10. H5: employees may file and cancel pending leave, never approve it.
-- ---------------------------------------------------------------------
drop policy if exists "employee manages own leave_requests" on leave_requests;
create policy "employee reads own leave_requests" on leave_requests
  for select using (
    institution_id = (select auth_institution_id())
    and employee_id in (select e.id from employees e where e.user_id = (select auth.uid()))
  );
create policy "employee files own leave_requests" on leave_requests
  for insert with check (
    institution_id = (select auth_institution_id())
    and employee_id in (select e.id from employees e where e.user_id = (select auth.uid()))
    and status = 'pending'
  );
create policy "employee cancels own pending leave" on leave_requests
  for update using (
    institution_id = (select auth_institution_id())
    and employee_id in (select e.id from employees e where e.user_id = (select auth.uid()))
    and status = 'pending'
  ) with check (
    employee_id in (select e.id from employees e where e.user_id = (select auth.uid()))
    and status in ('pending', 'cancelled')
  );

-- ---------------------------------------------------------------------
-- 11. H6: role hierarchy on app_users.
--     Self-service may not change role, institution or status.
--     Principals/admins may not grant or modify owner / super_admin.
-- ---------------------------------------------------------------------
drop policy if exists "self update: app_users" on app_users;
create policy "app_users self update" on app_users
  for update using (id = (select auth.uid()))
  with check (
    id = (select auth.uid())
    and role = (select auth_role())
    and institution_id = (select auth_institution_id())
    and status = 'active'
  );
create policy "app_users admin update" on app_users
  for update using (
    institution_id = (select auth_institution_id())
    and (select auth_has_role('super_admin','institution_owner','principal','admin'))
    and (role not in ('super_admin','institution_owner') or (select auth_has_role('super_admin','institution_owner')))
  ) with check (
    institution_id = (select auth_institution_id())
    and (role <> 'super_admin' or (select auth_has_role('super_admin')))
    and (role <> 'institution_owner' or (select auth_has_role('super_admin','institution_owner')))
  );

-- ---------------------------------------------------------------------
-- 12. L7: announcements honour their audience.
-- ---------------------------------------------------------------------
drop policy if exists "everyone reads published announcements" on announcements;
create policy "audience reads published announcements" on announcements
  for select using (
    institution_id = (select auth_institution_id())
    and published_at is not null
    and (
      audience = 'all'
      or (audience = 'staff' and (select auth_is_staff()))
      or (audience = 'teachers' and (select auth_has_role('teacher','hod')))
      or (audience = 'parents' and (select auth_has_role('parent')))
      or (audience = 'students' and (select auth_has_role('student')))
      or (audience in ('class','section') and (
            (select auth_is_staff())
            or exists (
              select 1 from student_enrollments se
               where se.student_id in (select auth_family_student_ids())
                 and (announcements.class_id is null or se.class_id = announcements.class_id)
                 and (announcements.section_id is null or se.section_id = announcements.section_id)
            )))
    )
  );

-- ---------------------------------------------------------------------
-- 13. H9: reject rows that point at another institution's records.
--     Usage: trigger args are 'column:referenced_table' pairs.
-- ---------------------------------------------------------------------
create or replace function assert_same_institution()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  arg text;
  col text;
  ref_table text;
  ref_id uuid;
  ref_inst uuid;
begin
  foreach arg in array TG_ARGV
  loop
    col := split_part(arg, ':', 1);
    ref_table := split_part(arg, ':', 2);
    execute format('select ($1).%I::uuid', col) using new into ref_id;
    if ref_id is not null then
      execute format('select institution_id from %I where id = $1', ref_table) using ref_id into ref_inst;
      if ref_inst is distinct from new.institution_id then
        raise exception '% does not belong to this institution', col using errcode = '23503';
      end if;
    end if;
  end loop;
  return new;
end;
$$;

drop trigger if exists trg_same_inst_invoices on invoices;
create trigger trg_same_inst_invoices before insert or update on invoices
  for each row execute function assert_same_institution('student_id:students');
drop trigger if exists trg_same_inst_payments on payments;
create trigger trg_same_inst_payments before insert or update on payments
  for each row execute function assert_same_institution('student_id:students', 'invoice_id:invoices');
drop trigger if exists trg_same_inst_enrollments on student_enrollments;
create trigger trg_same_inst_enrollments before insert or update on student_enrollments
  for each row execute function assert_same_institution('student_id:students', 'class_id:classes', 'section_id:sections', 'academic_year_id:academic_years');
drop trigger if exists trg_same_inst_student_parents on student_parents;
create trigger trg_same_inst_student_parents before insert or update on student_parents
  for each row execute function assert_same_institution('student_id:students', 'parent_id:parents');
drop trigger if exists trg_same_inst_student_marks on student_marks;
create trigger trg_same_inst_student_marks before insert or update on student_marks
  for each row execute function assert_same_institution('student_id:students', 'exam_subject_id:exam_subjects');
drop trigger if exists trg_same_inst_student_attendance on student_attendance;
create trigger trg_same_inst_student_attendance before insert or update on student_attendance
  for each row execute function assert_same_institution('student_id:students', 'attendance_session_id:attendance_sessions');
drop trigger if exists trg_same_inst_student_transport on student_transport;
create trigger trg_same_inst_student_transport before insert or update on student_transport
  for each row execute function assert_same_institution('student_id:students', 'route_id:routes');
drop trigger if exists trg_same_inst_hostel_alloc on hostel_bed_allocations;
create trigger trg_same_inst_hostel_alloc before insert or update on hostel_bed_allocations
  for each row execute function assert_same_institution('student_id:students', 'room_id:hostel_rooms');
drop trigger if exists trg_same_inst_student_documents on student_documents;
create trigger trg_same_inst_student_documents before insert or update on student_documents
  for each row execute function assert_same_institution('student_id:students');
drop trigger if exists trg_same_inst_book_issues on book_issues;
create trigger trg_same_inst_book_issues before insert or update on book_issues
  for each row execute function assert_same_institution('student_id:students');

-- ---------------------------------------------------------------------
-- 14. M4: per-institution document numbers (no random collisions).
-- ---------------------------------------------------------------------
create table if not exists document_counters (
  institution_id uuid not null references institutions(id) on delete cascade,
  doc_type text not null,
  year int not null,
  last_value bigint not null default 0,
  primary key (institution_id, doc_type, year)
);
alter table document_counters enable row level security;
-- No policies: only reachable through next_document_number().

create or replace function next_document_number(p_doc_type text, p_prefix text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inst uuid := auth_institution_id();
  v_year int := extract(year from now())::int;
  v_next bigint;
begin
  if v_inst is null or not auth_is_staff() then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  insert into document_counters as c (institution_id, doc_type, year, last_value)
  values (v_inst, p_doc_type, v_year, 1)
  on conflict (institution_id, doc_type, year) do update set last_value = c.last_value + 1
  returning last_value into v_next;
  return format('%s-%s-%s', p_prefix, v_year, lpad(v_next::text, 5, '0'));
end;
$$;

-- Service-role variant for server-side bulk flows (institution passed explicitly).
create or replace function next_document_number_for(p_institution_id uuid, p_doc_type text, p_prefix text)
returns text
language plpgsql
security definer
set search_path = public
as $$
declare
  v_year int := extract(year from now())::int;
  v_next bigint;
begin
  insert into document_counters as c (institution_id, doc_type, year, last_value)
  values (p_institution_id, p_doc_type, v_year, 1)
  on conflict (institution_id, doc_type, year) do update set last_value = c.last_value + 1
  returning last_value into v_next;
  return format('%s-%s-%s', p_prefix, v_year, lpad(v_next::text, 5, '0'));
end;
$$;

revoke execute on function next_document_number(text, text) from public, anon;
grant execute on function next_document_number(text, text) to authenticated, service_role;
revoke execute on function next_document_number_for(uuid, text, text) from public, anon, authenticated;
grant execute on function next_document_number_for(uuid, text, text) to service_role;

-- ---------------------------------------------------------------------
-- 15. M5: invoice paid_amount / status always equal the sum of payments.
-- ---------------------------------------------------------------------
create or replace function recompute_invoice_payment_status(p_invoice_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_paid numeric(12,2);
begin
  if p_invoice_id is null then
    return;
  end if;
  select coalesce(sum(amount), 0) into v_paid
    from payments
   where invoice_id = p_invoice_id and status = 'completed';

  update invoices
     set paid_amount = v_paid,
         status = case
           when status = 'cancelled' then 'cancelled'
           when v_paid >= total_amount then 'paid'
           when v_paid > 0 then 'partially_paid'
           when due_date is not null and due_date < current_date then 'overdue'
           else 'unpaid'
         end
   where id = p_invoice_id;
end;
$$;

create or replace function sync_invoice_from_payments()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    perform recompute_invoice_payment_status(old.invoice_id);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    perform recompute_invoice_payment_status(new.invoice_id);
  end if;
  return null;
end;
$$;

drop trigger if exists trg_apply_payment on payments;
drop trigger if exists trg_sync_invoice_from_payments on payments;
create trigger trg_sync_invoice_from_payments
  after insert or update or delete on payments
  for each row execute function sync_invoice_from_payments();

-- Reject payments that would exceed the invoice balance.
create or replace function prevent_overpayment()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_total numeric(12,2);
  v_paid numeric(12,2);
begin
  if new.invoice_id is null or new.status <> 'completed' then
    return new;
  end if;
  select total_amount into v_total from invoices where id = new.invoice_id for update;
  select coalesce(sum(amount), 0) into v_paid
    from payments
   where invoice_id = new.invoice_id and status = 'completed'
     and id <> coalesce(new.id, '00000000-0000-0000-0000-000000000000'::uuid);
  if v_paid + new.amount > v_total then
    raise exception 'Payment of % exceeds the outstanding balance of %', new.amount, v_total - v_paid
      using errcode = '23514';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_prevent_overpayment on payments;
create trigger trg_prevent_overpayment before insert or update on payments
  for each row execute function prevent_overpayment();

-- ---------------------------------------------------------------------
-- 16. Audit trail for marks, payments, invoices and attendance changes.
-- ---------------------------------------------------------------------
create table if not exists data_change_log (
  id bigint generated always as identity primary key,
  institution_id uuid,
  table_name text not null,
  record_id uuid,
  operation text not null,
  changed_by uuid,
  old_data jsonb,
  new_data jsonb,
  changed_at timestamptz not null default now()
);
create index if not exists idx_data_change_log_inst on data_change_log(institution_id, changed_at desc);
alter table data_change_log enable row level security;
drop policy if exists "admins read data_change_log" on data_change_log;
create policy "admins read data_change_log" on data_change_log
  for select using (
    institution_id = (select auth_institution_id())
    and (select auth_has_role('super_admin','institution_owner','principal','admin'))
  );

create or replace function log_data_change()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into data_change_log (institution_id, table_name, record_id, operation, changed_by, old_data, new_data)
  values (
    coalesce(new.institution_id, old.institution_id),
    tg_table_name,
    coalesce(new.id, old.id),
    tg_op,
    auth.uid(),
    case when tg_op in ('UPDATE','DELETE') then to_jsonb(old) end,
    case when tg_op in ('INSERT','UPDATE') then to_jsonb(new) end
  );
  return null;
end;
$$;

drop trigger if exists trg_log_student_marks on student_marks;
create trigger trg_log_student_marks after insert or update or delete on student_marks
  for each row execute function log_data_change();
drop trigger if exists trg_log_payments on payments;
create trigger trg_log_payments after insert or update or delete on payments
  for each row execute function log_data_change();
drop trigger if exists trg_log_invoices on invoices;
create trigger trg_log_invoices after update or delete on invoices
  for each row execute function log_data_change();
drop trigger if exists trg_log_student_attendance on student_attendance;
create trigger trg_log_student_attendance after update or delete on student_attendance
  for each row execute function log_data_change();
drop trigger if exists trg_log_payrolls on payrolls;
create trigger trg_log_payrolls after insert or update or delete on payrolls
  for each row execute function log_data_change();

-- ---------------------------------------------------------------------
-- 17. P3: indexes for the filters pages and policies use.
-- ---------------------------------------------------------------------
create index if not exists idx_student_attendance_inst_student on student_attendance(institution_id, student_id, status);
create index if not exists idx_attendance_sessions_section_date on attendance_sessions(institution_id, section_id, attendance_date);
create index if not exists idx_invoices_inst_status on invoices(institution_id, status, due_date);
create index if not exists idx_payments_inst_status_paid on payments(institution_id, status, paid_at);
create index if not exists idx_payments_student on payments(student_id);
create index if not exists idx_student_marks_inst on student_marks(institution_id, exam_subject_id);
create index if not exists idx_student_marks_student on student_marks(student_id);
create index if not exists idx_parents_user on parents(user_id);
create index if not exists idx_parents_inst_phone on parents(institution_id, phone);
create index if not exists idx_student_parents_parent on student_parents(parent_id);
create index if not exists idx_student_parents_student on student_parents(student_id);
create index if not exists idx_sections_inst on sections(institution_id, class_id);
create index if not exists idx_classes_inst on classes(institution_id);
create index if not exists idx_subjects_inst on subjects(institution_id);
create index if not exists idx_enrollments_student on student_enrollments(student_id, academic_year_id);
create index if not exists idx_enrollments_inst_year on student_enrollments(institution_id, academic_year_id, class_id);
create index if not exists idx_enquiries_inst_status on enquiries(institution_id, status);
create index if not exists idx_employees_inst_status on employees(institution_id, status);
create index if not exists idx_employees_user on employees(user_id);
create index if not exists idx_time_slots_inst_campus on time_slots(institution_id, campus_id);
create index if not exists idx_timetable_section on timetable_entries(section_id, academic_year_id);
create index if not exists idx_notifications_inst_user on notifications(institution_id, user_id, created_at desc);
create index if not exists idx_students_inst_status on students(institution_id, status);

-- ---------------------------------------------------------------------
-- 18. P6: dashboard chart data aggregated in SQL (runs as caller, RLS applies).
-- ---------------------------------------------------------------------
create or replace function dashboard_chart_data(p_institution_id uuid)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with months as (
    select date_trunc('month', now()) - make_interval(months => g) as m
      from generate_series(5, 0, -1) g
  ),
  enrol as (
    select m.m, (
      select count(*) from students s
       where s.institution_id = p_institution_id and s.status = 'active'
         and s.created_at < m.m + interval '1 month'
    ) as val
    from months m
  ),
  fees as (
    select m.m, coalesce((
      select sum(p.amount) from payments p
       where p.institution_id = p_institution_id and p.status = 'completed'
         and p.paid_at >= m.m and p.paid_at < m.m + interval '1 month'
    ), 0) as val
    from months m
  ),
  grades as (
    select
      count(*) filter (where pct >= 75) as distinction,
      count(*) filter (where pct >= 60 and pct < 75) as first_class,
      count(*) filter (where pct >= 45 and pct < 60) as second_class,
      count(*) filter (where pct < 45) as needs_improvement
    from (
      select 100.0 * sm.marks_obtained / nullif(coalesce(es.max_marks, 100), 0) as pct
        from student_marks sm
        left join exam_subjects es on es.id = sm.exam_subject_id
       where sm.institution_id = p_institution_id and sm.marks_obtained is not null
    ) x
  )
  select jsonb_build_object(
    'enrollments', (select jsonb_agg(jsonb_build_object('month', to_char(m, 'Mon'), 'val', val) order by m) from enrol),
    'fees',        (select jsonb_agg(jsonb_build_object('month', to_char(m, 'Mon'), 'val', round(val)) order by m) from fees),
    'grades',      (select to_jsonb(grades) from grades)
  );
$$;

revoke execute on function dashboard_chart_data(uuid) from public, anon;
grant execute on function dashboard_chart_data(uuid) to authenticated, service_role;

-- Overall attendance % for a school in one row (dashboard, AI context).
create or replace function institution_attendance_pct(p_institution_id uuid)
returns numeric
language sql
stable
security invoker
set search_path = public
as $$
  select round(avg(attendance_pct)::numeric, 1)
    from student_attendance_summary
   where institution_id = p_institution_id;
$$;

revoke execute on function institution_attendance_pct(uuid) from public, anon;
grant execute on function institution_attendance_pct(uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------
-- 19. Login / signup throttling (C2, M14). Service-role only.
-- ---------------------------------------------------------------------
create table if not exists auth_attempts (
  identifier text primary key,
  failures int not null default 0,
  locked_until timestamptz,
  updated_at timestamptz not null default now()
);
alter table auth_attempts enable row level security;
-- No policies: only the server (service role) reads or writes this table.

-- ---------------------------------------------------------------------
-- 20. M2: multi-step student flows in one transaction (runs as caller,
--     so RLS and the same-institution triggers still apply).
-- ---------------------------------------------------------------------
create or replace function enroll_student(p jsonb)
returns uuid
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_inst uuid := auth_institution_id();
  v_parent uuid;
  v_student uuid;
  v_year uuid;
  v_relationship text := coalesce(nullif(p->>'relationship', ''), 'guardian');
begin
  if v_inst is null then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if v_relationship not in ('father', 'mother', 'guardian') then
    v_relationship := 'guardian';
  end if;

  if nullif(p->>'parent_phone', '') is not null then
    select id into v_parent
      from parents
     where institution_id = v_inst and phone = p->>'parent_phone'
     limit 1;

    if v_parent is null then
      insert into parents (institution_id, user_id, first_name, last_name, phone, email)
      values (
        v_inst,
        nullif(p->>'parent_user_id', '')::uuid,
        coalesce(nullif(p->>'parent_first_name', ''), 'Parent'),
        nullif(p->>'parent_last_name', ''),
        p->>'parent_phone',
        nullif(p->>'parent_email', '')
      )
      returning id into v_parent;
    elsif nullif(p->>'parent_user_id', '') is not null then
      update parents set user_id = (p->>'parent_user_id')::uuid
       where id = v_parent and user_id is null;
    end if;
  end if;

  insert into students (
    institution_id, user_id, student_number, admission_number, first_name, last_name,
    date_of_birth, gender, blood_group, address, parent_phone, status
  ) values (
    v_inst,
    nullif(p->>'user_id', '')::uuid,
    coalesce(nullif(p->>'student_number', ''), next_document_number('student', 'STU')),
    nullif(p->>'admission_number', ''),
    p->>'first_name',
    nullif(p->>'last_name', ''),
    nullif(p->>'date_of_birth', '')::date,
    nullif(p->>'gender', ''),
    nullif(p->>'blood_group', ''),
    nullif(p->>'address', ''),
    nullif(p->>'parent_phone', ''),
    'active'
  )
  returning id into v_student;

  if v_parent is not null then
    insert into student_parents (institution_id, student_id, parent_id, relationship, is_primary)
    values (v_inst, v_student, v_parent, v_relationship, true)
    on conflict (student_id, parent_id) do nothing;
  end if;

  v_year := nullif(p->>'academic_year_id', '')::uuid;
  if v_year is null then
    select id into v_year from academic_years where institution_id = v_inst and is_current limit 1;
  end if;

  if nullif(p->>'class_id', '') is not null and v_year is not null then
    insert into student_enrollments (
      institution_id, student_id, academic_year_id, class_id, section_id, roll_number, enrollment_status
    ) values (
      v_inst, v_student, v_year, (p->>'class_id')::uuid,
      nullif(p->>'section_id', '')::uuid, nullif(p->>'roll_number', ''), 'enrolled'
    );
  end if;

  return v_student;
end;
$$;

revoke execute on function enroll_student(jsonb) from public, anon;
grant execute on function enroll_student(jsonb) to authenticated;

create or replace function promote_students(
  p_source_year uuid,
  p_source_class uuid,
  p_target_year uuid,
  p_target_class uuid,
  p_target_section uuid default null
)
returns int
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_inst uuid := auth_institution_id();
  v_count int;
begin
  if v_inst is null or not auth_has_role('super_admin','institution_owner','principal','admin') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_source_year = p_target_year then
    raise exception 'Target academic year must differ from the source year.';
  end if;

  insert into student_enrollments (institution_id, student_id, academic_year_id, class_id, section_id, enrollment_status)
  select v_inst, se.student_id, p_target_year, p_target_class, p_target_section, 'enrolled'
    from student_enrollments se
    join students s on s.id = se.student_id and s.status = 'active'
   where se.institution_id = v_inst
     and se.academic_year_id = p_source_year
     and se.class_id = p_source_class
     and se.enrollment_status = 'enrolled';
  get diagnostics v_count = row_count;

  update student_enrollments
     set enrollment_status = 'promoted'
   where institution_id = v_inst
     and academic_year_id = p_source_year
     and class_id = p_source_class
     and enrollment_status = 'enrolled';

  return v_count;
end;
$$;

revoke execute on function promote_students(uuid, uuid, uuid, uuid, uuid) from public, anon;
grant execute on function promote_students(uuid, uuid, uuid, uuid, uuid) to authenticated;

-- ---------------------------------------------------------------------
-- 21. M13: institution profile. The settings form saves an address, but
--     the column never existed, and only owners could update the row.
--     Profile fields go through one checked function; plan/status stay
--     platform-controlled.
-- ---------------------------------------------------------------------
alter table institutions add column if not exists address text;

create or replace function update_institution_profile(
  p_name text,
  p_email text,
  p_phone text,
  p_website text,
  p_address text,
  p_branding_patch jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_inst uuid := auth_institution_id();
begin
  if v_inst is null or not auth_has_role('super_admin','institution_owner','principal','admin') then
    raise exception 'Not allowed to update this institution' using errcode = '42501';
  end if;
  if coalesce(trim(p_name), '') = '' then
    raise exception 'Institution name is required.';
  end if;

  update institutions
     set name = trim(p_name),
         email = nullif(trim(p_email), ''),
         phone = nullif(trim(p_phone), ''),
         website = nullif(trim(p_website), ''),
         address = nullif(trim(p_address), ''),
         branding = coalesce(branding, '{}'::jsonb) || coalesce(p_branding_patch, '{}'::jsonb),
         updated_at = now()
   where id = v_inst;
end;
$$;

revoke execute on function update_institution_profile(text, text, text, text, text, jsonb) from public, anon;
grant execute on function update_institution_profile(text, text, text, text, text, jsonb) to authenticated;
