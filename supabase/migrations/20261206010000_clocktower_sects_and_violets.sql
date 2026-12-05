begin;
alter table public.clocktower_live_rooms drop constraint clocktower_live_rooms_script_check;
alter table public.clocktower_live_rooms add constraint clocktower_live_rooms_script_check check(script in ('TB','BMR','SNV'));
alter table public.clocktower_live_rooms add column snv_state jsonb not null default '{}';
create table public.clocktower_snv_claims(id uuid primary key default gen_random_uuid(),room_id uuid not null references public.clocktower_live_rooms(id) on delete cascade,day integer not null,actor uuid not null references auth.users(id),role text not null,body text not null,targets jsonb not null default '[]',guesses jsonb not null default '[]',status text not null default 'OPEN' check(status in ('OPEN','DONE')),created_at timestamptz not null default now());
alter table public.clocktower_snv_claims enable row level security;
revoke all on public.clocktower_snv_claims from public,anon,authenticated;
create index clocktower_snv_claims_room on public.clocktower_snv_claims(room_id,day);

create function public.clocktower_snv_role_kind(role text) returns text language sql immutable set search_path=public as $$
select case when role=any(array['시계공','꿈꾸는자','뱀조련사','수학자','꽃팔이소녀','포고꾼','예언자','백치천재','재봉사','철학자','화가','곡예사','현자']) then '주민'
when role=any(array['변종','이발사','사랑꾼','얼뜨기']) then '외지인'
when role=any(array['마녀','세레노버스','마귀할멈','사악한 쌍둥이']) then '하수인'
when role=any(array['팡구','비고르 모르티스','노다시','보르톡스']) then '악마' end $$;
revoke all on function public.clocktower_snv_role_kind(text) from public,anon,authenticated;
create function public.clocktower_snv_command_base(p_event_id uuid,p_action text,p_data jsonb default '{}') returns void language plpgsql security definer set search_path=public as $$
declare r public.clocktower_live_rooms;q public.clocktower_live_requests; m public.clocktower_live_members;mission public.clocktower_live_missions;
 uid uuid; picked uuid[]; actual text; shown text; kind text; options jsonb; answer jsonb; row_data jsonb; state_data jsonb; n integer; nt integer;no integer;nm integer;nd integer;adjustment integer;expected integer[];
 first_order text[]:=array['황혼','철학자','하수인 정보','악마 정보','뱀조련사','사악한 쌍둥이','마녀','세레노버스','시계공','꿈꾸는자','재봉사','수학자','새벽'];
 other_order text[]:=array['황혼','철학자','뱀조련사','마녀','세레노버스','마귀할멈','팡구','노다시','보르톡스','비고르 모르티스','이발사','사랑꾼','현자','꿈꾸는자','꽃팔이소녀','포고꾼','예언자','재봉사','곡예사','수학자','새벽'];
 steps text[];cursor_pos integer; candidate uuid;top_count integer;leaders integer;life text;faction text;
