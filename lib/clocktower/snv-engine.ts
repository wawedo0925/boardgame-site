import { SNV_ROLES, snvKind, snvOrder, snvPreset } from './snv';
import type { LiveMember, LiveRequest, LiveVote } from './live';

export type SvPlayer={id:string;name:string;seat:number;role:string;faction:'GOOD'|'EVIL';alive:boolean;spent:string[];acquired?:string;born:number};
type Effect={source:string;role:string;target:string;kind:'poison'|'drunk'|'curse'|'mad';until:number;character?:string;permanent?:boolean;deadSource?:boolean};
export type SvTask={actor:string;role:string;key:string};
export type SvReview={task:SvTask;request?:string;targets:string[];answer:{character?:string;pass?:boolean};result:string;choices:number;allowed:string[];hint:string;arbitrary?:boolean};
export type SvEngine={falseAnswers?:Record<string,string>;version:1;night:number;phase:'NIGHT'|'DAY'|'ENDED';running:boolean;finished:boolean;players:SvPlayer[];effects:Effect[];done:string[];review?:SvReview;waiting?:SvTask;serial:number;fangUsed:boolean;twins:Record<string,string>;retained:Record<string,{source:string;neighbor:string}>;deaths:{id:string;night:number;phase:string;role:string;demon:boolean;healthy:boolean}[];manual:Record<string,{drunk:boolean;poisoned:boolean;protected:boolean}>;guesses:Record<string,{day:number;items:{id:string;role:string}[];correct?:number}>;executed:number[];votes:LiveVote[];log:string[];winner?:'GOOD'|'EVIL';reason?:string;arbitraryNight?:number;out:{request?:{user_id:string;target_count:number;allow_self:boolean;prompt:string;options:ReturnType<typeof snvPreset>['options']};resolve?:{id:string;result:string};retry?:string;notices:{user_id:string;result:string}[]}};
export type SvApproval={result:string;choices:string[];deaths?:string[]};
type VoteHistory = {voteRoles?:Record<string,Record<string,string>>;nightExecutions?:string[]};
// Snapshots expose only today's votes. Keep the previous day, including roles at
// nomination/voting time, before a night role change can rewrite their meaning.
export function snvRecordVotes(old:SvEngine,votes:LiveVote[],players=old.players):SvEngine{
 const e=structuredClone(old) as SvEngine & VoteHistory;
 const merged=new Map(e.votes.map(v=>[v.id,v]));
 e.voteRoles??={};
 for(const v of votes){merged.set(v.id,v);e.voteRoles[v.id]??=Object.fromEntries(players.map(p=>[p.id,p.role]));}
 e.votes=[...merged.values()].filter(v=>v.day>=e.night-1);
 e.voteRoles=Object.fromEntries(Object.entries(e.voteRoles).filter(([id])=>e.votes.some(v=>v.id===id)));
 return e;
}
const get=(e:SvEngine,id:string)=>{const p=e.players.find(p=>p.id===id);if(!p)throw Error('참가자가 변경되었습니다.');return p;};
const has=(p:SvPlayer,role:string)=>p.role===role||p.acquired===role;
const emptyOut=()=>({notices:[] as {user_id:string;result:string}[]});
const copy=(e:SvEngine):SvEngine=>({...structuredClone(e),out:emptyOut()});
const log=(e:SvEngine,s:string)=>e.log.push(`${e.night}일차 ${e.phase==='NIGHT'?'밤':'낮'} · ${s}`);
const notice=(e:SvEngine,id:string,result:string)=>e.out.notices.push({user_id:id,result});
export function startSnv(members:LiveMember[]):SvEngine{return {version:1,night:1,phase:'NIGHT',running:false,finished:false,players:members.map(m=>({id:m.user_id,name:m.name,seat:m.seat,role:m.actual_role!,faction:['악마','하수인'].includes(snvKind(m.actual_role!)??'')?'EVIL':'GOOD',alive:true,spent:[],born:1})),effects:[],done:[],serial:0,fangUsed:false,twins:{},retained:{},deaths:[],manual:{},guesses:{},executed:[],votes:[],log:[],out:emptyOut()};}
export function snvNeighbors(e:SvEngine,id:string):string[]{
 const ps=[...e.players].sort((a,b)=>a.seat-b.seat),i=ps.findIndex(p=>p.id===id);const result:string[]=[];
 for(const d of [-1,1])for(let k=1;k<ps.length;k++){const p=ps[(i+d*k+ps.length)%ps.length];if(snvKind(p.role)==='주민'){result.push(p.id);break;}}
 return [...new Set(result)];
}
function aliveAbility(e:SvEngine,p:SvPlayer):boolean{
 if(p.alive)return true;const r=e.retained[p.id];if(!r||snvKind(p.role)!=='하수인')return false;
 const source=get(e,r.source);return source.alive&&has(source,'비고르 모르티스')&&!snvImpaired(e,source.id,[p.id]);
}
export function snvImpaired(e:SvEngine,id:string,seen:string[]=[]):boolean{
 if(e.manual[id]?.drunk||e.manual[id]?.poisoned)return true;if(seen.includes(id))return false;
 const chain=[...seen,id];
 if(e.effects.some(f=>f.target===id&&['drunk','poison'].includes(f.kind)&&f.until>e.night&&(f.permanent||(()=>{const s=get(e,f.source);return has(s,f.role)&&(s.alive||f.deadSource||!!e.retained[s.id])&&(s.id===id||!snvImpaired(e,s.id,chain));})())))return true;
 if(e.players.some(s=>s.id!==id&&s.acquired===get(e,id).role&&s.alive&&!snvImpaired(e,s.id,chain)))return true;
 if(e.players.some(s=>has(s,'노다시')&&s.alive&&snvNeighbors(e,s.id).includes(id)&&!snvImpaired(e,s.id,chain)))return true;
 return Object.entries(e.retained).some(([mid,r])=>{const s=get(e,r.source);return r.neighbor===id&&snvKind(get(e,mid).role)==='하수인'&&s.alive&&has(s,'비고르 모르티스')&&!snvImpaired(e,s.id,chain);});
}
const works=(e:SvEngine,p:SvPlayer)=>aliveAbility(e,p)&&!snvImpaired(e,p.id);
function sweetheartKey(d:SvEngine['deaths'][number]){return `sweetheart:${d.night}:${d.phase}:${d.id}`;}
function pendingSweetheart(e:SvEngine){
 if(e.winner)return false;
 const d=e.deaths.find(d=>d.role==='사랑꾼'&&d.healthy&&!e.done.includes(sweetheartKey(d))&&(d.night===e.night||d.night===e.night-1&&d.phase==='DAY'));
 if(d){review(e,{actor:d.id,role:'사랑꾼',key:sweetheartKey(d)});return true;}return false;
}
export const snvVortox=(e:SvEngine)=>e.players.some(p=>has(p,'보르톡스')&&works(e,p));
function effect(e:SvEngine,p:SvPlayer,role:string,target:string,kind:Effect['kind'],extra:Partial<Effect>={}){e.effects.push({source:p.id,role,target,kind,until:9999,...extra});}
function win(e:SvEngine,winner:'GOOD'|'EVIL',reason:string){log(e,reason);e.winner=winner;e.reason=reason;e.phase='ENDED';e.running=false;}
export function snvCheckWin(e:SvEngine){
 if(e.winner)return;
 // A newly created/repaired twin pair must be chosen before deciding whether
 // the absence of a living Demon ends the game.
 if(e.players.some(p=>works(e,p)&&activeTwinTask(e,p)))return;
 const blocked=Object.entries(e.twins).some(([id,other])=>{const p=get(e,id);return has(p,'사악한 쌍둥이')&&works(e,p)&&p.alive&&get(e,other).alive;});
 if(!e.players.some(p=>snvKind(p.role)==='악마'&&p.alive)&&!blocked)win(e,'GOOD','생존한 악마가 없으며 쌍둥이의 승리 제한도 없습니다.');
 else if(e.players.filter(p=>p.alive).length<=2)win(e,'EVIL','생존자가 두 명 이하입니다.');
}
function changeRole(e:SvEngine,p:SvPlayer,role:string){
 if(!snvKind(role))throw Error('캐릭터를 선택해 주세요.');
 p.role=role;p.acquired=undefined;p.spent=[];p.born=e.night+(e.phase==='DAY'?1:0);delete e.twins[p.id];delete e.guesses[p.id];
 e.effects=e.effects.filter(f=>f.source!==p.id&&!(f.permanent&&f.target===p.id));if(snvKind(role)!=='하수인')delete e.retained[p.id];
 notice(e,p.id,`현재 당신의 캐릭터는 ${role}입니다. 소속은 ${p.faction==='GOOD'?'선한':'악한'} 팀입니다.`);
}
function kill(e:SvEngine,id:string,demon=false,execution=false){
 const p=get(e,id);const healthy=!snvImpaired(e,id);
 let twinDefeat=false;
 if(execution){
  if(e.phase==='DAY')e.executed.push(e.night);
  const twin=Object.entries(e.twins).find(([source,target])=>{const s=get(e,source);return (target===id||source===id)&&works(e,s)&&p.faction==='GOOD';});
  twinDefeat=!!twin;
 }
 if(p.alive&&!e.manual[id]?.protected){
  for(const role of [p.role,p.acquired].filter((r):r is string=>!!r))e.deaths.push({id,role,night:e.night,phase:e.phase,demon,healthy});p.alive=false;log(e,`${p.name} 사망${execution?' · 처형':demon?' · 악마':' · 능력'}`);
 }
 if(twinDefeat)win(e,'EVIL','선한 쌍둥이가 처형되었습니다.');
}
function activeTwinTask(e:SvEngine,p:SvPlayer){const target=e.twins[p.id];return has(p,'사악한 쌍둥이')&&aliveAbility(e,p)&&e.players.some(x=>x.faction!==p.faction)&&(!target||get(e,target).faction===p.faction);}
function pendingTwin(e:SvEngine){
 if(e.winner||e.review||e.waiting)return;
 const p=e.players.find(p=>activeTwinTask(e,p));
 if(p)review(e,{actor:p.id,role:'사악한 쌍둥이',key:`${e.night}:twins:${p.id}:${e.serial}`});
}
export function snvNextTask(e:SvEngine):SvTask|undefined{
 // Resolve new twins immediately after role/alignment changes, even past their slot.
 const fresh=e.night>1?e.players.find(p=>activeTwinTask(e,p)):undefined;
 if(fresh)return {actor:fresh.id,role:'사악한 쌍둥이',key:`${e.night}:twins:${fresh.id}:${e.serial}`};
 for(const role of snvOrder(e.night).filter(r=>!['황혼','새벽'].includes(r))){
  for(const p of [...e.players].sort((a,b)=>a.seat-b.seat)){
   const key=`${e.night}:${role}:${p.id}`;if(e.done.includes(key))continue;
   let eligible=has(p,role)&&aliveAbility(e,p);
   if(role==='하수인 정보'||role==='악마 정보')eligible=e.players.length>=7&&snvKind(p.role)===(role==='하수인 정보'?'하수인':'악마');
   if(['철학자','재봉사','시계공'].includes(role)&&p.spent.includes(role))eligible=false;
   if(role==='사악한 쌍둥이')eligible=activeTwinTask(e,p);
   if(role==='이발사'||role==='사랑꾼'||role==='현자')eligible=e.deaths.some(d=>d.id===p.id&&d.role===role&&(d.healthy||role==='현자')&&(role!=='사랑꾼'||!e.done.includes(sweetheartKey(d)))&&(d.night===e.night&&d.phase==='NIGHT'||d.night===e.night-1&&d.phase==='DAY')&&(role!=='현자'||d.demon&&d.phase==='NIGHT'&&d.night===e.night));
   if(role==='이발사'&&!e.players.some(x=>x.alive&&snvKind(x.role)==='악마'))eligible=false;
   if(role==='곡예사')eligible=eligible&&e.guesses[p.id]?.day===e.night-1;
   if(eligible)return {actor:p.id,role,key};
  }
 }
 // New first-information abilities acquired after setup still receive their information.
 for(const p of e.players)if(aliveAbility(e,p)&&has(p,'시계공')&&!p.spent.includes('시계공'))return {actor:p.id,role:'시계공',key:`${e.night}:initial:${p.id}:${e.serial}`};
 return undefined;
}
function suggestion(e:SvEngine,t:SvTask,targets:string[],falseOverride?:boolean):string{
 const p=get(e,t.actor),name=(id:string)=>get(e,id).name;
 if(t.role==='하수인 정보')return `악마: ${e.players.filter(p=>snvKind(p.role)==='악마').map(p=>p.name).join(', ')}\n하수인: ${e.players.filter(p=>snvKind(p.role)==='하수인').map(p=>p.name).join(', ')}`;
 if(t.role==='악마 정보')return `하수인: ${e.players.filter(p=>snvKind(p.role)==='하수인').map(p=>p.name).join(', ')}\n게임에 없는 선한 캐릭터: ${SNV_ROLES.filter(r=>['주민','외지인'].includes(r.type)&&!e.players.some(p=>p.role===r.name)).slice(0,3).map(r=>r.name).join(', ')}`;
 const falseInfo=falseOverride??(snvVortox(e)&&snvKind(t.role)==='주민');
 if(t.role==='예언자'){const n=e.players.filter(p=>!p.alive&&p.faction==='EVIL').length;return String(falseInfo?(n+1)%(e.players.length+1):n);}
 if(t.role==='재봉사')return (get(e,targets[0]).faction===get(e,targets[1]).faction)!==falseInfo?'같은 소속입니다.':'다른 소속입니다.';
 if(t.role==='시계공'){
  const ps=[...e.players].sort((a,b)=>a.seat-b.seat);const distances=ps.flatMap((a,i)=>snvKind(a.role)==='악마'?ps.flatMap((b,j)=>snvKind(b.role)==='하수인'?[Math.min(Math.abs(i-j),ps.length-Math.abs(i-j))]:[]):[]);
  const n=distances.length?Math.min(...distances):0;return String(falseInfo?n+1:n);
 }
 if(t.role==='꿈꾸는자'){const target=get(e,targets[0]);const evil=['악마','하수인'].includes(snvKind(target.role)??'');const good=SNV_ROLES.find(r=>['주민','외지인'].includes(r.type)&&r.name!==target.role)!.name;const bad=SNV_ROLES.find(r=>['악마','하수인'].includes(r.type)&&r.name!==target.role)!.name;return `${name(target.id)}: ${falseInfo?good:evil?good:target.role} / ${falseInfo?bad:evil?target.role:bad}`;}
 if(t.role==='꽃팔이소녀'||t.role==='포고꾼'){
  const votes=e.votes.filter(v=>v.day===e.night-1&&v.status!=='CANCELLED');
  const roleAtVote=(v:LiveVote,id:string)=>(e as SvEngine & VoteHistory).voteRoles?.[v.id]?.[id]??get(e,id).role;
  const yes=t.role==='꽃팔이소녀'?votes.some(v=>v.status==='DONE'&&e.players.some(p=>snvKind(roleAtVote(v,p.id))==='악마'&&v.ballots[p.id])):votes.some(v=>snvKind(roleAtVote(v,v.nominator))==='하수인');
  return yes!==falseInfo?'네.':'아니요.';
 }
 if(t.role==='현자'){const demon=e.players.find(p=>p.alive&&snvKind(p.role)==='악마')??e.players.find(p=>snvKind(p.role)==='악마');const others=e.players.filter(p=>snvKind(p.role)!=='악마'&&p.id!==t.actor);return (falseInfo?others.slice(0,2):[demon,others[0]]).filter(Boolean).map(p=>p!.name).join(' / ');}
 if(t.role==='곡예사'){const n=e.guesses[p.id]?.correct??(e.guesses[p.id]?.items??[]).filter(g=>get(e,g.id).role===g.role).length;return String(falseInfo?(n+1)%6:n);}
 if(t.role==='수학자')return '';
 return '선택을 확인했습니다.';
}
export function snvInformationPreview(e:SvEngine,r:SvReview){
 const impaired=snvImpaired(e,r.task.actor);
 const vortox=snvVortox(e)&&snvKind(r.task.role)==='주민';
 const informational=['예언자','재봉사','시계공','꿈꾸는자','꽃팔이소녀','포고꾼','현자','곡예사'].includes(r.task.role)&&!r.answer.pass;
 const truth=informational?suggestion(e,r.task,r.targets,false):undefined;
 const memoryKey=informational?JSON.stringify([r.task.actor,r.task.role,[...r.targets].sort(),truth]):undefined;
 const falseResult=informational?(memoryKey&&e.falseAnswers?.[memoryKey])||suggestion(e,r.task,r.targets,true):undefined;
 return {status:impaired?'취함·중독 상태':'정상 상태',impaired,vortox,truth,falseResult,memoryKey};
}
function review(e:SvEngine,t:SvTask,targets:string[]=[],answer:SvReview['answer']={},request?:string){
 let choices=0,allowed:string[]=[],hint='능력의 효과와 전달할 정보를 확인해 주세요.';
 const p=get(e,t.actor);
 if(t.role==='사악한 쌍둥이'){choices=1;allowed=e.players.filter(x=>x.faction!==p.faction).map(x=>x.id);hint='반대 소속 쌍둥이 한 명을 지정합니다. 서로의 캐릭터를 비밀리에 전달합니다.';}
 if(t.role==='사랑꾼'){choices=1;allowed=e.players.map(p=>p.id);hint='계속 취하게 할 참가자 한 명을 선택하세요.';}
 if(t.role==='비고르 모르티스'&&targets[0]&&snvKind(get(e,targets[0]).role)==='하수인'&&get(e,targets[0]).alive&&works(e,p)){allowed=snvNeighbors(e,targets[0]);choices=allowed.length?1:0;hint='죽인 하수인으로부터 가장 가까운 양쪽 주민 중 중독 대상 한 명을 고르세요.';}
 if(t.role==='이발사'&&!request){choices=1;allowed=e.players.filter(x=>x.alive&&snvKind(x.role)==='악마').map(x=>x.id);hint='교환 여부를 선택할 악마 한 명을 고르세요.';}
 if(snvImpaired(e,p.id))hint+=' 능력 사용자가 취함·중독 상태입니다. 능력은 무효이며 정보는 조정할 수 있습니다.';
 if(snvVortox(e)&&snvKind(t.role)==='주민')hint+=' 보르톡스: 반드시 거짓 정보를 전달하세요. 취함·중독 상태에도 적용됩니다.';
 if(['꽃팔이소녀','포고꾼','곡예사'].includes(t.role))hint+=' 낮 이후 역할이 바뀌었다면 당시 역할과 공개 선언을 기록에서 대조하세요.';
 e.review={task:t,request,targets,answer,result:answer.pass?'선택을 확인했습니다.':suggestion(e,t,targets),choices,allowed,hint,arbitrary:e.arbitraryNight===e.night&&snvKind(t.role)==='악마'||t.role==='마귀할멈'&&snvKind(answer.character??'')==='악마'&&!e.players.some(p=>p.role===answer.character)};
}
export function tickSnv(old:SvEngine):SvEngine{
 const e=copy(old);if(e.phase!=='NIGHT'||!e.running||e.review||e.waiting||e.finished)return e;
 if(pendingSweetheart(e))return e;
 const t=snvNextTask(e);if(!t){e.finished=true;e.running=false;return e;}
 const preset=snvPreset(t.role);
 if(t.role!=='이발사'&&(preset.count||preset.options.character)){e.waiting=t;e.out.request={user_id:t.actor,target_count:preset.count,allow_self:preset.self,prompt:preset.prompt,options:{...preset.options,engine_key:t.key}};}
 else review(e,t);
 return e;
}
export function answerSnv(old:SvEngine,q:LiveRequest):SvEngine{
 const e=copy(old),t=e.waiting;if(!t||q.status!=='SUBMITTED'||q.bmr_options?.engine_key!==t.key)throw Error('현재 차례의 응답이 아닙니다.');
 const preset=snvPreset(t.role),answer=q.bmr_answer??{};
 if(!answer.pass&&(['철학자','세레노버스'].includes(t.role)&&!['주민','외지인'].includes(snvKind(answer.character??'')??'')||t.role==='이발사'&&q.targets.some(id=>id!==t.actor&&snvKind(get(e,id).role)==='악마'))){e.out.retry='선택 조건에 맞지 않습니다. 캐릭터와 대상을 다시 선택해 주세요.';return e;}
 if(!answer.pass&&q.targets.some(id=>preset.options.living&&!get(e,id).alive)){e.out.retry='선택할 수 없는 참가자가 포함되어 있습니다. 대상을 다시 선택해 주세요.';return e;}
 delete e.waiting;review(e,t,q.targets,answer,q.id);return e;
}
export function approveSnv(old:SvEngine,input:SvApproval):SvEngine{
 const e=copy(old),r=e.review;if(!r)throw Error('확인할 판정이 없습니다.');const p=get(e,r.task.actor),role=r.task.role;
 if(input.choices.length!==r.choices||new Set(input.choices).size!==r.choices||input.choices.some(id=>!r.allowed.includes(id)))throw Error('판정 대상을 선택해 주세요.');
 if(!input.result.trim())throw Error('전달 내용을 확인해 주세요.');
 const preview=snvInformationPreview(e,r);
 if((preview.impaired||preview.vortox)&&preview.memoryKey&&preview.falseResult!==undefined)e.falseAnswers={...e.falseAnswers,[preview.memoryKey]:input.result.trim()};
 const healthy=works(e,p),target=r.targets[0]?get(e,r.targets[0]):undefined;
 if(role==='이발사'&&!r.request){
  e.done.push(r.task.key);const actor=input.choices[0];if(actor){const task={...r.task,actor,key:`${r.task.key}:swap`};const pre=snvPreset('이발사');e.waiting=task;e.out.request={user_id:actor,target_count:2,allow_self:true,prompt:pre.prompt,options:{...pre.options,engine_key:task.key}};}delete e.review;return e;
 }
 if(['철학자','재봉사'].includes(role)&&!r.answer.pass)p.spent.push(role);
 if(role==='시계공')p.spent.push(role);
 if(!r.answer.pass){
  if(role==='사악한 쌍둥이'){e.twins[p.id]=input.choices[0];notice(e,p.id,`${get(e,input.choices[0]).name} · ${get(e,input.choices[0]).role}`);notice(e,input.choices[0],`${p.name} · ${p.role}`);}
  if(role==='사랑꾼')effect(e,p,role,input.choices[0],'drunk',{deadSource:true});
  if(healthy&&role==='철학자'){if(!['주민','외지인'].includes(snvKind(r.answer.character??'')??''))throw Error('선한 캐릭터를 선택해야 합니다.');p.acquired=r.answer.character;p.born=e.night;}
  if(healthy&&role==='뱀조련사'&&target&&snvKind(target.role)==='악마'){
   const demonRole=target.role,oldFaction=p.faction;p.faction=target.faction;target.faction=oldFaction;changeRole(e,p,demonRole);changeRole(e,target,'뱀조련사');effect(e,target,'뱀조련사',target.id,'poison',{permanent:true});e.done.push(`${e.night}:뱀조련사:${target.id}`);
  }
  if(healthy&&role==='마녀'&&target&&e.players.filter(p=>p.alive).length>3)effect(e,p,role,target.id,'curse',{until:e.night+1});
  if(healthy&&role==='세레노버스'&&target){if(!['주민','외지인'].includes(snvKind(r.answer.character??'')??''))throw Error('선한 캐릭터를 선택해야 합니다.');effect(e,p,role,target.id,'mad',{until:e.night+1,character:r.answer.character});notice(e,target.id,`세레노버스가 당신을 선택했습니다. 다음 낮에는 자신이 ${r.answer.character}라고 집착해야 합니다.`);}
  if(healthy&&role==='마귀할멈'&&target&&r.answer.character&&!e.players.some(p=>p.role===r.answer.character)){
   changeRole(e,target,r.answer.character);
   // A new character cannot act retroactively in a slot already passed tonight.
   for(const earlier of snvOrder(e.night).slice(0,snvOrder(e.night).indexOf('마귀할멈')))e.done.push(`${e.night}:${earlier}:${target.id}`);
   if(snvKind(target.role)==='악마')e.arbitraryNight=e.night;
  }
  if(role==='이발사'&&r.request){
   const a=get(e,r.targets[0]),b=get(e,r.targets[1]);if([a,b].some(x=>x.id!==p.id&&snvKind(x.role)==='악마'))throw Error('다른 악마와 교환할 수 없습니다.');const ar=a.role;changeRole(e,a,b.role);changeRole(e,b,ar);for(const x of [a,b])for(const role of snvOrder(e.night).slice(0,snvOrder(e.night).indexOf('이발사')))e.done.push(`${e.night}:${role}:${x.id}`);
  }
  if(healthy&&snvKind(role)==='악마'&&target&&e.arbitraryNight!==e.night){
   if(role==='팡구'&&!e.fangUsed&&snvKind(target.role)==='외지인'&&target.alive&&!e.manual[target.id]?.protected){e.fangUsed=true;target.faction='EVIL';changeRole(e,target,'팡구');kill(e,p.id,true);e.done.push(`${e.night}:팡구:${target.id}`);}
   else {const alive=target.alive;kill(e,target.id,true);if(role==='비고르 모르티스'&&alive&&!target.alive&&snvKind(target.role)==='하수인')e.retained[target.id]={source:p.id,neighbor:input.choices[0]};}
  }
 }
 if(r.arbitrary&&healthy){for(const id of input.deaths??[])kill(e,id,false);log(e,'마귀할멈의 악마 생성 · 이야기꾼이 그 밤의 사망을 지정했습니다.');}
 if(r.request)e.out.resolve={id:r.request,result:input.result.trim()};
 else if(!['사랑꾼','사악한 쌍둥이'].includes(role))notice(e,p.id,input.result.trim());
 e.done.push(r.task.key);
 e.serial++;delete e.review;log(e,`${role} (${p.name}) · ${r.answer.pass?'사용하지 않음':input.result}`);if(!pendingSweetheart(e))snvCheckWin(e);return e;
}
export function snvDawn(old:SvEngine):SvEngine{const e=copy(old);if(!e.finished||e.review||e.waiting)throw Error('밤 판정을 완료해 주세요.');e.phase='DAY';e.running=false;return e;}
export function snvExecution(old:SvEngine,target:string|null):SvEngine{
 const e=copy(old);if(e.phase!=='DAY'||e.review||e.waiting)throw Error('낮 판정을 먼저 마쳐 주세요.');
 if(target&&e.executed.includes(e.night))throw Error('오늘 이미 처형했습니다.');
 if(target)kill(e,target,false,true);
 if(pendingSweetheart(e))return e;
 if(!e.executed.includes(e.night)&&snvVortox(e))win(e,'EVIL','보르톡스가 있는 낮에 처형하지 않았습니다.');
 snvCheckWin(e);if(e.winner)return e;
 e.phase='NIGHT';e.night++;e.finished=false;e.running=false;e.done=e.done.filter(k=>k.startsWith('sweetheart:'));e.effects=e.effects.filter(f=>f.until>e.night);return e;
}
export function snvNomination(old:SvEngine,actor:string):SvEngine{
 const e=copy(old);if(e.phase!=='DAY')throw Error('낮에만 지목할 수 있습니다.');
 if(e.players.filter(p=>p.alive).length>3&&e.effects.some(f=>f.kind==='curse'&&f.target===actor&&f.until>e.night&&has(get(e,f.source),'마녀')&&works(e,get(e,f.source))))kill(e,actor);
 if(!pendingSweetheart(e))snvCheckWin(e);return e;
}
export function snvCorrect(old:SvEngine,id:string,values:{role:string;faction:'GOOD'|'EVIL';alive:boolean;drunk:boolean;poisoned:boolean;protected:boolean},reason:string):SvEngine{
 if(!reason.trim())throw Error('수정 사유를 입력해 주세요.');const e=copy(old),p=get(e,id);if(e.review||e.waiting)throw Error('진행 중인 차례를 먼저 완료해 주세요.');
 const roleChanged=p.role!==values.role,factionChanged=p.faction!==values.faction;p.faction=values.faction;
 if(roleChanged)changeRole(e,p,values.role);
 else if(factionChanged)notice(e,p.id,`현재 당신의 소속은 ${p.faction==='GOOD'?'선한':'악한'} 팀입니다.`);
 if(!values.alive&&values.protected&&p.alive)throw Error('보호를 해제한 뒤 사망 처리해 주세요.');
 e.manual[id]={drunk:values.drunk,poisoned:values.poisoned,protected:values.protected};
 if(p.alive&&!values.alive)kill(e,id);else p.alive=values.alive;
 log(e,`${p.name} · ${reason}`);snvCheckWin(e);if(!e.winner&&!pendingSweetheart(e))pendingTwin(e);
 if(e.phase==='NIGHT'&&e.finished&&snvNextTask(e)){e.finished=false;e.running=false;}
 return e;
}
export type SvDayAction={actor:string;role:string;targets:string[];text:string;result:string;guesses?:{id:string;role:string}[];execute?:boolean};
export function snvProjection(e:SvEngine){return e.players.map(p=>({user_id:p.id,bmr:{life:p.alive?'ALIVE':'DEAD',faction:p.faction,drunk:!!e.manual[p.id]?.drunk,poisoned:snvImpaired(e,p.id),protected:!!e.manual[p.id]?.protected,spent:p.spent.length>0}}));}
export function snvDayAction(old:SvEngine,a:SvDayAction):SvEngine{
 const e=copy(old);const nightMadness=e.phase==='NIGHT'&&a.execute&&['변종','세레노버스'].includes(a.role);
 if(e.phase!=='DAY'&&!nightMadness||e.review||e.waiting)throw Error('진행 중인 차례를 먼저 완료해 주세요.');const p=get(e,a.actor);const real=has(p,a.role),healthy=works(e,p);
 if(!a.text.trim())throw Error('공개 선언 또는 질문을 기록해 주세요.');
 if(a.role==='곡예사'&&real&&p.alive){if(e.night!==p.born)throw Error('처음 낮에만 추측할 수 있습니다.');const items=[...(e.guesses[p.id]?.day===e.night?e.guesses[p.id].items:[]),...a.guesses??[]];if(items.length>5||items.some(g=>!snvKind(g.role)||!e.players.some(p=>p.id===g.id)))throw Error('최대 다섯 가지 참가자·캐릭터 추측을 기록하세요.');e.guesses[p.id]={day:e.night,items,correct:(e.guesses[p.id]?.day===e.night?e.guesses[p.id].correct??0:0)+(a.guesses??[]).filter(g=>get(e,g.id).role===g.role).length};}
 if(a.role==='화가'&&real){if(!p.alive||p.spent.includes('화가'))throw Error('사용할 수 없는 화가 능력입니다.');p.spent.push('화가');}
 if(['화가','백치천재'].includes(a.role)){if(!a.result.trim())throw Error('비공개 답변을 입력해 주세요.');notice(e,p.id,a.result);}
 if(a.role==='얼뜨기'&&real&&!p.alive&&!p.spent.includes('얼뜨기')){const t=get(e,a.targets[0]);if(!t.alive)throw Error('생존자를 선택하세요.');p.spent.push('얼뜨기');if(!snvImpaired(e,p.id)&&t.faction==='EVIL')win(e,p.faction==='GOOD'?'EVIL':'GOOD','얼뜨기가 악한 플레이어를 선택했습니다.');}
 if(a.execute){
  const mad=e.effects.some(f=>f.kind==='mad'&&f.target===p.id&&f.until>e.night&&works(e,get(e,f.source)));
  if(!(a.role==='변종'&&real&&healthy||a.role==='세레노버스'&&mad))throw Error('유효한 집착 처형 능력이 없습니다.');
  if(e.phase==='DAY'&&e.executed.includes(e.night))throw Error('오늘 이미 처형했습니다.');
  const history=e as SvEngine & VoteHistory,key=`${e.night}:${p.id}`;
  if(nightMadness&&history.nightExecutions?.includes(key))throw Error('오늘 밤 이미 처형한 참가자입니다.');
  if(nightMadness)history.nightExecutions=[...history.nightExecutions??[],key];
  kill(e,p.id,false,true);
 }
 log(e,`${p.name} · ${a.role} 선언: ${a.text}`);if(!pendingSweetheart(e))snvCheckWin(e);return e;
}
