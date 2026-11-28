create table public.mystery_event_live (
  event_id uuid primary key references public.events(id) on delete cascade,
  gm_id uuid not null,
  phase integer not null default 0,
  deadline bigint,
  roles jsonb not null default '[]',
  cards jsonb not null default '[]',
  players jsonb not null default '{}',
  runoff jsonb not null default '[]',
  vote_round integer not null default 1,
  convicted integer,
  resolution_config jsonb,
  resolution_log jsonb not null default '[]',
  ending jsonb not null default '[]'
);
alter table public.mystery_event_live enable row level security;
revoke all on public.mystery_event_live from anon, authenticated;

create or replace function public.resolve_mystery_actions(
  p_roles jsonb, p_players jsonb, p_convicted integer, p_config jsonb
) returns jsonb language plpgsql immutable set search_path = '' as $$
declare
  states jsonb := '{}';
  results jsonb := '[]';
  endings jsonb := '[]';
  turn record;
  member record;
  rule jsonb;
  option jsonb;
  subject integer;
  subject_state jsonb;
  effect jsonb;
  success boolean;
begin
  if p_convicted is null then return jsonb_build_object('log',results,'ending',endings); end if;
  for member in select (value->>'role')::integer as idx from jsonb_each(p_players) loop
    states := states || jsonb_build_object(member.idx::text,
      coalesce(p_roles->member.idx->'initialState','{}') || jsonb_build_object('convicted',member.idx=p_convicted));
  end loop;
  for turn in
    select (value->>'role')::integer as idx, value
    from jsonb_each(p_players)
    order by coalesce((p_roles->((value->>'role')::integer)->>'actionOrder')::integer,32767), (value->>'role')::integer
  loop
    option := p_roles->turn.idx->'actions'->((turn.value->>'actionChoice')::integer);
    subject := coalesce((turn.value->>'actionTarget')::integer,turn.idx);
    effect := coalesce(option->'setState','{}');
    subject_state := coalesce(states->subject::text,'{}');
    success := option is not null
      and (states->turn.idx::text) @> coalesce(option->'requireActor','{}')
      and subject_state @> coalesce(option->'requireSubject','{}');
    if success then
      states := jsonb_set(states,array[subject::text],subject_state||effect);
    end if;
    results := results || jsonb_build_array(jsonb_build_object(
      'role',p_roles->turn.idx->>'name','action',turn.value->>'action',
      'result',case when option is null then '실행한 행동 없음' when success then coalesce(option->>'successText','행동 성공') else coalesce(option->>'failureText','조건이 맞지 않아 행동 실패') end));
  end loop;
  for rule in select value from jsonb_array_elements(p_config->'endings') loop
    if not exists(select 1 from jsonb_each(coalesce(rule->'when','{}')) c
      where not (coalesce(states->c.key,'{}') @> c.value)) then
      endings := jsonb_build_array(case when p_convicted=(p_config->>'culpritRole')::integer then 'A' else 'B' end, rule->>'video');
      exit;
    end if;
  end loop;
  return jsonb_build_object('log',results,'ending',endings);
end;
$$;
revoke all on function public.resolve_mystery_actions(jsonb,jsonb,integer,jsonb) from public, anon, authenticated;

