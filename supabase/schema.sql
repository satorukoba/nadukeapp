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
  -- 1 / 2 = exact, 3 = 3文字以上
  preferred_kanji_count int check (
    preferred_kanji_count is null or preferred_kanji_count in (1, 2, 3)
  ),
  preferred_included_kanji text,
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
  sound_count int not null,
  kanji_count smallint not null check (kanji_count >= 1)
);

create index if not exists names_stroke_count_idx on names (stroke_count);
create index if not exists names_sound_count_idx on names (sound_count);
create index if not exists names_kanji_count_idx on names (kanji_count);

-- 人気名前ランキング（男女別・年版・ソース別）
create table if not exists name_rankings (
  id uuid primary key default gen_random_uuid(),
  name_id uuid not null references names(id) on delete cascade,
  gender text not null check (gender in ('boy', 'girl')),
  rank smallint not null check (rank between 1 and 100),
  source text not null default 'manual',
  year int not null default (extract(year from current_date))::int,
  created_at timestamptz default now(),
  unique (name_id, gender, source, year),
  unique (gender, rank, source, year)
);

create index if not exists name_rankings_lookup_idx
  on name_rankings (gender, source, year, rank);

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

-- Name rankings policies (readable by all authenticated users)
alter table name_rankings enable row level security;

drop policy if exists "Authenticated users can read name rankings" on name_rankings;
create policy "Authenticated users can read name rankings"
  on name_rankings for select to authenticated using (true);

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

