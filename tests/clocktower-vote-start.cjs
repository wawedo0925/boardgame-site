/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
const S=require('../lib/clocktower/snv-engine.ts');
let slots=[],cursor=0,effects=[];
const react={useState:initial=>{const i=cursor++;if(!(i in slots))slots[i]=initial;return [slots[i],v=>slots[i]=v];},useRef:initial=>{const i=cursor++;if(!(i in slots))slots[i]={current:initial};return slots[i];},useEffect:fn=>effects.push(fn)};
const mod={exports:{}};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('components/events/ClocktowerVoteStart.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText,{module:mod,exports:mod.exports,require:n=>n==='react'?react:n==='@/lib/clocktower/snv-engine'?S:n==='./ClocktowerPopup'?{default:'popup'}:require(n)});
const nodes=x=>!x||typeof x!=='object'?[]:Array.isArray(x)?x.flatMap(nodes):[x,...nodes(x.props?.children)];
let props,calls,fail;
function setup(script='SNV'){
 slots=[];calls=[];fail=false;
 const e=S.startSnv(['예언자','마녀','현자','화가','팡구'].map((role,i)=>({user_id:String(i),name:'P'+i,seat:i+1,actual_role:role,shown_role:role,alive:true})));e.phase='DAY';
 props={voteId:'v',busy:false,error:'',state:{room:{id:'room',phase:'DAY',script,flow_revision:2},snv:{engine:e},members:e.players.map(p=>({user_id:p.id,name:p.name})),votes:[{id:'v',status:'WAITING',nominator:'0',nominee:'4',ballots:{},day:1}]},run:async(a,d)=>{calls.push([a,d]);return !fail;}};
}
function render(){cursor=0;effects=[];return mod.exports.default(props);}
function click(text){const b=nodes(render()).find(x=>x.type==='button'&&x.props.children===text);assert.ok(b,text);b.props.onClick();}
async function tick(){await new Promise(r=>setImmediate(r));}
async function flush(){render();for(const f of effects)f();await tick();}
(async()=>{
 setup();click('투표 시작 · 현장 수동 집계');assert.ok(nodes(render()).some(x=>x.type==='popup'));assert.equal(calls.length,0);click('취소');assert.equal(calls.length,0);
 click('투표 시작 · 현장 수동 집계');click('확인 후 투표 시작');click('확인 후 투표 시작');await tick();assert.equal(calls.length,1);assert.equal(calls[0][0],'snv_commit');assert.ok(calls[0][1].engine.done.includes('nom:v'));
 await flush();assert.equal(calls.length,1,'do not start before refreshed commit');props.state.snv.engine=calls[0][1].engine;await flush();assert.equal(calls[1][0],'vote_start');await flush();assert.equal(calls.length,2,'no duplicate start');
 setup();fail=true;click('투표 시작 · 현장 수동 집계');click('확인 후 투표 시작');await tick();await flush();assert.equal(calls.length,1);assert.ok(nodes(render()).some(x=>x.type==='popup'),'failed save stays open');
 for(const script of ['TB','BMR']){setup(script);click('투표 시작 · 현장 수동 집계');await tick();assert.equal(calls[0][0],'vote_start');assert.ok(!nodes(render()).some(x=>x.type==='popup'));}
 setup();props.state.snv.engine.done.push('nom:v');click('투표 시작 · 현장 수동 집계');await tick();assert.equal(calls[0][0],'vote_start');
 setup();props.state.snv.engine.effects.push({kind:'curse',source:'1',target:'0',until:99});click('투표 시작 · 현장 수동 집계');click('확인 후 투표 시작');await tick();assert.equal(calls[0][1].engine.players[0].alive,false);assert.equal(calls[0][1].engine.winner,undefined);props.state.snv.engine=calls[0][1].engine;await flush();assert.equal(calls[1][0],'vote_start','non-winning curse death continues vote');
 setup();const e=props.state.snv.engine;e.effects.push({kind:'curse',source:'1',target:'4',until:99});props.state.votes[0].nominator='4';click('투표 시작 · 현장 수동 집계');click('확인 후 투표 시작');await tick();assert.equal(calls[0][1].engine.players[4].alive,false);assert.equal(calls[0][1].engine.winner,'GOOD');props.state.snv.engine=calls[0][1].engine;props.state.room.phase='ENDED';await flush();assert.equal(calls.length,1,'winning death must not start vote');
 console.log('PASS: popup/cancel, duplicate click, refreshed-state continuation, save failure, TB/BMR, already checked, witch victory stops voting');
})().catch(e=>{console.error(e);process.exitCode=1;});
