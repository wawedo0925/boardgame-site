'use client';
import { useState, type ReactNode } from 'react';
import type { LiveState } from '@/lib/clocktower/live';
import { nextFlowLabel } from '@/lib/clocktower/flow';
import ClocktowerPopup from './ClocktowerPopup';
import ClocktowerPhaseBar from './ClocktowerPhaseBar';

export const hostButton='rounded-xl bg-violet-400 px-4 py-3 font-bold text-zinc-950 disabled:opacity-40';
export const hostSubtle='rounded-xl border border-white/20 px-4 py-3 text-sm disabled:opacity-40';
export const hostField='w-full rounded-xl border border-white/20 bg-zinc-900 p-3 text-white';
export const nightHelp='매일 밤 ‘밤 능력 진행 시작’을 누르면 순서대로 요청합니다. 결과를 검토하고 전달하면 효과를 반영하고 다음 차례로 진행합니다. 낮으로 넘어가기 전에는 결과와 공통 미션을 모두 확인해 주세요. 진행 중에는 이야기꾼 화면을 켜 두세요.';

/** A single confirmation surface for every script; polling cannot silently change its action. */
export function ClocktowerNextPhase({state,busy,disabled,error,onConfirm,label,children}:{state:LiveState;busy:boolean;disabled?:boolean;error?:string;onConfirm:()=>Promise<boolean|void>;label?:string;children?:ReactNode}) {
 const room=state.room!;
 const revision=`${room.id}:${room.phase}:${room.night}:${room.day_stage}:${room.flow_revision}:${state.bmr_revision}:${state.engine_version}`;
 const [opened,setOpened]=useState<string|null>(null);
 const stale=opened!==revision;
 const title=label??nextFlowLabel(state);
 return <><ClocktowerPhaseBar><button disabled={busy||disabled} className={hostButton} onClick={()=>setOpened(revision)}>다음 페이즈 · {title}</button></ClocktowerPhaseBar>{opened!==null&&<ClocktowerPopup title={`다음 단계 · ${title}`} subtitle="이야기꾼 전용" busy={busy} onClose={()=>setOpened(null)}><div className="space-y-4">
 <p>{room.phase==='SETUP'&&!room.roles_released?'저장된 역할을 각 참가자에게 비공개로 배포합니다.':room.phase==='NIGHT'?'밤의 사망·부활을 공개하고 밀담을 시작합니다.':room.phase==='DAY'&&room.day_stage==='NOMINATIONS'?'처형과 후속 능력을 판정한 뒤 다음 밤을 준비합니다.':'다음 단계로 넘어갑니다.'}</p>
 {children}{stale&&<p role="alert" className="text-amber-200">진행 상태가 바뀌었습니다. 창을 닫고 최신 상태를 확인해 주세요.</p>}{error&&<p role="alert" className="text-red-300">{error}</p>}
 <button className={hostButton} disabled={busy||disabled||stale} onClick={async()=>{if(await onConfirm()!==false)setOpened(null);}}>확정</button>
 </div></ClocktowerPopup>}</>;
}

export function ClocktowerReviewActions({busy,disabled,editing,onEdit,onApprove}:{busy:boolean;disabled?:boolean;editing:boolean;onEdit?:()=>void;onApprove:()=>void}) {
 return <div className="flex flex-wrap gap-3"><button disabled={busy||disabled} className={hostButton} onClick={onApprove}>확인하고 전달</button>{onEdit&&<button disabled={busy} className={hostSubtle} onClick={onEdit}>{editing?'수정 내용 미리보기':'수정'}</button>}</div>;
}

export function ClocktowerEndGame({state,busy,error,run,disabled=false}:{state:LiveState;busy:boolean;error:string;disabled?:boolean;run:(action:string,data?:Record<string,unknown>)=>Promise<boolean>}) {
 const [opened,setOpened]=useState<number|null>(null),[winner,setWinner]=useState(''),[reason,setReason]=useState('');
 if(!state.room||state.room.phase==='SETUP'||state.room.phase==='ENDED')return null;
 const stale=opened!==(state.room.flow_revision??0);
 return <><button className={hostSubtle} disabled={busy||disabled} onClick={()=>{setOpened(state.room!.flow_revision??0);setWinner('');setReason('');}}>승리 판정·게임 종료</button>{opened!==null&&<ClocktowerPopup title="승리 판정·게임 종료" subtitle="이야기꾼 전용" busy={busy} onClose={()=>setOpened(null)}><form className="space-y-4" onSubmit={async e=>{e.preventDefault();if(!stale&&!disabled&&await run('host_end',{winner,reason,revision:opened}))setOpened(null);}}>
 <p>남은 능력과 승리 조건을 확인해 주세요. 확정하면 게임을 종료하고 현재 역할·소속으로 결과를 저장합니다.</p><p className="text-sm text-amber-200">{state.room.script==='SNV'?'쌍둥이의 승리 제한, 보르톡스의 처형 조건, 얼뜨기의 선택을 확인하세요.':state.room.script==='BMR'?'좀비얼의 실제 생존, 주모자의 추가 낮, 건달의 소속을 확인하세요.':'탕녀·임프의 승계, 성자·시장의 승리 조건을 확인하세요.'}</p>
 <select required className={hostField} value={winner} onChange={e=>setWinner(e.target.value)}><option value="">승리 진영 선택</option><option value="GOOD">선한 팀 승리</option><option value="EVIL">악한 팀 승리</option></select><textarea required maxLength={1000} className={hostField} value={reason} onChange={e=>setReason(e.target.value)} placeholder="승리 판정 사유"/>
 {stale&&<p role="alert">진행 상태가 바뀌었습니다. 창을 닫고 다시 확인해 주세요.</p>}{error&&<p role="alert" className="text-red-300">{error}</p>}<button className={hostButton} disabled={busy||disabled||stale||!winner||!reason.trim()}>종료·결과 저장</button>
 </form></ClocktowerPopup>}</>;
}
