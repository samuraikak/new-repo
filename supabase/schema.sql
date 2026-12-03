-- Stock Navigators platform schema
-- Run this in the Supabase SQL editor

create table if not exists public.profiles (
  id uuid references auth.users on delete cascade primary key,
  email text not null,
  full_name text,
  plan text,
  balance numeric default 0,
  profit numeric default 0,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.profiles enable row level security;

create policy "users can view own profile"
  on public.profiles for select
  using (auth.uid() = id);

create policy "users can update own profile"
  on public.profiles for update
  using (auth.uid() = id);

create policy "users can insert own profile"
  on public.profiles for insert
  with check (auth.uid() = id);

-- Optional: allow admins to view/update all profiles
create policy "admins can view all profiles"
  on public.profiles for select
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.plan = 'PLATFORM_ADMIN'
    )
  );

-- ======================================================
-- Investments table
-- ======================================================
create table if not exists public.investments (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users on delete cascade not null,
  plan_id text not null,
  amount numeric not null,
  status text not null default 'pending',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

alter table public.investments enable row level security;

create policy "users can view own investments"
  on public.investments for select
  using (auth.uid() = user_id);

create policy "users can insert own investments"
  on public.investments for insert
  with check (auth.uid() = user_id);

-- ======================================================
-- Admin grants (run once, replacing YOUR_USER_EMAIL)
-- ======================================================
update public.profiles
set plan = 'PLATFORM_ADMIN'
where email = 'YOUR_USER_EMAIL';

-- ======================================================
-- Live chat messages (visitor <-> admin support)
--   visitor_id   = stable id generated in the visitor's browser
--   sender       = 'client' | 'admin'
-- ======================================================
create table if not exists public.chat_messages (
  id uuid default gen_random_uuid() primary key,
  visitor_id text not null,
  visitor_name text,
  visitor_email text,
  sender text not null check (sender in ('client', 'admin')),
  message text not null,
  is_read boolean default false,
  created_at timestamptz default now()
);

create index if not exists chat_messages_visitor_idx
  on public.chat_messages (visitor_id, created_at);

alter table public.chat_messages enable row level security;

-- Anyone (including anon visitors) can insert a client message.
create policy "chat insert messages"
  on public.chat_messages for insert
  with check (true);

-- Anyone can read messages (support threads are visible app-wide so the
-- admin inbox can list every visitor conversation). The visitor is further
-- filtered in the UI by visitor_id.
create policy "chat select messages"
  on public.chat_messages for select
  using (true);

-- Admin can mark messages read and update their own replies.
create policy "chat update messages"
  on public.chat_messages for update
  using (true)
  with check (true);

-- Allow realtime so the widget can live-update (widget also polls as fallback).
do $$
begin
  begin
    alter publication supabase_realtime add table public.chat_messages;
  exception when duplicate_object then null;
  end;
end $$;