begin
 if auth.uid() is null then raise exception '로그인이 필요합니다.';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_event_id::text,0));
 if p_action='create' then
  perform public.clocktower_live_command_before_bmr(p_event_id,p_action,p_data);
  update public.clocktower_live_rooms set script='SNV' where scope_id=p_event_id and phase='SETUP' and exists(select 1 from public.events where id=p_event_id and title like '%화단에 꽃피운 이단%');
  return;
 end if;
 select * into r from public.clocktower_live_rooms where scope_id=p_event_id order by created_at desc,id desc limit 1 for update;
 if r.id is null or r.id::text is distinct from p_data->>'room_id' then raise exception '진행방이 바뀌었습니다. 새로고침해 주세요.';end if;
 if p_action='script_set' then
  if r.storyteller_id<>auth.uid() or r.phase<>'SETUP' or r.roles_released then raise exception '이야기꾼이 역할 배포 전에만 시나리오를 바꿀 수 있습니다.';end if;
  if coalesce(p_data->>'script','') not in ('TB','BMR','SNV') then raise exception '지원하는 시나리오를 선택해 주세요.';end if;
  if r.script=p_data->>'script' then return;end if;
  update public.clocktower_live_members set actual_role='',shown_role='',role_confirmed=false,bmr='{"life":"ALIVE","faction":"GOOD","drunk":false,"poisoned":false,"protected":false,"spent":false}',alive=true,public_alive=true where room_id=r.id;
  update public.clocktower_live_rooms set script=p_data->>'script',night_engine='{}',engine_version=engine_version+1,flow_revision=flow_revision+1,bmr_revision=bmr_revision+1,bmr_state='{"cursor":0,"notes":"","completed":false,"history":[]}' where id=r.id;return;
 end if;
 if r.script<>'SNV' then raise exception '화단에 꽃피운 이단 방이 아닙니다.';end if;
 if r.phase='ENDED' then raise exception '종료된 게임입니다.';end if;
 -- Shared actions retain the established privacy, permission and offline voting checks.
 if p_action=any(array['role_ack','roles_reset','ack','ack_offline','cancel','mission_offline','sync_participants','swap_seats','remove_member','vote_nominate','vote_start','vote_record','vote_finish','vote_cancel']) then
  perform public.clocktower_live_command_before_bmr(p_event_id,p_action,p_data);return;
 end if;
 if p_action='reply' then
  select * into q from public.clocktower_live_requests where room_id=r.id and id=(p_data->>'request_id')::uuid and user_id=auth.uid() for update;
  if q.id is null or q.status<>'OPEN' or r.phase<>'NIGHT' or q.night<>r.night then raise exception '현재 본인의 요청만 제출할 수 있습니다.';end if;
  options:=q.bmr_options;answer:=coalesce(p_data->'answer','{}');
  select coalesce(array_agg(value::uuid),'{}') into picked from jsonb_array_elements_text(coalesce(p_data->'targets','[]'));
  if coalesce((answer->>'pass')::boolean,false) then
   if not coalesce((options->>'pass')::boolean,false) or cardinality(picked)<>0 then raise exception '이번 능력은 건너뛸 수 없습니다.';end if;
  else
   if cardinality(picked)<>q.target_count or cardinality(picked)<>(select count(distinct x) from unnest(picked) x) then raise exception '서로 다른 대상을 지정된 수만큼 선택해 주세요.';end if;
   if exists(select 1 from unnest(picked) x where not exists(select 1 from public.clocktower_live_members where room_id=r.id and user_id=x)) or (not q.allow_self and auth.uid()=any(picked)) then raise exception '선택할 수 없는 참가자입니다.';end if;
   -- Do not validate private life here: a night death must not leak through an error.
   if coalesce((options->>'character')::boolean,false) and public.clocktower_snv_role_kind(answer->>'character') is null then raise exception '캐릭터를 선택해 주세요.';end if;
  end if;
  update public.clocktower_live_requests set targets=picked,bmr_answer=jsonb_build_object('pass',coalesce((answer->>'pass')::boolean,false),'character',case when coalesce((options->>'character')::boolean,false) then answer->>'character' else null end),status='SUBMITTED' where id=q.id;return;
 end if;
 if p_action='mission_complete' then
  select * into mission from public.clocktower_live_missions where room_id=r.id and id=(p_data->>'mission_id')::uuid and user_id=auth.uid() for update;
  if mission.id is null or r.phase<>'NIGHT' or mission.night<>r.night or mission.completed or clock_timestamp()<mission.available_at then raise exception '현재 도착한 미션만 완료할 수 있습니다.';end if;
  options:=coalesce(mission.challenge->'bmr_options','{}');answer:=coalesce(p_data->'selection','{}');
  if options='{}' then perform public.clocktower_live_command_before_bmr(p_event_id,p_action,p_data);return;end if;
  if not(coalesce((options->>'pass')::boolean,false) and coalesce((answer->>'pass')::boolean,false)) then
   if coalesce((options->>'character')::boolean,false) and public.clocktower_snv_role_kind(answer->>'character') is null then raise exception '캐릭터를 선택해 주세요.';end if;
   if mission.kind='SELECT' and (coalesce(cardinality(string_to_array(p_data->>'answer',',')),0)<>coalesce((mission.challenge->>'target_count')::integer,0) or (select count(distinct x) from unnest(string_to_array(p_data->>'answer',',')) x)<>coalesce((mission.challenge->>'target_count')::integer,0) or exists(select 1 from unnest(string_to_array(p_data->>'answer',',')) x where not exists(select 1 from public.clocktower_live_members where room_id=r.id and user_id::text=x))) then raise exception '안내에 맞게 선택해 주세요.';end if;
  end if;
  update public.clocktower_live_missions set completed=true where id=mission.id;return;
 end if;
 if r.storyteller_id<>auth.uid() then raise exception '이야기꾼만 진행할 수 있습니다.';end if;
 if (p_data->>'bmr_revision')::integer is distinct from r.bmr_revision then raise exception '진행 상태가 변경되었습니다. 새로고침 후 다시 확인해 주세요.';end if;
 steps:=case when r.night=1 then first_order else other_order end;cursor_pos:=coalesce((r.bmr_state->>'cursor')::integer,0);
 if p_action='bmr_save_roles' then
  if r.phase<>'SETUP' or r.roles_released or jsonb_typeof(p_data->'rows') is distinct from 'array' then raise exception '역할 배포 전만 배정을 저장할 수 있습니다.';end if;
  if jsonb_array_length(p_data->'rows')<>(select count(*) from public.clocktower_live_members where room_id=r.id) or (select count(distinct x->>'user_id') from jsonb_array_elements(p_data->'rows') x)<>jsonb_array_length(p_data->'rows') then raise exception '참가자 목록이 변경되었습니다.';end if;
  for row_data in select value from jsonb_array_elements(p_data->'rows') loop
   select * into r from public.clocktower_live_rooms where id=r.id;
   kind:=public.clocktower_snv_role_kind(row_data->>'actual_role');
   perform public.clocktower_snv_command_base(p_event_id,'bmr_member',row_data||jsonb_build_object('room_id',r.id,'bmr_revision',r.bmr_revision,'bmr',jsonb_build_object('life','ALIVE','faction',case when kind in ('하수인','악마') then 'EVIL' else 'GOOD' end)));
  end loop;
 elsif p_action='bmr_member' then
  if r.phase='SETUP' and r.roles_released then raise exception '준비로 돌아간 뒤 수정해 주세요.';end if;
  if exists(select 1 from public.clocktower_live_votes where room_id=r.id and status in ('WAITING','RUNNING')) then raise exception '투표를 마친 뒤 상태를 변경해 주세요.';end if;
  uid:=(p_data->>'user_id')::uuid;actual:=p_data->>'actual_role';shown:=p_data->>'shown_role';kind:=public.clocktower_snv_role_kind(actual);
  select * into m from public.clocktower_live_members where room_id=r.id and user_id=uid;
  if m.user_id is null or kind is null or (actual='미치광이' and public.clocktower_snv_role_kind(shown) is distinct from '악마') or (actual<>'미치광이' and shown is distinct from actual) then raise exception '배정된 참가자의 실제 역할과 표시 역할을 확인해 주세요.';end if;
  life:=p_data->'bmr'->>'life';faction:=p_data->'bmr'->>'faction';
  if coalesce(life,'') not in ('ALIVE','DEAD','ZOMBIE') or (life='ZOMBIE' and actual<>'좀비얼') or coalesce(faction,'') not in ('GOOD','EVIL') then raise exception '생존 상태와 진영을 확인해 주세요.';end if;
  if r.phase='SETUP' and (life<>'ALIVE' or faction<>case when kind in ('악마','하수인') then 'EVIL' else 'GOOD' end) then raise exception '준비 단계에는 기본 생존·진영으로 배정해 주세요.';end if;
  state_data:=jsonb_build_object('life',life,'faction',faction,'drunk',coalesce((p_data->'bmr'->>'drunk')::boolean,false),'poisoned',coalesce((p_data->'bmr'->>'poisoned')::boolean,false),'protected',coalesce((p_data->'bmr'->>'protected')::boolean,false),'spent',coalesce((p_data->'bmr'->>'spent')::boolean,false));
  update public.clocktower_live_members set actual_role=actual,shown_role=shown,bmr=state_data,alive=life='ALIVE',public_alive=case when r.phase in ('SETUP','DAY') then life='ALIVE' else public_alive end,notes=coalesce(p_data->>'notes',''),ghost_vote_used=case when life='ALIVE' and m.bmr->>'life'<>'ALIVE' then false else ghost_vote_used end where room_id=r.id and user_id=uid;

  if r.phase='NIGHT' and actual='건달' and m.bmr->>'faction' is distinct from faction then
   insert into public.clocktower_live_requests(room_id,user_id,night,prompt,target_count,status,result)
    values(r.id,uid,r.night,'소속 변경 안내',0,'RESOLVED',case when faction='EVIL' then '현재 당신은 악한 팀입니다.' else '현재 당신은 선한 팀입니다.' end);
  end if;
 elsif p_action='bmr_notes' then
  if length(coalesce(p_data->>'notes',''))>10000 then raise exception '진행 메모는 10000자까지입니다.';end if;
  update public.clocktower_live_rooms set bmr_state=jsonb_set(bmr_state,'{notes}',to_jsonb(coalesce(p_data->>'notes',''))) where id=r.id;
 elsif p_action='bmr_request' then
  if r.phase<>'NIGHT' then raise exception '밤에만 요청할 수 있습니다.';end if;
  if exists(select 1 from public.clocktower_live_requests where room_id=r.id and status in ('OPEN','SUBMITTED')) then raise exception '현재 선택을 먼저 전달하거나 취소해 주세요.';end if;
  options:=coalesce(p_data->'options','{}');
  if jsonb_typeof(options)<>'object' or length(options::text)>500 then raise exception '요청 형식이 올바르지 않습니다.';end if;
  options:=jsonb_build_object('character',coalesce((options->>'character')::boolean,false),'pass',coalesce((options->>'pass')::boolean,false),'living',coalesce((options->>'living')::boolean,false),'dead',coalesce((options->>'dead')::boolean,false));
  n:=(p_data->>'target_count')::integer;
  insert into public.clocktower_live_requests(room_id,user_id,night,prompt,target_count,allow_self,status,bmr_options)
   values(r.id,(p_data->>'user_id')::uuid,r.night,trim(p_data->>'prompt'),n,coalesce((p_data->>'allow_self')::boolean,true),case when n=0 and not (options->>'character')::boolean and not (options->>'pass')::boolean then 'SUBMITTED' else 'OPEN' end,options);
 elsif p_action='bmr_resolve' then
  select * into q from public.clocktower_live_requests where room_id=r.id and id=(p_data->>'request_id')::uuid for update;
  if q.id is null or q.night<>r.night or r.phase<>'NIGHT' or q.status<>'SUBMITTED' then raise exception '현재 제출된 요청만 전달할 수 있습니다.';end if;
  if length(trim(coalesce(p_data->>'result',''))) not between 1 and 2000 then raise exception '전달할 결과를 입력해 주세요.';end if;
  update public.clocktower_live_requests set status='RESOLVED',result=trim(p_data->>'result') where id=q.id;
 elsif p_action='bmr_step' then
  if r.phase<>'NIGHT' or coalesce((r.bmr_state->>'completed')::boolean,false) then raise exception '진행할 밤 차례가 없습니다.';end if;
  if exists(select 1 from public.clocktower_live_requests where room_id=r.id and status in ('OPEN','SUBMITTED')) then raise exception '선택을 전달하거나 취소한 뒤 다음 차례로 넘어가세요.';end if;
  if length(trim(coalesce(p_data->>'note',''))) not between 1 and 1000 then raise exception '판정 또는 건너뛴 사유를 기록해 주세요.';end if;
  update public.clocktower_live_rooms set bmr_state=bmr_state||jsonb_build_object('cursor',least(cursor_pos+1,cardinality(steps)-1),'completed',cursor_pos=cardinality(steps)-1,'history',coalesce(bmr_state->'history','[]')||jsonb_build_array(jsonb_build_object('night',r.night,'step',steps[cursor_pos+1],'note',p_data->>'note'))) where id=r.id;
 elsif p_action='flow_next' then
  if (p_data->>'revision')::integer is distinct from r.flow_revision then raise exception '이미 단계가 변경되었습니다.';end if;
  if exists(select 1 from public.clocktower_live_votes where room_id=r.id and status in ('WAITING','RUNNING')) then raise exception '투표를 먼저 마쳐 주세요.';end if;
  if r.phase='SETUP' then
   select count(*),count(*) filter(where public.clocktower_snv_role_kind(actual_role)='주민'),count(*) filter(where public.clocktower_snv_role_kind(actual_role)='외지인'),count(*) filter(where public.clocktower_snv_role_kind(actual_role)='하수인'),count(*) filter(where public.clocktower_snv_role_kind(actual_role)='악마') into n,nt,no,nm,nd from public.clocktower_live_members where room_id=r.id;
   if n not between 5 and 15 or nt+no+nm+nd<>n or (select count(distinct actual_role) from public.clocktower_live_members where room_id=r.id)<>n then raise exception '5~15명의 서로 다른 역할을 배정해 주세요.';end if;
   expected:=case n when 5 then array[3,0,1,1] when 6 then array[3,1,1,1] when 7 then array[5,0,1,1] when 8 then array[5,1,1,1] when 9 then array[5,2,1,1] when 10 then array[7,0,2,1] when 11 then array[7,1,2,1] when 12 then array[7,2,2,1] when 13 then array[9,0,3,1] when 14 then array[9,1,3,1] else array[9,2,3,1] end;
   adjustment:=no-expected[2];
   if nm<>expected[3] or nd<>1 or nt<>expected[1]-adjustment or adjustment<>(case when exists(select 1 from public.clocktower_live_members where room_id=r.id and actual_role='팡구') then 1 when expected[2]>0 and exists(select 1 from public.clocktower_live_members where room_id=r.id and actual_role='비고르 모르티스') then -1 else 0 end) then raise exception '인원 구성과 악마의 외지인 조정을 확인해 주세요.';end if;
   if not r.roles_released then
    update public.clocktower_live_rooms set roles_released=true,flow_revision=flow_revision+1,bmr_revision=bmr_revision+1 where id=r.id;
    update public.clocktower_live_members set role_confirmed=false where room_id=r.id;return;
   end if;
   if exists(select 1 from public.clocktower_live_members where room_id=r.id and not role_confirmed) then raise exception '전원 역할 확인을 기다려 주세요.';end if;
   update public.clocktower_live_rooms set phase='NIGHT',night=1,bmr_state=bmr_state||'{"cursor":0,"completed":false}',night_started_at=clock_timestamp() where id=r.id;
  elsif r.phase='NIGHT' then
   if not coalesce((r.bmr_state->>'completed')::boolean,false) then raise exception '새벽까지 밤 차례를 완료해 주세요.';end if;
   if exists(select 1 from public.clocktower_live_requests where room_id=r.id and (status in ('OPEN','SUBMITTED') or (status='RESOLVED' and not acknowledged))) or exists(select 1 from public.clocktower_live_missions where room_id=r.id and night=r.night and not completed) then raise exception '전달한 결과와 공통 미션을 모두 확인해야 합니다.';end if;
   update public.clocktower_live_members set public_alive=alive where room_id=r.id;
   update public.clocktower_live_rooms set phase='DAY',day_stage='PRIVATE' where id=r.id;
  elsif r.day_stage='PRIVATE' then
   update public.clocktower_live_rooms set day_stage='NOMINATIONS' where id=r.id;
  else
   select max(x.n) into top_count from (select (select count(*) from jsonb_each(ballots) b where b.value='true') n from public.clocktower_live_votes where room_id=r.id and day=r.night and status='DONE') x;
   select count(*) into leaders from public.clocktower_live_votes v where v.room_id=r.id and v.day=r.night and v.status='DONE' and (select count(*) from jsonb_each(v.ballots) b where b.value='true')=top_count;
   if leaders=1 then select nominee into candidate from public.clocktower_live_votes v where v.room_id=r.id and v.day=r.night and v.status='DONE' and top_count>=v.threshold and (select count(*) from jsonb_each(v.ballots) b where b.value='true')=top_count;end if;
   if candidate::text is distinct from nullif(p_data->>'execution','') or coalesce((p_data->>'reviewed')::boolean,false) is not true then raise exception '처형 후보와 보호·주모자·승리 판정을 확인해 주세요.';end if;
   if candidate is not null then
    select * into m from public.clocktower_live_members where room_id=r.id and user_id=candidate;
    life:=p_data->>'execution_life';
    if coalesce(life,'') not in ('ALIVE','DEAD','ZOMBIE') or (life='ZOMBIE' and m.actual_role<>'좀비얼') or (m.bmr->>'life'='DEAD' and life<>'DEAD') then raise exception '처형 후 실제 상태를 확인해 주세요.';end if;
    update public.clocktower_live_members set alive=life='ALIVE',public_alive=life='ALIVE',bmr=jsonb_set(bmr,'{life}',to_jsonb(life)) where room_id=r.id and user_id=candidate;
   end if;
   update public.clocktower_live_rooms set phase='NIGHT',night=night+1,night_started_at=clock_timestamp(),bmr_state=bmr_state||jsonb_build_object('cursor',0,'completed',false,'history',coalesce(bmr_state->'history','[]')||jsonb_build_array(jsonb_build_object('night',r.night,'step','낮 종료','note',coalesce(p_data->>'note','')||' / 처형 후보: '||coalesce(candidate::text,'없음')))) where id=r.id;
  end if;
  update public.clocktower_live_rooms set flow_revision=flow_revision+1 where id=r.id;
  select * into r from public.clocktower_live_rooms where id=r.id;
  if r.phase='NIGHT' then perform public.clocktower_make_missions(r,1);end if;
 elsif p_action='bmr_end' then
  if coalesce(p_data->>'winner','') not in ('GOOD','EVIL') or length(trim(coalesce(p_data->>'reason',''))) not between 1 and 1000 then raise exception '승리 진영과 판정 사유를 선택해 주세요.';end if;
  if r.phase='SETUP' then raise exception '시작 전 게임은 승리 기록을 만들 수 없습니다.';end if;
  perform public.clocktower_end_game(r.id,p_data->>'winner',p_data->>'reason');
 else raise exception '화단에 꽃피운 이단 전용 진행 화면을 이용해 주세요.';
 end if;
 update public.clocktower_live_rooms set bmr_revision=bmr_revision+1 where id=r.id;
 if p_action=any(array['bmr_member','bmr_resolve','bmr_step','flow_next','bmr_end']) then
  insert into public.clocktower_recap_entries(room_id,night,phase,title,details) values(r.id,r.night,r.phase,'화단에 꽃피운 이단 · '||p_action,jsonb_build_array(case p_action when 'bmr_member' then public.clocktower_recap_name(r.id,(p_data->>'user_id')::uuid)||' · '||(p_data->'bmr'->>'life')||' / '||(p_data->'bmr'->>'faction') when 'bmr_resolve' then public.clocktower_recap_name(r.id,q.user_id)||' · 전달: '||(p_data->>'result') when 'bmr_step' then steps[cursor_pos+1]||' · '||(p_data->>'note') when 'bmr_end' then p_data->>'reason' else '진행 단계 변경 · '||coalesce(p_data->>'note','') end));
 end if;
