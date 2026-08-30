-- Add kanji_count to names + create name_rankings table
-- Run in Supabase SQL Editor

-- 1. 漢字数
alter table names add column if not exists kanji_count smallint;

-- 既存データ: 漢字表記の文字数で埋める（外字・特殊表記は後で手修正）
update names
set kanji_count = char_length(name)
where kanji_count is null;

alter table names drop constraint if exists names_kanji_count_check;
alter table names add constraint names_kanji_count_check check (kanji_count >= 1);
alter table names alter column kanji_count set not null;

create index if not exists names_kanji_count_idx on names (kanji_count);

-- 2. 人気ランキング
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

alter table name_rankings enable row level security;

drop policy if exists "Authenticated users can read name rankings" on name_rankings;
create policy "Authenticated users can read name rankings"
  on name_rankings for select to authenticated using (true);

-- 3. 200件シード + 男女各100位ランキングは
--    seed-names-200-and-rankings.sql を続けて実行
