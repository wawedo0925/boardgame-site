begin;
create or replace function public.label_birthday_join() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare late_time text;
begin
  select to_char(a.arrival_at at time zone 'Asia/Seoul','HH24:MI') into late_time
  from public.birthday_redemptions r
  join public.events e on e.id=r.event_id
  left join public.event_arrival_plans a
    on a.event_id=r.event_id and a.user_id=r.user_id and a.arrival_at>e.started_at
  where r.event_id::text=split_part(new.dedupe_key,':',2)
    and r.user_id::text=split_part(new.dedupe_key,':',3);
  if found then
    new.title:=coalesce('늦참 '||late_time,'무료 참여');
    new.message:=regexp_replace(new.message,' 참가했습니다[.].*$','')||' 무료 참했습니다(생일)';
  end if;
  return new;
end $$;
create or replace function public.label_challengers_join() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare late_time text;
begin
  select to_char(a.arrival_at at time zone 'Asia/Seoul','HH24:MI') into late_time
  from public.challengers_entries r
  join public.events e on e.id=r.event_id
  left join public.event_arrival_plans a
    on a.event_id=r.event_id and a.user_id=r.user_id and a.arrival_at>e.started_at
  where r.event_id::text=split_part(new.dedupe_key,':',2)
    and r.user_id::text=split_part(new.dedupe_key,':',3);
  if found then
    new.title:=coalesce('늦참 '||late_time,'무료 참여');
    new.message:=regexp_replace(new.message,' 참가했습니다[.].*$','')||' 무료 참했습니다(대회)';
  end if;
  return new;
end $$;
commit;
