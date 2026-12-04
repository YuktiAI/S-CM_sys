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
