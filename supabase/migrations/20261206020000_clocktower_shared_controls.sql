begin;
alter function public.clocktower_live_command(uuid,text,jsonb) rename to clocktower_live_command_before_shared_controls;
revoke all on function public.clocktower_live_command_before_shared_controls(uuid,text,jsonb) from public,anon,authenticated;
create function public.clocktower_live_command(p_event_id uuid,p_action text,p_data jsonb default '{}') returns void language plpgsql security definer set search_path=public as $$
declare r public.clocktower_live_rooms;
begin
 if auth.uid() is null then raise exception '로그인이 필요합니다.';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_event_id::text,0));
 select * into r from public.clocktower_live_rooms where scope_id=p_event_id order by created_at desc,id desc limit 1 for update;
 if p_action in ('tb_night_control','host_end') then
  if r.id is null or r.id::text is distinct from p_data->>'room_id' or r.storyteller_id is distinct from auth.uid() then raise exception '이야기꾼만 진행할 수 있습니다.';end if;
  if (p_data->>'revision')::integer is distinct from r.flow_revision then raise exception '진행 상태가 변경되었습니다.';end if;
  if p_action='tb_night_control' then
   if r.script<>'TB' or r.phase<>'NIGHT' or (r.night_engine->>'night')::integer is distinct from r.night or (p_data->>'version')::integer is distinct from r.engine_version or r.night_engine->>'finished'='true' or coalesce(p_data->>'status','') not in ('running','paused') then raise exception '현재 밤의 진행 상태를 확인하세요.';end if;
   update public.clocktower_live_rooms set night_engine=jsonb_set(night_engine,'{nightPlayback}',jsonb_build_object('night',r.night,'status',p_data->>'status')),engine_version=engine_version+1 where id=r.id;
  else
   if r.phase not in ('NIGHT','DAY') or coalesce(p_data->>'winner','') not in ('GOOD','EVIL') or length(trim(coalesce(p_data->>'reason',''))) not between 1 and 1000 then raise exception '승리 진영과 판정 사유를 확인하세요.';end if;
   if exists(select 1 from public.clocktower_live_votes where room_id=r.id and status in ('WAITING','RUNNING')) then raise exception '진행 중인 투표를 먼저 완료하세요.';end if;
   perform public.clocktower_end_game(r.id,p_data->>'winner',trim(p_data->>'reason'));
   update public.clocktower_live_rooms set flow_revision=flow_revision+1,
    snv_state=case when script='SNV' and snv_state?'engine' then jsonb_set(snv_state,'{engine}',(snv_state->'engine')||jsonb_build_object('phase','ENDED','winner',p_data->>'winner','reason',trim(p_data->>'reason'),'running',false)) else snv_state end where id=r.id;
   perform public.clocktower_save_finished_result(r.id);
  end if;
  return;
 end if;
 if r.script='TB' and p_action='engine_next' and r.night_engine->'nightPlayback'->>'status'='paused' then raise exception '밤 능력 진행을 재개해 주세요.';end if;
 perform public.clocktower_live_command_before_shared_controls(p_event_id,p_action,p_data);
end $$;
revoke all on function public.clocktower_live_command(uuid,text,jsonb) from public,anon;
grant execute on function public.clocktower_live_command(uuid,text,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
