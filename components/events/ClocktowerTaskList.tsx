import type { ReactNode } from 'react';

export default function ClocktowerTaskList({night,items}:{night:number;items:{key:string;role:string;actor:string;status:string;active?:boolean;detail?:ReactNode}[]}) {
 return <div className="space-y-3 rounded-2xl border border-white/15 p-4"><h3 className="font-bold">{night}번째 밤 진행 현황 · 이야기꾼 전용</h3><ol className="space-y-3">{items.map(item=><li key={item.key} aria-current={item.active?'step':undefined} className={`rounded-xl p-3 text-sm leading-6 ${item.active?'border-2 border-violet-300 bg-violet-400/15 font-bold text-white':'bg-white/5 text-zinc-300'}`}><p>{item.role} ({item.actor}) · {item.status}</p>{item.detail}</li>)}</ol></div>;
}