end $$;

revoke all on function public.clocktower_snv_command_base(uuid,text,jsonb) from public,anon,authenticated;
alter function public.clocktower_live_snapshot(uuid) rename to clocktower_live_snapshot_before_snv;
revoke all on function public.clocktower_live_snapshot_before_snv(uuid) from public,anon,authenticated;
create function public.clocktower_live_snapshot(p_event_id uuid) returns jsonb language plpgsql security definer set search_path=public as $$
declare s jsonb;r public.clocktower_live_rooms;roster jsonb;
begin
 s:=public.clocktower_live_snapshot_before_snv(p_event_id);
 if s->'room' is null or s->'room'='null'::jsonb then return s;end if;
 select * into r from public.clocktower_live_rooms where id=(s->'room'->>'id')::uuid;
 if r.script='SNV' then
  select jsonb_agg(x.value||case when r.storyteller_id=auth.uid() then jsonb_build_object('bmr',m.bmr)
   when m.user_id=auth.uid() and r.roles_released then jsonb_build_object('faction',m.bmr->>'faction') else '{}'::jsonb end order by x.ordinality)
   into roster from jsonb_array_elements(s->'members') with ordinality x(value,ordinality) join public.clocktower_live_members m on m.room_id=r.id and m.user_id::text=x.value->>'user_id';
  s:=jsonb_set(s,'{members}',coalesce(roster,'[]'));
  if r.storyteller_id=auth.uid() then s:=s||jsonb_build_object('snv',r.snv_state,'bmr_revision',r.bmr_revision);end if;
  s:=s||jsonb_build_object('snv_claims',coalesce((select jsonb_agg(jsonb_build_object('id',c.id,'actor',c.actor,'role',c.role,'text',c.body,'targets',c.targets,'guesses',c.guesses,'status',c.status) order by c.created_at) from public.clocktower_snv_claims c where c.room_id=r.id and c.day=r.night and (r.storyteller_id=auth.uid() or c.actor=auth.uid() or c.role in ('곡예사','얼뜨기'))),'[]'::jsonb));
 end if;return s;
