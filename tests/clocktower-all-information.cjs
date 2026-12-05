/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
const T=require('../lib/clocktower/night.ts'),S=require('../lib/clocktower/snv-engine.ts'),B=require('../lib/clocktower/bmr-engine.ts');
const make=roles=>roles.map((r,i)=>({user_id:String(i),name:'P'+i,seat:i+1,actual_role:r,shown_role:r,alive:true}));
let count=0;
for(const condition of ['drunk','poisoned']){
 for(const role of ['세탁부','사서','수사관','요리사','초공감자','점쟁이','장의사','까마귀지기','첩자']){
  const m=make([role,'군인','성자','남작','임프','집사']);let e=T.beginNight(undefined,2,m);e.conditions['0']={[condition]:true};e.red_herring='1';e.execution={night:1,user_id:'3',role:'남작'};
  const task={user_id:'0',role,key:'test'},targets=role==='점쟁이'?['1','4']:role==='까마귀지기'?['3']:[];
  const before=JSON.stringify(e),p=T.propose(task,targets,e,m);assert.equal(JSON.stringify(e),before);assert.ok(p.truthResult,role);assert.ok(p.falseResult,role);assert.notEqual(p.falseResult,p.truthResult,role);
  e=T.approveEffects(task,targets,e,m,{...p,result:'확정 답만'}).state;assert.equal(e.timeline.test.result,role==='첩자'?'마도서 정보를 전달했습니다.':'확정 답만');
  e=T.beginNight(JSON.parse(JSON.stringify(e)),3,m);assert.equal(T.propose(task,[...targets].reverse(),e,m).falseResult,p.falseResult,role+' persistent');
  e.conditions['0']={};assert.equal(T.propose(task,targets,e,m).falseResult,undefined,role+' recovery');count++;
 }
 for(const role of ['시계공','꿈꾸는자','꽃팔이소녀','포고꾼','예언자','재봉사','곡예사','현자']){
  let e=S.startSnv(make([role,'예언자','현자','마녀','팡구']));e.night=2;e.manual['0']={[condition]:true};e.guesses['0']={day:1,items:[],correct:2};
  const r={task:{actor:'0',role,key:'test'},request:'req',targets:role==='꿈꾸는자'?['1']:role==='재봉사'?['1','2']:[],answer:{},result:'draft',choices:0,allowed:[],hint:''};e.review=r;
  const before=JSON.stringify(e),p=S.snvInformationPreview(e,r);assert.equal(JSON.stringify(e),before);assert.ok(p.impaired);assert.ok(p.truth);assert.ok(p.falseResult);assert.notEqual(p.truth,p.falseResult,role);
  e=S.approveSnv(e,{result:'확정 답만',choices:[]});assert.deepEqual(e.out.resolve,{id:'req',result:'확정 답만'});assert.equal(e.falseAnswers[p.memoryKey],p.falseResult);assert.throws(()=>S.approveSnv(e,{result:'중복',choices:[]}));
  e=JSON.parse(JSON.stringify(e));e.night++;assert.equal(S.snvInformationPreview(e,r).falseResult,p.falseResult);e.manual['0']={};assert.equal(S.snvInformationPreview(e,r).impaired,false);count++;
 }
 for(const role of ['할머니','대부','객실 청소부']){
  let e=B.startBmr(make([role,'선원','집사','암살자','샤발로스']));e.manual={'0':{[condition]:true}};e.reviewEnabled=true;e.awake=['1'];e.night=role==='객실 청소부'?2:1;
  const task={actor:'0',role,key:'test'};e.tasks=[task];e.cursor=0;e.finished=false;
  e=B.advanceBmr(e,{type:'tick'});
  if(e.waiting)e=B.advanceBmr(e,{type:'answer',id:'req',targets:['1','2'],answer:{}});
  for(let i=0;e.pending&&i<5;i++){
   const d=e.pending.decision;const value=d.key==='grandchild'?'1':d.key==='false-chambermaid'?'2명':'임시 답';
   e=B.advanceBmr(e,{type:'choice',key:d.key,value});
  }
  assert.ok(e.review,role);const p=e.review.information;assert.ok(p.impaired);assert.ok(p.truth,role);assert.ok(p.falseResult,role);assert.notEqual(p.truth,p.falseResult,role);assert.equal(e.out.resolved,undefined);assert.equal(e.out.notices.length,0);
  const op=e.review.op;e=B.advanceBmr(e,{type:'approve',result:op.requestId?'확정 답만':undefined,notices:e.review.notices.map(()=> '확정 답만')});
  assert.equal(op.requestId?e.out.resolved.result:e.out.notices[0].result,'확정 답만');assert.equal(e.falseAnswers[p.memoryKey],p.falseResult);assert.throws(()=>B.advanceBmr(e,{type:'approve'}));
  assert.equal(B.bmrInformationPreview(JSON.parse(JSON.stringify(e)),op).falseResult,p.falseResult);count++;
 }
}
// Manual-reference roles: exercise the real popup's input handlers and approval payload.
let values=[],cursor=0;
const react={useState:initial=>{let i=cursor++;if(!(i in values))values[i]=initial;return [values[i],v=>values[i]=typeof v==='function'?v(values[i]):v];},useEffect:()=>{},useRef:x=>({current:x})};
const mod={exports:{}};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('components/events/ClocktowerSnvHost.tsx','utf8')+'\nexport {Review,DayActions};',{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText,{module:mod,exports:mod.exports,require:n=>n==='react'?react:n.startsWith('./Clocktower')?{default:n,ClocktowerReviewActions:'Actions'}:n.startsWith('@/lib/')?require('../'+n.slice(2)+'.ts'):require(n),structuredClone});
const nodes=x=>!x||typeof x!=='object'?[]:Array.isArray(x)?x.flatMap(nodes):[x,...nodes(x.props?.children)];
for(const condition of ['drunk','poisoned'])for(const role of ['수학자','화가','백치천재']){
 values=[];let e=S.startSnv(make([role,'예언자','현자','마녀','팡구']));e.manual['0']={[condition]:true};e.phase=role==='수학자'?'NIGHT':'DAY';let payload;
 const r={task:{actor:'0',role,key:'test'},targets:[],answer:{},result:'',choices:0,allowed:[],hint:''};e.review=role==='수학자'?r:undefined;
 const props={engine:e,review:r,claim:{actor:'0',role,text:'질문',targets:[],guesses:[]},approve:v=>payload=v,save:v=>payload=v};
 const render=()=>{cursor=0;return (role==='수학자'?mod.exports.Review:mod.exports.DayActions)(props);};let tree=render();
 const normal=nodes(tree).find(n=>['input','textarea'].includes(n.type)&&n.props.placeholder?.includes(role==='수학자'?'비정상':'진위'));assert.ok(normal,role);normal.props.onChange({target:{value:'정상 참고 전용'}});tree=render();
 if(role==='수학자'){nodes(tree).find(n=>n.type==='Actions').props.onEdit();tree=render();}
 const answer=nodes(tree).filter(n=>n.type==='textarea').at(-1);answer.props.onChange({target:{value:'수정한 거짓 답'}});tree=render();
 const panel=nodes(tree).find(n=>n.type==='./ClocktowerInformationCompare');assert.equal(panel.props.truth,'정상 참고 전용');assert.equal(panel.props.falseResult,'수정한 거짓 답');assert.equal(panel.props.impaired,true);
 if(role==='수학자')nodes(tree).find(n=>n.type==='Actions').props.onApprove();else nodes(tree).find(n=>n.type==='form').props.onSubmit({preventDefault(){}});
 assert.equal(payload.result,'수정한 거짓 답');assert.ok(!JSON.stringify(payload).includes('정상 참고 전용'));
 const applied=role==='수학자'?S.approveSnv(e,payload):S.snvDayAction(e,payload);assert.equal(applied.out.notices[0].result,'수정한 거짓 답');count++;
}
// Changed context must not reuse another target's baseline.
let e=S.startSnv(make(['꿈꾸는자','예언자','현자','마녀','팡구']));e.manual['0']={drunk:true};const r={task:{actor:'0',role:'꿈꾸는자',key:'test'},targets:['1'],answer:{}};assert.notEqual(S.snvInformationPreview(e,r).memoryKey,S.snvInformationPreview(e,{...r,targets:['2']}).memoryKey);
// All four Outsiders present still requires a false Godfather draft.
{
 const e=B.startBmr(make(['대부','미치광이','건달','땜장이','달의 자손','샤발로스']));e.manual={'0':{poisoned:true}};
 const p=B.bmrInformationPreview(e,{kind:'task',task:{actor:'0',role:'대부',key:'edge'},targets:[],answer:{}});assert.ok(p.falseResult);assert.notEqual(p.truth,p.falseResult);
}
// Philosopher uses the acquired information role and its own impairment.
{
 const e=S.startSnv(make(['철학자','예언자','현자','마녀','팡구']));e.players[0].acquired='꿈꾸는자';e.manual['0']={poisoned:true};
 const p=S.snvInformationPreview(e,{task:{actor:'0',role:'꿈꾸는자',key:'acquired'},targets:['1'],answer:{}});assert.ok(p.impaired);assert.notEqual(p.truth,p.falseResult);
}
console.log(`PASS: ${count} role/status cases (9 TB, 3 BMR, 11 SNV), actual BMR review flow, manual popup editing, final-only payloads, recovery and persistent baselines`);
