/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
const S=require('../lib/clocktower/snv-engine.ts');
const make=roles=>S.startSnv(roles.map((role,i)=>({user_id:String(i),name:'P'+i,seat:i+1,actual_role:role,shown_role:role,alive:true})));
const day=e=>({...e,phase:'DAY'});
function act(e,actor,role,targets=[],answer={},choices,extra={}){
 e=structuredClone(e);e.waiting={actor:String(actor),role,key:`${e.night}:${role}:${actor}`};
 e=S.answerSnv(e,{id:'request',status:'SUBMITTED',targets:targets.map(String),bmr_options:{engine_key:e.waiting.key},bmr_answer:answer});
 assert.equal(e.out.retry,undefined);
 return S.approveSnv(JSON.parse(JSON.stringify(e)),{result:e.review.result||'이야기꾼 판정',choices:choices?.map(String)??e.review.allowed.slice(0,e.review.choices),...extra});
}
const flags=(p,extra={})=>({role:p.role,faction:p.faction,alive:p.alive,drunk:false,poisoned:false,protected:false,...extra});
let checks=0;const failures=[];
function test(name,run){try{run();checks++;}catch(error){failures.push(name+': '+error.message);}}
// Alignment is independent of character and must not grant a fresh ability.
for(const role of ['화가','재봉사','시계공'])test('alignment preserves spent '+role,()=>{
 let e=make([role,'예언자','마녀','현자','팡구']);e.players[0].spent=[role];
 e=S.snvCorrect(e,'0',flags(e.players[0],{faction:'EVIL'}),'소속 정정');
 assert.deepEqual(e.players[0].spent,[role]);
});
test('alignment preserves Philosopher ability and its drunkenness',()=>{
 let e=act(make(['철학자','예언자','마녀','현자','팡구']),0,'철학자',[],{character:'예언자'});
 e=S.snvCorrect(e,'0',flags(e.players[0],{faction:'EVIL'}),'소속 정정');
 assert.equal(e.players[0].acquired,'예언자');assert.ok(S.snvImpaired(e,'1'));
});
for(const impaired of [false,true])test('Klutz declaration resolves once '+impaired,()=>{
 let e=day(make(['얼뜨기','예언자','마녀','현자','팡구']));e.players[0].alive=false;e.manual['0']={drunk:impaired,poisoned:false,protected:false};
 const declare=target=>({actor:'0',role:'얼뜨기',targets:[target],text:'공개 선택',result:''});
 e=S.snvDayAction(e,declare('1'));assert.ok(e.players[0].spent.includes('얼뜨기'));
 e.manual['0'].drunk=false;e=S.snvDayAction(e,declare('4'));assert.equal(e.winner,undefined);
});
for(const impaired of [false,true])for(const role of ['철학자','재봉사'])test('optional one-shot '+role+'/'+impaired,()=>{
 let e=make([role,'화가','마녀','예언자','팡구']);e.manual['0']={drunk:impaired,poisoned:false,protected:false};
 const passed=act(e,0,role,[],{pass:true});assert.equal(passed.players[0].spent.length,0);
 e=act(e,0,role,role==='재봉사'?[1,3]:[],{character:'화가'});assert.ok(e.players[0].spent.includes(role));
 if(role==='철학자')assert.equal(e.players[0].acquired,impaired?undefined:'화가');
});
for(const state of ['healthy','drunk','poisoned','dead'])test('Witch curse source '+state,()=>{
 let e=act(make(['화가','예언자','마녀','현자','팡구']),2,'마녀',[0]);
 if(state==='dead')e.players[2].alive=false;else if(state!=='healthy')e.manual['2']={drunk:state==='drunk',poisoned:state==='poisoned',protected:false};
 e=S.snvNomination(day(e),'0');assert.equal(e.players[0].alive,state!=='healthy');assert.deepEqual(e.executed,[]);
});
for(const impaired of [false,true])test('Cerenovus dead-target execution '+impaired,()=>{
 let e=make(['화가','예언자','세레노버스','현자','보르톡스']);e.players[0].alive=false;
 if(impaired)e.manual['2']={drunk:true,poisoned:false,protected:false};
 e=act(e,2,'세레노버스',[0],{character:'현자'});e=day(e);
 const action={actor:'0',role:'세레노버스',targets:[],text:'집착 위반',result:'',execute:true};
 if(impaired)assert.throws(()=>S.snvDayAction(e,action),/집착/);
 else{e=S.snvDayAction(e,action);assert.ok(e.executed.includes(1));e=S.snvExecution(e,null);assert.equal(e.winner,undefined);assert.equal(e.night,2);}
});
test('Barber swaps dead/living characters, preserving factions and refreshing abilities',()=>{
 let e=make(['이발사','화가','마녀','예언자','팡구']);e.night=2;e.players[1].spent=['화가'];e.players[3].alive=false;e.players[3].faction='EVIL';
 e=act(e,4,'이발사',[1,3]);assert.equal(e.players[1].role,'예언자');assert.equal(e.players[1].faction,'GOOD');
 assert.equal(e.players[3].role,'화가');assert.equal(e.players[3].alive,false);assert.equal(e.players[3].faction,'EVIL');assert.deepEqual(e.players[3].spent,[]);
});
test('Barber can swap the acting demon but rejects another demon',()=>{
 let e=make(['이발사','화가','마녀','예언자','팡구']);e.night=2;
 const swapped=act(e,4,'이발사',[4,1]);assert.equal(swapped.players[1].role,'팡구');assert.equal(swapped.players[1].faction,'GOOD');assert.equal(swapped.players[4].faction,'EVIL');
 e.players[3].role='보르톡스';e.waiting={actor:'4',role:'이발사',key:'barber'};
 e=S.answerSnv(e,{id:'request',status:'SUBMITTED',targets:['1','3'],bmr_options:{engine_key:'barber'},bmr_answer:{}});assert.ok(e.out.retry);assert.ok(e.waiting);
});
for(const impaired of [false,true])test('Sweetheart death trigger '+impaired,()=>{
 let e=make(['사랑꾼','화가','마녀','예언자','팡구']);e.night=2;
 e.manual['0']={drunk:impaired,poisoned:false,protected:false};
 e=act(e,4,'팡구',[1]);e=day(e);e=S.snvExecution(e,'0');
 if(impaired)assert.equal(e.review,undefined);
 else{assert.equal(e.review.task.role,'사랑꾼');e=S.approveSnv(e,{result:'확인',choices:['3']});assert.ok(S.snvImpaired(e,'3'));assert.equal(e.players[0].alive,false);}
});
for(const role of ['예언자','재봉사','꿈꾸는자','곡예사'])for(const vortox of [false,true])test('information truth '+role+'/'+vortox,()=>{
 let e=make([role,'화가','마녀','현자',vortox?'보르톡스':'팡구']);e.night=2;e.players[2].alive=false;e.guesses['0']={day:1,items:[{id:'1',role:'화가'}],correct:1};
 e=act(e,0,role,role==='재봉사'?[1,3]:role==='꿈꾸는자'?[1]:[]);
 const text=e.out.resolve.result;
 if(role==='예언자'||role==='곡예사')assert.equal(text==='1',!vortox);
 if(role==='재봉사')assert.equal(text==='같은 소속입니다.',!vortox);
 if(role==='꿈꾸는자')assert.equal(text.includes('화가'),!vortox);
});
for(const role of ['꽃팔이소녀','포고꾼'])for(const yes of [false,true])test('vote/nomination distinction '+role+'/'+yes,()=>{
 let e=make([role,'화가','마녀','현자','팡구']);e.night=2;
 e.votes=[{day:1,status:'DONE',nominator:role==='포고꾼'&&yes?'2':'1',ballots:{[role==='꽃팔이소녀'&&yes?'4':'1']:true}}];
 e=act(e,0,role);assert.equal(e.out.resolve.result,yes?'네.':'아니요.');
});
test('No Dashii recalculates town neighbours after Pit-Hag transformation',()=>{
 let e=make(['화가','예언자','마귀할멈','현자','노다시']);e.night=2;assert.ok(S.snvImpaired(e,'0'));
 e=act(e,2,'마귀할멈',[0],{character:'변종'});assert.ok(!S.snvImpaired(e,'0'));assert.ok(S.snvImpaired(e,'1'));
});
test('Vigormortis retained Witch continues curse, then loses it with the demon',()=>{
 let e=make(['화가','예언자','마녀','현자','비고르 모르티스']);e.night=2;
 e=act(e,4,'비고르 모르티스',[2],{},[1]);e=act(e,2,'마녀',[0]);assert.equal(S.snvNomination(day(e),'0').players[0].alive,false);
 e.players[4].role='팡구';assert.equal(S.snvNomination(day(e),'0').players[0].alive,true);assert.ok(!S.snvImpaired(e,'1'));
});
for(const impaired of [false,true])test('Pit-Hag demon creation uses arbitrary deaths '+impaired,()=>{
 let e=make(['화가','예언자','마귀할멈','현자','팡구']);e.night=2;e.manual['2']={drunk:impaired,poisoned:false,protected:false};
 e=act(e,2,'마귀할멈',[0],{character:'보르톡스'},[],{deaths:['4']});
 assert.equal(e.players[0].role,impaired?'화가':'보르톡스');assert.equal(e.players[4].alive,impaired);assert.equal(e.players[0].faction,'GOOD');
});
console.log(JSON.stringify({passed:checks,failed:failures},null,2));if(failures.length)process.exitCode=1;
