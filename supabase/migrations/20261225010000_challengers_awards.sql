begin;
-- One campaign, identified by the January 2027 event window (KST).
create table public.challengers_awards (
  user_id uuid primary key references auth.users(id) on delete cascade,
  place smallint not null check(place in (1,2,3,5)),
  allowance int generated always as
    (case place when 2 then 5 when 3 then 3 when 5 then 1 end) stored
);
create table public.challengers_entries (
  user_id uuid references public.challengers_awards(user_id) on delete cascade,
  event_id uuid references public.events(id) on delete cascade,
  primary key(user_id,event_id)
);
alter table public.challengers_awards enable row level security;
alter table public.challengers_entries enable row level security;
revoke all on public.challengers_awards,public.challengers_entries from public,anon,authenticated;

create function public.my_challengers_benefit(p_event_id uuid) returns jsonb
language plpgsql stable security definer set search_path=public,pg_temp as $$
declare
  u uuid:=auth.uid(); prize public.challengers_awards%rowtype;
  e public.events%rowtype; used int; applied boolean;
begin
  select * into prize from public.challengers_awards where user_id=u;
  if not found then return null; end if;
  select * into e from public.events where id=p_event_id;
  if not found then return null; end if;
  select count(*),coalesce(bool_or(b.event_id=p_event_id),false) into used,applied
  from public.challengers_entries b join public.events m on m.id=b.event_id
  where b.user_id=u and m.event_status is distinct from 'CANCELLED';
  if not applied and not coalesce((
    e.started_at >= timestamptz '2027-01-01 00:00+09'
    and e.started_at < timestamptz '2027-02-01 00:00+09'
    and e.event_kind='BOARDGAME' and not coalesce(e.is_half_night,false)
    and coalesce(e.participation_fee,10000)>0
    and (e.recurrence_base_title in ('[화/정기] 보드게임','[목/정기] 보드게임','[일/정기] 보드게임')
      or e.title ~ '^\[(화|목|일)/정기\] 보드게임')
    and e.title !~ '팟 *데이|반나잇|비정기'
  ),false) then return null; end if;
  return jsonb_build_object('place',prize.place,'allowance',prize.allowance,'used',used,'applied',applied,
    'eligible',not applied and (prize.allowance is null or used<prize.allowance)
    and e.started_at>now() and e.event_status='OPEN'
    and not exists(select 1 from public.event_participants where event_id=e.id and user_id=u)
    and not exists(select 1 from public.event_waitlist where event_id=e.id and user_id=u)
    and (e.max_participants is null or e.max_participants>(select count(*) from public.event_participants where event_id=e.id)));
end $$;

create function public.join_challengers_event(p_event_id uuid,p_arrival_at timestamptz default null) returns text
language plpgsql security definer set search_path=public,pg_temp as $$
declare u uuid:=auth.uid(); result text;
begin
  -- Serialize both the last seat and the last credit across different meetings.
  perform 1 from public.events where id=p_event_id for update;
  perform 1 from public.challengers_awards where user_id=u for update;
  if not coalesce((public.my_challengers_benefit(p_event_id)->>'eligible')::boolean,false) then
    raise exception '대회 혜택을 사용할 수 없어요. 잔여 횟수와 참가 상태를 확인해 주세요.';
  end if;
  insert into public.challengers_entries(user_id,event_id) values(u,p_event_id);
  result:=public.join_event_with_arrival(p_event_id,p_arrival_at,'NORMAL');
  if result in ('WAITLISTED','GM_PENDING') or not exists(
    select 1 from public.event_participants where event_id=p_event_id and user_id=u and participation_role='PLAYER'
  ) then raise exception '참가가 확정되지 않아 혜택을 차감하지 않았어요.'; end if;
  return result;
end $$;

create function public.release_challengers_entry() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
  delete from public.challengers_entries r using public.events e
    where r.event_id=old.event_id and r.user_id=old.user_id and e.id=r.event_id and e.started_at>now();
  return old;
end $$;
create trigger release_challengers_entry after delete on public.event_participants
for each row execute function public.release_challengers_entry();

create function public.reject_challengers_refund() returns trigger
language plpgsql security definer set search_path=public,pg_temp as $$
begin
  if exists(select 1 from public.challengers_entries where event_id=new.event_id and user_id=new.user_id)
    then raise exception '대회 무료 참가는 환불 없이 취소해 주세요.'; end if;
  return new;
end $$;
create trigger reject_challengers_refund before insert on public.event_refund_requests
for each row execute function public.reject_challengers_refund();

revoke all on function public.release_challengers_entry(),public.reject_challengers_refund(),
  public.my_challengers_benefit(uuid),public.join_challengers_event(uuid,timestamptz) from public,anon,authenticated;
grant execute on function public.my_challengers_benefit(uuid),public.join_challengers_event(uuid,timestamptz) to authenticated;

-- Keep the existing owner-only access checks and other report fields.
do $$
declare source text; anchor text:=$anchor$'birthday_free',exists$anchor$;
begin
  source:=pg_get_functiondef('public.owner_revenue_report()'::regprocedure);
  if position(anchor in source)=0 then raise exception 'Unexpected revenue report'; end if;
  execute replace(source,anchor,$field$'challengers_free',exists(select 1 from public.challengers_entries c where c.event_id=e.id and c.user_id=p.user_id),
        $field$||anchor);
end $$;
commit;
