-- Run this entire script once in Supabase -> SQL Editor

-- 1. Global room settings (only 1 row with id = 1)
create table if not exists room_settings (
  id int primary key default 1 check (id = 1),
  is_site_open boolean not null default true,
  post_duration_seconds int not null default 60, -- 10, 60, 300, or 0 (never)
  updated_at timestamptz default now()
);

insert into room_settings (id, is_site_open, post_duration_seconds)
values (1, true, 60)
on conflict (id) do nothing;

-- 2. Friends / user profiles
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  full_name text,
  avatar_url text,
  is_banned boolean not null default false,
  joined_at timestamptz default now()
);

-- 3. Crazy photos & text posts
create table if not exists posts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  author_name text not null,
  author_email text not null,
  author_avatar text,
  caption text,
  image_url text,
  created_at timestamptz default now(),
  expires_at timestamptz -- NULL means "Never disappear"
);

-- 4. Enable Realtime updates on all three tables
alter publication supabase_realtime add table room_settings;
alter publication supabase_realtime add table posts;
alter publication supabase_realtime add table profiles;

-- 5. Row Level Security (RLS)
alter table room_settings enable row level security;
alter table profiles enable row level security;
alter table posts enable row level security;

-- Everyone can read room settings (only Admin API with service role can update)
create policy "Anyone can read room settings"
on room_settings for select using (true);

-- Users can view profiles & insert their own profile (cannot modify is_banned)
create policy "Authenticated can read profiles"
on profiles for select to authenticated using (true);

create policy "Users can create own profile"
on profiles for insert to authenticated
with check (auth.uid() = id and is_banned = false);

-- Non-banned users can read & create posts only while the site is open
create policy "Active users can read posts"
on posts for select to authenticated
using (
  exists (select 1 from room_settings where id = 1 and is_site_open = true)
  and exists (select 1 from profiles where id = auth.uid() and is_banned = false)
);

create policy "Active users can insert posts"
on posts for insert to authenticated
with check (
  auth.uid() = user_id
  and exists (select 1 from room_settings where id = 1 and is_site_open = true)
  and exists (select 1 from profiles where id = auth.uid() and is_banned = false)
);

-- 6. Storage bucket for photos
insert into storage.buckets (id, name, public)
values ('post-images', 'post-images', true)
on conflict (id) do nothing;

create policy "Public read post images"
on storage.objects for select using (bucket_id = 'post-images');

create policy "Authenticated users upload post images"
on storage.objects for insert to authenticated
with check (bucket_id = 'post-images');
