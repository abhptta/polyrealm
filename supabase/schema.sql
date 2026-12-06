-- PolyRealm online accounts and leaderboard (Supabase / Postgres).
-- Run this in the Supabase SQL editor of your project.
-- Use the anon (public) key in the web app, never the service-role key.

create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null unique,
  created_at timestamptz not null default now(),
  constraint display_name_len check (char_length(display_name) between 2 and 24)
);

create table if not exists public.scores (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  mode text not null check (mode in ('chronicle', 'daily')),
  map text not null,
  difficulty text not null,
  score integer not null check (score >= 0 and score <= 1000000),
  turns integer not null check (turns >= 1 and turns <= 200),
  daily_date date,
  version text,
  created_at timestamptz not null default now(),
  constraint daily_needs_date check (mode <> 'daily' or daily_date is not null)
);

create index if not exists scores_chronicle_idx on public.scores (mode, score desc, created_at) where mode = 'chronicle';
create index if not exists scores_daily_idx on public.scores (mode, daily_date, score desc, created_at) where mode = 'daily';

alter table public.profiles enable row level security;
alter table public.scores enable row level security;

-- Signed-in users may read every profile and score. Insert only your own row.
-- No update or delete policies: once a name or score is in, it stays.
drop policy if exists "profiles_select_auth" on public.profiles;
create policy "profiles_select_auth" on public.profiles for select to authenticated using (true);
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles for insert to authenticated with check (id = auth.uid());

drop policy if exists "scores_select_auth" on public.scores;
create policy "scores_select_auth" on public.scores for select to authenticated using (true);
drop policy if exists "scores_insert_own" on public.scores;
create policy "scores_insert_own" on public.scores for insert to authenticated with check (user_id = auth.uid());

-- Top 50 for a board, plus the caller's own best row and rank when not already included.
create or replace function public.leaderboard(p_mode text, p_daily date default null)
returns table (
  rank bigint,
  display_name text,
  score integer,
  map text,
  difficulty text,
  turns integer,
  created_at timestamptz,
  is_you boolean
)
language sql
security invoker
stable
as $$
  with ranked as (
    select
      s.user_id,
      p.display_name,
      s.score,
      s.map,
      s.difficulty,
      s.turns,
      s.created_at,
      rank() over (order by s.score desc, s.created_at asc) as rank
    from public.scores s
    join public.profiles p on p.id = s.user_id
    where s.mode = p_mode
      and (p_mode <> 'daily' or s.daily_date = p_daily)
  ),
  best as (
    -- one row per player: their highest score (earliest if tied)
    select distinct on (user_id) *
    from ranked
    order by user_id, score desc, created_at asc
  ),
  ordered as (
    select
      rank() over (order by score desc, created_at asc) as rank,
      display_name, score, map, difficulty, turns, created_at, user_id
    from best
  )
  select o.rank, o.display_name, o.score, o.map, o.difficulty, o.turns, o.created_at,
         (o.user_id = auth.uid()) as is_you
  from ordered o
  where o.rank <= 50 or o.user_id = auth.uid()
  order by o.rank, o.created_at;
$$;

grant execute on function public.leaderboard(text, date) to authenticated;
