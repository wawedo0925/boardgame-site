"use client";
import { useClocktowerConfirm, ClocktowerConfirmProvider } from './ClocktowerConfirm';
import { tbAssignedRoleLabel } from '@/lib/clocktower/role-assignment';
import ClocktowerWorldRoomActions from '@/components/clocktower/ClocktowerWorldRoomActions';
import ClocktowerCompositionGuide from '@/components/clocktower/ClocktowerCompositionGuide';
import { ClocktowerNextPhase, ClocktowerEndGame } from './ClocktowerHostControls';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {flowLabel} from '@/lib/clocktower/flow';
import { bmrExecutionCandidate } from '@/lib/clocktower/bmr';
import ClocktowerSnvDay from './ClocktowerSnvDay';
import ClocktowerSnvHost from './ClocktowerSnvHost';
import ClocktowerBmrHost from './ClocktowerBmrHost';
import ClocktowerVoting from './ClocktowerVoting';
import ClocktowerRecap from './ClocktowerRecap';
import ClocktowerSlayer from './ClocktowerSlayer';
import ClocktowerGossip from './ClocktowerGossip';
import ClocktowerMoonchild, { ClocktowerMoonchildToggle } from './ClocktowerMoonchild';
import ClocktowerPrivateRole from './ClocktowerPrivateRole';
import ClocktowerPopup from './ClocktowerPopup';
import ClocktowerGrimoire from './ClocktowerGrimoire';
import ClocktowerHistory from './ClocktowerHistory';
import ClocktowerReadiness from './ClocktowerReadiness';
import ClocktowerEvilSurvivors from './ClocktowerEvilSurvivors';
import ClocktowerPlayerActivity from './ClocktowerPlayerActivity';
import { phaseAnnouncement } from '@/lib/clocktower/popups';
import ClocktowerNightFlow from './ClocktowerNightFlow';
import ClocktowerRoleSetup from './ClocktowerRoleSetup';
import ClocktowerInformationSetup from './ClocktowerInformationSetup';
import { informationErrors } from '@/lib/clocktower/information';
import { emptyEngine } from '@/lib/clocktower/night';
import { validateAssignments } from '@/lib/clocktower/setup';
import ClocktowerSeating, { ClocktowerName } from './ClocktowerSeating';
import { createClient } from '@/lib/supabase/client';
import { CLOCKTOWER_CHARACTERS } from '@/lib/clocktower/characters';
import { type LiveMember, type LiveState } from '@/lib/clocktower/live';

const field = 'w-full rounded-xl border border-white/15 bg-zinc-900 px-3 py-3 text-white';
const button = 'rounded-xl bg-violet-400 px-4 py-3 font-bold text-zinc-950 disabled:opacity-40';
const subtle = 'rounded-xl border border-white/20 px-4 py-3 text-sm disabled:opacity-40';
const roles = CLOCKTOWER_CHARACTERS['점철되는 혼란'].filter(c => c.type !== '이야기꾼');
type Run = (action: string, data?: Record<string, unknown>) => Promise<boolean>;

