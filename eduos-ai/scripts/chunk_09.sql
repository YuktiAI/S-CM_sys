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
