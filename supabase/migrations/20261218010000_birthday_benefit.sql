begin;
create table public.member_birthdays (
  user_id uuid primary key references auth.users(id) on delete cascade,
  birthday date not null check (extract(year from birthday)=2000)
);
-- The year 2000 is a leap-year placeholder. Never expose birthdays in public profiles.
create table public.birthday_redemptions (
  user_id uuid references auth.users(id) on delete cascade,
  benefit_year int check (benefit_year >= 2027),
  birthday date not null,
  event_id uuid not null references public.events(id) on delete cascade,
  primary key(user_id,benefit_year),
  unique(event_id,user_id)
);
alter table public.member_birthdays enable row level security;
alter table public.birthday_redemptions enable row level security;
revoke all on public.member_birthdays,public.birthday_redemptions from public,anon,authenticated;

create function public.save_my_birthday(p_month int,p_day int) returns void
language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if auth.uid() is null then raise exception '로그인이 필요합니다.'; end if;
  insert into public.member_birthdays values(auth.uid(),make_date(2000,p_month,p_day))
  on conflict(user_id) do update set birthday=excluded.birthday;
end $$;

create function public.my_birthday_benefit(p_event_id uuid default null) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare
  u uuid:=auth.uid(); today date:=(now() at time zone 'Asia/Seoul')::date;
  b date; used_id uuid; experienced boolean; eligible boolean:=false;
begin
  if u is null then raise exception '로그인이 필요합니다.'; end if;
  select birthday into b from public.member_birthdays where user_id=u;
  select event_id into used_id from public.birthday_redemptions
    where user_id=u and benefit_year=extract(year from today);
  select exists(select 1 from public.event_participants p join public.events e on e.id=p.event_id
    where p.user_id=u and p.attendance_status='PRESENT' and not coalesce(p.gm_pending,false)
    and e.event_status is distinct from 'CANCELLED' and e.started_at<now()
    and (e.ended_at<=now() or (e.ended_at is null and e.event_status='CLOSED'))) into experienced;
  if today>=date '2027-01-01' and experienced and used_id is null
     and extract(month from b)=extract(month from today) then
    select exists(select 1 from public.events e where e.id=p_event_id
      and e.event_kind='BOARDGAME' and not coalesce(e.is_half_night,false)
      and coalesce(e.participation_fee,10000)>0 and e.event_status='OPEN'
      and (e.recurrence_base_title in ('[화/정기] 보드게임','[목/정기] 보드게임','[일/정기] 보드게임')
           or e.title ~ '^\[(화|목|일)/정기\] 보드게임')
      and e.started_at>now() and date_trunc('month',e.started_at at time zone 'Asia/Seoul')=date_trunc('month',today::timestamp)
      and not exists(select 1 from public.event_participants where event_id=e.id and user_id=u)
      and not exists(select 1 from public.event_waitlist where event_id=e.id and user_id=u)
      and (e.max_participants is null or e.max_participants>(select count(*) from public.event_participants where event_id=e.id))
    ) into eligible;
  end if;
  return jsonb_build_object('birthday',to_char(b,'MM-DD'),'experienced',experienced,'used',used_id is not null,
    'eligible',eligible,'applied',exists(select 1 from public.birthday_redemptions where user_id=u and event_id=p_event_id));
end $$;

create function public.join_birthday_event(p_event_id uuid,p_arrival_at timestamptz default null) returns text
language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid:=auth.uid(); result text;
begin
  perform 1 from public.events where id=p_event_id for update;
  perform 1 from public.member_birthdays where user_id=u for update;
  if not coalesce((public.my_birthday_benefit(p_event_id)->>'eligible')::boolean,false) then
    raise exception '생일 혜택을 사용할 수 없어요. 생일, 출석 이력, 사용 여부와 정원을 확인해 주세요.';
  end if;
  insert into public.birthday_redemptions(user_id,benefit_year,birthday,event_id)
    select u,extract(year from now() at time zone 'Asia/Seoul')::int,birthday,p_event_id
    from public.member_birthdays where user_id=u;
  result:=public.join_event_with_arrival(p_event_id,p_arrival_at,'NORMAL');
  if result in ('WAITLISTED','GM_PENDING') or not exists(
    select 1 from public.event_participants where event_id=p_event_id and user_id=u and participation_role='PLAYER'
  ) then raise exception '참가가 확정되지 않아 생일 혜택을 사용하지 않았어요.'; end if;
  return result;
end $$;

create function public.release_birthday_booking() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
  delete from public.birthday_redemptions r using public.events e
    where r.event_id=old.event_id and r.user_id=old.user_id and e.id=r.event_id and e.started_at>now();
  return old;
end $$;
create trigger release_birthday_booking after delete on public.event_participants
for each row execute function public.release_birthday_booking();