create or replace function public.mystery_event_step(p_event_id uuid, p_input jsonb default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  host boolean;
  can_open boolean;
  enrolled boolean;
  solo boolean := p_event_id='eaa7b6c3-8435-4f18-9544-318325b51f27'::uuid;
  room public.mystery_event_live%rowtype;
  me jsonb;
  item jsonb;
  recipient text;
  sender text;
  other jsonb;
  held jsonb;
  action_options jsonb;
  action_name text;
  leaders jsonb;
  resolved jsonb;
  idx integer;
  role_idx integer;
  now_ms bigint := floor(extract(epoch from clock_timestamp()) * 1000);
  labels text[] := array['대기실','오프닝','캐릭터 읽기','첫 번째 조사','첫 번째 토론','두 번째 조사','최종 토론','투표','행동','결말'];
begin
  if uid is null or not exists (
    select 1 from public.events e join public.murder_mysteries w on w.id=e.murder_mystery_id
    where e.id=p_event_id and e.event_kind='MURDER_MYSTERY' and trim(w.title)='늑대인간 마을의 축제'
  ) then raise exception '플레이 가능한 일정이 아닙니다.'; end if;
  can_open := coalesce(public.current_site_role() in ('MAIN_ADMIN','ADMIN'),false);
  enrolled := exists(select 1 from public.event_participants where event_id=p_event_id and user_id=uid);
  if p_input->>'type'='open' then
    if not can_open then raise exception '메인 관리자 또는 관리자만 방을 열 수 있습니다.'; end if;
    insert into public.mystery_event_live(event_id,gm_id) values(p_event_id,uid) on conflict do nothing;
  end if;
  if p_input is not null then
    select * into room from public.mystery_event_live where event_id=p_event_id for update;
  else
    select * into room from public.mystery_event_live where event_id=p_event_id;
  end if;
  host := coalesce(room.gm_id=uid,false);
  if not host and not enrolled and not can_open then raise exception '일정에 참가한 멤버만 입장할 수 있습니다.'; end if;
  if room.event_id is null then
    if p_input is not null then raise exception '관리자가 방을 열 때까지 기다려 주세요.'; end if;
    return jsonb_build_object('opened',false,'canOpen',can_open,'host',false,'phase',0,'label','방 열기 대기',
      'roles','[]'::jsonb,'taken','[]'::jsonb,'clues','[]'::jsonb,'ending','[]'::jsonb,'audience','[]'::jsonb);
  end if;
  if p_input is not null then
    me := room.players -> uid::text;
    case p_input->>'type'
    when 'open' then null;
    when 'setup' then
      if not host or room.phase<>0 or room.players<>'{}' then raise exception '참가 전에 진행자가 설정하세요.'; end if;
      if jsonb_typeof(p_input->'roles') is distinct from 'array' or jsonb_typeof(p_input->'cards') is distinct from 'array' then raise exception '역할과 카드 목록을 입력하세요.'; end if;
      if jsonb_array_length(p_input->'roles') not between 2 and 16 or jsonb_array_length(p_input->'cards')>150 then raise exception '역할 또는 카드 수를 확인하세요.'; end if;
      if exists(select 1 from jsonb_array_elements(p_input->'roles') r where coalesce(trim(r->>'name'),'')='' or jsonb_typeof(r->'text') is distinct from 'string')
        or (select count(distinct r->>'name') from jsonb_array_elements(p_input->'roles') r)<>jsonb_array_length(p_input->'roles')
        or exists(select 1 from jsonb_array_elements(p_input->'cards') c where coalesce(trim(c->>'label'),'')='' or jsonb_typeof(c->'text') is distinct from 'string'
          or (c->>'owner' is not null and (c->>'owner' !~ '^\d+$' or (c->>'owner')::integer >= jsonb_array_length(p_input->'roles'))))
      then raise exception '역할 이름과 카드 내용을 확인하세요.'; end if;
      if exists(select 1 from jsonb_array_elements(p_input->'roles') r
        where r ? 'actions' and jsonb_typeof(r->'actions') is distinct from 'array') then
        raise exception '역할별 행동은 목록으로 등록하세요.';
      end if;
      if exists(select 1 from jsonb_array_elements(p_input->'roles') r
        cross join lateral jsonb_array_elements(r->'actions') a
        where jsonb_typeof(a->'label') is distinct from 'string' or length(trim(a->>'label')) not between 1 and 60
          or trim(a->>'label')='행동 없음' or jsonb_typeof(a->'target') is distinct from 'boolean') then
        raise exception '행동의 이름과 대상 필요 여부를 확인하세요.';
      end if;
      room.roles := p_input->'roles'; room.cards := p_input->'cards';
      if p_input ? 'resolution' and p_input->'resolution' <> 'null'::jsonb then
        if jsonb_typeof(p_input->'resolution') is distinct from 'object'
          or coalesce(p_input->'resolution'->>'culpritRole','') !~ '^[0-9]{1,2}$'
          or (p_input->'resolution'->>'culpritRole')::integer>=jsonb_array_length(room.roles)
          or jsonb_typeof(p_input->'resolution'->'endings') is distinct from 'array' then
          raise exception '자동 판정의 진범 역할 번호와 엔딩 목록을 확인하세요.';
        end if;
        if jsonb_array_length(p_input->'resolution'->'endings')=0
          or exists(select 1 from jsonb_array_elements(p_input->'resolution'->'endings') e
            where coalesce(e->>'video','') not in ('X','Y1','Y1H','Y2','Y3')
              or jsonb_typeof(coalesce(e->'when','{}')) is distinct from 'object')
          or exists(select 1 from jsonb_array_elements(room.roles) r
            where coalesce(r->>'actionOrder','0') !~ '^[0-9]{1,4}$'
            or jsonb_typeof(coalesce(r->'initialState','{}')) is distinct from 'object')
          or exists(select 1 from jsonb_array_elements(room.roles) r cross join lateral jsonb_array_elements(r->'actions') a
            where jsonb_typeof(coalesce(a->'setState','{}')) is distinct from 'object'
              or jsonb_typeof(coalesce(a->'requireActor','{}')) is distinct from 'object'
              or jsonb_typeof(coalesce(a->'requireSubject','{}')) is distinct from 'object') then
          raise exception '행동 순서, 상태 또는 엔딩 조건 설정을 확인하세요.';
        end if;
        room.resolution_config := p_input->'resolution';
      else
        room.resolution_config := null;
      end if;
    when 'join' then
      idx := (p_input->>'role')::integer;
      if (not enrolled and not (solo and host)) or (host and not solo) or room.phase<>0 or me is not null or idx is null or idx<0 or room.roles->idx is null
        or exists(select 1 from jsonb_each(room.players) p where (p.value->>'role')::integer=idx)
      then raise exception '선택할 수 없는 역할입니다.'; end if;
      room.players := room.players || jsonb_build_object(uid::text,jsonb_build_object('role',idx,'tokens',0,'seen','[]'::jsonb,
        'memberName',coalesce((select nullif(trim(activity_name),'') from public.profiles where id=uid),'이름 미정')));
    when 'assign_role' then
      idx := (p_input->>'role')::integer;
      role_idx := (p_input->>'from')::integer;
      if not host or room.phase<>0 or idx is null or idx<0 or room.roles->idx is null then raise exception '대기실에서 GM만 역할을 변경할 수 있습니다.'; end if;
      select key into sender from jsonb_each(room.players) where (value->>'role')::integer=role_idx;
      if sender is null then raise exception '참가자의 역할이 이미 변경되었습니다.'; end if;
      select key into recipient from jsonb_each(room.players) where (value->>'role')::integer=idx;
      if recipient is not null then room.players := jsonb_set(room.players,array[recipient,'role'],to_jsonb(role_idx)); end if;
      room.players := jsonb_set(room.players,array[sender,'role'],to_jsonb(idx));
    when 'advance' then
      if not host or room.phase>=9 or (p_input->>'phase')::integer is distinct from room.phase then raise exception '현재 단계에서는 진행할 수 없습니다.'; end if;
      if room.phase=7 and room.convicted is null and not solo then raise exception '모든 참가자의 투표와 재투표를 마쳐 주세요.'; end if;
      if room.phase=0 and (select count(*) from jsonb_each(room.players)) < (case when solo then 1 else 2 end) then
        raise exception '시작에 필요한 참가자가 아직 입장하지 않았습니다.';
      end if;
      if room.phase=8 then
        if room.resolution_config is not null and exists(select 1 from jsonb_each(room.players) p where not (p.value ? 'action'))
          then raise exception '모든 참가자의 행동 제출을 기다려 주세요.'; end if;
        if coalesce(p_input->>'voteResult','') not in ('A','B') or coalesce(p_input->>'actionResult','') not in ('X','Y1','Y1H','Y2','Y3') then raise exception '확정된 결말을 선택하세요.'; end if;
        room.ending := jsonb_build_array(p_input->>'voteResult', p_input->>'actionResult');
      end if;
      room.phase := room.phase+1;
      room.deadline := case when room.phase=2 then now_ms+600000 when room.phase in (3,5) then now_ms+1800000 end;
      if room.phase in (3,5) then
        select coalesce(jsonb_object_agg(key,value || '{"tokens":4}'::jsonb),'{}') into room.players from jsonb_each(room.players);
      end if;
    when 'draw' then
      idx := (p_input->>'card')::integer;
      item := room.cards->idx;
      if me is null or room.phase not in (3,5) or now_ms>=room.deadline or idx is null or idx<0 or item is null
        or (item->>'owner')::integer=(me->>'role')::integer or (me->>'tokens')::integer<1
        or me->'seen' @> jsonb_build_array(idx) then raise exception '열람할 수 없는 카드입니다.'; end if;
      room.players := jsonb_set(room.players,array[uid::text],me || jsonb_build_object('tokens',(me->>'tokens')::integer-1,'seen',me->'seen'||jsonb_build_array(idx),
        'held',coalesce(me->'held',me->'seen')||jsonb_build_array(idx)));
    when 'share', 'transfer' then
      idx := (p_input->>'card')::integer;
      role_idx := (p_input->>'recipient')::integer;
      held := coalesce(me->'held',me->'seen');
      select key,value into recipient,other from jsonb_each(room.players) where (value->>'role')::integer=role_idx;
      if me is null or room.phase not between 3 and 6 or idx is null or not (held @> jsonb_build_array(idx))
        or recipient is null or recipient=uid::text
        or (p_input->>'type'='share' and (room.cards->idx->>'owner')::integer=role_idx)
      then raise exception '이 카드 또는 상대를 선택할 수 없습니다.'; end if;
      if p_input->>'type'='share' then
        if coalesce(me->'shares','{}') ? idx::text then raise exception '먼저 현재 공유를 닫아 주세요.'; end if;
        me := me || jsonb_build_object('shares',coalesce(me->'shares','{}')||jsonb_build_object(idx::text,recipient));
      else
        if coalesce(other->'held',other->'seen') @> jsonb_build_array(idx) then raise exception '상대가 이미 이 카드를 갖고 있습니다.'; end if;
        me := me || jsonb_build_object('held',coalesce((select jsonb_agg(v) from jsonb_array_elements(held) v where v<>to_jsonb(idx)),'[]'),
          'shares',coalesce(me->'shares','{}')-idx::text);
        other := other || jsonb_build_object('held',coalesce(other->'held',other->'seen')||jsonb_build_array(idx),
          'seen',case when other->'seen' @> jsonb_build_array(idx) then other->'seen' else other->'seen'||jsonb_build_array(idx) end);
        room.players := jsonb_set(room.players,array[recipient],other);
      end if;
      room.players := jsonb_set(room.players,array[uid::text],me);
    when 'close_share' then
      idx := (p_input->>'card')::integer;
      role_idx := (p_input->>'sender')::integer;
      select key,value into sender,other from jsonb_each(room.players) where (value->>'role')::integer=role_idx;
      if me is null or sender is null or room.phase not between 3 and 6
        or other->'shares'->>idx::text is null
        or (sender<>uid::text and other->'shares'->>idx::text<>uid::text) then raise exception '닫을 수 없는 공유입니다.'; end if;
      room.players := jsonb_set(room.players,array[sender],other || jsonb_build_object('shares',other->'shares'-idx::text));
    when 'vote' then
      idx := (p_input->>'role')::integer;
      if me is null or room.phase<>7 or room.convicted is not null or me ? 'vote'
        or (case when room.vote_round>1 then (p_input->>'round')::integer is distinct from room.vote_round else false end)
        or (room.runoff<>'[]' and not (room.runoff @> jsonb_build_array(idx)))
        or not exists(select 1 from jsonb_each(room.players) p where (p.value->>'role')::integer=idx)
      then raise exception '투표할 수 없습니다.'; end if;
      room.players := jsonb_set(room.players,array[uid::text],me || jsonb_build_object('vote',idx));
      if not exists(select 1 from jsonb_each(room.players) p where not (p.value ? 'vote')) then
        with counts as (
          select (value->>'vote')::integer as candidate, count(*) as votes
          from jsonb_each(room.players) group by 1
        )
        select jsonb_agg(candidate order by candidate) into leaders from counts where votes=(select max(votes) from counts);
        if jsonb_array_length(leaders)=1 then
          room.convicted := (leaders->>0)::integer;
        else
          room.runoff := leaders;
          room.vote_round := room.vote_round+1;
          select jsonb_object_agg(key,value-'vote') into room.players from jsonb_each(room.players);
        end if;
      end if;
    when 'action' then
      if me is null or room.phase<>8 or me ? 'action' then raise exception '행동을 제출할 수 없습니다.'; end if;
      if p_input->>'choice'='none' then
        action_name := '행동 없음';
      else
        idx := (p_input->>'choice')::integer;
        action_options := coalesce(room.roles->((me->>'role')::integer)->'actions',
          case when solo then '[{"label":"단서 확인","target":false},{"label":"다른 참가자에게 질문","target":true}]'::jsonb else '[]'::jsonb end);
        item := action_options->idx;
        if idx is null or idx<0 or item is null then raise exception '내 역할에 등록된 행동을 선택하세요.'; end if;
        action_name := item->>'label';
        if (item->>'target')::boolean then
          role_idx := (p_input->>'target')::integer;
          select value into other from jsonb_each(room.players)
            where (value->>'role')::integer=role_idx and key<>uid::text;
          if other is null then raise exception '다른 참가자를 대상으로 선택하세요.'; end if;
          action_name := action_name || ' → ' || (room.roles->role_idx->>'name') || ' (' || (other->>'memberName') || ')';
        elsif p_input->>'target' is not null then raise exception '이 행동에는 대상이 필요하지 않습니다.';
        end if;
      end if;
      room.players := jsonb_set(room.players,array[uid::text],me || jsonb_build_object('action',action_name,
        'actionChoice',case when p_input->>'choice'='none' then null else idx end,'actionTarget',role_idx));
      if room.resolution_config is not null and not exists(select 1 from jsonb_each(room.players) p where not (p.value ? 'action')) then
        resolved := public.resolve_mystery_actions(room.roles,room.players,room.convicted,room.resolution_config);
        room.resolution_log := resolved->'log';
        if jsonb_array_length(resolved->'ending')=2 then
          room.ending := resolved->'ending';
          room.phase := 9;
        end if;
      end if;
    else raise exception '지원하지 않는 요청입니다.';
    end case;
    update public.mystery_event_live set phase=room.phase,deadline=room.deadline,roles=room.roles,cards=room.cards,players=room.players,
      runoff=room.runoff,vote_round=room.vote_round,convicted=room.convicted,ending=room.ending,
      resolution_config=room.resolution_config,resolution_log=room.resolution_log where event_id=p_event_id;
  else
    select * into room from public.mystery_event_live where event_id=p_event_id;
  end if;
  me := room.players->uid::text;
  role_idx := (me->>'role')::integer;
  return jsonb_build_object(
    'host',host,'solo',solo and host,'opened',true,'canOpen',false,'canJoin',enrolled or (solo and host),'phase',room.phase,'label',labels[room.phase+1],'deadline',room.deadline,
    'role',case when role_idx is null then null when room.phase>=2 then (room.roles->role_idx)-'actions'-'actionOrder'-'initialState' else jsonb_build_object('name',room.roles->role_idx->>'name') end,
    'roles',coalesce((select jsonb_agg(r->>'name' order by n) from jsonb_array_elements(room.roles) with ordinality as r(r,n)),'[]'),
    'taken',coalesce((select jsonb_agg(value->'role') from jsonb_each(room.players)),'[]'),
    'voteRound',room.vote_round,'convicted',room.convicted,
    'nominees',case when room.phase=7 then coalesce((select jsonb_agg(jsonb_build_object('role',value->'role','memberName',value->'memberName'))
      from jsonb_each(room.players) where room.runoff='[]' or room.runoff @> jsonb_build_array((value->>'role')::integer)),'[]') else '[]'::jsonb end,
    'tokens',me->'tokens','vote',me->'vote','action',me->'action',
    'actionOptions',case when room.phase=8 and me is not null then coalesce((select jsonb_agg(jsonb_build_object('label',a->>'label','target',a->'target') order by n) from jsonb_array_elements(room.roles->role_idx->'actions') with ordinality as opts(a,n)),
      case when solo then '[{"label":"단서 확인","target":false},{"label":"다른 참가자에게 질문","target":true}]'::jsonb else '[]'::jsonb end)
      else '[]'::jsonb end,
    'actionTargets',case when room.phase=8 and me is not null then coalesce((
      select jsonb_agg(jsonb_build_object('role',value->'role','memberName',value->'memberName'))
      from jsonb_each(room.players) where key<>uid::text),'[]') else '[]'::jsonb end,
    'clues',coalesce((select jsonb_agg(room.cards->(i::integer)->>'text' order by n) from jsonb_array_elements_text(coalesce(me->'held',me->'seen')) with ordinality as a(i,n)),'[]'),
    'hand',coalesce((select jsonb_agg(jsonb_build_object('i',i::integer,'label',room.cards->(i::integer)->>'label',
      'text',room.cards->(i::integer)->>'text','sharing',coalesce(me->'shares','{}') ? i) order by n)
      from jsonb_array_elements_text(coalesce(me->'held',me->'seen')) with ordinality as a(i,n)),'[]'),
    'myRole',role_idx,
    'recipients',case when me is not null and room.phase between 3 and 6 then coalesce((
      select jsonb_agg(jsonb_build_object('role',value->'role','memberName',value->'memberName'))
      from jsonb_each(room.players) where key<>uid::text),'[]') else '[]'::jsonb end,
    'shared',case when me is not null and room.phase between 3 and 6 then coalesce((
      select jsonb_agg(jsonb_build_object('i',s.key::integer,'sender',p.value->'role',
        'label',room.cards->(s.key::integer)->>'label','text',room.cards->(s.key::integer)->>'text'))
      from jsonb_each(room.players) p cross join lateral jsonb_each_text(p.value->'shares') s
      where s.value=uid::text),'[]') else '[]'::jsonb end,
    'cards',case when room.phase in (3,5) and me is not null then coalesce((select jsonb_agg(jsonb_build_object('i',n-1,'source',
      case when c->>'owner' is null then '공용 조사' else (room.roles->((c->>'owner')::integer)->>'name')||'의 방' end) order by n)
      from jsonb_array_elements(room.cards) with ordinality as a(c,n)
      where (c->>'owner')::integer is distinct from role_idx and not (me->'seen' @> jsonb_build_array(n-1))),'[]') else '[]'::jsonb end,
    'actionsComplete',room.phase>=8 and not exists(select 1 from jsonb_each(room.players) p where not (p.value ? 'action')),
    'automaticResolution',room.resolution_config is not null,
    'resolutionLog',case when host then room.resolution_log else '[]'::jsonb end,
    'ending',case when room.phase=9 then room.ending else '[]'::jsonb end,
    'audience',case when host then coalesce((select jsonb_agg(jsonb_build_object(
      'role',value->'role',
      'name',(room.roles->((value->>'role')::integer)->>'name')||' ('||(value->>'memberName')||')',
      'vote',room.roles->((value->>'vote')::integer)->>'name','submitted',value ? 'action',
      'action',case when room.phase=8 and room.resolution_config is not null and exists(select 1 from jsonb_each(room.players) p where not (p.value ? 'action')) then null else value->>'action' end
    )) from jsonb_each(room.players)),'[]') else '[]'::jsonb end
  );
end;
$$;
revoke all on function public.mystery_event_step(uuid,jsonb) from public, anon;
grant execute on function public.mystery_event_step(uuid,jsonb) to authenticated;

insert into storage.buckets (id, name, public)
values ('mystery-event-videos', 'mystery-event-videos', false)
on conflict (id) do nothing;
