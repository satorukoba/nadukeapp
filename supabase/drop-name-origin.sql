-- Remove origin (meaning) column from names table
-- Run in Supabase SQL Editor

alter table names drop column if exists origin;