function ClocktowerLiveContent({ eventId, expectedRoomId, world=false }: { eventId: string; expectedRoomId?: string; world?:boolean }) {
 const confirm=useClocktowerConfirm();

  const supabase = useMemo(() => createClient(), []);
  const [state, setState] = useState<LiveState | null>(null);
  const [error, setError] = useState('');
  const [connectionError, setConnectionError] = useState('');
  const [busy, setBusy] = useState(false);
  const [hidden, setHidden] = useState(false);
  const fetchSequence = useRef(0);
  const refresh = useCallback(async () => {
    const sequence = ++fetchSequence.current;
    try {
      const started=Date.now();
      const { data, error } = await supabase.rpc('clocktower_live_snapshot', { p_event_id: eventId });
      if (error) throw error;
      if (sequence === fetchSequence.current) { const snapshot=data as LiveState;setState({...snapshot,clock_offset:snapshot.server_now?Date.parse(snapshot.server_now)-(started+Date.now())/2:0}); setConnectionError(''); }
    } catch { if (sequence === fetchSequence.current) setConnectionError('연결이 끊겼습니다. 인터넷 연결을 확인한 뒤 새로고침해 주세요.'); }
  }, [eventId, supabase]);
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() { if (document.visibilityState === 'visible') await refresh(); if (active) timer = setTimeout(poll, 2000); }
    void poll();
    const focus = () => { void refresh(); };
    const resume = () => { if (document.visibilityState === 'visible') void refresh(); };
    window.addEventListener('focus', focus);
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('online', focus);
    return () => { active = false; clearTimeout(timer); window.removeEventListener('focus', focus); document.removeEventListener('visibilitychange', resume); window.removeEventListener('online', focus); };
  }, [refresh]);
  const run: Run = async (action, data = {}) => {
    if (busy) return false;
    setBusy(true); setError('');
    try {
      const { error } = action === 'save_layout' ? await supabase.rpc('clocktower_save_layout', { p_event_id: eventId, p_room_id: state?.room?.id, p_revision: data.revision, p_layout: data.layout }) : await supabase.rpc('clocktower_live_command', { p_event_id: eventId, p_action: action, p_data: { room_id: state?.room?.id, bmr_revision:state?.bmr_revision??0, ...data } });
      if (error) throw error;
      await refresh(); return true;
    } catch (e) { setError(typeof e === 'object' && e !== null && 'message' in e ? String(e.message) : '저장하지 못했습니다. 다시 확인해 주세요.'); return false; }
    finally { setBusy(false); }
  };
  const room = state?.room;
  const [seenPhase,setSeenPhase]=useState('');
  const announcement=state?phaseAnnouncement(state):null;
  const allowPopup=!announcement||seenPhase===announcement.key;
  const moonPopup=room?.phase==='DAY'&&(state?.moon_choices??[]).some(c=>c.status==='OPEN'&&(c.actor===state?.my_id||state?.is_host&&Date.parse(c.expires_at)<=Date.parse(state.server_now??''))||c.status==='DONE'&&!c.acknowledged);
  if (state?.room && expectedRoomId && state.room.id !== expectedRoomId) return <div className="mt-6 rounded-3xl border border-violet-400/30 p-6"><h2 className="text-xl font-bold">이 판은 종료되었습니다.</h2><p className="mt-3 text-zinc-400">일정의 새 판 카드에서 다시 입장해 주세요.</p><a className={`${button} mt-5 inline-block`} href={`/events/${eventId}`}>일정으로 돌아가기</a></div>;
  return <div className={`clocktower-mobile mt-6 min-w-0 ${state?.is_host&&state.room?.phase!=='ENDED'?'pb-[calc(100px+env(safe-area-inset-bottom))]':''}`}>
    {world&&room&&<ClocktowerWorldRoomActions id={room.id} host={!!state?.is_host} preparing={room.phase==='SETUP'&&!room.roles_released}/>}
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><span className="text-xs text-zinc-400">화면을 켜 두세요. 투표 차례는 서버 시간에 맞춰 자동으로 표시됩니다.</span><div className="flex gap-2"><button className={subtle} onClick={() => setHidden(!hidden)}>{hidden ? '화면 다시 보기' : '화면 가리기'}</button><button className={subtle} onClick={() => void refresh()}>새로고침</button></div></div>
    <div className="mb-5"><ClocktowerCompositionGuide playerCount={state?.members?.length ?? 0}/></div>
    {connectionError && <p role="alert" className="mb-4 rounded-xl bg-red-400/10 p-4 text-red-300">{connectionError}</p>}
    {error && <p role="alert" className="mb-4 rounded-xl bg-red-400/10 p-4 text-red-300">{error}</p>}
    {hidden ? <div className="rounded-3xl border border-white/10 p-16 text-center text-zinc-500">화면을 가렸습니다.</div> : !state ? <p>진행방을 불러오는 중…</p> : !room ? <div className="rounded-3xl border border-white/10 p-6">
      <h2 className="text-xl font-bold">{state.waiting ? '이야기꾼의 참가자 배정을 기다리고 있습니다.' : '이야기꾼의 진행방 준비를 기다리고 있습니다.'}</h2>
      {state.can_create && <><p className="my-4 text-sm leading-7 text-zinc-400">진행방을 만든 계정이 이야기꾼이 됩니다. 이야기꾼만 실제 역할과 전체 선택을 볼 수 있습니다. 일정 참가자를 자동으로 불러옵니다. 자리·역할·비밀 정보를 저장한 뒤 역할을 배포하고 전원 확인을 받으세요.</p><button disabled={busy} className={button} onClick={() => void run('create')}>내가 이야기꾼으로 진행방 만들기</button></>}
    </div> : <>
      <div className="mb-6 rounded-2xl border border-violet-400/30 bg-violet-400/5 p-5"><h2 className="text-xl font-bold text-violet-200">{flowLabel(state)}</h2><p className="mt-2 text-sm text-zinc-400">{state.is_host ? '이야기꾼 화면 · 역할과 메모는 본인만 볼 수 있습니다.' : '참가자 화면 · 요청이 오면 선택하고 결과를 확인해 주세요.'}</p></div>
      {room.phase==='ENDED'&&room.end_reason&&<p className="my-4 text-xl text-amber-200">{room.end_reason}</p>}
      {room.phase==='SETUP'&&state.is_host&&!room.roles_released&&<label className="mb-5 block text-sm">시나리오<select className={`${field} mt-2`} disabled={busy} value={room.script??'TB'} onChange={async e=>{const script=e.target.value;if(await confirm('시나리오를 바꾸면 배정한 역할과 준비 정보가 초기화됩니다. 변경할까요?'))void run('script_set',{script});}}><option value="TB">점철되는 혼란</option><option value="BMR">피로 물든 달</option><option value="SNV">화단에 꽃피운 이단</option></select></label>}
      {room.phase==='DAY'&&<ClocktowerVoting allowPopup={allowPopup&&!moonPopup&&!state.snv?.engine?.review} state={state} run={run} busy={busy} error={error}/>}
      {['SETUP','DAY'].includes(room.phase)&&<section className="my-5 rounded-2xl border border-white/15 p-4"><h2 className="text-xl font-bold">공개 행동</h2>
        {room.script==='SNV'?<ClocktowerSnvDay state={state} busy={busy} run={run}/>:room.script==='BMR'?<>
          {!state.is_host&&<ClocktowerMoonchildToggle state={state} run={run} busy={busy} error={error}/>}
          {room.phase==='DAY'&&<ClocktowerGossip key={room.id} allowPopup={allowPopup&&!moonPopup&&!state.bmr?.auto?.pending&&!state.bmr?.auto?.review&&!(state.votes??[]).some(v=>v.status==='RUNNING'||v.status==='WAITING')} state={state} run={run} busy={busy} error={error}/>}
        </>:room.phase==='DAY'?<ClocktowerSlayer allowPopup={allowPopup} error={error} state={state} run={run} busy={busy}/>:<p className="mt-3 text-sm text-zinc-400">낮이 되면 처단자 공개 선언을 사용할 수 있습니다.</p>}
      </section>}
      {room.script==='BMR'&&room.phase==='NIGHT'&&<ClocktowerGossip state={state} run={run} busy={busy} error={error} allowPopup={allowPopup&&!state.bmr?.auto?.pending&&!state.bmr?.auto?.review}/> }
      {room.script==='BMR'&&<ClocktowerMoonchild key={`moon:${room.id}`} state={state} run={run} busy={busy} error={error} allowPopup={allowPopup&&room.phase==='DAY'&&!state.bmr?.auto?.pending&&!state.bmr?.auto?.review&&!(state.votes??[]).some(v=>v.status==='RUNNING'||v.status==='WAITING')}/>}
      {state.is_host ? room.script==='SNV' ? <ClocktowerSnvHost key={room.id} state={state} run={run} busy={busy} error={error} allowPopup={allowPopup}/> : room.script==='BMR' ? <ClocktowerBmrHost key={room.id} state={state} run={run} busy={busy} error={error} allowPopup={allowPopup&&!moonPopup}/> : <Host key={room.id} state={state} run={run} busy={busy} allowPopup={allowPopup} error={error} /> : <Player key={room.id} state={state} run={run} busy={busy} allowPopup={allowPopup&&!moonPopup} error={error} />}
      {state.is_host&&room.script!=='SNV'&&<ClocktowerEvilSurvivors state={state} run={run} busy={busy} error={error} allowPopup={allowPopup&&!moonPopup}/> }
      <ClocktowerRecap key={`recap:${room.id}`} roomId={room.id} />
    </>}
    {!hidden&&announcement&&!allowPopup&&<ClocktowerPopup title={announcement.title} onClose={()=>setSeenPhase(announcement.key)}><div className="space-y-6 text-center"><p aria-hidden="true" className="text-6xl">{announcement.icon}</p><p className="text-lg leading-8">{announcement.description}</p><button className={`${button} w-full`} onClick={()=>setSeenPhase(announcement.key)}>확인</button></div></ClocktowerPopup>}
  </div>;
}

