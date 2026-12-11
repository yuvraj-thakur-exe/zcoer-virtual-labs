-- ============================================================================
-- ZCOER Virtual Labs — Supabase Postgres Core Schema & Row-Level Security
-- Aligned with MoE Virtual Labs (tool-workshop-tracker-iiith) & Supabase RLS
-- Note: Strictly quiz-free (no pretest/posttest tables).
-- ============================================================================

create table if not exists public.schema_migrations (
  version    text primary key,
  applied_at timestamptz not null default now()
);

create table if not exists public.departments (
  id         text primary key,
  short_code text not null,
  name       text not null,
  broad_area text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.labs (
  id             text primary key,
  code           text not null,
  title          text not null,
  department_id  text not null references public.departments (id),
  semester       text not null,
  sim_type       text not null,
  featured_exp   text not null,
  created_at     timestamptz not null default now()
);

create table if not exists public.lab_observations (
  id            bigint generated always as identity primary key,
  user_id       uuid references auth.users (id) on delete set null,
  owner_uid     text,
  exp_id        text not null,
  student_name  text,
  prn           text,
  payload       jsonb not null default '{}'::jsonb,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

create index if not exists idx_lab_observations_exp_id
  on public.lab_observations (exp_id);
create index if not exists idx_lab_observations_user_id
  on public.lab_observations (user_id);

create table if not exists public.nodal_requests (
  id          bigint generated always as identity primary key,
  user_id     uuid references auth.users (id) on delete set null,
  name        text not null,
  department  text not null,
  email       text not null,
  message     text not null,
  status      text not null default 'submitted',
  created_at  timestamptz not null default now()
);

create table if not exists public.bug_reports (
  id          bigint generated always as identity primary key,
  user_id     uuid references auth.users (id) on delete set null,
  exp_id      text not null,
  message     text not null,
  viewport    text,
  created_at  timestamptz not null default now()
);

create table if not exists public.experiment_ratings (
  id          bigint generated always as identity primary key,
  user_id     uuid references auth.users (id) on delete set null,
  exp_id      text not null,
  rating      integer not null check (rating between 1 and 5),
  comment     text,
  created_at  timestamptz not null default now()
);

-- ============================================================================
-- Enable Row-Level Security (RLS) on every exposed public table
-- ============================================================================
alter table public.schema_migrations  enable row level security;
alter table public.departments        enable row level security;
alter table public.labs               enable row level security;
alter table public.lab_observations   enable row level security;
alter table public.nodal_requests     enable row level security;
alter table public.bug_reports        enable row level security;
alter table public.experiment_ratings enable row level security;

-- Public read-only catalog access for anon & authenticated roles
drop policy if exists "Catalog departments read" on public.departments;
create policy "Catalog departments read"
  on public.departments for select
  to anon, authenticated
  using (true);

drop policy if exists "Catalog labs read" on public.labs;
create policy "Catalog labs read"
  on public.labs for select
  to anon, authenticated
  using (true);

-- Strict owner-scoped RLS for lab_observations (SELECT, INSERT, UPDATE with CHECK, DELETE)
drop policy if exists "Observations select own" on public.lab_observations;
create policy "Observations select own"
  on public.lab_observations for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Observations insert own" on public.lab_observations;
create policy "Observations insert own"
  on public.lab_observations for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Observations update own" on public.lab_observations;
create policy "Observations update own"
  on public.lab_observations for update
  to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Observations delete own" on public.lab_observations;
create policy "Observations delete own"
  on public.lab_observations for delete
  to authenticated
  using ((select auth.uid()) = user_id);

-- Nodal requests & bug reports scoped to authenticated owners
drop policy if exists "Nodal requests insert authenticated" on public.nodal_requests;
create policy "Nodal requests insert authenticated"
  on public.nodal_requests for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Nodal requests read own" on public.nodal_requests;
create policy "Nodal requests read own"
  on public.nodal_requests for select
  to authenticated
  using ((select auth.uid()) = user_id);

drop policy if exists "Bug reports insert authenticated" on public.bug_reports;
create policy "Bug reports insert authenticated"
  on public.bug_reports for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

drop policy if exists "Ratings read all" on public.experiment_ratings;
create policy "Ratings read all"
  on public.experiment_ratings for select
  to anon, authenticated
  using (true);

drop policy if exists "Ratings insert authenticated" on public.experiment_ratings;
create policy "Ratings insert authenticated"
  on public.experiment_ratings for insert
  to authenticated
  with check ((select auth.uid()) = user_id);

insert into public.schema_migrations (version)
values ('0001_zcoer_vlabs_core')
on conflict do nothing;
