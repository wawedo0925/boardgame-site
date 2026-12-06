'use client';
import {useEffect,useRef,useState} from 'react';
import type {LiveState} from '@/lib/clocktower/live';
import {snvNomination,snvProjection,snvRecordVotes} from '@/lib/clocktower/snv-engine';
import ClocktowerPopup from './ClocktowerPopup';

export default function ClocktowerVoteStart({state,voteId,busy,error,run}:{state:LiveState;voteId:string;busy:boolean;error:string;run:(action:string,data?:Record<string,unknown>)=>Promise<boolean>}){
 const [open,setOpen]=useState(false),[queued,setQueued]=useState(false),[localError,setLocalError]=useState('');
 const lock=useRef(false);
 const vote=state.votes?.find(v=>v.id===voteId),engine=state.snv?.engine;
 const needsCheck=state.room?.script==='SNV'&&!engine?.done.includes(`nom:${voteId}`);
 const button='rounded-xl border border-white/20 px-4 py-3 disabled:opacity-40';
 // Continue only from the refreshed server state, using its current revision.
 useEffect(()=>{
  if(!queued||busy||lock.current)return;
  if(state.room?.phase!=='DAY'||vote?.status!=='WAITING'||engine?.winner)return;
  if(needsCheck||engine?.review||engine?.waiting)return;
  let cancelled=false;
  void Promise.resolve().then(async()=>{
   if(cancelled||lock.current)return;
   lock.current=true;setQueued(false);
   try{await run('vote_start',{vote_id:voteId});}finally{lock.current=false;}
  });
  return ()=>{cancelled=true;};
 },[queued,busy,state.room?.phase,vote?.status,engine?.winner,engine?.review,engine?.waiting,needsCheck,run,voteId]);
 async function start(){
  if(lock.current||busy)return;
  if(needsCheck){setLocalError('');setOpen(true);return;}
  lock.current=true;try{await run('vote_start',{vote_id:voteId});}finally{lock.current=false;}
 }
 async function approve(){
  if(lock.current||busy||!engine||!vote||vote.status!=='WAITING')return;
  lock.current=true;setLocalError('');
  try{
   if(!needsCheck){setOpen(false);setQueued(true);return;}
   const next=snvRecordVotes(snvNomination(engine,vote.nominator),state.votes??[],engine.players);
   next.done.push(`nom:${voteId}`);
   if(await run('snv_commit',{engine:next,projection:snvProjection(next),revision:state.room?.flow_revision??0,operation:'nomination'})){
    setOpen(false);setQueued(!next.winner);
   }
  }catch(e){setLocalError(e instanceof Error?e.message:'지목 능력 판정을 확인해 주세요.');}
  finally{lock.current=false;}
 }
 const actor=state.members?.find(m=>m.user_id===vote?.nominator)?.name??'지목자';
 return <><button className={button} disabled={busy||queued} onClick={()=>void start()}>투표 시작 · 현장 수동 집계</button>
 {queued&&<p role="status">지목 능력 확인 완료 · 필요한 후속 판정을 마치면 투표를 시작합니다.</p>}
 {open&&vote?.status==='WAITING'&&state.room?.phase==='DAY'&&<ClocktowerPopup title="지목 시 능력 확인" busy={busy} onClose={()=>{if(!lock.current)setOpen(false);}}>
 <div className="space-y-4"><p><strong>{actor}</strong>님의 지목으로 발생하는 마녀 저주 등 능력을 확인합니다.</p><p>확인하면 사망과 승리 여부를 먼저 반영한 뒤 투표 집계를 시작합니다. 추가 판정이 필요하면 먼저 처리하며, 게임이 끝나면 투표를 시작하지 않습니다.</p>
 {(error||localError)&&<p role="alert" className="text-red-300">{error||localError}</p>}
 {!engine&&<p role="alert">게임 상태를 불러오지 못했습니다. 새로고침 후 다시 시도해 주세요.</p>}
 <div className="flex gap-3"><button className={button} disabled={busy} onClick={()=>setOpen(false)}>취소</button><button className={button} disabled={busy||!engine} onClick={()=>void approve()}>확인 후 투표 시작</button></div></div>
 </ClocktowerPopup>}</>;
}