function Host({ state, run, busy, allowPopup, error }: { state: LiveState; run: Run; busy: boolean; allowPopup:boolean; error:string }) {
 const confirm=useClocktowerConfirm();

  const room = state.room!;
  const members = state.members ?? [];
  const requests = state.requests ?? [];
  const unassigned = members.filter(m => !m.actual_role || !m.shown_role).length;
  const [layoutEditing, setLayoutEditing] = useState(false);
  const [rolesEditing, setRolesEditing] = useState(false);
  const [informationEditing, setInformationEditing] = useState(false);
  const invalidInformation=informationErrors(state.engine?.information,state.engine?.red_herring,members).length>0;
  const invalidSetup = validateAssignments(members.map(m=>({user_id:m.user_id,actual_role:m.actual_role??'',shown_role:m.shown_role??''}))).length > 0;
  const [edit, setEdit] = useState<LiveMember | null>(null);
  const pending = requests.filter(q => q.status === 'OPEN' || q.status === 'SUBMITTED' || (q.status === 'RESOLVED' && !q.acknowledged));
  return <div className="space-y-6">
    <section className="space-y-3 rounded-3xl border border-violet-400/30 bg-violet-400/5 p-5"><h2 className="text-xl font-bold">이야기꾼 진행</h2><p className="text-sm leading-7 text-zinc-300">밤 시트 순서로 요청하고 이야기꾼이 확인·수정·전달한 뒤 효과를 반영합니다.</p><div className="flex flex-wrap gap-3">{room.phase === 'ENDED' ? <button disabled={busy} className={button} onClick={async () => { if (await confirm('새 게임을 준비할까요? 이전 게임은 보관되고 화면은 새 게임으로 전환됩니다.')) void run('create'); }}>새 게임 준비</button> : <>
{(room.phase!=='NIGHT'||state.engine?.night===room.night&&state.engine?.nightPlayback?.status!=='paused')&&<ClocktowerNextPhase state={state} busy={busy} error={error} disabled={busy || layoutEditing || rolesEditing || informationEditing || (room.phase==='SETUP' && (invalidSetup||invalidInformation||(room.roles_released&&members.some(m=>!m.role_confirmed)))) || (room.phase==='NIGHT'&&((state.mission_progress??[]).some(m=>m.completed<m.total)||pending.length>0||state.engine?.night!==room.night||!state.engine?.finished)) || (state.votes??[]).some(v=>v.status==='WAITING'||v.status==='RUNNING')} onConfirm={()=>run('flow_next',{revision:room.flow_revision??0})}>{room.phase==='DAY'&&room.day_stage==='NOMINATIONS'&&<p className="font-bold">처형 후보: {members.find(m=>m.user_id===bmrExecutionCandidate((state.votes??[]).filter(v=>v.day===room.night)))?.name??'없음'}</p>}</ClocktowerNextPhase>}
      <ClocktowerEndGame state={state} busy={busy} error={error} run={run} disabled={(state.votes??[]).some(v=>['WAITING','RUNNING'].includes(v.status))}/>
    </>}</div></section>
    <ClocktowerReadiness state={state} busy={busy} editing={[...(layoutEditing?['자리 배치 편집을 저장하거나 취소해 주세요.']:[]),...(rolesEditing?['역할 배정 초안을 저장하거나 취소해 주세요.']:[]),...(informationEditing?['비밀 정보 초안을 저장하거나 취소해 주세요.']:[])]}/>
    {room.phase==='ENDED'&&<p className="rounded-xl bg-violet-400/10 p-4 text-sm">{room.result_round_id?'캐릭터·승리 진영과 플레이 이력이 자동 저장되었습니다. 일정에서 다시 저장할 필요가 없습니다.':room.winner?'이 게임은 자동 저장 적용 전 기록입니다. 일정 상세에서 결과를 저장해 주세요.':'승리 진영 없이 종료했습니다. 결과를 기록하려면 일정 상세에서 승리 진영을 선택해 주세요.'}</p>}
    {room.phase==='SETUP'&&room.roles_released&&<section className="rounded-2xl border border-violet-400/30 p-4"><h3>역할 확인 {members.filter(m=>m.role_confirmed).length}/{members.length}</h3>{members.map(m=><p key={m.user_id}>{m.name} · {m.role_confirmed?'확인 완료':'확인 대기'}</p>)}<button disabled={busy} className={subtle} onClick={async ()=>{if(await confirm('준비로 돌아가면 역할 확인을 다시 받습니다.'))void run('roles_reset');}}>준비로 돌아가기</button></section>}
    {room.phase === 'SETUP' && !room.roles_released && <p className="text-sm text-amber-200">역할 미배정 {unassigned}명 · 역할 구성과 비밀 정보를 저장한 뒤 첫날 밤을 시작하세요.</p>}

    {room.phase === 'SETUP' && !room.roles_released && <ClocktowerRoleSetup key={members.map(m=>m.user_id).sort().join(',')} members={members} busy={busy || layoutEditing} onEditingChange={setRolesEditing} save={(rows,expected)=>run('save_roles',{rows,expected})} />}
    {room.phase === 'SETUP' && !room.roles_released && <ClocktowerInformationSetup members={members} engine={{...emptyEngine(),...state.engine}} busy={busy||rolesEditing||layoutEditing} onEditingChange={setInformationEditing} save={draft=>run('engine_information',{version:state.engine_version??0,state:{...emptyEngine(),...state.engine,...draft}})} />}
    <ClocktowerNightFlow state={state} run={run} busy={busy} allowPopup={allowPopup} error={error} />
    <ClocktowerSeating vote={(state.votes??[]).find(v=>room.phase==='DAY'&&v.status==='RUNNING')} onRecordVote={(voteId,userId,yes)=>run('vote_record',{vote_id:voteId,user_id:userId,yes})} roomId={room.id} storyteller engine={state.engine} phase={room.phase} night={room.night} key={room.id + members.map(m => m.user_id).sort().join(',')} members={members} onEditingChange={setLayoutEditing} layout={room.seating_layout} revision={room.seating_revision} save={(layout, revision) => run('save_layout', { layout, revision })} editable={room.phase === 'SETUP'&&!room.roles_released} busy={busy || rolesEditing} myId={state.my_id} sync={() => void run('sync_participants')} swap={(a, b) => run('swap_seats', { first_user_id: a.user_id, second_user_id: b.user_id, first_seat: a.seat, second_seat: b.seat })} />
    <p className="text-sm leading-7 text-zinc-400">밤 시트 순서로 요청하고 이야기꾼의 전달 승인 후 효과를 반영합니다. 허상·위장 감지와 특수 판정은 제안을 확인·수정하세요. 남작의 초기 인원 구성은 역할 배정에서 검증합니다. 독살범 중독과 수도사 보호는 자동 반영됩니다. 추가 상태는 밤 설정에 기록하세요. 밤의 사망 상태는 낮 시작 때 공개됩니다.</p>
    <ClocktowerGrimoire items={members.map(m=>({id:m.user_id,seat:m.seat,name:m.name,role:m.actual_role??'',status:(m.alive?'생존':'사망')+(m.actual_role!==m.shown_role?` · 본인 표시: ${m.shown_role}`:''),notes:m.notes}))} disabled={busy||room.phase==='ENDED'||room.phase==='SETUP'&&room.roles_released} onEdit={id=>setEdit(members.find(m=>m.user_id===id)!)}>{room.phase==='SETUP'&&!room.roles_released&&<button disabled={busy} className={subtle} onClick={()=>setEdit({user_id:'',name:'',seat:Array.from({length:20},(_,i)=>i+1).find(seat=>!members.some(m=>m.seat===seat))??20,alive:true,actual_role:'',shown_role:'',notes:''})}>참가자 배정</button>}</ClocktowerGrimoire>
    {edit && <ClocktowerPopup title={`${edit.name||'참가자'} · 역할·상태`} busy={busy} onClose={()=>setEdit(null)}><MemberEditor key={edit.user_id || 'new'} member={edit} candidates={state.candidates ?? []} members={members} setup={room.phase === 'SETUP'} busy={busy || layoutEditing || rolesEditing} run={run} close={() => setEdit(null)} /></ClocktowerPopup>}
    <ClocktowerHistory state={state} busy={busy} run={run}/>
  </div>;
}

