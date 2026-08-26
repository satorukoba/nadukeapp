-- 新規登録エラー (Database error saving new user) の修正用
-- Supabase SQL Editor で Run してください

-- プロフィール自動作成トリガーを修正（search_path 不足が主な原因）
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

-- スワイプ履歴リセット用（もう一度スワイプする機能）
drop policy if exists "Users can delete own swipes" on swipes;
create policy "Users can delete own swipes"
  on swipes for delete using (user_id = auth.uid());
