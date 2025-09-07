-- 1) Extensions
create extension if not exists "uuid-ossp";

-- 2) Ensure subscribers table matches requested shape
-- Create if not exists (won't override existing)
create table if not exists public.subscribers (
  email text primary key,
  plan text not null default 'free',
  status text not null default 'active',
  customer_id text,
  expires_at timestamptz,
  created_at timestamptz not null default now()
);

-- Alter existing columns to align with requested schema
alter table public.subscribers
  alter column plan set default 'free';

-- Add missing columns if needed
alter table public.subscribers
  add column if not exists status text not null default 'active',
  add column if not exists customer_id text;

-- Make expires_at nullable (in case it was NOT NULL)
alter table public.subscribers
  alter column expires_at drop not null;

-- Ensure primary key on email (conditionally)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM   pg_constraint
    WHERE  conrelid = 'public.subscribers'::regclass
    AND    contype = 'p'
  ) THEN
    ALTER TABLE public.subscribers ADD PRIMARY KEY (email);
  END IF;
END$$;

-- 3) Subscriptions table
create table if not exists public.subscriptions (
  id text primary key,
  customer_id text,
  email text not null,
  plan text not null,
  status text not null,
  renews_at timestamptz,
  created_at timestamptz not null default now()
);

-- 4) Posts table
create table if not exists public.posts (
  id uuid primary key default uuid_generate_v4(),
  title text not null,
  slug text not null unique,
  content text not null,
  status text not null check (status in ('draft','published')),
  visibility text not null check (visibility in ('free','premium')),
  created_at timestamptz not null default now(),
  published_at timestamptz
);

-- 5) Enable RLS
alter table public.subscribers enable row level security;
alter table public.subscriptions enable row level security;
alter table public.posts enable row level security;

-- 6) Policies
-- Subscribers: self select
drop policy if exists subscribers_self_select on public.subscribers;
create policy subscribers_self_select on public.subscribers
for select using (public.jwt_email() = email);

-- Subscribers: self insert/update (needed for client upsert)
drop policy if exists subscribers_self_insert on public.subscribers;
create policy subscribers_self_insert on public.subscribers
for insert with check (public.jwt_email() = email);

drop policy if exists subscribers_self_update on public.subscribers;
create policy subscribers_self_update on public.subscribers
for update using (public.jwt_email() = email);

-- Subscribers: admin all via DB setting
drop policy if exists subscribers_admin_all on public.subscribers;
create policy subscribers_admin_all on public.subscribers
for all using (
  public.jwt_email() = any(string_to_array(current_setting('app.admin_emails', true), ','))
);

-- Subscriptions: admin all
drop policy if exists subscriptions_admin_all on public.subscriptions;
create policy subscriptions_admin_all on public.subscriptions
for all using (
  public.jwt_email() = any(string_to_array(current_setting('app.admin_emails', true), ','))
);

-- Posts: free content is public
drop policy if exists posts_free_select on public.posts;
create policy posts_free_select on public.posts
for select using (visibility = 'free');

-- Posts: premium requires active subscription
-- Using jwt_email() helper for email lookup
-- and checking subscribers table
-- Visibility premium rows are allowed if user has active premium plan
-- (premium or premium_plus)
drop policy if exists posts_premium_select on public.posts;
create policy posts_premium_select on public.posts
for select using (
  visibility = 'premium'
  and exists (
    select 1 from public.subscribers s
    where s.email = public.jwt_email()
      and s.status = 'active'
      and s.plan in ('premium','premium_plus')
  )
);

-- 7) Configure admin emails in DB setting
alter database set app.admin_emails='no-ritual@ritualesdelalma.online';