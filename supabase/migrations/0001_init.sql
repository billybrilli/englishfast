-- EnglishFast: profiles, trusted devices, placement attempts and answers.
-- Run in the Supabase SQL editor (or with the Supabase CLI) once per project.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text,
  ui_language text not null default 'en' check (ui_language in ('en', 'id')),
  plan text not null default 'free' check (plan in ('free', 'paid')),
  current_level int check (current_level between 1 and 16),
  placement_level int check (placement_level between 1 and 16),
  created_at timestamptz not null default now()
);

create table if not exists public.trusted_devices (
  id uuid primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  token_hash text not null,
  label text,
  created_at timestamptz not null default now(),
  last_used_at timestamptz,
  expires_at timestamptz not null,
  revoked boolean not null default false
);
create index if not exists trusted_devices_user_idx on public.trusted_devices (user_id);

create table if not exists public.placement_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  set_no int not null check (set_no between 1 and 3),
  status text not null default 'in_progress' check (status in ('in_progress', 'finished')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  grammar_score numeric,
  vocab_reading_score numeric,
  listening_score numeric,
  speaking_score numeric,
  overall numeric,
  level int check (level between 1 and 16),
  speaking_assessed boolean not null default false
);
create index if not exists placement_attempts_user_idx on public.placement_attempts (user_id, started_at desc);

create table if not exists public.placement_answers (
  attempt_id uuid not null references public.placement_attempts (id) on delete cascade,
  question_id text not null,
  answer jsonb,
  correct boolean,
  pronunciation jsonb,
  primary key (attempt_id, question_id)
);

-- Create a profile row when someone signs up.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', split_part(new.email, '@', 1)))
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
for each row execute function public.handle_new_user();

-- Row Level Security: users only see and change their own rows.
alter table public.profiles enable row level security;
alter table public.trusted_devices enable row level security;
alter table public.placement_attempts enable row level security;
alter table public.placement_answers enable row level security;

create policy "profiles select own" on public.profiles for select using (auth.uid() = id);
create policy "profiles update own" on public.profiles for update using (auth.uid() = id) with check (auth.uid() = id);

create policy "devices select own" on public.trusted_devices for select using (auth.uid() = user_id);
create policy "devices insert own" on public.trusted_devices for insert with check (auth.uid() = user_id);
create policy "devices update own" on public.trusted_devices for update using (auth.uid() = user_id);
create policy "devices delete own" on public.trusted_devices for delete using (auth.uid() = user_id);

-- Placement attempts, answers and scores are written only by the server (service role key),
-- so a learner cannot edit their own score. Learners can read their own rows.
create policy "attempts select own" on public.placement_attempts for select using (auth.uid() = user_id);

create policy "answers select own" on public.placement_answers for select
  using (exists (select 1 from public.placement_attempts a where a.id = attempt_id and a.user_id = auth.uid()));

-- The profile level can only be changed by the server (service role) or through these narrow rules:
-- users may update display_name and ui_language, but not plan, current_level or placement_level.
revoke update on public.profiles from authenticated;
grant update (display_name, ui_language) on public.profiles to authenticated;