-- Seed names (200) + rankings (boy/girl top 100, manual/2026)
insert into names (name, reading, gender, stroke_count, sound_count, kanji_count)
select v.name, v.reading, v.gender, v.stroke_count, v.sound_count, v.kanji_count
from (values
  ('陽向', 'ひなた', 'boy', 18, 3, 2),
  ('結衣', 'ゆい', 'girl', 18, 2, 2),
  ('蒼', 'あおい', 'unisex', 16, 3, 1),
  ('凛', 'りん', 'unisex', 15, 2, 1),
  ('悠真', 'ゆうま', 'boy', 21, 3, 2),
  ('咲良', 'さくら', 'girl', 17, 3, 2),
  ('蓮', 'れん', 'boy', 13, 2, 1),
  ('陽菜', 'ひな', 'girl', 23, 2, 2),
  ('颯太', 'そうた', 'boy', 18, 3, 2),
  ('美月', 'みつき', 'girl', 13, 3, 2),
  ('大和', 'やまと', 'boy', 11, 3, 2),
  ('心春', 'こはる', 'girl', 13, 3, 2),
  ('樹', 'いつき', 'boy', 16, 3, 1),
  ('紬', 'つむぎ', 'girl', 11, 3, 1),
  ('奏太', 'かなた', 'boy', 13, 3, 2),
  ('莉子', 'りこ', 'girl', 13, 2, 2),
  ('航', 'わたる', 'boy', 10, 3, 1),
  ('楓', 'かえで', 'unisex', 13, 3, 1),
  ('陸', 'りく', 'boy', 11, 2, 1),
  ('琴音', 'ことね', 'girl', 21, 3, 2),
  ('湊', 'みなと', 'boy', 11, 3, 1),
  ('芽依', 'めい', 'girl', 16, 2, 2),
  ('悠人', 'ゆうと', 'boy', 13, 3, 2),
  ('彩花', 'あやか', 'girl', 18, 3, 2),
  ('健太', 'けんた', 'boy', 15, 3, 2),
  ('詩織', 'しおり', 'girl', 30, 3, 2),
  ('大翔', 'ひろと', 'boy', 15, 3, 2),
  ('愛莉', 'あいり', 'girl', 23, 3, 2),
  ('颯', 'はやて', 'boy', 14, 3, 1),
  ('花音', 'かのん', 'girl', 16, 3, 2),
  ('陽斗', 'はると', 'boy', 13, 3, 2),
  ('朝陽', 'あさひ', 'boy', 21, 3, 2),
  ('新', 'あらた', 'boy', 13, 3, 1),
  ('海翔', 'かいと', 'boy', 19, 3, 2),
  ('結人', 'ゆいと', 'boy', 19, 3, 2),
  ('湊斗', 'みなと', 'boy', 15, 3, 2),
  ('律', 'りつ', 'boy', 9, 2, 1),
  ('碧', 'あお', 'boy', 14, 2, 1),
  ('晴', 'はる', 'boy', 12, 2, 1),
  ('翼', 'つばさ', 'boy', 17, 3, 1),
  ('翔太', 'しょうた', 'boy', 16, 3, 2),
  ('拓海', 'たくみ', 'boy', 18, 3, 2),
  ('海斗', 'かいと', 'boy', 14, 3, 2),
  ('陽太', 'ようた', 'boy', 16, 3, 2),
  ('颯真', 'そうま', 'boy', 20, 3, 2),
  ('琉生', 'りゅうせい', 'boy', 17, 4, 2),
  ('晃', 'あきら', 'boy', 10, 3, 1),
  ('空', 'そら', 'boy', 8, 2, 1),
  ('蒼大', 'そうだい', 'boy', 19, 4, 2),
  ('陽大', 'ようだい', 'boy', 16, 4, 2),
  ('優真', 'ゆうま', 'boy', 19, 3, 2),
  ('一颯', 'いっさ', 'boy', 15, 3, 2),
  ('煌', 'こう', 'boy', 13, 2, 1),
  ('仁', 'じん', 'boy', 4, 2, 1),
  ('誠', 'まこと', 'boy', 13, 3, 1),
  ('智也', 'ともや', 'boy', 16, 3, 2),
  ('翔', 'かける', 'boy', 12, 3, 1),
  ('優', 'すぐる', 'boy', 17, 3, 1),
  ('勇人', 'はやと', 'boy', 11, 3, 2),
  ('涼太', 'りょうた', 'boy', 18, 3, 2),
  ('直樹', 'なおき', 'boy', 16, 3, 2),
  ('和也', 'かずや', 'boy', 13, 3, 2),
  ('翔也', 'しょうや', 'boy', 15, 3, 2),
  ('大輝', 'だいき', 'boy', 19, 3, 2),
  ('龍生', 'りゅうせい', 'boy', 24, 4, 2),
  ('駿', 'しゅん', 'boy', 17, 2, 1),
  ('匠', 'たくみ', 'boy', 6, 3, 1),
  ('岳', 'がく', 'boy', 8, 2, 1),
  ('凱', 'がい', 'boy', 12, 2, 1),
  ('昊', 'こう', 'boy', 8, 2, 1),
  ('蒼介', 'そうすけ', 'boy', 19, 4, 2),
  ('陽介', 'ようすけ', 'boy', 16, 4, 2),
  ('悠希', 'ゆうき', 'boy', 19, 3, 2),
  ('奏真', 'かなま', 'boy', 16, 3, 2),
  ('伊織', 'いおり', 'boy', 24, 3, 2),
  ('想', 'そう', 'boy', 13, 2, 1),
  ('暖', 'だん', 'boy', 13, 2, 1),
  ('春輝', 'はるき', 'boy', 22, 3, 2),
  ('夏向', 'なつき', 'boy', 17, 3, 2),
  ('秋人', 'あきと', 'boy', 13, 3, 2),
  ('冬馬', 'とうま', 'boy', 14, 3, 2),
  ('太陽', 'たいよう', 'boy', 15, 4, 2),
  ('星希', 'せいき', 'boy', 16, 3, 2),
  ('天馬', 'てんま', 'boy', 13, 3, 2),
  ('天空', 'てんくう', 'boy', 14, 4, 2),
  ('風汰', 'ふうた', 'boy', 13, 3, 2),
  ('烈', 'れつ', 'boy', 10, 2, 1),
  ('剛', 'つよし', 'boy', 10, 3, 1),
  ('剛太', 'ごうた', 'boy', 14, 3, 2),
  ('武蔵', 'むさし', 'boy', 18, 3, 2),
  ('斗真', 'とうま', 'boy', 14, 3, 2),
  ('輝', 'ひかる', 'boy', 15, 3, 1),
  ('光', 'ひかり', 'boy', 6, 3, 1),
  ('光希', 'みつき', 'boy', 15, 3, 2),
  ('亮', 'りょう', 'boy', 9, 2, 1),
  ('亮太', 'りょうた', 'boy', 13, 3, 2),
  ('涼', 'りょう', 'boy', 11, 2, 1),
  ('涼真', 'りょうま', 'boy', 18, 3, 2),
  ('清', 'きよし', 'boy', 11, 3, 1),
  ('直人', 'なおと', 'boy', 12, 3, 2),
  ('直輝', 'なおき', 'boy', 19, 3, 2),
  ('和真', 'かずま', 'boy', 15, 3, 2),
  ('和希', 'かずき', 'boy', 17, 3, 2),
  ('康太', 'こうた', 'boy', 15, 3, 2),
  ('康平', 'こうへい', 'boy', 15, 4, 2),
  ('慶太', 'けいた', 'boy', 19, 3, 2),
  ('慶', 'けい', 'boy', 15, 2, 1),
  ('哲也', 'てつや', 'boy', 15, 3, 2),
  ('学', 'まなぶ', 'boy', 8, 3, 1),
  ('学人', 'がくと', 'boy', 10, 3, 2),
  ('正人', 'まさと', 'boy', 9, 3, 2),
  ('正輝', 'まさき', 'boy', 16, 3, 2),
  ('正真', 'しょうま', 'boy', 14, 3, 2),
  ('哲平', 'てっぺい', 'boy', 15, 4, 2),
  ('翔真', 'しょうま', 'boy', 19, 3, 2),
  ('陽真', 'ようま', 'boy', 18, 3, 2),
  ('葵', 'あおい', 'girl', 12, 3, 1),
  ('陽葵', 'ひまり', 'girl', 24, 3, 2),
  ('結菜', 'ゆな', 'girl', 21, 2, 2),
  ('莉愛', 'りあ', 'girl', 23, 2, 2),
  ('心', 'こころ', 'girl', 4, 3, 1),
  ('美咲', 'みさき', 'girl', 14, 3, 2),
  ('優奈', 'ゆうな', 'girl', 19, 3, 2),
  ('澪', 'みお', 'girl', 14, 2, 1),
  ('玲奈', 'れな', 'girl', 17, 2, 2),
  ('紗季', 'さき', 'girl', 17, 2, 2),
  ('菜々', 'なな', 'girl', 17, 2, 2),
  ('結愛', 'ゆあ', 'girl', 22, 2, 2),
  ('結月', 'ゆづき', 'girl', 24, 3, 2),
  ('真央', 'まお', 'girl', 10, 2, 2),
  ('真琴', 'まこと', 'girl', 17, 3, 2),
  ('彩乃', 'あやの', 'girl', 13, 3, 2),
  ('彩葉', 'いろは', 'girl', 21, 3, 2),
  ('桃', 'もも', 'girl', 10, 2, 1),
  ('桃香', 'ももか', 'girl', 19, 3, 2),
  ('百花', 'ももか', 'girl', 18, 3, 2),
  ('桜', 'さくら', 'girl', 10, 3, 1),
  ('桜花', 'おうか', 'girl', 17, 3, 2),
  ('杏', 'あん', 'girl', 7, 2, 1),
  ('杏奈', 'あんな', 'girl', 15, 3, 2),
  ('鈴', 'すず', 'girl', 13, 2, 1),
  ('鈴音', 'すずね', 'girl', 22, 3, 2),
  ('鈴花', 'すずか', 'girl', 20, 3, 2),
  ('音', 'おと', 'girl', 9, 2, 1),
  ('音葉', 'おとは', 'girl', 21, 3, 2),
  ('音羽', 'おとわ', 'girl', 15, 3, 2),
  ('和花', 'わか', 'girl', 15, 2, 2),
  ('和奏', 'わかな', 'girl', 17, 3, 2),
  ('恵', 'めぐみ', 'girl', 10, 3, 1),
  ('恵美', 'えみ', 'girl', 19, 2, 2),
  ('恵梨', 'えり', 'girl', 21, 2, 2),
  ('香', 'かおり', 'girl', 9, 3, 1),
  ('香織', 'かおり', 'girl', 27, 3, 2),
  ('香菜', 'かな', 'girl', 16, 2, 2),
  ('香音', 'かのん', 'girl', 18, 3, 2),
  ('希', 'のぞみ', 'girl', 7, 3, 1),
  ('希美', 'のぞみ', 'girl', 16, 3, 2),
  ('希空', 'のあ', 'girl', 15, 2, 2),
  ('愛', 'あい', 'girl', 13, 2, 1),
  ('愛美', 'まなみ', 'girl', 22, 3, 2),
  ('愛花', 'あいか', 'girl', 20, 3, 2),
  ('愛奈', 'あいな', 'girl', 21, 3, 2),
  ('優花', 'ゆうか', 'girl', 24, 3, 2),
  ('優衣', 'ゆい', 'girl', 23, 2, 2),
  ('優月', 'ゆづき', 'girl', 24, 3, 2),
  ('月', 'つき', 'girl', 4, 2, 1),
  ('月乃', 'つきの', 'girl', 6, 3, 2),
  ('月華', 'げっか', 'girl', 18, 3, 2),
  ('星', 'せい', 'girl', 9, 2, 1),
  ('星奈', 'せいな', 'girl', 16, 3, 2),
  ('星花', 'せいか', 'girl', 16, 3, 2),
  ('星愛', 'せいあ', 'girl', 22, 3, 2),
  ('空音', 'そらね', 'girl', 17, 3, 2),
  ('空花', 'そらか', 'girl', 15, 3, 2),
  ('羽衣', 'はごろも', 'girl', 12, 4, 2),
  ('羽音', 'はね', 'girl', 15, 2, 2),
  ('葉月', 'はづき', 'girl', 16, 3, 2),
  ('葉音', 'はおと', 'girl', 21, 3, 2),
  ('凪', 'なぎ', 'girl', 6, 2, 1),
  ('凪咲', 'なぎさ', 'girl', 12, 3, 2),
  ('凪音', 'なぎね', 'girl', 15, 3, 2),
  ('風花', 'ふうか', 'girl', 17, 3, 2),
  ('風音', 'かざね', 'girl', 18, 3, 2),
  ('春', 'はる', 'girl', 9, 2, 1),
  ('春花', 'はるか', 'girl', 16, 3, 2),
  ('春音', 'はるね', 'girl', 18, 3, 2),
  ('夏', 'なつ', 'girl', 10, 2, 1),
  ('夏帆', 'かほ', 'girl', 16, 2, 2),
  ('夏花', 'なつか', 'girl', 17, 3, 2),
  ('秋', 'あき', 'girl', 9, 2, 1),
  ('秋奈', 'あきな', 'girl', 16, 3, 2),
  ('雪', 'ゆき', 'girl', 11, 2, 1),
  ('雪乃', 'ゆきの', 'girl', 13, 3, 2),
  ('雪花', 'ゆきか', 'girl', 18, 3, 2),
  ('美羽', 'みう', 'girl', 15, 2, 2),
  ('美桜', 'みおう', 'girl', 19, 3, 2),
  ('莉緒', 'りお', 'girl', 20, 2, 2),
  ('莉央', 'りお', 'girl', 16, 2, 2),
  ('心結', 'みゆ', 'girl', 16, 2, 2),
  ('心美', 'ここみ', 'girl', 13, 3, 2)
) as v(name, reading, gender, stroke_count, sound_count, kanji_count)
where not exists (
  select 1 from names n
  where n.name = v.name and n.reading = v.reading
);

