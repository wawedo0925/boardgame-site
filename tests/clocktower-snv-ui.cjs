/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
let values=[],cursor=0,calls=[];
const react={useState:initial=>{const i=cursor++;if(!(i in values))values[i]=typeof initial==='function'?initial():initial;return [values[i],v=>values[i]=typeof v==='function'?v(values[i]):v];},useEffect:()=>{}};
react.useRef=initial=>{const [value]=react.useState({current:initial});return value;};
const mod={exports:{}};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('components/events/ClocktowerSnvHost.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText,{module:mod,exports:mod.exports,require:n=>n==='./ClocktowerConfirm'?{useClocktowerConfirm:()=>async()=>true}:n==='react'?react:n.startsWith('./Clocktower')?{default:n}:n.startsWith('@/lib/')?require('../'+n.slice(2)+'.ts'):require(n),confirm:()=>true,structuredClone});
function nodes(x){if(!x||typeof x!=='object')return [];if(Array.isArray(x))return x.flatMap(nodes);return [x,...nodes(x.props?.children)];}
function text(x){if(typeof x==='string'||typeof x==='number')return String(x);if(Array.isArray(x))return x.map(text).join('');return x?.props?text(x.props.children):'';}
function button(tree,label){return nodes(tree).find(n=>n.type==='button'&&text(n)===label);}
const members=['화가','예언자','현자','마녀','노다시'].map((r,i)=>({user_id:String(i),seat:i+1,name:'P'+i,actual_role:r,shown_role:r,alive:true}));
const base={room:{id:'room',script:'SNV',phase:'SETUP',night:1,flow_revision:3},bmr_revision:7,members,requests:[]};
const run=async(action,data)=>{calls.push({action,data});return true;};
function render(state=base){cursor=0;return mod.exports.default({state,run,busy:false,error:'',allowPopup:true});}
(async()=>{
 let tree=render();button(tree,'역할 직접 배정').props.onClick();tree=render();assert.equal(button(tree,'배정안 저장').props.disabled,false);
 tree=render({...base,bmr_revision:8});assert.equal(button(tree,'배정안 저장').props.disabled,true,'polling invalidates stale role draft');
 values=[];const night={...base,room:{...base.room,phase:'NIGHT'}};tree=render(night);assert.equal(calls.length,0,'night requires an explicit start');
 await button(tree,'밤 능력 진행 시작').props.onClick();assert.equal(calls.at(-1).action,'snv_commit');assert.equal(calls.at(-1).data.engine.running,true);
 const engine=require('../lib/clocktower/snv-engine.ts').startSnv(members);engine.phase='DAY';
 const day={...base,room:{...base.room,phase:'DAY',day_stage:'PRIVATE'},snv:{engine},snv_claims:[{id:'claim',actor:'0',role:'화가',text:'질문',targets:[],guesses:[],status:'OPEN'}]};
 values=[];tree=render(day);await button(tree,'선언 확인 · 효과 없음').props.onClick();assert.equal(calls.at(-1).data.claim_id,'claim');assert.deepEqual(calls.at(-1).data.engine.players,engine.players,'bluff acknowledgment leaves roles and lives unchanged');
 const nightEngine=structuredClone(engine);nightEngine.phase='NIGHT';nightEngine.players[0].role='변종';
 values=[];const nightState={...night,snv:{engine:nightEngine}};tree=render(nightState);
 assert.equal(button(tree,'밤중 집착 위반 판정').props.disabled,false);
 button(tree,'밤중 집착 위반 판정').props.onClick();tree=render(nightState);
 const popup=nodes(tree).find(n=>typeof n.type==='function'&&n.type.name==='DayActions');assert.ok(popup);
 await popup.props.save({actor:'0',role:'변종',targets:[],text:'밤 집착 위반',result:'',execute:true});
 assert.equal(calls.at(-1).data.engine.players[0].alive,false);assert.deepEqual(calls.at(-1).data.engine.executed,[]);
 values=[];tree=render({...nightState,snv:{engine:{...nightEngine,running:true}}});assert.equal(button(tree,'밤중 집착 위반 판정').props.disabled,true);
 const vote={id:'v',day:1,status:'DONE',nominator:'3',ballots:{'4':true}};
 values=[];tree=render({...day,votes:[vote]});await button(tree,'선언 확인 · 효과 없음').props.onClick();
 assert.deepEqual(calls.at(-1).data.engine.votes,[vote]);assert.equal(calls.at(-1).data.engine.voteRoles.v['4'],'노다시');
 console.log('PASS: SNV host stale setup protection, explicit night start, bluff acknowledgment, night madness popup, vote capture');
})().catch(e=>{console.error(e);process.exit(1);});
