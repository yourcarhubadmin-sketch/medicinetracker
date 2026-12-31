-- ============================================================
-- Medicine Tracker - Supabase schema (cloud web build)
--
-- Run this once in the Supabase dashboard: SQL Editor -> paste -> Run.
--
-- Design: each store keeps the domain object as JSONB in `data`
-- (mirrors the repository layer one-to-one) plus indexed columns for
-- the queries the app performs. RLS locks every table to signed-in
-- family members (§12): the whole family shares one Supabase account.
-- ============================================================

create table if not exists public.medicines (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.medicine_schedules (
  id text primary key,
  medicine_id text not null references public.medicines(id) on delete cascade,
  data jsonb not null
);
create index if not exists idx_schedules_medicine
  on public.medicine_schedules (medicine_id);

create table if not exists public.intake_records (
  id text primary key,
  data jsonb not null,
  -- Enforces the unique dose-occurrence rule (DevDocument.md §8.6):
  -- one record per medicine+schedule+date+time; SOS records (without
  -- an occurrenceId) are not indexed and can repeat freely.
  occurrence_id text generated always as (data ->> 'occurrenceId') stored
);
create unique index if not exists uq_intake_occurrence
  on public.intake_records (occurrence_id) where occurrence_id is not null;
create index if not exists idx_intake_date
  on public.intake_records ((data ->> 'scheduledDate'));
create index if not exists idx_intake_medicine
  on public.intake_records ((data ->> 'medicineId'));

create table if not exists public.audit_log (
  id text primary key,
  data jsonb not null,
  created_at timestamptz not null default now()
);
create index if not exists idx_audit_record
  on public.audit_log ((data ->> 'recordId'));

create table if not exists public.application_settings (
  key text primary key,
  value text not null
);

-- ---------- Row Level Security (§12) ----------
alter table public.medicines enable row level security;
alter table public.medicine_schedules enable row level security;
alter table public.intake_records enable row level security;
alter table public.audit_log enable row level security;
alter table public.application_settings enable row level security;

create policy "family can manage medicines"
  on public.medicines for all to authenticated using (true) with check (true);
create policy "family can manage schedules"
  on public.medicine_schedules for all to authenticated using (true) with check (true);
create policy "family can manage intake records"
  on public.intake_records for all to authenticated using (true) with check (true);
create policy "family can manage audit log"
  on public.audit_log for all to authenticated using (true) with check (true);
create policy "family can manage settings"
  on public.application_settings for all to authenticated using (true) with check (true);
