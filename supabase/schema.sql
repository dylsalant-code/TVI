-- TVI Hoops community backend (Supabase / Postgres).
-- Paste this whole file into Supabase → SQL Editor → Run. Safe to re-run.

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------- profiles
create table if not exists public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  handle text unique not null check (handle ~ '^[A-Za-z0-9_]{3,20}$'),
  is_admin boolean not null default false,
  banned boolean not null default false,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- threads
-- kind: debate (question + optional poll) | trade (payload = trade) | ranking (payload = fan top 10)
create table if not exists public.threads (
  id uuid primary key default gen_random_uuid(),
  author uuid not null references public.profiles (id) on delete cascade,
  kind text not null check (kind in ('debate', 'trade', 'ranking')),
  title text not null check (char_length(title) between 4 and 140),
  body text not null default '' check (char_length(body) <= 2000),
  payload jsonb not null default '{}'::jsonb check (pg_column_size(payload) < 20000),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists threads_created on public.threads (created_at desc);

create table if not exists public.comments (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.threads (id) on delete cascade,
  author uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists comments_thread on public.comments (thread_id, created_at);

create table if not exists public.poll_options (
  id uuid primary key default gen_random_uuid(),
  thread_id uuid not null references public.threads (id) on delete cascade,
  label text not null check (char_length(label) between 1 and 80),
  position int not null default 0
);

create table if not exists public.poll_votes (
  thread_id uuid not null references public.threads (id) on delete cascade,
  option_id uuid not null references public.poll_options (id) on delete cascade,
  voter uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (thread_id, voter)
);

-- up/down votes on threads (value 1 or -1)
create table if not exists public.thread_votes (
  thread_id uuid not null references public.threads (id) on delete cascade,
  voter uuid not null references public.profiles (id) on delete cascade,
  value smallint not null check (value in (-1, 1)),
  primary key (thread_id, voter)
);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  target_type text not null check (target_type in ('thread', 'comment')),
  target_id uuid not null,
  reporter uuid not null references public.profiles (id) on delete cascade,
  reason text not null default '' check (char_length(reason) <= 300),
  created_at timestamptz not null default now(),
  unique (target_type, target_id, reporter)
);

-- ---------------------------------------------------------------- helpers
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select is_admin from public.profiles where id = auth.uid()), false)
$$;
create or replace function public.can_post() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and not banned)
$$;

-- spam limits: 5 threads/hour, 30 comments/hour per person
create or replace function public.rate_limit() returns trigger language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if tg_table_name = 'threads' then
    select count(*) into n from public.threads where author = new.author and created_at > now() - interval '1 hour';
    if n >= 5 then raise exception 'Slow down: 5 posts per hour'; end if;
  else
    select count(*) into n from public.comments where author = new.author and created_at > now() - interval '1 hour';
    if n >= 30 then raise exception 'Slow down: 30 comments per hour'; end if;
  end if;
  return new;
end $$;
drop trigger if exists threads_rate on public.threads;
create trigger threads_rate before insert on public.threads for each row execute function public.rate_limit();
drop trigger if exists comments_rate on public.comments;
create trigger comments_rate before insert on public.comments for each row execute function public.rate_limit();

-- auto-hide anything 3 different people report (an admin can un-hide it)
create or replace function public.auto_hide() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (select count(*) from public.reports where target_type = new.target_type and target_id = new.target_id) >= 3 then
    if new.target_type = 'thread' then update public.threads set hidden = true where id = new.target_id;
    else update public.comments set hidden = true where id = new.target_id; end if;
  end if;
  return new;
end $$;
drop trigger if exists reports_hide on public.reports;
create trigger reports_hide after insert on public.reports for each row execute function public.auto_hide();

-- poll votes must point at an option of the same thread
create or replace function public.vote_check() returns trigger language plpgsql as $$
begin
  if not exists (select 1 from public.poll_options where id = new.option_id and thread_id = new.thread_id) then
    raise exception 'Option does not belong to this poll';
  end if;
  return new;
end $$;
drop trigger if exists poll_vote_check on public.poll_votes;
create trigger poll_vote_check before insert or update on public.poll_votes for each row execute function public.vote_check();