end $$;
revoke all on function public.clocktower_live_snapshot(uuid) from public,anon;
grant execute on function public.clocktower_live_snapshot(uuid) to authenticated;

create function public.clocktower_snv_commit(p_event_id uuid,p_data jsonb) returns void language plpgsql security definer set search_path=public as $$
declare r public.clocktower_live_rooms;e jsonb;old jsonb;x jsonb;spec jsonb;proj jsonb;m public.clocktower_live_members;q public.clocktower_live_requests;next_phase text;next_night integer;candidate uuid;highest integer;leaders integer;
begin
 if auth.uid() is null then raise exception '로그인이 필요합니다.';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_event_id::text,0));
 select * into r from public.clocktower_live_rooms where scope_id=p_event_id order by created_at desc,id desc limit 1 for update;
 if r.id is null or r.id::text is distinct from p_data->>'room_id' or r.storyteller_id is distinct from auth.uid() or r.script<>'SNV' then raise exception '현재 방의 이야기꾼만 판정할 수 있습니다.';end if;
 if r.phase not in ('NIGHT','DAY') then raise exception '진행 중인 게임만 판정할 수 있습니다.';end if;
 if (p_data->>'bmr_revision')::integer is distinct from r.bmr_revision or (p_data->>'revision')::integer is distinct from r.flow_revision then raise exception '다른 판정이 먼저 저장되었습니다.';end if;
 if exists(select 1 from public.clocktower_live_votes where room_id=r.id and status in ('WAITING','RUNNING')) and p_data->>'operation' is distinct from 'nomination' then raise exception '진행 중인 투표를 완료하세요.';end if;
 if p_data->>'claim_id' is not null then
  update public.clocktower_snv_claims set status='DONE' where id=(p_data->>'claim_id')::uuid and room_id=r.id and day=r.night and status='OPEN';
  if not found then raise exception '이미 처리되었거나 변경된 선언입니다.';end if;
 end if;
 e:=p_data->'engine';old:=r.snv_state->'engine';next_phase:=e->>'phase';next_night:=(e->>'night')::integer;
 if jsonb_typeof(e) is distinct from 'object' or e->>'version' is distinct from '1' or octet_length(e::text)>500000 or coalesce(next_phase,'') not in ('NIGHT','DAY','ENDED') or next_night is null or next_night not between r.night and r.night+1 then raise exception '판정 상태가 올바르지 않습니다.';end if;
 if old is null and (r.phase<>'NIGHT' or r.night<>1) then raise exception '첫 밤에만 초기화할 수 있습니다.';end if;
 if next_night>r.night and exists(select 1 from public.clocktower_live_requests where room_id=r.id and status='RESOLVED' and not acknowledged) then raise exception '전달한 낮 결과를 확인해 주세요.';end if;
 if next_night>r.night and exists(select 1 from public.clocktower_snv_claims where room_id=r.id and day=r.night and status='OPEN') then raise exception '접수된 낮 선언을 먼저 확인해 주세요.';end if;
 if next_night>r.night and (r.phase<>'DAY' or next_phase<>'NIGHT') then raise exception '낮 종료 후에만 다음 밤을 시작하세요.';end if;
 if p_data->>'operation'='execution' then
  if r.phase<>'DAY' or r.day_stage<>'NOMINATIONS' then raise exception '지목 단계가 아닙니다.';end if;
  select max(x.n) into highest from (select (select count(*) from jsonb_each(ballots) b where b.value='true') n from public.clocktower_live_votes where room_id=r.id and day=r.night and status='DONE') x;
  select count(*) into leaders from public.clocktower_live_votes v where room_id=r.id and day=r.night and status='DONE' and (select count(*) from jsonb_each(v.ballots) b where b.value='true')=highest;
  if leaders=1 then select nominee into candidate from public.clocktower_live_votes v where room_id=r.id and day=r.night and status='DONE' and highest>=threshold and (select count(*) from jsonb_each(v.ballots) b where b.value='true')=highest;end if;
  if candidate::text is distinct from nullif(p_data->>'execution','') then raise exception '처형 후보가 변경되었습니다.';end if;
 end if;
 if r.phase='NIGHT' and next_phase='DAY' then
  if not coalesce((old->>'finished')::boolean,false) or old?'review' or old?'waiting' then raise exception '밤 판정을 먼저 완료하세요.';end if;
  if exists(select 1 from public.clocktower_live_requests where room_id=r.id and (status in ('OPEN','SUBMITTED') or status='RESOLVED' and not acknowledged)) or exists(select 1 from public.clocktower_live_missions where room_id=r.id and night=r.night and not completed) then raise exception '참가자의 결과와 미션 확인을 기다려 주세요.';end if;
 end if;
 if p_data->>'request_id' is not null then
  select * into q from public.clocktower_live_requests where room_id=r.id and id=(p_data->>'request_id')::uuid for update;
  if q.id is null or q.status<>'SUBMITTED' or q.night<>r.night or q.bmr_options->>'engine_key' is distinct from coalesce(old->'waiting'->>'key',old->'review'->'task'->>'key') or to_jsonb(q.targets) is distinct from p_data->'targets' or q.bmr_answer is distinct from p_data->'answer' then raise exception '이미 처리되었거나 변경된 요청입니다.';end if;
 end if;
 if jsonb_typeof(e->'players') is distinct from 'array' or jsonb_array_length(e->'players')<>(select count(*) from public.clocktower_live_members where room_id=r.id) or (select count(distinct value->>'id') from jsonb_array_elements(e->'players'))<>jsonb_array_length(e->'players') then raise exception '참가자 목록이 변경되었습니다.';end if;
 if jsonb_typeof(p_data->'projection') is distinct from 'array' or jsonb_array_length(p_data->'projection')<>jsonb_array_length(e->'players') or (select count(distinct value->>'user_id') from jsonb_array_elements(p_data->'projection'))<>jsonb_array_length(e->'players') then raise exception '상태 목록을 확인하세요.';end if;
 for x in select value from jsonb_array_elements(e->'players') loop
  select * into m from public.clocktower_live_members where room_id=r.id and user_id=(x->>'id')::uuid;
  select value->'bmr' into proj from jsonb_array_elements(p_data->'projection') where value->>'user_id'=x->>'id';
  if m.user_id is null or public.clocktower_snv_role_kind(x->>'role') is null or coalesce(x->>'faction','') not in ('GOOD','EVIL') or jsonb_typeof(x->'alive') is distinct from 'boolean' or proj is null or proj->>'faction' is distinct from x->>'faction' or proj->>'life' is distinct from (case when (x->>'alive')::boolean then 'ALIVE' else 'DEAD' end) then raise exception '역할 또는 상태를 확인하세요.';end if;
  update public.clocktower_live_members set actual_role=x->>'role',shown_role=x->>'role',bmr=proj,alive=(x->>'alive')::boolean,public_alive=case when r.phase='DAY' or next_phase in ('DAY','ENDED') then (x->>'alive')::boolean else public_alive end,ghost_vote_used=case when not m.alive and (x->>'alive')::boolean then false else ghost_vote_used end where room_id=r.id and user_id=m.user_id;
 end loop;
 spec:=e->'out'->'request';
 if spec is not null then
  if exists(select 1 from public.clocktower_live_requests where room_id=r.id and status in ('OPEN','SUBMITTED')) then raise exception '기존 요청을 먼저 완료하세요.';end if;
  if spec->>'user_id' is distinct from e->'waiting'->>'actor' or spec->'options'->>'engine_key' is distinct from e->'waiting'->>'key' then raise exception '요청 차례를 확인하세요.';end if;
  insert into public.clocktower_live_requests(room_id,user_id,night,prompt,target_count,allow_self,status,bmr_options) values(r.id,(spec->>'user_id')::uuid,r.night,spec->>'prompt',(spec->>'target_count')::integer,(spec->>'allow_self')::boolean,'OPEN',spec->'options');
 end if;
 if e->'out'?'resolve' then
  if q.id is null or q.id::text is distinct from e->'out'->'resolve'->>'id' then raise exception '전달할 요청을 확인하세요.';end if;
  update public.clocktower_live_requests set status='RESOLVED',result=e->'out'->'resolve'->>'result' where id=q.id;
 end if;
 if e->'out'?'retry' then
  if q.id is null then raise exception '다시 받을 요청이 없습니다.';end if;
  update public.clocktower_live_requests set status='OPEN',targets='{}',bmr_answer='{}',prompt=e->'out'->>'retry' where id=q.id;
 end if;
 for x in select value from jsonb_array_elements(coalesce(e->'out'->'notices','[]')) loop
  insert into public.clocktower_live_requests(room_id,user_id,night,prompt,target_count,status,result) values(r.id,(x->>'user_id')::uuid,r.night,'비공개 안내',0,'RESOLVED',x->>'result');
 end loop;
 update public.clocktower_live_rooms set snv_state=snv_state||jsonb_build_object('engine',e-'out'),bmr_revision=bmr_revision+1,flow_revision=flow_revision+1,phase=case when next_phase='ENDED' then r.phase else next_phase end,night=next_night,day_stage=case when r.phase='NIGHT' and next_phase='DAY' then 'PRIVATE' else day_stage end,night_started_at=case when next_night>r.night then clock_timestamp() else night_started_at end where id=r.id;
 if next_night>r.night then select * into r from public.clocktower_live_rooms where id=r.id;perform public.clocktower_make_missions(r,1);end if;
 if next_phase='ENDED' then
  if coalesce(e->>'winner','') not in ('GOOD','EVIL') or length(trim(coalesce(e->>'reason','')))=0 then raise exception '승리 사유를 확인하세요.';end if;
  perform public.clocktower_end_game(r.id,e->>'winner',e->>'reason');
 end if;
 select coalesce(jsonb_agg(value order by ordinality),'[]') into x from jsonb_array_elements(coalesce(e->'log','[]')) with ordinality where ordinality>jsonb_array_length(coalesce(old->'log','[]'));
 if jsonb_array_length(x)>0 then insert into public.clocktower_recap_entries(room_id,night,phase,title,details) values(r.id,r.night,r.phase,'화단에 꽃피운 이단 판정',x);end if;
