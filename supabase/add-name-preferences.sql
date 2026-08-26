-- Add name search preferences to profiles
-- Run in Supabase SQL Editor

alter table profiles add column if not exists preferred_gender text;
alter table profiles add column if not exists preferred_stroke_count int;
alter table profiles add column if not exists preferred_sound_count int;

alter table profiles drop constraint if exists profiles_preferred_gender_check;
alter table profiles add constraint profiles_preferred_gender_check
  check (preferred_gender is null or preferred_gender in ('boy', 'girl', 'any'));
