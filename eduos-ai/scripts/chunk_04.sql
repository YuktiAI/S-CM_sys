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
