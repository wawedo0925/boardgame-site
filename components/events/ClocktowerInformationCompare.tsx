'use client';

export default function ClocktowerInformationCompare({status,truth,falseResult,impaired=false,vortox=false,busy=false,rememberConfirmed=false,onChoose}:{status:string;truth?:string;falseResult?:string;impaired?:boolean;vortox?:boolean;busy?:boolean;rememberConfirmed?:boolean;onChoose?:(value:string)=>void}){
 return <section className="space-y-3 rounded-xl border border-amber-300/30 p-4">
  <p className="font-bold text-amber-200">현재 상태: {status}{vortox?' · 보르톡스 영향':''}</p>
  <p className="text-xs text-zinc-400">이야기꾼 전용 · 상태와 정상 참고 답은 참가자에게 전달되지 않습니다.</p>
  {truth!==undefined?<div><h4 className="text-sm font-bold">정상 능력 기준 결과 · 참고용</h4><p className="whitespace-pre-wrap rounded-lg bg-white/5 p-3">{truth||'이야기꾼이 직접 판단해 주세요.'}</p></div>:<p className="text-sm text-zinc-400">이 능력은 자동 비교할 정보값이 없습니다. 아래 효과와 전달 내용을 직접 확인하세요.</p>}
  {(impaired||vortox)&&truth!==undefined&&<div><h4 className="text-sm font-bold">거짓 정보 초안 · 전달 전 수정 가능</h4><p className="whitespace-pre-wrap rounded-lg bg-amber-400/10 p-3">{falseResult&&falseResult!==truth?falseResult:'자동 거짓 답을 만들 수 없습니다. 전달 내용을 직접 수정해 주세요.'}</p><p className="text-xs text-amber-200">{vortox?'보르톡스: 반드시 거짓 정보를 전달하세요.':'취함·중독: 참 정보와 거짓 정보 모두 줄 수 있습니다.'} {rememberConfirmed?'같은 대상과 정상 결과가 유지되면, 직접 수정해 확정한 답도 다음 제안에 유지됩니다.':'같은 조건의 기본 초안은 유지하며, 직접 수정한 답은 이번 전달에만 적용됩니다.'}</p></div>}
  {onChoose&&truth!==undefined&&(impaired||vortox)&&<div className="flex flex-wrap gap-2">{falseResult&&falseResult!==truth&&<button type="button" disabled={busy} className="rounded-lg border px-3 py-2 text-sm" onClick={()=>onChoose(falseResult)}>거짓 초안을 전달 내용에 넣기</button>}{!vortox&&truth&&<button type="button" disabled={busy} className="rounded-lg border px-3 py-2 text-sm" onClick={()=>onChoose(truth)}>정상 결과를 전달 내용에 넣기</button>}</div>}
 </section>;
}
