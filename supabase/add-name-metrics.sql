-- Add stroke_count (画数) and sound_count (音数) to existing names table
-- Run in Supabase SQL Editor after schema.sql

alter table names add column if not exists stroke_count int;
alter table names add column if not exists sound_count int;

update names set stroke_count = 18, sound_count = 3 where name = '陽向';
update names set stroke_count = 18, sound_count = 2 where name = '結衣';
update names set stroke_count = 16, sound_count = 3 where name = '蒼';
update names set stroke_count = 15, sound_count = 2 where name = '凛';
update names set stroke_count = 21, sound_count = 3 where name = '悠真';
update names set stroke_count = 17, sound_count = 3 where name = '咲良';
update names set stroke_count = 13, sound_count = 2 where name = '蓮';
update names set stroke_count = 23, sound_count = 2 where name = '陽菜';
update names set stroke_count = 18, sound_count = 3 where name = '颯太';
update names set stroke_count = 13, sound_count = 3 where name = '美月';
update names set stroke_count = 11, sound_count = 3 where name = '大和';
update names set stroke_count = 13, sound_count = 3 where name = '心春';
update names set stroke_count = 16, sound_count = 3 where name = '樹';
update names set stroke_count = 11, sound_count = 3 where name = '紬';
update names set stroke_count = 13, sound_count = 3 where name = '奏太';
update names set stroke_count = 13, sound_count = 2 where name = '莉子';
update names set stroke_count = 10, sound_count = 3 where name = '航';
update names set stroke_count = 13, sound_count = 3 where name = '楓';
update names set stroke_count = 11, sound_count = 2 where name = '陸';
update names set stroke_count = 21, sound_count = 3 where name = '琴音';
update names set stroke_count = 11, sound_count = 3 where name = '湊';
update names set stroke_count = 16, sound_count = 2 where name = '芽依';
update names set stroke_count = 13, sound_count = 3 where name = '悠人';
update names set stroke_count = 18, sound_count = 3 where name = '彩花';
update names set stroke_count = 15, sound_count = 3 where name = '健太';
update names set stroke_count = 30, sound_count = 3 where name = '詩織';
update names set stroke_count = 15, sound_count = 3 where name = '大翔';
update names set stroke_count = 23, sound_count = 3 where name = '愛莉';
update names set stroke_count = 14, sound_count = 3 where name = '颯';
update names set stroke_count = 16, sound_count = 3 where name = '花音';

alter table names alter column stroke_count set not null;
alter table names alter column sound_count set not null;

create index if not exists names_stroke_count_idx on names (stroke_count);
create index if not exists names_sound_count_idx on names (sound_count);