function MemberEditor({ member, candidates, members, setup, busy, run, close }: { member: LiveMember; candidates: {user_id:string;name:string;birth_year?:string|null}[]; members: LiveMember[]; setup: boolean; busy: boolean; run: Run; close: ()=>void }) {
  const [draft, setDraft] = useState(member);
  const [expected] = useState(()=>members.map(m=>({user_id:m.user_id,actual_role:m.actual_role??'',shown_role:m.shown_role??''})));
  return <form className="rounded-3xl border border-amber-400/30 bg-zinc-950 p-5" onSubmit={async e=>{e.preventDefault(); if(await run(setup?'tb_assign_role':'member',{...draft, expected, seat: members.find(m => m.user_id === draft.user_id)?.seat ?? draft.seat})) close();}}>
    <h2 className="mb-4 text-xl font-bold">참가자 역할·상태</h2>{setup&&<p className="mb-4 text-sm text-amber-200">이미 배정된 역할을 선택해 저장하면 기존 멤버는 미배정으로 바뀝니다. 주정뱅이의 표시 역할도 중복할 수 없습니다.</p>}<fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
      <label>참가자<select required disabled={Boolean(member.user_id)} value={draft.user_id} onChange={e=>setDraft({...draft,user_id:e.target.value})} className={`${field} mt-2`}><option value="">선택하세요</option>{candidates.filter(c=>c.user_id===member.user_id||!members.some(m=>m.user_id===c.user_id)).map(c=><option key={c.user_id} value={c.user_id}>{c.name}</option>)}</select></label>
      <label>자리 번호<input disabled={Boolean(member.user_id) || !setup} required type="number" min={1} max={20} className={`${field} mt-2`} value={members.find(m => m.user_id === draft.user_id)?.seat ?? draft.seat} onChange={e=>setDraft({...draft,seat:Number(e.target.value)})}/></label>
      <label>실제 역할<select required className={`${field} mt-2`} value={draft.actual_role} onChange={e=>setDraft({...draft,actual_role:e.target.value,shown_role:e.target.value==='주정뱅이'?'':e.target.value})}><option value="">역할 선택</option>{roles.map(c=><option key={c.name} value={c.name}>{tbAssignedRoleLabel(c.name,members)}</option>)}</select></label>
      {draft.actual_role==='주정뱅이' && <label>본인에게 표시할 주민 역할<select required className={`${field} mt-2`} value={draft.shown_role} onChange={e=>setDraft({...draft,shown_role:e.target.value})}><option value="">주민 역할 선택</option>{roles.filter(c=>c.type==='주민').map(c=><option key={c.name} value={c.name}>{tbAssignedRoleLabel(c.name,members)}</option>)}</select></label>}
      <label className="flex items-center gap-3"><input type="checkbox" checked={draft.alive} onChange={e=>setDraft({...draft,alive:e.target.checked})}/>생존 상태</label>
      <label className="sm:col-span-2">이야기꾼 전용 메모<textarea maxLength={2000} rows={3} className={`${field} mt-2`} value={draft.notes} onChange={e=>setDraft({...draft,notes:e.target.value})} placeholder="중독 / 보호 / 점쟁이 오인 대상 / 집사의 주인 / 사용한 능력 등" /></label>
    </fieldset><div className="mt-4 flex flex-wrap gap-3"><button disabled={busy} className={button}>배정·수정 저장</button><button type="button" className={subtle} onClick={close}>닫기</button>{setup && member.user_id && <button type="button" disabled={busy} className={subtle} onClick={async()=>{if(await run('remove_member',{user_id:member.user_id}))close();}}>배정 해제</button>}</div>
  </form>;
}