create function public.reject_birthday_refund() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if exists(select 1 from public.birthday_redemptions where event_id=new.event_id and user_id=new.user_id)
    then raise exception '생일 무료 참가는 환불 없이 취소해 주세요.'; end if;
  return new;
end $$;
create trigger reject_birthday_refund before insert on public.event_refund_requests
for each row execute function public.reject_birthday_refund();
revoke all on function public.release_birthday_booking(),public.reject_birthday_refund(),
  public.save_my_birthday(int,int),public.my_birthday_benefit(uuid),public.join_birthday_event(uuid,timestamptz) from public,anon,authenticated;
grant execute on function public.save_my_birthday(int,int),public.my_birthday_benefit(uuid),public.join_birthday_event(uuid,timestamptz) to authenticated;

create function public.owner_event_birthdays(p_event_id uuid) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
begin
  if auth.uid() is distinct from '330488c9-cce1-4758-a70a-3ff63b676ea8'::uuid
     or not coalesce(public.is_main_admin(),false) then
    raise exception '소유자만 확인할 수 있습니다.' using errcode='42501';
  end if;
  return (select coalesce(jsonb_object_agg(r.user_id,to_char(r.birthday,'FMMM월 FMDD일')),'{}'::jsonb)
    from public.birthday_redemptions r join public.event_participants p using(event_id,user_id)
    where r.event_id=p_event_id);
end $$;
revoke all on function public.owner_event_birthdays(uuid) from public,anon;
grant execute on function public.owner_event_birthdays(uuid) to authenticated;

-- Customize only the owner's inbox row before the existing push queue copies it.
create function public.label_birthday_join() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
declare late_time text;
begin
  select to_char(a.arrival_at at time zone 'Asia/Seoul','HH24:MI') into late_time
    from public.birthday_redemptions r
    join public.events e on e.id=r.event_id
    left join public.event_arrival_plans a on a.event_id=r.event_id and a.user_id=r.user_id and a.arrival_at>e.started_at
    where r.event_id::text=split_part(new.dedupe_key,':',2)
      and r.user_id::text=split_part(new.dedupe_key,':',3);
  if found then
    new.title:=case when late_time is null then '생일자 참여' else '늦참 · 생일자 참여' end;
    new.message:=new.message||' (생일 무료참여)'||coalesce(' (늦참 · '||late_time||' 도착 예정)','');
  end if;
  return new;
end $$;
revoke all on function public.label_birthday_join() from public,anon,authenticated;
create trigger label_birthday_join before insert on public.notifications for each row
  when (new.type='EVENT_JOINED' and new.recipient_id='330488c9-cce1-4758-a70a-3ff63b676ea8'::uuid
    and new.dedupe_key like 'participant:%:insert:%')
  execute function public.label_birthday_join();

create or replace function public.owner_revenue_report()
returns jsonb language plpgsql stable security definer set search_path=public as $$
declare report jsonb;
begin
  if auth.uid() is distinct from '330488c9-cce1-4758-a70a-3ff63b676ea8'::uuid
     or not coalesce(public.is_main_admin(),false) then
    raise exception '수입 내역은 소유자만 확인할 수 있습니다.' using errcode='42501';
  end if;
  select jsonb_build_object('generated_at',now(),'events',coalesce(jsonb_agg(row_data order by started_at desc,id),'[]'::jsonb))
  into report from (
    select e.id,e.started_at,jsonb_build_object(
      'id',e.id,'title',e.title,'started_at',e.started_at,'ended_at',e.ended_at,
      'event_status',e.event_status,'event_kind',e.event_kind,
      'participation_fee',e.participation_fee,'is_half_night',e.is_half_night,
      'participants',coalesce((select jsonb_agg(jsonb_build_object(
        'user_id',p.user_id,'name',coalesce(f.activity_name,'이름 미정'),
        'attendance_status',p.attendance_status,'participation_role',p.participation_role,
        'gm_pending',p.gm_pending,'half_night_part',p.half_night_part,
        'site_role',coalesce(r.role,'MEMBER'),
        'birthday_free',exists(select 1 from public.birthday_redemptions b where b.event_id=e.id and b.user_id=p.user_id),
        'party_gm',exists(select 1 from public.event_party_gm_requests g where g.event_id=e.id and g.user_id=p.user_id),
        'murder_gm',exists(select 1 from public.murder_event_plays w
          cross join lateral jsonb_array_elements(w.members) m
          where w.event_id=e.id and not w.cancelled and m->>'user_id'=p.user_id::text and m->>'role'='GM')
      ) order by f.activity_name,p.user_id)
      from public.event_participants p left join public.profiles f on f.id=p.user_id
      left join public.site_roles r on r.user_id=p.user_id where p.event_id=e.id),'[]'::jsonb)
    ) row_data from public.events e
  ) rows;
  return report;
end $$;
revoke all on function public.owner_revenue_report() from public,anon;
grant execute on function public.owner_revenue_report() to authenticated;
commit;