-- ---------------------------------------------------------------- feed view
create or replace view public.thread_feed with (security_invoker = true) as
select t.id, t.kind, t.title, t.body, t.payload, t.created_at, t.author, p.handle,
  coalesce((select sum(value) from public.thread_votes v where v.thread_id = t.id), 0) as score,
  (select count(*) from public.comments c where c.thread_id = t.id and not c.hidden) as comment_count,
  (select count(*) from public.poll_votes pv where pv.thread_id = t.id) as poll_count
from public.threads t join public.profiles p on p.id = t.author
where not t.hidden;

-- ---------------------------------------------------------------- row level security
alter table public.profiles enable row level security;
alter table public.threads enable row level security;
alter table public.comments enable row level security;
alter table public.poll_options enable row level security;
alter table public.poll_votes enable row level security;
alter table public.thread_votes enable row level security;
alter table public.reports enable row level security;

drop policy if exists "profiles readable" on public.profiles;
create policy "profiles readable" on public.profiles for select using (true);
drop policy if exists "create own profile" on public.profiles;
create policy "create own profile" on public.profiles for insert with check (id = auth.uid() and is_admin = false and banned = false);
drop policy if exists "admins edit profiles" on public.profiles;
create policy "admins edit profiles" on public.profiles for update using (public.is_admin());

drop policy if exists "threads readable" on public.threads;
create policy "threads readable" on public.threads for select using (not hidden or author = auth.uid() or public.is_admin());
drop policy if exists "post threads" on public.threads;
create policy "post threads" on public.threads for insert with check (author = auth.uid() and public.can_post() and hidden = false);
drop policy if exists "delete own or admin threads" on public.threads;
create policy "delete own or admin threads" on public.threads for delete using (author = auth.uid() or public.is_admin());
drop policy if exists "admin moderates threads" on public.threads;
create policy "admin moderates threads" on public.threads for update using (public.is_admin());

drop policy if exists "comments readable" on public.comments;
create policy "comments readable" on public.comments for select using (not hidden or author = auth.uid() or public.is_admin());
drop policy if exists "post comments" on public.comments;
create policy "post comments" on public.comments for insert with check (author = auth.uid() and public.can_post() and hidden = false);
drop policy if exists "delete own or admin comments" on public.comments;
create policy "delete own or admin comments" on public.comments for delete using (author = auth.uid() or public.is_admin());
drop policy if exists "admin moderates comments" on public.comments;
create policy "admin moderates comments" on public.comments for update using (public.is_admin());

drop policy if exists "options readable" on public.poll_options;
create policy "options readable" on public.poll_options for select using (true);
drop policy if exists "thread author adds options" on public.poll_options;
create policy "thread author adds options" on public.poll_options for insert
  with check (exists (select 1 from public.threads t where t.id = thread_id and t.author = auth.uid()));

drop policy if exists "poll votes readable" on public.poll_votes;
create policy "poll votes readable" on public.poll_votes for select using (true);
drop policy if exists "vote once" on public.poll_votes;
create policy "vote once" on public.poll_votes for insert with check (voter = auth.uid() and public.can_post());
drop policy if exists "change own vote" on public.poll_votes;
create policy "change own vote" on public.poll_votes for update using (voter = auth.uid());

drop policy if exists "thread votes readable" on public.thread_votes;
create policy "thread votes readable" on public.thread_votes for select using (true);
drop policy if exists "upvote" on public.thread_votes;
create policy "upvote" on public.thread_votes for insert with check (voter = auth.uid() and public.can_post());
drop policy if exists "change upvote" on public.thread_votes;
create policy "change upvote" on public.thread_votes for update using (voter = auth.uid());
drop policy if exists "remove upvote" on public.thread_votes;
create policy "remove upvote" on public.thread_votes for delete using (voter = auth.uid());

drop policy if exists "report" on public.reports;
create policy "report" on public.reports for insert with check (reporter = auth.uid());
drop policy if exists "admins read reports" on public.reports;
create policy "admins read reports" on public.reports for select using (public.is_admin());
drop policy if exists "admins clear reports" on public.reports;
create policy "admins clear reports" on public.reports for delete using (public.is_admin());

grant select on public.thread_feed to anon, authenticated;