delete from name_rankings where source = 'manual' and year = 2026;

insert into name_rankings (name_id, gender, rank, source, year)
select n.id, v.gender, v.rank, v.source, v.year
from (values
  ('陽向', 'ひなた', 'boy', 1, 'manual', 2026),
  ('悠真', 'ゆうま', 'boy', 2, 'manual', 2026),
  ('蓮', 'れん', 'boy', 3, 'manual', 2026),
  ('颯太', 'そうた', 'boy', 4, 'manual', 2026),
  ('大和', 'やまと', 'boy', 5, 'manual', 2026),
  ('樹', 'いつき', 'boy', 6, 'manual', 2026),
  ('奏太', 'かなた', 'boy', 7, 'manual', 2026),
  ('航', 'わたる', 'boy', 8, 'manual', 2026),
  ('陸', 'りく', 'boy', 9, 'manual', 2026),
  ('湊', 'みなと', 'boy', 10, 'manual', 2026),
  ('悠人', 'ゆうと', 'boy', 11, 'manual', 2026),
  ('健太', 'けんた', 'boy', 12, 'manual', 2026),
  ('大翔', 'ひろと', 'boy', 13, 'manual', 2026),
  ('颯', 'はやて', 'boy', 14, 'manual', 2026),
  ('陽斗', 'はると', 'boy', 15, 'manual', 2026),
  ('朝陽', 'あさひ', 'boy', 16, 'manual', 2026),
  ('新', 'あらた', 'boy', 17, 'manual', 2026),
  ('海翔', 'かいと', 'boy', 18, 'manual', 2026),
  ('結人', 'ゆいと', 'boy', 19, 'manual', 2026),
  ('湊斗', 'みなと', 'boy', 20, 'manual', 2026),
  ('律', 'りつ', 'boy', 21, 'manual', 2026),
  ('碧', 'あお', 'boy', 22, 'manual', 2026),
  ('晴', 'はる', 'boy', 23, 'manual', 2026),
  ('翼', 'つばさ', 'boy', 24, 'manual', 2026),
  ('翔太', 'しょうた', 'boy', 25, 'manual', 2026),
  ('拓海', 'たくみ', 'boy', 26, 'manual', 2026),
  ('海斗', 'かいと', 'boy', 27, 'manual', 2026),
  ('陽太', 'ようた', 'boy', 28, 'manual', 2026),
  ('颯真', 'そうま', 'boy', 29, 'manual', 2026),
  ('琉生', 'りゅうせい', 'boy', 30, 'manual', 2026),
  ('晃', 'あきら', 'boy', 31, 'manual', 2026),
  ('空', 'そら', 'boy', 32, 'manual', 2026),
  ('蒼大', 'そうだい', 'boy', 33, 'manual', 2026),
  ('陽大', 'ようだい', 'boy', 34, 'manual', 2026),
  ('優真', 'ゆうま', 'boy', 35, 'manual', 2026),
  ('一颯', 'いっさ', 'boy', 36, 'manual', 2026),
  ('煌', 'こう', 'boy', 37, 'manual', 2026),
  ('仁', 'じん', 'boy', 38, 'manual', 2026),
  ('誠', 'まこと', 'boy', 39, 'manual', 2026),
  ('智也', 'ともや', 'boy', 40, 'manual', 2026),
  ('翔', 'かける', 'boy', 41, 'manual', 2026),
  ('優', 'すぐる', 'boy', 42, 'manual', 2026),
  ('勇人', 'はやと', 'boy', 43, 'manual', 2026),
  ('涼太', 'りょうた', 'boy', 44, 'manual', 2026),
  ('直樹', 'なおき', 'boy', 45, 'manual', 2026),
  ('和也', 'かずや', 'boy', 46, 'manual', 2026),
  ('翔也', 'しょうや', 'boy', 47, 'manual', 2026),
  ('大輝', 'だいき', 'boy', 48, 'manual', 2026),
  ('龍生', 'りゅうせい', 'boy', 49, 'manual', 2026),
  ('駿', 'しゅん', 'boy', 50, 'manual', 2026),
  ('匠', 'たくみ', 'boy', 51, 'manual', 2026),
  ('岳', 'がく', 'boy', 52, 'manual', 2026),
  ('凱', 'がい', 'boy', 53, 'manual', 2026),
  ('昊', 'こう', 'boy', 54, 'manual', 2026),
  ('蒼介', 'そうすけ', 'boy', 55, 'manual', 2026),
  ('陽介', 'ようすけ', 'boy', 56, 'manual', 2026),
  ('悠希', 'ゆうき', 'boy', 57, 'manual', 2026),
  ('奏真', 'かなま', 'boy', 58, 'manual', 2026),
  ('伊織', 'いおり', 'boy', 59, 'manual', 2026),
  ('想', 'そう', 'boy', 60, 'manual', 2026),
  ('暖', 'だん', 'boy', 61, 'manual', 2026),
  ('春輝', 'はるき', 'boy', 62, 'manual', 2026),
  ('夏向', 'なつき', 'boy', 63, 'manual', 2026),
  ('秋人', 'あきと', 'boy', 64, 'manual', 2026),
  ('冬馬', 'とうま', 'boy', 65, 'manual', 2026),
  ('太陽', 'たいよう', 'boy', 66, 'manual', 2026),
  ('星希', 'せいき', 'boy', 67, 'manual', 2026),
  ('天馬', 'てんま', 'boy', 68, 'manual', 2026),
  ('天空', 'てんくう', 'boy', 69, 'manual', 2026),
  ('風汰', 'ふうた', 'boy', 70, 'manual', 2026),
  ('烈', 'れつ', 'boy', 71, 'manual', 2026),
  ('剛', 'つよし', 'boy', 72, 'manual', 2026),
  ('剛太', 'ごうた', 'boy', 73, 'manual', 2026),
  ('武蔵', 'むさし', 'boy', 74, 'manual', 2026),
  ('斗真', 'とうま', 'boy', 75, 'manual', 2026),
  ('輝', 'ひかる', 'boy', 76, 'manual', 2026),
  ('光', 'ひかり', 'boy', 77, 'manual', 2026),
  ('光希', 'みつき', 'boy', 78, 'manual', 2026),
  ('亮', 'りょう', 'boy', 79, 'manual', 2026),
  ('亮太', 'りょうた', 'boy', 80, 'manual', 2026),
  ('涼', 'りょう', 'boy', 81, 'manual', 2026),
  ('涼真', 'りょうま', 'boy', 82, 'manual', 2026),
  ('清', 'きよし', 'boy', 83, 'manual', 2026),
  ('直人', 'なおと', 'boy', 84, 'manual', 2026),
  ('直輝', 'なおき', 'boy', 85, 'manual', 2026),
  ('和真', 'かずま', 'boy', 86, 'manual', 2026),
  ('和希', 'かずき', 'boy', 87, 'manual', 2026),
  ('康太', 'こうた', 'boy', 88, 'manual', 2026),
  ('康平', 'こうへい', 'boy', 89, 'manual', 2026),
  ('慶太', 'けいた', 'boy', 90, 'manual', 2026),
  ('慶', 'けい', 'boy', 91, 'manual', 2026),
  ('哲也', 'てつや', 'boy', 92, 'manual', 2026),
  ('学', 'まなぶ', 'boy', 93, 'manual', 2026),
  ('学人', 'がくと', 'boy', 94, 'manual', 2026),
  ('正人', 'まさと', 'boy', 95, 'manual', 2026),
  ('正輝', 'まさき', 'boy', 96, 'manual', 2026),
  ('正真', 'しょうま', 'boy', 97, 'manual', 2026),
  ('哲平', 'てっぺい', 'boy', 98, 'manual', 2026),
  ('翔真', 'しょうま', 'boy', 99, 'manual', 2026),
  ('陽真', 'ようま', 'boy', 100, 'manual', 2026),
  ('結衣', 'ゆい', 'girl', 1, 'manual', 2026),
  ('咲良', 'さくら', 'girl', 2, 'manual', 2026),
  ('陽菜', 'ひな', 'girl', 3, 'manual', 2026),
  ('美月', 'みつき', 'girl', 4, 'manual', 2026),
  ('心春', 'こはる', 'girl', 5, 'manual', 2026),
  ('紬', 'つむぎ', 'girl', 6, 'manual', 2026),
  ('莉子', 'りこ', 'girl', 7, 'manual', 2026),
  ('琴音', 'ことね', 'girl', 8, 'manual', 2026),
  ('芽依', 'めい', 'girl', 9, 'manual', 2026),
  ('彩花', 'あやか', 'girl', 10, 'manual', 2026),
  ('詩織', 'しおり', 'girl', 11, 'manual', 2026),
  ('愛莉', 'あいり', 'girl', 12, 'manual', 2026),
  ('花音', 'かのん', 'girl', 13, 'manual', 2026),
  ('葵', 'あおい', 'girl', 14, 'manual', 2026),
  ('陽葵', 'ひまり', 'girl', 15, 'manual', 2026),
  ('結菜', 'ゆな', 'girl', 16, 'manual', 2026),
  ('莉愛', 'りあ', 'girl', 17, 'manual', 2026),
  ('心', 'こころ', 'girl', 18, 'manual', 2026),
  ('美咲', 'みさき', 'girl', 19, 'manual', 2026),
  ('優奈', 'ゆうな', 'girl', 20, 'manual', 2026),
  ('澪', 'みお', 'girl', 21, 'manual', 2026),
  ('玲奈', 'れな', 'girl', 22, 'manual', 2026),
  ('紗季', 'さき', 'girl', 23, 'manual', 2026),
  ('菜々', 'なな', 'girl', 24, 'manual', 2026),
  ('結愛', 'ゆあ', 'girl', 25, 'manual', 2026),
  ('結月', 'ゆづき', 'girl', 26, 'manual', 2026),
  ('真央', 'まお', 'girl', 27, 'manual', 2026),
  ('真琴', 'まこと', 'girl', 28, 'manual', 2026),
  ('彩乃', 'あやの', 'girl', 29, 'manual', 2026),
  ('彩葉', 'いろは', 'girl', 30, 'manual', 2026),
  ('桃', 'もも', 'girl', 31, 'manual', 2026),
  ('桃香', 'ももか', 'girl', 32, 'manual', 2026),
  ('百花', 'ももか', 'girl', 33, 'manual', 2026),
  ('桜', 'さくら', 'girl', 34, 'manual', 2026),
  ('桜花', 'おうか', 'girl', 35, 'manual', 2026),
  ('杏', 'あん', 'girl', 36, 'manual', 2026),
  ('杏奈', 'あんな', 'girl', 37, 'manual', 2026),
  ('鈴', 'すず', 'girl', 38, 'manual', 2026),
  ('鈴音', 'すずね', 'girl', 39, 'manual', 2026),
  ('鈴花', 'すずか', 'girl', 40, 'manual', 2026),
  ('音', 'おと', 'girl', 41, 'manual', 2026),
  ('音葉', 'おとは', 'girl', 42, 'manual', 2026),
  ('音羽', 'おとわ', 'girl', 43, 'manual', 2026),
  ('和花', 'わか', 'girl', 44, 'manual', 2026),
  ('和奏', 'わかな', 'girl', 45, 'manual', 2026),
  ('恵', 'めぐみ', 'girl', 46, 'manual', 2026),
  ('恵美', 'えみ', 'girl', 47, 'manual', 2026),
  ('恵梨', 'えり', 'girl', 48, 'manual', 2026),
  ('香', 'かおり', 'girl', 49, 'manual', 2026),
  ('香織', 'かおり', 'girl', 50, 'manual', 2026),
  ('香菜', 'かな', 'girl', 51, 'manual', 2026),
  ('香音', 'かのん', 'girl', 52, 'manual', 2026),
  ('希', 'のぞみ', 'girl', 53, 'manual', 2026),
  ('希美', 'のぞみ', 'girl', 54, 'manual', 2026),
  ('希空', 'のあ', 'girl', 55, 'manual', 2026),
  ('愛', 'あい', 'girl', 56, 'manual', 2026),
  ('愛美', 'まなみ', 'girl', 57, 'manual', 2026),
  ('愛花', 'あいか', 'girl', 58, 'manual', 2026),
  ('愛奈', 'あいな', 'girl', 59, 'manual', 2026),
  ('優花', 'ゆうか', 'girl', 60, 'manual', 2026),
  ('優衣', 'ゆい', 'girl', 61, 'manual', 2026),
  ('優月', 'ゆづき', 'girl', 62, 'manual', 2026),
  ('月', 'つき', 'girl', 63, 'manual', 2026),
  ('月乃', 'つきの', 'girl', 64, 'manual', 2026),
  ('月華', 'げっか', 'girl', 65, 'manual', 2026),
  ('星', 'せい', 'girl', 66, 'manual', 2026),
  ('星奈', 'せいな', 'girl', 67, 'manual', 2026),
  ('星花', 'せいか', 'girl', 68, 'manual', 2026),
  ('星愛', 'せいあ', 'girl', 69, 'manual', 2026),
  ('空音', 'そらね', 'girl', 70, 'manual', 2026),
  ('空花', 'そらか', 'girl', 71, 'manual', 2026),
  ('羽衣', 'はごろも', 'girl', 72, 'manual', 2026),
  ('羽音', 'はね', 'girl', 73, 'manual', 2026),
  ('葉月', 'はづき', 'girl', 74, 'manual', 2026),
  ('葉音', 'はおと', 'girl', 75, 'manual', 2026),
  ('凪', 'なぎ', 'girl', 76, 'manual', 2026),
  ('凪咲', 'なぎさ', 'girl', 77, 'manual', 2026),
  ('凪音', 'なぎね', 'girl', 78, 'manual', 2026),
  ('風花', 'ふうか', 'girl', 79, 'manual', 2026),
  ('風音', 'かざね', 'girl', 80, 'manual', 2026),
  ('春', 'はる', 'girl', 81, 'manual', 2026),
  ('春花', 'はるか', 'girl', 82, 'manual', 2026),
  ('春音', 'はるね', 'girl', 83, 'manual', 2026),
  ('夏', 'なつ', 'girl', 84, 'manual', 2026),
  ('夏帆', 'かほ', 'girl', 85, 'manual', 2026),
  ('夏花', 'なつか', 'girl', 86, 'manual', 2026),
  ('秋', 'あき', 'girl', 87, 'manual', 2026),
  ('秋奈', 'あきな', 'girl', 88, 'manual', 2026),
  ('雪', 'ゆき', 'girl', 89, 'manual', 2026),
  ('雪乃', 'ゆきの', 'girl', 90, 'manual', 2026),
  ('雪花', 'ゆきか', 'girl', 91, 'manual', 2026),
  ('美羽', 'みう', 'girl', 92, 'manual', 2026),
  ('美桜', 'みおう', 'girl', 93, 'manual', 2026),
  ('莉緒', 'りお', 'girl', 94, 'manual', 2026),
  ('莉央', 'りお', 'girl', 95, 'manual', 2026),
  ('心結', 'みゆ', 'girl', 96, 'manual', 2026),
  ('心美', 'ここみ', 'girl', 97, 'manual', 2026),
  ('蒼', 'あおい', 'girl', 98, 'manual', 2026),
  ('凛', 'りん', 'girl', 99, 'manual', 2026),
  ('楓', 'かえで', 'girl', 100, 'manual', 2026)
) as v(name, reading, gender, rank, source, year)
join names n on n.name = v.name and n.reading = v.reading;
