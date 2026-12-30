create or replace function public.save_my_birthday(p_month int,p_day int) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if auth.uid() is null then raise exception '로그인이 필요합니다.'; end if;
  insert into public.member_birthdays(user_id,birthday)
  values(auth.uid(),make_date(2000,p_month,p_day))
  on conflict(user_id) do nothing;
  if not found then
    raise exception 'BIRTHDAY_ALREADY_SAVED';
  end if;
end $$;
