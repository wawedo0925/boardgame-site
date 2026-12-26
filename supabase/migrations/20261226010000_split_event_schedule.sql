begin;
alter table public.events
  add column if not exists second_started_at timestamptz,
  add column if not exists half_night_custom boolean not null default false;

create or replace function public.set_half_night_defaults() returns trigger
language plpgsql security definer set search_path=public as $$
declare
  weekday integer;
  previous_volume integer;
begin
  if not new.is_half_night then return new; end if;
  if new.event_kind <> 'BOARDGAME' or new.recurrence_series_id is not null then
    raise exception '1부·2부 일정은 단일 보드게임 이벤트로 생성해 주세요.';
  end if;
  if tg_op='UPDATE' and old.is_half_night then
    previous_volume:=old.half_night_volume;
  end if;
  new.second_started_at:=coalesce(new.second_started_at,new.started_at+interval '3 hours');
  new.ended_at:=coalesce(new.ended_at,new.started_at+interval '6 hours');
  if new.started_at is null or new.second_started_at<=new.started_at or new.ended_at<=new.second_started_at
     or new.ended_at>=new.started_at+interval '24 hours' then
    raise exception '1부 시작, 2부 시작, 종료 시간을 확인해 주세요.';
  end if;
  if new.half_night_custom then
    if nullif(btrim(new.title),'') is null then raise exception '제목을 입력해 주세요.'; end if;
    new.title:=btrim(new.title);
    new.half_night_volume:=null;
    -- Reuse the latest number only. Never renumber other published meetings.
    if previous_volume is not null then
      update public.half_night_counter set last_volume=last_volume-1 where id and last_volume=previous_volume;
    end if;
  else
    if previous_volume is null then
      update public.half_night_counter set last_volume=last_volume+1 where id
        returning last_volume into new.half_night_volume;
    else
      new.half_night_volume:=previous_volume;
    end if;
    weekday:=extract(dow from new.started_at at time zone 'Asia/Seoul');
    new.title:='[반나잇] '||case weekday when 5 then '불금' when 6 then '불토' else '보드게임' end||' Vol.'||new.half_night_volume;
  end if;
  new.volume_number:=new.half_night_volume;
  new.participation_fee:=20000;
  return new;
end $$;

create or replace function public.update_split_event(
  p_event_id uuid,p_title text,p_started_at timestamptz,p_second timestamptz,
  p_ended_at timestamptz,p_custom boolean,p_location text,p_description text
) returns void language plpgsql security definer set search_path=public as $$
declare
  target public.events%rowtype;
  actor uuid:=auth.uid();
  actor_role text:=public.current_site_role();
begin
  select * into target from public.events where id=p_event_id and is_half_night for update;
  if not found or actor is null or (actor_role in ('MAIN_ADMIN','ADMIN')
     or (actor_role='RULE_MASTER' and target.created_by=actor)) is not true then
    raise exception '이 이벤트를 수정할 권한이 없습니다.';
  end if;
  if target.event_status<>'OPEN' or target.started_at<=now() then raise exception '시작 전 일정만 수정할 수 있습니다.'; end if;
  if p_started_at is null or p_second is null or p_ended_at is null or p_custom is null
     or nullif(btrim(p_title),'') is null then raise exception '제목과 시간을 입력해 주세요.'; end if;
  update public.events set title=left(btrim(p_title),80),half_night_custom=p_custom,
    started_at=p_started_at,second_started_at=p_second,ended_at=p_ended_at,
    location=nullif(left(btrim(p_location),120),''),description=nullif(left(btrim(p_description),1000),''),
    updated_at=now() where id=p_event_id;
end $$;
revoke all on function public.update_split_event(uuid,text,timestamptz,timestamptz,timestamptz,boolean,text,text) from public,anon;
grant execute on function public.update_split_event(uuid,text,timestamptz,timestamptz,timestamptz,boolean,text,text) to authenticated;

do $$
declare
  src text:=pg_get_functiondef('public.notify_event_participation()'::regprocedure);
  anchor text:=$a$heading:='반나잇 '||case new.half_night_part$a$;
begin
  if position(anchor in src)>0 then
    execute replace(src,anchor,$a$heading:=(case when e.half_night_custom then e.title else '반나잇' end)||' '||case new.half_night_part$a$);
  end if;
end $$;
notify pgrst,'reload schema';
commit;
