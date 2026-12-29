begin;
-- Label the owner's inbox row before the push queue copies its title and body.
create or replace function public.label_challengers_join() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare late_time text;
begin
  select to_char(a.arrival_at at time zone 'Asia/Seoul','HH24:MI') into late_time
  from public.challengers_entries c
  join public.events e on e.id=c.event_id
  left join public.event_arrival_plans a
    on a.event_id=c.event_id and a.user_id=c.user_id and a.arrival_at>e.started_at
  where c.event_id::text=split_part(new.dedupe_key,':',2)
    and c.user_id::text=split_part(new.dedupe_key,':',3);
  if found then
    new.title:=case when late_time is null then '대회 무료 참여' else '늦참 · 대회 무료 참여' end;
    new.message:=new.message||' (대회 무료 참여)';
    if late_time is not null and position('(늦참 · ' in new.message)=0 then
      new.message:=new.message||' (늦참 · '||late_time||' 도착 예정)';
    end if;
  end if;
  return new;
end $$;
revoke all on function public.label_challengers_join() from public,anon,authenticated;
create or replace trigger label_challengers_join before insert on public.notifications for each row
  when (new.type='EVENT_JOINED' and new.recipient_id='330488c9-cce1-4758-a70a-3ff63b676ea8'::uuid
    and new.dedupe_key like 'participant:%:insert:%')
  execute function public.label_challengers_join();
commit;
