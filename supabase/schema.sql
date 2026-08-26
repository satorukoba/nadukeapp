-- Naduke (名付け) App - Supabase Schema
-- Run this in Supabase SQL Editor

-- Profiles (extends auth.users)
create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null,
  couple_id uuid,
  preferred_gender text check (preferred_gender is null or preferred_gender in ('boy', 'girl', 'any')),
  preferred_stroke_count int,
  preferred_sound_count int,
  created_at timestamptz default now()
);

-- Couples (partner pairs)
create table if not exists couples (
  id uuid primary key default gen_random_uuid(),
  invite_code text unique not null,
  user1_id uuid not null references profiles(id) on delete cascade,
  user2_id uuid references profiles(id) on delete set null,
  created_at timestamptz default now()
);

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'profiles_couple_id_fkey'
  ) then
    alter table profiles
      add constraint profiles_couple_id_fkey
      foreign key (couple_id) references couples(id) on delete set null;
  end if;
end $$;

-- Baby names
create table if not exists names (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  reading text not null,
  gender text not null check (gender in ('boy', 'girl', 'unisex')),
  stroke_count int not null,
  sound_count int not null
);

create index if not exists names_stroke_count_idx on names (stroke_count);
create index if not exists names_sound_count_idx on names (sound_count);

-- Swipes (belong to a user, independent of pairing so solo play is possible)
create table if not exists swipes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  name_id uuid not null references names(id) on delete cascade,
  liked boolean not null,
  created_at timestamptz default now(),
  unique (user_id, name_id)
);

-- Indexes
create index if not exists idx_swipes_user on swipes(user_id);
create index if not exists idx_profiles_couple on profiles(couple_id);

-- RLS
alter table profiles enable row level security;
alter table couples enable row level security;
alter table names enable row level security;
alter table swipes enable row level security;

-- Profiles policies
drop policy if exists "Users can view own profile" on profiles;
create policy "Users can view own profile"
  on profiles for select using (auth.uid() = id);

drop policy if exists "Users can view partner profile" on profiles;
create policy "Users can view partner profile"
  on profiles for select using (
    id in (
      select user1_id from couples where user2_id = auth.uid()
      union
      select user2_id from couples where user1_id = auth.uid()
    )
  );

drop policy if exists "Users can insert own profile" on profiles;
create policy "Users can insert own profile"
  on profiles for insert with check (auth.uid() = id);

drop policy if exists "Users can update own profile" on profiles;
create policy "Users can update own profile"
  on profiles for update using (auth.uid() = id);

-- Couples policies
drop policy if exists "Users can view own couple" on couples;
create policy "Users can view own couple"
  on couples for select using (
    user1_id = auth.uid() or user2_id = auth.uid()
  );

drop policy if exists "Users can create couple" on couples;
create policy "Users can create couple"
  on couples for insert with check (user1_id = auth.uid());

drop policy if exists "Users can update couple they belong to" on couples;
create policy "Users can update couple they belong to"
  on couples for update using (
    user1_id = auth.uid() or user2_id = auth.uid()
  );

-- Names policies (readable by all authenticated users)
drop policy if exists "Authenticated users can read names" on names;
create policy "Authenticated users can read names"
  on names for select to authenticated using (true);

-- Swipes policies
drop policy if exists "Users can view own swipes" on swipes;
create policy "Users can view own swipes"
  on swipes for select using (user_id = auth.uid());

drop policy if exists "Users can view partner swipes" on swipes;
create policy "Users can view partner swipes"
  on swipes for select using (
    user_id in (
      select user1_id from couples where user2_id = auth.uid()
      union
      select user2_id from couples where user1_id = auth.uid()
    )
  );

drop policy if exists "Users can insert own swipes" on swipes;
create policy "Users can insert own swipes"
  on swipes for insert with check (user_id = auth.uid());

drop policy if exists "Users can update own swipes" on swipes;
create policy "Users can update own swipes"
  on swipes for update using (user_id = auth.uid());

drop policy if exists "Users can delete own swipes" on swipes;
create policy "Users can delete own swipes"
  on swipes for delete using (user_id = auth.uid());

-- Auto-create profile on signup
create or replace function handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1))
  );
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function handle_new_user();

-- Join a couple by invite code (runs as definer so it can look up an
-- invite the joiner does not yet belong to, safely and atomically)
create or replace function join_couple_by_code(code text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  target couples;
begin
  select * into target from public.couples where invite_code = upper(trim(code));

  if target.id is null then
    raise exception 'INVITE_NOT_FOUND';
  end if;
  if target.user1_id = auth.uid() then
    raise exception 'OWN_CODE';
  end if;
  if target.user2_id is not null then
    raise exception 'COUPLE_FULL';
  end if;

  update public.couples set user2_id = auth.uid() where id = target.id;
  update public.profiles set couple_id = target.id where id = auth.uid();

  return target.id;
end;
$$;

-- Seed names (run once)
insert into names (name, reading, gender, stroke_count, sound_count) values
  ('陽向', 'ひなた', 'boy', 18, 3),
  ('結衣', 'ゆい', 'girl', 18, 2),
  ('蒼', 'あおい', 'unisex', 16, 3),
  ('凛', 'りん', 'unisex', 15, 2),
  ('悠真', 'ゆうま', 'boy', 21, 3),
  ('咲良', 'さくら', 'girl', 17, 3),
  ('蓮', 'れん', 'boy', 13, 2),
  ('陽菜', 'ひな', 'girl', 23, 2),
  ('颯太', 'そうた', 'boy', 18, 3),
  ('美月', 'みつき', 'girl', 13, 3),
  ('大和', 'やまと', 'boy', 11, 3),
  ('心春', 'こはる', 'girl', 13, 3),
  ('樹', 'いつき', 'boy', 16, 3),
  ('紬', 'つむぎ', 'girl', 11, 3),
  ('奏太', 'かなた', 'boy', 13, 3),
  ('莉子', 'りこ', 'girl', 13, 2),
  ('航', 'わたる', 'boy', 10, 3),
  ('楓', 'かえで', 'unisex', 13, 3),
  ('陸', 'りく', 'boy', 11, 2),
  ('琴音', 'ことね', 'girl', 21, 3),
  ('湊', 'みなと', 'boy', 11, 3),
  ('芽依', 'めい', 'girl', 16, 2),
  ('悠人', 'ゆうと', 'boy', 13, 3),
  ('彩花', 'あやか', 'girl', 18, 3),
  ('健太', 'けんた', 'boy', 15, 3),
  ('詩織', 'しおり', 'girl', 30, 3),
  ('大翔', 'ひろと', 'boy', 15, 3),
  ('愛莉', 'あいり', 'girl', 23, 3),
  ('颯', 'はやて', 'boy', 14, 3),
  ('花音', 'かのん', 'girl', 16, 3)
on conflict do nothing;