end $$;
revoke all on function public.clocktower_snv_commit(uuid,jsonb) from public,anon,authenticated;

alter function public.clocktower_live_command(uuid,text,jsonb) rename to clocktower_live_command_before_snv;
revoke all on function public.clocktower_live_command_before_snv(uuid,text,jsonb) from public,anon,authenticated;
create function public.clocktower_live_command(p_event_id uuid,p_action text,p_data jsonb default '{}') returns void language plpgsql security definer set search_path=public as $$
declare r public.clocktower_live_rooms;
begin
 if auth.uid() is null then raise exception '로그인이 필요합니다.';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_event_id::text,0));
 select * into r from public.clocktower_live_rooms where scope_id=p_event_id order by created_at desc,id desc limit 1 for update;
 if p_action='create' then
  perform public.clocktower_live_command_before_snv(p_event_id,p_action,p_data);
  update public.clocktower_live_rooms set script='SNV' where scope_id=p_event_id and phase='SETUP' and exists(select 1 from public.events where id=p_event_id and title like '%화단에 꽃피운 이단%');return;
 end if;
 if r.id is null or r.id::text is distinct from p_data->>'room_id' then raise exception '진행방이 변경되었습니다.';end if;
 if p_action='script_set' and (r.script='SNV' or p_data->>'script'='SNV') then
  if r.storyteller_id is distinct from auth.uid() or r.phase<>'SETUP' or r.roles_released then raise exception '이야기꾼이 역할 배포 전에만 변경할 수 있습니다.';end if;
  if coalesce(p_data->>'script','') not in ('TB','BMR','SNV') then raise exception '시나리오를 선택하세요.';end if;
  update public.clocktower_live_members set actual_role='',shown_role='',role_confirmed=false,alive=true,public_alive=true,bmr='{"life":"ALIVE","faction":"GOOD","drunk":false,"poisoned":false,"protected":false,"spent":false}' where room_id=r.id;
  update public.clocktower_live_rooms set script=p_data->>'script',snv_state='{}',night_engine='{}',engine_version=engine_version+1,bmr_state='{"automated":true,"cursor":0,"completed":false}',bmr_revision=bmr_revision+1,flow_revision=flow_revision+1 where id=r.id;return;
 end if;
 if r.script<>'SNV' then perform public.clocktower_live_command_before_snv(p_event_id,p_action,p_data);return;end if;
 if p_action='snv_commit' then perform public.clocktower_snv_commit(p_event_id,p_data);return;end if;
 if p_action='snv_day_submit' then
  if r.phase<>'DAY' or not exists(select 1 from public.clocktower_live_members where room_id=r.id and user_id=auth.uid()) then raise exception '낮에 참가자만 선언할 수 있습니다.';end if;
  if coalesce(p_data->>'role','') not in ('화가','백치천재','곡예사','얼뜨기') or length(trim(coalesce(p_data->>'text',''))) not between 1 and 2000 or jsonb_typeof(p_data->'targets') is distinct from 'array' or jsonb_typeof(p_data->'guesses') is distinct from 'array' or jsonb_array_length(p_data->'guesses')>5 then raise exception '선언 내용을 확인하세요.';end if;
  if exists(select 1 from public.clocktower_snv_claims where room_id=r.id and day=r.night and actor=auth.uid() and role=p_data->>'role' and status='OPEN') then raise exception '이야기꾼이 이전 선언을 확인 중입니다.';end if;
  if exists(select 1 from jsonb_array_elements(p_data->'guesses') g where public.clocktower_snv_role_kind(g->>'role') is null or not exists(select 1 from public.clocktower_live_members where room_id=r.id and user_id::text=g->>'id')) then raise exception '추측의 참가자와 캐릭터를 확인하세요.';end if;
  if p_data->>'role'='얼뜨기' and (jsonb_array_length(p_data->'targets')<>1 or not exists(select 1 from public.clocktower_live_members where room_id=r.id and user_id::text=p_data->'targets'->>0 and public_alive)) then raise exception '생존자 한 명을 선택하세요.';end if;
  insert into public.clocktower_snv_claims(room_id,day,actor,role,body,targets,guesses) values(r.id,r.night,auth.uid(),p_data->>'role',trim(p_data->>'text'),p_data->'targets',p_data->'guesses');return;
 end if;
 if p_action='vote_start' and exists(select 1 from public.clocktower_live_votes v where v.room_id=r.id and v.id::text=p_data->>'vote_id' and not coalesce(r.snv_state->'engine'->'done','[]') ? ('nom:'||v.id::text)) then raise exception '이야기꾼이 지목 시 능력을 먼저 확인해야 합니다.';end if;
 if p_action='vote_nominate' and coalesce(r.snv_state->'engine'->'executed','[]') @> to_jsonb(array[r.night]) then raise exception '오늘 처형이 완료되었습니다. 다음 밤을 시작해 주세요.';end if;

 if p_action=any(array['reply','mission_complete','role_ack','roles_reset','ack','ack_offline','mission_offline','vote_nominate','vote_start','vote_record','vote_finish','vote_cancel']) then
  if p_action like 'vote_%' and (r.snv_state->'engine'?'review' or r.snv_state->'engine'?'waiting') then raise exception '능력 판정을 먼저 완료해 주세요.';end if;
  perform public.clocktower_snv_command_base(p_event_id,p_action,p_data);return;
 end if;
 if p_action='flow_next' and r.phase='DAY' and r.day_stage='PRIVATE' then perform public.clocktower_snv_command_base(p_event_id,p_action,p_data);return;end if;
 if r.phase<>'SETUP' then raise exception '화단에 꽃피운 이단 판정 화면을 이용해 주세요.';end if;
 if p_action not in ('bmr_save_roles','bmr_member','flow_next','sync_participants','swap_seats','remove_member') then raise exception '지원하지 않는 준비 작업입니다.';end if;
 perform public.clocktower_snv_command_base(p_event_id,p_action,p_data);
