-- Add kanji count + included-kanji preferences to profiles
-- Run in Supabase SQL Editor

alter table profiles add column if not exists preferred_kanji_count int;
alter table profiles add column if not exists preferred_included_kanji text;

-- preferred_kanji_count: 1 / 2 = exact, 3 = 3文字以上, null = 指定しない
alter table profiles drop constraint if exists profiles_preferred_kanji_count_check;
alter table profiles add constraint profiles_preferred_kanji_count_check
  check (
    preferred_kanji_count is null
    or preferred_kanji_count in (1, 2, 3)
  );