function Player({ state, run, busy, allowPopup, error }: { state: LiveState; run: Run; busy: boolean; allowPopup:boolean; error:string }) {
  const members=state.members ?? [];
  const me=members.find(m=>m.user_id===state.my_id);
  return <div className="space-y-5">{state.room?.phase==='SETUP'&&state.room.roles_released&&!me?.role_confirmed&&<ClocktowerPopup title="내 역할을 확인해 주세요" busy={busy} onClose={()=>{}}><p className="my-6 text-center text-3xl font-bold">{me?.shown_role}</p><p>다른 사람에게 화면을 보여주지 마세요.</p>{error&&<p role="alert">{error}</p>}<button disabled={busy} className={button} onClick={()=>void run('role_ack')}>역할 확인 완료</button></ClocktowerPopup>}{state.room?.phase==='SETUP'&&me?.role_confirmed&&<p>역할 확인 완료 · 모두 확인하면 이야기꾼이 첫날 밤을 시작합니다.</p>}<div className="rounded-3xl border border-violet-400/30 p-6"><p className="text-zinc-400">내 역할</p><ClocktowerPrivateRole key={`${state.room?.id}:${state.room?.phase}:${me?.shown_role}`} role={me?.shown_role}/><p className="mt-2 text-xs text-zinc-400">손을 떼면 다시 가려집니다.</p>{['BMR','SNV'].includes(state.room?.script??'')&&me?.faction&&<details className="mt-3 text-sm"><summary>현재 소속 확인</summary>{me.faction==='EVIL'?'악한 팀':'선한 팀'}</details>}<p className="mt-3 text-sm text-zinc-400">{me?.seat}번 자리 · {me && <ClocktowerName member={me} />}</p></div>
    {state.room?.phase === 'NIGHT' ? <details className="rounded-2xl border border-white/10 p-4"><summary>마을 자리 배치 보기</summary><ClocktowerSeating roomId={state.room?.id} members={members} layout={state.room?.seating_layout} revision={state.room?.seating_revision} myId={state.my_id} /></details> : <ClocktowerSeating roomId={state.room?.id} members={members} layout={state.room?.seating_layout} revision={state.room?.seating_revision} myId={state.my_id} busy={busy} nominated={(state.votes??[]).map(v=>v.nominee)} onNominate={state.room?.phase==='DAY'&&state.room.day_stage==='NOMINATIONS'&&me?.alive&&!(state.votes??[]).some(v=>v.nominator===state.my_id||v.status==='WAITING'||v.status==='RUNNING') ? id=>run('vote_nominate',{nominee:id}) : undefined} />}
    {state.room?.phase==='NIGHT' && <p className="text-sm text-zinc-400">휴대폰 화면을 다른 사람에게 보여주지 말고, 이야기꾼의 안내에 따라 확인해 주세요.</p>}
    <ClocktowerPlayerActivity state={state} run={run} busy={busy} allowPopup={allowPopup} error={error} />
    <details className="rounded-2xl border border-white/10 p-5"><summary>자리·참가자 보기</summary><ul className="mt-3 space-y-2">{members.map(m=><li key={m.user_id}>{m.seat}. {m.name} · {m.alive?'생존':'사망'}</li>)}</ul></details>
  </div>;
}

export default function ClocktowerLive(props: { eventId: string; expectedRoomId?: string; world?: boolean }) {
 return <ClocktowerConfirmProvider key={`${props.eventId}:${props.expectedRoomId??""}`}><ClocktowerLiveContent {...props}/></ClocktowerConfirmProvider>;
}
