import type { LiveState } from '@/lib/clocktower/live';
import { useClocktowerConfirm } from './ClocktowerConfirm';
import { hostSubtle } from './ClocktowerHostControls';

export default function ClocktowerHistory({state,busy,run}:{state:LiveState;busy:boolean;run:(action:string,data?:Record<string,unknown>)=>Promise<boolean>}) {
 const confirm=useClocktowerConfirm();

 const name=(id:string)=>state.members?.find(m=>m.user_id===id)?.name??'참가자';
 const ended=state.room?.phase==='ENDED';
 const pending=(state.requests??[]).filter(q=>['OPEN','SUBMITTED'].includes(q.status)||q.status==='RESOLVED'&&!q.acknowledged).length;
 return <section className="space-y-3">
 {state.room?.phase==='NIGHT'&&!!state.mission_progress?.length&&<details className="rounded-2xl border border-white/15 p-5"><summary className="cursor-pointer font-bold">공통 미션 진행</summary><p className="my-3 text-sm text-zinc-400">도착한 미션을 모두 완료하면 낮으로 넘어갈 수 있습니다.</p>{state.mission_progress.map(m=><div key={m.user_id} className="my-3 flex flex-wrap items-center justify-between gap-2"><span>{name(m.user_id)} · {m.completed}/{m.total}</span>{m.completed<m.total&&<button disabled={busy} className={hostSubtle} onClick={async ()=>{if(await confirm('현장에서 현재 미션을 완료했나요?'))void run('mission_offline',{user_id:m.user_id});}}>현장 완료 처리</button>}</div>)}</details>}
 <details className="rounded-2xl border border-white/15 p-5"><summary className="cursor-pointer font-bold">요청·결과 기록 · 미완료 {pending}</summary>{(state.requests??[]).map(q=><article key={q.id} className="my-3 space-y-2 rounded-xl bg-white/5 p-4"><p className="font-bold">{q.night}일차 · {name(q.user_id)} · {q.status==='OPEN'?'선택 대기':q.status==='SUBMITTED'?'이야기꾼 검토 중':q.status==='CANCELLED'?'취소':q.acknowledged?'확인 완료':'결과 확인 대기'}</p><p className="whitespace-pre-wrap text-sm text-zinc-300">{q.prompt}</p>{!!q.targets.length&&<p>선택: {q.targets.map(name).join(', ')}</p>}{q.result&&<p className="whitespace-pre-wrap text-sm text-emerald-200">전달: {q.result}</p>}{!ended&&q.status==='RESOLVED'&&!q.acknowledged&&<button disabled={busy} className={hostSubtle} onClick={async ()=>{if(await confirm('현장에서 참가자가 결과를 확인했나요?'))void run('ack_offline',{request_id:q.id});}}>현장에서 확인 완료</button>}</article>)}</details>
 </section>;
}
