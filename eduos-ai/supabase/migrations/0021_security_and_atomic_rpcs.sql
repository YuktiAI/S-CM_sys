-- =====================================================================
-- EduOS AI — Migration 0021: RLS Self-Update Hardening & Atomic RPCs
-- =====================================================================

-- 1. Prevent non-owner users from escalating their own role or institution_id
drop policy if exists "self update: app_users" on app_users;
drop policy if exists "app_users update self" on app_users;
drop policy if exists "app_users update admin" on app_users;

create policy "self update: app_users" on app_users
  for update
  using (
    id = auth.uid()
    or (institution_id = auth_institution_id() and auth_role() in ('super_admin', 'institution_owner', 'admin'))
  )
  with check (
    (
      id = auth.uid()
      and role = auth_role()
      and institution_id = auth_institution_id()
    )
    or (institution_id = auth_institution_id() and auth_role() in ('super_admin', 'institution_owner', 'admin'))
  );

-- 2. Atomic JSONB merge for institutions.branding (prevents concurrent overwrite)
create or replace function merge_institution_branding(
  p_institution_id uuid,
  p_patch jsonb
)
returns void
language sql
security definer
set search_path = public
as $$
  update institutions
  set branding = coalesce(branding, '{}'::jsonb) || coalesce(p_patch, '{}'::jsonb),
      updated_at = now()
  where id = p_institution_id;
$$;

-- 3. Atomic hostel bed allocation with FOR UPDATE room lock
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
    p_institution_id, p_student_id, p_room_id, coalesce(nullif(trim(p_bed_label), ''), 'A'), p_allocated_from, 'active'
  )
  returning id into v_new_id;

  return v_new_id;
end;
$$;