end $$;
revoke all on function public.clocktower_live_command(uuid,text,jsonb) from public,anon;
grant execute on function public.clocktower_live_command(uuid,text,jsonb) to authenticated;

-- Extend shared infrastructure without changing the TB/BMR reducers.
do $$ declare f text;begin
 f:=pg_get_functiondef('public.clocktower_world_rooms(text,uuid,jsonb)'::regprocedure);
 f:=replace(f,'''TB'',''BMR''','''TB'',''BMR'',''SNV''');execute f;
 f:=pg_get_functiondef('public.clocktower_cover_missions()'::regprocedure);
 f:=replace(f,'script=''BMR''','script in (''BMR'',''SNV'')');execute f;
 f:=pg_get_functiondef('public.clocktower_save_finished_result(uuid)'::regprocedure);
 f:=replace(f,'kind:=case when r.script=''BMR''','kind:=case when r.script=''SNV'' then public.clocktower_snv_role_kind(m.actual_role) when r.script=''BMR''');
 f:=replace(f,'faction:=case when r.script=''BMR''','faction:=case when r.script in (''BMR'',''SNV'')');
 f:=replace(f,'case when r.script=''BMR'' then ''피로 물든 달 · ''','case when r.script=''SNV'' then ''화단에 꽃피운 이단 · '' when r.script=''BMR'' then ''피로 물든 달 · ''');execute f;
end $$;
notify pgrst,'reload schema';
commit;
