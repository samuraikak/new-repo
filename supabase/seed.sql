-- Stock Navigators demo users
-- Run this AFTER schema.sql in the Supabase SQL editor.
-- This provisions the demo accounts shown on the login page so they can actually sign in.

create extension if not exists pgcrypto;

-- Helper: create an auth user + matching public profile
create or replace function public.create_demo_user(
  user_email text,
  user_password text,
  full_name_value text,
  plan_name text
) returns void
language plpgsql security definer
as $$
declare
  new_user_id uuid;
begin
  -- Create the auth user (bypasses auth hooks / email confirmation)
  select y.id into new_user_id
  from jsonb_to_record(
    auth.admin_create_user(
      jsonb_build_object(
        'email', user_email,
        'password', user_password,
        'email_confirm', true,
        'user_metadata', jsonb_build_object('full_name', full_name_value)
      )
    )
  ) as y(id uuid);

  -- Ensure profile exists
  insert into public.profiles (id, email, full_name, plan, balance, profit)
  values (new_user_id, user_email, full_name_value, plan_name, 25000, 1842.50)
  on conflict (id) do nothing;
end;
$$;

select public.create_demo_user('demo@stocknavigators.app', 'demo123', 'Demo Trader', 'Starter');
select public.create_demo_user('alex@example.com', 'alex123', 'Alex Chen', 'Growth');
select public.create_demo_user('maya@example.com', 'maya123', 'Maya Patel', 'Professional');
select public.create_demo_user('jordan@example.com', 'jordan123', 'Jordan Lee', 'Elite');
select public.create_demo_user('sam@example.com', 'sam123', 'Sam Rivera', 'Platinum');

drop function public.create_demo_user;

-- ======================================================
-- Admin: replace YOUR_USER_EMAIL to make yourself admin
-- ======================================================
-- update public.profiles
-- set plan = 'PLATFORM_ADMIN'
-- where email = 'YOUR_USER_EMAIL';