import ClocktowerTaskList from './ClocktowerTaskList';
import type { LiveMember, LiveRequest } from '@/lib/clocktower/live';
import { eligible, type NightEngine } from '@/lib/clocktower/night';

export default function ClocktowerNightTimeline({engine,members,current}:{engine:NightEngine;members:LiveMember[];current?:LiveRequest}) {
  return <ClocktowerTaskList night={engine.night} items={engine.tasks.map((task,i)=>{
    const member=members.find(m=>m.user_id===task.user_id),saved=engine.timeline?.[task.key];
    const active=!engine.finished&&i===engine.cursor,passed=engine.finished||i<engine.cursor;
    const status=active?(current?.status==='CANCELLED'?'건너뜀':current?.status==='RESOLVED'?'전달 완료':current?.status==='SUBMITTED'?'이야기꾼 검토 중':current?.status==='OPEN'?'멤버 선택 중':'요청 준비 중'):saved?'전달 완료':passed?'처리 완료 또는 조건 없음':eligible(task,engine,members)?'진행 전':'진행 전 · 발동 조건 충족 시 진행';
    return {key:task.key,role:task.role,actor:member?.name??'참가자',status,active,detail:saved&&<div className="mt-1 whitespace-pre-wrap">{saved.targets.length>0&&<p>선택: {saved.targets.join(', ')}</p>}{saved.effect&&<p>반영: {saved.effect}</p>}<p>전달: {saved.result}</p></div>};
  })}/>;
}
