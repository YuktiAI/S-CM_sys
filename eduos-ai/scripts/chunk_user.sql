-- Link auth user to app_users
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
