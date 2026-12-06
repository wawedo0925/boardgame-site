"use client";
import { useClocktowerConfirm } from './ClocktowerConfirm';
import { needsHerring } from '@/lib/clocktower/information';
import { useEffect, useRef, useState } from 'react';
import { approveEffects, beginNight, emptyEngine, evil, impaired, nextTask, propose, taskRequest, type NightEngine, type NightTask } from '@/lib/clocktower/night';
import type { LiveMember, LiveRequest, LiveState } from '@/lib/clocktower/live';
import { canAdvanceNight } from '@/lib/clocktower/request-progress';
import ClocktowerPhaseBar from './ClocktowerPhaseBar';
import ClocktowerNightTimeline from './ClocktowerNightTimeline';
import ClocktowerInformationCompare from './ClocktowerInformationCompare';
import ClocktowerPopup from './ClocktowerPopup';
import ClocktowerMemberChoices from './ClocktowerMemberChoices';
import { ClocktowerReviewActions, nightHelp } from './ClocktowerHostControls';
import { ClocktowerName } from './ClocktowerSeating';
type Run=(action:string,data?:Record<string,unknown>)=>Promise<boolean>;
const button='rounded-xl border border-white/20 px-4 py-3 text-sm disabled:opacity-40';
const field='mt-2 w-full rounded-xl border border-white/15 bg-zinc-900 p-3 text-white';
export default function ClocktowerNightFlow({state,run,busy,allowPopup,error}:{state:LiveState;run:Run;busy:boolean;allowPopup:boolean;error:string}) {
 const confirm=useClocktowerConfirm();

  const room=state.room!;const members=state.members??[];
  const engine:NightEngine={...emptyEngine(),...state.engine};
  const version=state.engine_version??0;
  const [paused,setPaused]=useState(false);
  const [settings,setSettings]=useState(false);
  const attempted=useRef('');
  const current=state.requests?.find(q=>q.id===engine.active);
  const ready=canAdvanceNight(current);
  const playback=engine.night!==room.night?'waiting':engine.nightPlayback?.night===room.night?engine.nightPlayback.status:'running';
  async function controlNight(){
    attempted.current='';setPaused(false);
    if(engine.night!==room.night){
      const started=beginNight(engine,room.night,members);
      if(needsHerring(members)&&!started.red_herring)started.red_herring=members.find(m=>!evil(m))?.user_id;
      started.nightPlayback={night:room.night,status:'running'};
      if(!await run('engine_start',{version,state:started}))setPaused(true);
    }else if(!await run('tb_night_control',{version,revision:room.flow_revision??0,status:playback==='running'?'paused':'running'}))setPaused(true);
  }
  const unread=(state.requests??[]).filter(q=>q.night===room.night&&q.status==='RESOLVED'&&!q.acknowledged);
  useEffect(()=>{
    if(room.phase!=='NIGHT'||busy||paused||settings||playback!=='running')return;
    const key=`${room.night}:${version}`;
    if(attempted.current===key)return;
    if(engine.night===room.night&&(!ready||engine.finished))return;
    attempted.current=key;
    if(engine.night!==room.night){
      const started=beginNight(engine,room.night,members);
      if(needsHerring(members)&&(!started.red_herring || (room.night===1&&!members.some(m=>m.user_id===started.red_herring&&!evil(m)))))started.red_herring=members.find(m=>!evil(m))?.user_id;
      void run('engine_start',{version,state:started});
    }else{
      const updated=nextTask({...engine,cursor:engine.cursor+(current?1:0)},members);
      void run('engine_next',{version,state:updated,request:updated.finished?null:taskRequest(updated.tasks[updated.cursor])});
    }
  });
  if(room.phase==='ENDED')return null;
  const task=engine.tasks[engine.cursor];
  if(room.phase!=='NIGHT')return <details className="rounded-2xl border border-white/15 p-5"><summary className="cursor-pointer font-bold">고급 판정 설정</summary><NightSettings key={version} engine={engine} members={members} locked={room.phase!=='SETUP'&&!!engine.red_herring} busy={busy} save={updated=>run('engine_settings',{version,state:updated}).then(()=>{})}/></details>;
  return <section className="space-y-4 rounded-3xl border border-violet-400/30 bg-violet-400/5 p-5">
    <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl font-bold">밤 능력 진행</h2><button disabled={busy} className={button} onClick={()=>setSettings(!settings)}>{settings?'설정 닫기':'판정 설정'}</button></div>
    <p className="text-sm leading-6 text-zinc-400">{nightHelp}</p>
    {settings&&<NightSettings key={version} engine={engine} members={members} locked={!!engine.red_herring} busy={busy} save={async updated=>{if(await run('engine_settings',{version,state:updated}))setSettings(false);}}/>}
    {room.phase==='NIGHT'&&<>
      {(playback==='waiting'||playback==='paused')&&!engine.finished&&<ClocktowerPhaseBar><button disabled={busy} className="rounded-xl bg-violet-400 px-4 py-3 font-bold text-zinc-950 disabled:opacity-40" onClick={()=>void controlNight()}>{playback==='waiting'?'밤 능력 진행 시작':'밤 능력 진행 재개'}</button></ClocktowerPhaseBar>}
      {playback==='waiting'&&engine.finished&&<ClocktowerPhaseBar><button disabled={busy} className={button} onClick={()=>void controlNight()}>밤 능력 진행 시작</button></ClocktowerPhaseBar>}
      {engine.night===room.night&&<ClocktowerNightTimeline engine={engine} members={members} current={current}/>}
      <div className="flex flex-wrap gap-2">{!engine.finished||engine.night!==room.night?<button disabled={busy} className={button} onClick={()=>void controlNight()}>{playback==='waiting'?'밤 능력 진행 시작':playback==='paused'?'밤 능력 진행 재개':'자동 진행 일시정지'}</button>:null}<button disabled={busy} className={button} onClick={()=>{attempted.current='';setPaused(false);}}>최신 상태로 다시 진행</button></div>
      {!!unread.length&&<details className="rounded-xl border border-white/15 p-3"><summary className="cursor-pointer text-sm">결과 확인 대기 {unread.length}건</summary><div className="mt-3 space-y-3">{unread.map(q=><div key={q.id} className="flex flex-wrap items-center justify-between gap-2 text-sm"><span>{members.find(m=>m.user_id===q.user_id)?.name??'참가자'} · {q.prompt}</span><button disabled={busy} className={button} onClick={async ()=>{if(await confirm('멤버가 현장에서 결과를 확인했나요?'))void run('ack_offline',{request_id:q.id});}}>현장에서 확인 완료</button></div>)}</div></details>}
      {paused&&<p className="text-amber-200">자동 요청을 일시정지했습니다.</p>}
      {engine.night!==room.night?<p>밤 능력 시작 대기 · 준비되면 시작 버튼을 눌러 주세요.</p>:engine.finished?<p className="text-emerald-300">밤 시트 완료 · 낮 시작 버튼으로 사망을 공개하세요.</p>:<>
        <p className="font-bold">{engine.cursor+1} / {engine.tasks.length} · {task?.role} · {members.find(m=>m.user_id===task?.user_id)?.name}</p>
        {current?.status==='OPEN'&&<p>멤버가 대상을 선택하고 있습니다.</p>}
        {task&&current?.status==='SUBMITTED'&&<ProposalReview key={`${current.id}:${version}`} task={task} request={current} engine={engine} members={members} busy={busy} allowPopup={allowPopup} error={error} approve={(result,proposal)=>{const effects=approveEffects(task,current.targets,engine,members,{...proposal,result});return run('engine_approve',{version,request_id:current.id,result,...effects});}}/>}
        {current?.status==='RESOLVED'&&!current.acknowledged&&<><p className="text-violet-200">결과 전달 완료 · 다음 차례로 진행합니다.</p><button disabled={busy} className={button} onClick={async ()=>{if(await confirm('멤버가 현장에서 결과를 확인했나요?'))void run('ack_offline',{request_id:current.id});}}>현장에서 확인 완료</button></>}
        {current&&['OPEN','SUBMITTED'].includes(current.status)&&<button disabled={busy} className={button} onClick={async ()=>{if(await confirm('이 차례를 건너뛰나요? 능력 효과는 적용하지 않습니다.'))void run('cancel',{request_id:current.id});}}>예외 처리 · 이 차례 건너뛰기</button>}
      </>}
    </>}
  </section>;
}
function memberChoices(members:LiveMember[],engine:NightEngine) {
  return members.map(m=>{
    const monk=members.find(x=>x.user_id===engine.protection?.source);
    const protectedNow=(m.actual_role==='군인'&&!impaired(m,engine,members)) || (engine.protection?.target===m.user_id&&engine.protection.night===engine.night&&!!monk?.alive&&monk.actual_role==='수도사'&&!impaired(monk,engine,members));
    const tone = !m.alive?'dead':protectedNow?'protected':evil(m)?'evil':'normal';
    return {id:m.user_id,name:m.name,role:m.actual_role??'미배정',tone: tone as 'dead'|'protected'|'evil'|'normal',label:!m.alive?'사망':protectedNow?`${evil(m)?'악한 팀 · ':''}악마 공격으로부터 보호`:evil(m)?'악한 팀':'생존'};
  });
}
function ProposalReview({task,request,engine,members,busy,allowPopup,error,approve}:{allowPopup:boolean;error:string;task:NightTask;request:LiveRequest;engine:NightEngine;members:LiveMember[];busy:boolean;approve:(result:string,p:ReturnType<typeof propose>)=>Promise<boolean>}){
  const [closed,setClosed]=useState(false);
  const [editing,setEditing]=useState(false);const [text,setText]=useState<string|null>(null);
  const [victim,setVictim]=useState<string|undefined>();const [successor,setSuccessor]=useState<string|undefined>();
  const [choosingReplacement,setChoosingReplacement]=useState(false);
  const proposal=propose(task,request.targets,engine,members,{victim,successor});
  const actor=members.find(m=>m.user_id===task.user_id)!;
  const disabled=impaired(actor,engine,members);
  const status=actor.actual_role==='주정뱅이'?'취함 (주정뱅이)':disabled?'취함·중독 상태':'정상 상태';
  const result=text??proposal.result;
  const choiceMissing=task.role==='임프'?proposal.requiresChoice:task.role==='점쟁이'&&!engine.red_herring?true:proposal.requiresChoice&&text===null;
  return <><button className={button} onClick={()=>setClosed(false)}>능력 결과 검토 열기</button>{allowPopup&&!closed&&<ClocktowerPopup title={`${task.role} (${members.find(m=>m.user_id===task.user_id)?.name??'참가자'}) · 결과 검토`} subtitle="이야기꾼 전용" busy={busy} onClose={()=>setClosed(true)}><div className="space-y-4">{error&&<p role="alert" className="text-red-300">{error}</p>}
    {request.targets.length>0&&<div className="flex flex-wrap items-baseline gap-x-3 gap-y-2"><span className="text-sm">멤버 선택:</span>{request.targets.map(id=>{const member=members.find(m=>m.user_id===id);return <span key={id} className="inline-flex flex-wrap items-baseline gap-1.5"><span className="text-base font-semibold">{member?.name??'참가자'}</span><small className="text-xs text-zinc-400">({member?.actual_role||'역할 미배정'})</small></span>;})}</div>}
    <h3 className="font-bold text-violet-200">시스템 제안 · 이야기꾼만 볼 수 있습니다</h3>
    <ul className="space-y-2 text-sm leading-6 text-amber-200">{proposal.reason.map((reason,i)=><li key={i}>{reason}</li>)}</ul>
    <p aria-live="polite" className="rounded-xl bg-white/5 p-3 text-sm">{proposal.canRedirect&&victim===undefined?'시장 사망 여부와 대체 대상을 선택해 주세요.':`승인 시 반영: ${proposal.effect}`}</p>
    {task.role==='임프'&&proposal.canRedirect&&<div className="space-y-3 rounded-2xl border border-amber-300/30 p-4">
      <h4 className="font-bold text-amber-200">임프가 시장을 선택했습니다</h4>
      <p className="text-sm">시장을 사망시키겠습니까?</p>
      <div className="flex flex-wrap gap-2">
        <button disabled={busy} aria-pressed={victim===request.targets[0]} className={button} onClick={()=>{setVictim(request.targets[0]);setSuccessor(undefined);setChoosingReplacement(false);}}>시장 사망</button>
        <button disabled={busy} aria-pressed={choosingReplacement} className={button} onClick={()=>{setVictim(undefined);setSuccessor(undefined);setChoosingReplacement(true);}}>시장 생존 · 다른 플레이어 선택</button>
      </div>
      {choosingReplacement&&<div className="space-y-3">
        <p className="text-sm font-bold">시장 대신 공격받을 플레이어를 선택하세요</p>
        <ClocktowerMemberChoices members={memberChoices(members,engine)} allowed={members.filter(m=>m.user_id!==request.targets[0]).map(m=>m.user_id)} busy={busy} selected={victim} onChoose={id=>{setVictim(id);setSuccessor(undefined);}}/>
        <p className="text-xs text-zinc-400">군인·수도사의 보호는 그대로 적용됩니다. 이미 사망한 사람을 선택해도 추가 사망은 없습니다.</p>
      </div>}
      <p className="text-xs text-zinc-400">대상 선택만으로 적용되지 않습니다. 판정을 확인한 뒤 아래 ‘확인하고 전달’을 누르세요.</p>
    </div>}
    {proposal.choices&&proposal.choices.length>1&&<div className="space-y-2"><p>승계할 하수인</p><ClocktowerMemberChoices members={memberChoices(members,engine)} allowed={proposal.choices.map(m=>m.user_id)} busy={busy} selected={successor} onChoose={setSuccessor}/></div>}
    <ClocktowerInformationCompare status={status} impaired={disabled} truth={proposal.truthResult??(['세탁부','사서','수사관','요리사','초공감자','점쟁이','까마귀지기','장의사','첩자'].includes(task.role)&&!disabled?proposal.result:undefined)} falseResult={proposal.falseResult} busy={busy} onChoose={setText}/>
    <h4 className="text-sm font-bold">멤버에게 전달될 내용 · 수정 가능</h4>
    {actor.actual_role==='주정뱅이'&&proposal.falseResult!==undefined&&<div className="space-y-3 rounded-xl border border-amber-300/30 p-4">
      <p className="text-sm text-amber-200">주정뱅이 · 같은 조건에서는 저장된 기본 거짓 답을 유지합니다. 직접 수정·진실 정보 선택은 이번 차례에만 적용되고, 다음 밤에는 기본 거짓 답으로 돌아갑니다. 선택만으로 전달되지는 않습니다.</p>
      <div className="flex flex-wrap gap-2"><button className={button} disabled={busy} aria-pressed={result===proposal.falseResult} onClick={()=>{setText(proposal.falseResult!);setEditing(false);}}>거짓 정보로 되돌리기</button><button className={button} disabled={busy||proposal.truthResult===undefined} aria-pressed={proposal.truthResult!==undefined&&result===proposal.truthResult} onClick={()=>{setText(proposal.truthResult!);setEditing(false);}}>진실된 정보 주기</button></div>
      <p className="text-xs text-zinc-400">{proposal.truthResult===undefined?'정상 기준의 정보 조합을 만들 수 없습니다. 위장 설정 등을 확인하고 직접 수정해 주세요.':'진실된 정보는 현재 허상·위장 설정을 반영한 정상 능력 기준입니다. 실제 취함 상태나 역할은 바뀌지 않습니다.'}</p>
    </div>}
    {editing?<textarea rows={6} maxLength={2000} className={field} value={result} onChange={e=>setText(e.target.value)}/>:<p className="whitespace-pre-wrap rounded-xl bg-violet-400/10 p-4">{result}</p>}
    <ClocktowerReviewActions busy={busy} disabled={!result.trim()||!!choiceMissing} editing={editing} onApprove={()=>void approve(result,proposal)} onEdit={()=>{setEditing(!editing);if(!editing)setText(result);}}/>
    <p className="text-xs text-zinc-500">답안 문구를 수정해도 위의 상태 반영 내용은 바뀌지 않습니다. 판정 상태는 설정에서 변경하세요.</p>
  </div></ClocktowerPopup>}</>;
}
function NightSettings({engine,members,locked,busy,save}:{engine:NightEngine;members:LiveMember[];locked:boolean;busy:boolean;save:(state:NightEngine)=>Promise<void>}){
  const [draft,setDraft]=useState(engine);
  return <div className="space-y-4 rounded-2xl border border-white/15 p-4">{needsHerring(members)&&<div className="space-y-3"><p className="text-sm">점쟁이의 허상 (게임 동안 고정)</p><button type="button" disabled={locked||busy} className={button} aria-pressed={!draft.red_herring} onClick={()=>setDraft({...draft,red_herring:undefined})}>첫 밤에 시스템이 선한 참가자 한 명 지정</button><ClocktowerMemberChoices members={memberChoices(members,engine)} allowed={members.filter(m=>!evil(m)).map(m=>m.user_id)} busy={locked||busy} selected={draft.red_herring} onChoose={id=>setDraft({...draft,red_herring:id})}/></div>}
    <details className="rounded-xl border border-white/10 p-3">
      <summary className="cursor-pointer text-sm font-semibold text-zinc-300">고급 설정 · 수동 보정{members.some(m=>draft.conditions[m.user_id]?.drunk||draft.conditions[m.user_id]?.poisoned)&&<span className="ml-2 text-xs text-amber-200">수동 상태 설정 있음</span>}</summary>
      <p className="my-3 text-xs leading-6 text-zinc-400">일반적인 자동 진행에서는 변경하지 않아도 됩니다. 독살범의 중독과 실제 주정뱅이 역할은 자동 처리됩니다. 예외 상황에서 상태를 직접 추가하거나 해제할 때만 사용하세요. 실제 주정뱅이 역할은 이 체크박스로 해제되지 않습니다.</p>
      <div className="space-y-3">{members.map(m=><div key={m.user_id} className="flex flex-wrap items-center gap-3 text-sm"><span className="mr-auto"><ClocktowerName member={m}/></span>{(['drunk','poisoned'] as const).map(key=><label key={key} className="flex gap-2"><input disabled={busy} type="checkbox" checked={!!draft.conditions[m.user_id]?.[key]} onChange={e=>setDraft({...draft,conditions:{...draft.conditions,[m.user_id]:{...draft.conditions[m.user_id],[key]:e.target.checked}}})}/>{key==='drunk'?'취함':'중독'}<select disabled={busy||!draft.conditions[m.user_id]?.[key]} value={draft.conditions[m.user_id]?.[`${key}_until`]??0} onChange={e=>setDraft({...draft,conditions:{...draft.conditions,[m.user_id]:{...draft.conditions[m.user_id],[`${key}_until`]:Number(e.target.value)}}})}><option value={0}>직접 해제</option><option value={Math.max(1,engine.night+1)}>다음 밤 시작에 해제</option></select></label>)}</div>)}</div></details><button disabled={busy} className={button} onClick={()=>void save(draft)}>판정 설정 저장</button></div>;
}
