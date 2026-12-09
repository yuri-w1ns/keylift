-- Keylift Cloud Sync Schema & Row Level Security (Supabase / Postgres)
-- Run this once in Supabase -> SQL Editor.

create table if not exists public.keylift_user_state (
  user_id uuid primary key references auth.users (id) on delete cascade,
  state jsonb not null,
  schema_version integer not null default 1,
  updated_at timestamptz not null default timezone('utc', now())
);

create or replace function public.set_keylift_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = timezone('utc', now());
  return new;
end;
$$;

drop trigger if exists trg_keylift_user_state_updated_at on public.keylift_user_state;
create trigger trg_keylift_user_state_updated_at
before update on public.keylift_user_state
for each row
execute function public.set_keylift_updated_at();

alter table public.keylift_user_state enable row level security;

drop policy if exists "Users read own keylift state" on public.keylift_user_state;
create policy "Users read own keylift state"
  on public.keylift_user_state
  for select
  using (auth.uid() = user_id);

drop policy if exists "Users insert own keylift state" on public.keylift_user_state;
create policy "Users insert own keylift state"
  on public.keylift_user_state
  for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users update own keylift state" on public.keylift_user_state;
create policy "Users update own keylift state"
  on public.keylift_user_state
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users delete own keylift state" on public.keylift_user_state;
create policy "Users delete own keylift state"
  on public.keylift_user_state
  for delete
  using (auth.uid() = user_id);

grant usage on schema public to authenticated;
grant select, insert, update, delete on table public.keylift_user_state to authenticated;
