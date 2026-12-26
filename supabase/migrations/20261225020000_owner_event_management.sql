begin;
create or replace function public.set_event_cancelled(p_event_id uuid, p_cancelled boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  target public.events%rowtype;
  actor uuid := auth.uid();
  preserve_records boolean;
begin
  select * into target from public.events where id = p_event_id for update;
  if not found then raise exception '이벤트를 찾을 수 없습니다.'; end if;
  if p_cancelled is not true then raise exception '취소한 이벤트는 다시 열 수 없습니다.'; end if;
  preserve_records := target.started_at <= now() or target.event_status = 'CLOSED';
  if actor is null or (
    (auth.uid() = '330488c9-cce1-4758-a70a-3ff63b676ea8'::uuid and public.current_site_role() = 'MAIN_ADMIN')
    or (not preserve_records and (
      public.current_site_role() in ('MAIN_ADMIN', 'ADMIN')
      or (public.current_site_role() = 'RULE_MASTER' and target.created_by = actor)
    ))
  ) is not true then raise exception '이벤트 취소 권한이 없습니다.'; end if;
  if target.event_status = 'CANCELLED' then return; end if;

  insert into public.notifications(recipient_id, type, title, message, link)
  select user_id, 'EVENT_CANCELLED', '이벤트 취소', target.title || ' 일정이 취소되었습니다.', '/events/' || target.id
  from (
    select user_id from public.event_participants where event_id = target.id
    union
    select user_id from public.event_waitlist where event_id = target.id
  ) recipients
  where target.event_status <> 'CLOSED' and (target.ended_at is null or target.ended_at >= now());

  if target.recurrence_series_id is not null then
    insert into public.event_recurrence_exceptions(series_id, exception_date, created_by)
    values (target.recurrence_series_id, target.recurrence_date, actor)
    on conflict (series_id, exception_date) do nothing;
  end if;

  if not preserve_records then
    delete from public.event_round_players where round_id in (
      select r.id from public.event_game_rounds r join public.event_game_sessions s on s.id = r.session_id where s.event_id = target.id
    );
    delete from public.event_game_rounds where session_id in (select id from public.event_game_sessions where event_id = target.id);
    delete from public.event_group_members where group_id in (select id from public.event_groups where event_id = target.id);
    delete from public.event_groups where event_id = target.id;
    delete from public.event_game_sessions where event_id = target.id;
    delete from public.event_staff where event_id = target.id;
    delete from public.event_waitlist where event_id = target.id;
    delete from public.event_participants where event_id = target.id;
  end if;
  update public.events set event_status = 'CANCELLED', closed_at = now() where id = target.id;

  if target.recurrence_series_id is not null then
    update public.events
    set volume_number = volume_number - 1,
        title = coalesce(recurrence_base_title, target.recurrence_base_title) || ' Vol.' || (volume_number - 1)
    where recurrence_series_id = target.recurrence_series_id
      and recurrence_date > target.recurrence_date
      and event_status <> 'CANCELLED';
    update public.events set volume_number = null where id = target.id;
  end if;
end;
$$;

create or replace function public.hard_delete_event(p_event_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  target public.events%rowtype;
begin
  select * into target from public.events where id = p_event_id for update;
  if not found then raise exception '이벤트를 찾을 수 없습니다.'; end if;
  if auth.uid() is null or public.is_main_admin() is not true then
    raise exception '메인 관리자만 이벤트를 삭제할 수 있습니다.';
  end if;
  if (target.started_at > now() and target.event_status <> 'CLOSED'
      or (auth.uid() = '330488c9-cce1-4758-a70a-3ff63b676ea8'::uuid and public.current_site_role() = 'MAIN_ADMIN')) is not true then
    raise exception '진행 중이거나 종료된 이벤트는 소유자만 삭제할 수 있습니다.';
  end if;

  if target.recurrence_series_id is not null then
    insert into public.event_recurrence_exceptions(series_id, exception_date, created_by)
    values (target.recurrence_series_id, target.recurrence_date, auth.uid())
    on conflict (series_id, exception_date) do nothing;
  end if;

  delete from public.event_round_players where round_id in (
    select r.id from public.event_game_rounds r join public.event_game_sessions s on s.id = r.session_id where s.event_id = target.id
  );
  delete from public.event_game_rounds where session_id in (select id from public.event_game_sessions where event_id = target.id);
  delete from public.event_group_members where group_id in (select id from public.event_groups where event_id = target.id);
  delete from public.event_groups where event_id = target.id;
  delete from public.event_game_sessions where event_id = target.id;
  delete from public.event_staff where event_id = target.id;
  delete from public.event_waitlist where event_id = target.id;
  delete from public.event_participants where event_id = target.id;
  delete from public.events where id = target.id;

  if target.recurrence_series_id is not null and target.event_status <> 'CANCELLED' then
    update public.events
    set volume_number = volume_number - 1,
        title = coalesce(recurrence_base_title, target.recurrence_base_title) || ' Vol.' || (volume_number - 1)
    where recurrence_series_id = target.recurrence_series_id
      and recurrence_date > target.recurrence_date
      and event_status <> 'CANCELLED';
  end if;
end;
$$;

revoke all on function public.set_event_cancelled(uuid,boolean), public.hard_delete_event(uuid) from public, anon;
grant execute on function public.set_event_cancelled(uuid,boolean), public.hard_delete_event(uuid) to authenticated;
commit;
