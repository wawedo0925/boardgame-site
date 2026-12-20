import type { LiveMember } from './live';
import { roleType, setupRoles, shuffle } from './setup';

export const needsHerring=(members:LiveMember[])=>members.some(m=>m.actual_role==='점쟁이'||m.shown_role==='점쟁이');
export const clueTypes: Record<string,string> = {세탁부:'주민',사서:'외지인',수사관:'하수인'};
export type InitialClue = { role:string; correct:string; decoy:string; none?:boolean; storytellerEdited?:boolean };
export type InformationSetup = { roster:string; bluffs:string[]; clues:Record<string,InitialClue>; registrations:Record<string,string> };
export const rosterKey=(members:LiveMember[])=>[...members].sort((a,b)=>a.user_id.localeCompare(b.user_id)).map(m=>`${m.user_id}:${m.actual_role}:${m.shown_role}`).join('|');
export const bluffOptions=(members:LiveMember[])=>setupRoles.filter(r=>['주민','외지인'].includes(r.type)&&!members.some(m=>m.actual_role===r.name||m.shown_role===r.name));
export const registrationOptions=(m:LiveMember)=>setupRoles.filter(r=>m.actual_role==='은둔자'?['하수인','악마'].includes(r.type):m.actual_role==='첩자'?['주민','외지인'].includes(r.type):false);
export function registeredRole(m:LiveMember,info?:InformationSetup,disabled=false) {
  const choice=info?.registrations[m.user_id];
  return !disabled&&registrationOptions(m).some(r=>r.name===choice)?choice!:m.actual_role??'';
}
export function randomInformation(members:LiveMember[],random=Math.random): { information:InformationSetup; red_herring?:string } {
  const registrations:Record<string,string>={};
  for(const m of members.filter(m=>['은둔자','첩자'].includes(m.actual_role??'')))registrations[m.user_id]=shuffle(['',...registrationOptions(m).map(r=>r.name)],random)[0];
  if(members.some(m=>m.actual_role==='수사관')&&!members.some(m=>roleType(registrations[m.user_id]||m.actual_role||'')==='하수인')) {
    const minion=members.find(m=>roleType(m.actual_role??'')==='하수인');
    if(minion)registrations[minion.user_id]='';
  }
  const information:InformationSetup={roster:rosterKey(members),bluffs:shuffle(bluffOptions(members),random).slice(0,3).map(r=>r.name),clues:{},registrations};
  const observers=members.filter(m=>clueTypes[m.shown_role??'']);
  const choices=observers.map(observer=>{
    const type=clueTypes[observer.shown_role!];
    const pool=members.filter(m=>m.user_id!==observer.user_id);
    const correct=pool.filter(m=>roleType(registeredRole(m,information))===type&&(observer.shown_role!=='세탁부'||registeredRole(m,information)!=='세탁부'));
    if(!correct.length&&observer.shown_role==='사서'&&!members.some(m=>roleType(registeredRole(m,information))===type))return [{mask:0,clue:{role:'',correct:'',decoy:'',none:true} as InitialClue}];
    const candidates: {mask:number;clue:InitialClue}[]=[];
    for(const target of shuffle(correct.length?correct:pool,random))for(const decoy of shuffle(pool.filter(m=>m.user_id!==target.user_id),random)){
      const mask=(1<<members.indexOf(target))|(1<<members.indexOf(decoy));
      if(candidates.some(c=>c.mask===mask))continue;
      candidates.push({mask,clue:{role:correct.length?registeredRole(target,information):setupRoles.find(r=>r.type===type&&(observer.shown_role!=='세탁부'||r.name!=='세탁부'))!.name,correct:target.user_id,decoy:decoy.user_id}});
    }
    return shuffle(candidates,random);
  });
  // Search all three clues together: a greedy decoy can consume a later role's only match.
  const count=(mask:number)=>{let n=0;for(;mask;mask&=mask-1)n++;return n;};
  type Allocation={cost:number;clues:InitialClue[]};
  const memo=new Map<string,Allocation>();
  function allocate(index:number,used:number):Allocation{
    if(index===choices.length)return {cost:0,clues:[]};
    const key=index+':'+used,cached=memo.get(key);if(cached)return cached;
    let best:Allocation={cost:Infinity,clues:[]};
    for(const option of choices[index]){
      const rest=allocate(index+1,used|option.mask),cost=count(used&option.mask)+rest.cost;
      if(cost<best.cost)best={cost,clues:[option.clue,...rest.clues]};
      if(best.cost===0)break;
    }
    memo.set(key,best);return best;
  }
  allocate(0,0).clues.forEach((clue,i)=>{information.clues[observers[i].user_id]=clue;});
  return {information,red_herring:needsHerring(members)?shuffle(members.filter(m=>['주민','외지인'].includes(roleType(m.actual_role??'')??'')),random)[0]?.user_id:undefined};
}
export function informationErrors(info:InformationSetup|undefined,herring:string|undefined,members:LiveMember[]) {
  if(!info)return ['역할 저장 후 비밀 정보 초안을 만들고 저장해 주세요.'];
  const errors:string[]=[];
  if(info.roster!==rosterKey(members))errors.push('참가자 또는 역할 배정이 바뀌었습니다. 비밀 정보를 다시 확인하고 저장해 주세요.');
  if(info.bluffs.length!==3||new Set(info.bluffs).size!==3||info.bluffs.some(b=>!bluffOptions(members).some(r=>r.name===b)))errors.push('블러프는 사용하지 않는 선한 역할 3개를 중복 없이 골라 주세요. 주정뱅이의 표시 역할도 제외합니다.');
  if(needsHerring(members)&&!members.some(m=>m.user_id===herring&&['주민','외지인'].includes(roleType(m.actual_role??'')??'')))errors.push('점쟁이 허상으로 선한 참가자 한 명을 골라 주세요.');
  for(const [id,role] of Object.entries(info.registrations))if(role&&!members.some(m=>m.user_id===id&&registrationOptions(m).some(r=>r.name===role)))errors.push('은둔자·첩자의 위장 역할을 다시 선택해 주세요.');
  for(const observer of members.filter(m=>clueTypes[m.shown_role??''])) {
    const clue=info.clues[observer.user_id],type=clueTypes[observer.shown_role!],prefix=`${observer.name} (${observer.shown_role})`;
    if(observer.shown_role==='세탁부'&&observer.actual_role!=='주정뱅이'&&!members.some(x=>x.user_id!==observer.user_id&&roleType(registeredRole(x,info))==='주민'&&registeredRole(x,info)!=='세탁부')){errors.push(`${prefix}: 다른 주민으로 감지되는 참가자가 없습니다. 본인 제외 정보를 만들 수 있도록 역할 배정 또는 첩자의 위장 설정을 조정해 주세요.`);continue;}
    if(!clue){errors.push(`${prefix}: 정보 조합을 정해 주세요.`);continue;}
    if(observer.shown_role==='세탁부'&&(clue.none||clue.role==='세탁부'||clue.correct===observer.user_id||clue.decoy===observer.user_id))errors.push(`${prefix}: 본인을 제외한 두 사람과 세탁부가 아닌 주민 역할을 선택해 주세요.`);
    if(clue.none){if(observer.shown_role!=='사서'||(observer.actual_role!=='주정뱅이'&&members.some(m=>roleType(registeredRole(m,info))==='외지인')))errors.push(`${prefix}: 외지인 0명 정보를 사용할 수 없습니다.`);continue;}
    const correct=members.find(m=>m.user_id===clue.correct);
    if(!correct||!members.some(m=>m.user_id===clue.decoy)||clue.correct===clue.decoy||roleType(clue.role)!==type)errors.push(`${prefix}: 서로 다른 두 참가자와 ${type} 역할을 선택해 주세요.`);
    else if(observer.actual_role!=='주정뱅이'&&registeredRole(correct,info)!==clue.role)errors.push(`${prefix}: 정답 대상의 실제 역할 또는 위장 기본값과 일치해야 합니다.`);
  }
  return errors;
}
