begin;

create or replace function public.event_player_count(target_id uuid)
returns integer language sql volatile security definer set search_path=public as $$
  select count(*)::integer from public.event_participants p join public.events e on e.id=p.event_id
  where p.event_id=target_id and p.attendance_status is distinct from 'ABSENT'
    and (e.event_kind <> 'MURDER_MYSTERY' or (p.participation_role='PLAYER' and not p.gm_pending));
$$;

-- Keep the existing role, repeat-play and reward checks in place.
do $$
declare
  fn regprocedure;
  source text;
  needle text;
  replacement text;
begin
  foreach fn in array array['public.my_birthday_benefit(uuid)'::regprocedure,
                            'public.my_challengers_benefit(uuid)'::regprocedure,
                            'public.validate_murder_mystery_participant()'::regprocedure] loop
    source:=pg_get_functiondef(fn);
    if fn='public.validate_murder_mystery_participant()'::regprocedure then
      needle:='if not new.gm_pending and e.max_participants is not null and';
      replacement:='if new.attendance_status is distinct from ''ABSENT'' and not new.gm_pending and e.max_participants is not null and';
      if strpos(source,needle)=0 then raise exception 'Unexpected role guard'; end if;
      source:=replace(source,needle,replacement);
      needle:='p.user_id<>new.user_id and p.participation_role=';
      replacement:='p.user_id<>new.user_id and p.attendance_status is distinct from ''ABSENT'' and p.participation_role=';
    else
      needle:='(select count(*) from public.event_participants where event_id=e.id)';
      replacement:='public.event_player_count(e.id)';
    end if;
    if strpos(source,needle)=0 then raise exception 'Unexpected capacity check in %',fn; end if;
    execute replace(source,needle,replacement);
  end loop;
end $$;

create or replace function public.set_event_attendance(p_event_id uuid,p_user_id uuid,p_status text)
returns void language plpgsql security definer set search_path=public as $$
declare
  e public.events%rowtype;
  p public.event_participants%rowtype;
  uses_seat boolean;
begin
  if auth.uid() is null or (public.can_operate_event(p_event_id)
    or public.current_site_role()='RULE_MASTER') is not true then
    raise exception '출석을 관리할 권한이 없습니다.';
  end if;
  if p_status is null or p_status not in ('REGISTERED','PRESENT','ABSENT') then
    raise exception '유효하지 않은 출석 상태입니다.';
  end if;

  -- Lock in the same order as joins and capacity changes.
  select * into e from public.events where id=p_event_id for update;
  if not found or e.event_status is distinct from 'OPEN' then
    raise exception '마감 또는 취소된 이벤트입니다.';
  end if;
  select * into p from public.event_participants
    where event_id=p_event_id and user_id=p_user_id for update;
  if not found then raise exception '해당 이벤트의 참가자를 찾을 수 없습니다.'; end if;
  if p.attendance_status=p_status then return; end if;
  uses_seat:=e.max_participants is not null and
    (e.event_kind<>'MURDER_MYSTERY' or (p.participation_role='PLAYER' and not p.gm_pending));

  if uses_seat and p.attendance_status='ABSENT' and p_status<>'ABSENT'
      and public.event_player_count(e.id)>=e.max_participants then
    raise exception '정원이 가득 찼습니다. 빈자리가 생기거나 정원을 늘린 뒤 출석으로 변경해 주세요.';
  end if;
  update public.event_participants set attendance_status=p_status,attendance_checked_at=now()
    where event_id=e.id and user_id=p_user_id;
  if uses_seat and p_status='ABSENT' and e.started_at>now() then
    perform public.promote_event_waitlist(e.id);
  end if;
end $$;
commit;
