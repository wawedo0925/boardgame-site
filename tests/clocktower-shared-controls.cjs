/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,f);
let values=[],cursor=0,effects=[],calls=[];
const react={useState:initial=>{const i=cursor++;if(!(i in values))values[i]=typeof initial==='function'?initial():initial;return [values[i],v=>values[i]=typeof v==='function'?v(values[i]):v];},useEffect:f=>effects.push(f)};
react.useRef=initial=>{const [v]=react.useState({current:initial});return v;};
function load(file){const mod={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText,{module:mod,exports:mod.exports,require:n=>n==='react'?react:n.startsWith('./Clocktower')?{default:n}:n.startsWith('@/lib/')?require('../'+n.slice(2)+'.ts'):require(n),confirm:()=>true});return mod.exports;}
const nodes=x=>!x||typeof x!=='object'?[]:Array.isArray(x)?x.flatMap(nodes):[x,...nodes(x.props?.children)];
const text=x=>typeof x==='string'||typeof x==='number'?String(x):Array.isArray(x)?x.map(text).join(''):x?.props?text(x.props.children):'';
const button=(tree,label)=>nodes(tree).find(n=>n.type==='button'&&text(n)===label);
function render(component,props){cursor=0;effects=[];return component(props);}
const flush=()=>new Promise(resolve=>setImmediate(resolve));
const controls=load('components/events/ClocktowerHostControls.tsx');
const run=async(action,data)=>{calls.push({action,data});return true;};
(async()=>{
 for(const script of ['TB','BMR','SNV']){
  values=[];calls=[];let state={room:{id:'r',script,phase:'DAY',day_stage:'NOMINATIONS',night:1,flow_revision:2},engine_version:1,bmr_revision:3};
  const props={state,busy:false,onConfirm:async()=>{calls.push('confirm');return true;}};
  let tree=render(controls.ClocktowerNextPhase,props);button(tree,'다음 페이즈 · 처형 확정 · 다음 밤').props.onClick();assert.equal(calls.length,0,'opening does not execute');
  tree=render(controls.ClocktowerNextPhase,props);assert.equal(button(tree,'확정').props.disabled,false);
  tree=render(controls.ClocktowerNextPhase,{...props,state:{...state,bmr_revision:4}});assert.equal(button(tree,'확정').props.disabled,true,'polling cannot replace an opened decision');
  values=[];tree=render(controls.ClocktowerNextPhase,{...props,onConfirm:async()=>false});button(tree,'다음 페이즈 · 처형 확정 · 다음 밤').props.onClick();tree=render(controls.ClocktowerNextPhase,{...props,onConfirm:async()=>false});await button(tree,'확정').props.onClick();tree=render(controls.ClocktowerNextPhase,props);assert(button(tree,'확정'),'failed save keeps popup open');
  values=[];tree=render(controls.ClocktowerEndGame,{state,busy:false,error:'',run});button(tree,'승리 판정·게임 종료').props.onClick();tree=render(controls.ClocktowerEndGame,{state,busy:false,error:'',run});assert(button(tree,'종료·결과 저장').props.disabled,'winner and reason required');
 }
 const night=load('components/events/ClocktowerNightFlow.tsx').default;
 const members=['임프','독살범','요리사','군인','시장'].map((r,i)=>({user_id:String(i),name:'P'+i,seat:i+1,actual_role:r,shown_role:r,alive:true}));
 const base={room:{id:'r',script:'TB',phase:'NIGHT',night:1,flow_revision:1},members,requests:[],engine_version:1};
 values=[];calls=[];let tree=render(night,{state:base,run,busy:false,error:'',allowPopup:true});effects.forEach(f=>f());await flush();assert.equal(calls.length,0,'TB waits for explicit nightly start');
 await button(tree,'밤 능력 진행 시작').props.onClick();assert.equal(calls[0].action,'engine_start');let engine=calls[0].data.state;assert.equal(engine.nightPlayback.status,'running');
 values=[];calls=[];engine={...engine,nightPlayback:{night:1,status:'paused'}};tree=render(night,{state:{...base,engine},run,busy:false,error:'',allowPopup:true});effects.forEach(f=>f());await flush();assert.equal(calls.length,0,'paused state survives remount');await button(tree,'밤 능력 진행 재개').props.onClick();assert.equal(calls[0].action,'tb_night_control');assert.equal(calls[0].data.status,'running');
 values=[];calls=[];tree=render(night,{state:{...base,room:{...base.room,night:2},engine:{...engine,finished:true}},run,busy:false,error:'',allowPopup:true});effects.forEach(f=>f());await flush();assert.equal(calls.length,0);assert(button(tree,'밤 능력 진행 시작'),'new night waits even if previous night was finished');
 console.log('PASS: three-script phase confirmations, stale guard, failed-save recovery, end validation, TB explicit start and persisted pause');
})().catch(e=>{console.error(e);process.exit(1);});
