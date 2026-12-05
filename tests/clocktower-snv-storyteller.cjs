/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
const S=require('../lib/clocktower/snv-engine.ts');
const make=(roles=['꽃팔이소녀','포고꾼','마녀','변종','팡구'])=>S.startSnv(roles.map((role,i)=>({user_id:String(i),name:'P'+i,seat:i+1,actual_role:role})));
const flags=(p,x={})=>({role:p.role,faction:p.faction,alive:p.alive,drunk:false,poisoned:false,protected:false,...x});
const review=(e,actor,role)=>({task:{actor,role,key:'test'},targets:[],answer:{},result:'',choices:0,allowed:[],hint:''});
const roundtrip=e=>JSON.parse(JSON.stringify(e));
let count=0;const test=(name,f)=>{f();count++;console.log('PASS: '+name);};
test('previous-day votes survive current-day empty snapshots and role changes',()=>{
 let e=make();e.phase='DAY';
 const vote={id:'v',day:1,status:'DONE',nominator:'2',ballots:{'4':true}};
 e=S.snvRecordVotes(e,[vote]);e=S.snvExecution(e,null);
 e=S.snvRecordVotes(roundtrip(e),[]);e.players[2].role='화가';e.players[4].role='노다시';
 e.players[0].role='팡구';e.players[4].role='화가';
 for(const [actor,role]of [['0','꽃팔이소녀'],['1','포고꾼']])assert.equal(S.snvInformationPreview(e,review(e,actor,role)).truth,'네.');
 assert.equal(e.votes.length,1);
});
test('Town Crier counts a nomination without a completed ballot',()=>{
 let e=make();e=S.snvRecordVotes(e,[{id:'v',day:1,status:'WAITING',nominator:'2',ballots:{}}]);e.night=2;
 assert.equal(S.snvInformationPreview(e,review(e,'1','포고꾼')).truth,'네.');
 assert.equal(S.snvInformationPreview(e,review(e,'0','꽃팔이소녀')).truth,'아니요.');
});
test('correcting last demon death immediately ends game',()=>{
 const e=make();const next=S.snvCorrect(e,'4',flags(e.players[4],{alive:false}),'일반 사망');assert.equal(next.winner,'GOOD');assert.equal(next.players[4].alive,false);
});
test('good demon also prevents victory until its death',()=>{
 let e=make();e.players[0].role='노다시';
 e=S.snvCorrect(e,'4',flags(e.players[4],{alive:false}),'악한 악마 사망');assert.equal(e.winner,undefined);
 e=S.snvCorrect(e,'0',flags(e.players[0],{alive:false}),'선한 악마 사망');assert.equal(e.winner,'GOOD');
});
test('correction applies poison and protection before death triggers',()=>{
 let e=make(['사랑꾼','화가','마녀','현자','팡구']);e.manual['0']={protected:true};
 assert.throws(()=>S.snvCorrect(e,'0',flags(e.players[0],{alive:false,protected:true}),'모순'),/보호/);
 e=S.snvCorrect(e,'0',flags(e.players[0],{alive:false,poisoned:true}),'보호 해제와 중독 사망');
 assert.equal(e.players[0].alive,false);assert.equal(e.deaths[0].healthy,false);assert.equal(e.review,undefined);
});
test('impairing the last twin blocker rechecks victory',()=>{
 let e=make(['화가','예언자','사악한 쌍둥이','현자','팡구']);e.twins={'2':'0'};e.players[4].alive=false;
 e=S.snvCorrect(e,'2',flags(e.players[2],{poisoned:true}),'쌍둥이 중독');assert.equal(e.winner,'GOOD');
});
for(const role of ['변종','세레노버스'])test('night madness does not consume daytime execution: '+role,()=>{
 let e=make();if(role==='세레노버스'){e.players[2].role=role;e.effects=[{source:'2',role,target:'3',kind:'mad',until:2,character:'화가'}];}
 const action={actor:'3',role,targets:[],text:'집착 위반',result:'',execute:true};
 e=S.snvDayAction(e,action);assert.equal(e.phase,'NIGHT');assert.deepEqual(e.executed,[]);assert.equal(e.players[3].alive,false);
 assert.throws(()=>S.snvDayAction(roundtrip(e),action),/이미 처형|유효한/);
 e.phase='DAY';e=S.snvExecution(e,'3');assert.equal(e.night,2);assert.deepEqual(e.executed,[1]);
});
for(const impaired of ['drunk','poisoned'])test('impaired night madness cannot execute: '+impaired,()=>{
 const e=make();e.manual['3']={[impaired]:true};assert.throws(()=>S.snvDayAction(e,{actor:'3',role:'변종',targets:[],text:'위반',result:'',execute:true}),/집착/);
});
test('night execution still triggers good twin defeat',()=>{
 let e=make(['변종','화가','사악한 쌍둥이','현자','팡구']);e.twins={'2':'0'};
 e=S.snvDayAction(e,{actor:'0',role:'변종',targets:[],text:'위반',result:'',execute:true});assert.equal(e.winner,'EVIL');
});
test('night execution does not satisfy Vortox day requirement',()=>{
 let e=make(['변종','화가','마녀','현자','보르톡스']);
 e=S.snvDayAction(e,{actor:'0',role:'변종',targets:[],text:'위반',result:'',execute:true});e.phase='DAY';e=S.snvExecution(e,null);assert.equal(e.winner,'EVIL');
});
test('one execution per day even when invoking engine directly',()=>{
 let e=make();e.phase='DAY';e=S.snvDayAction(e,{actor:'3',role:'변종',targets:[],text:'위반',result:'',execute:true});
 assert.throws(()=>S.snvExecution(e,'0'),/이미 처형/);
});
test('new information role after night completion reopens night',()=>{
 let e=make();e.finished=true;e.night=2;e.done=['2:마녀:2','2:팡구:4','2:포고꾼:1'];
 e=S.snvCorrect(e,'0',flags(e.players[0],{role:'시계공'}),'캐릭터 정정');assert.equal(e.finished,false);assert.equal(e.running,false);assert.equal(S.snvNextTask(e).role,'시계공');
});
test('Sage truthful pair uses living demon and false pair excludes every demon',()=>{
 const e=make(['현자','팡구','노다시','화가','마녀']);e.players[0].alive=false;e.players[1].alive=false;
 const p=S.snvInformationPreview(e,review(e,'0','현자'));assert.ok(p.truth.includes('P2'));assert.ok(!p.truth.includes('P1'));assert.equal(p.falseResult,'P3 / P4');
});
for(const condition of ['drunk','poisoned','vortox'])test('confirmed edited information persists: '+condition,()=>{
 let e=make(['예언자','화가','마녀','현자',condition==='vortox'?'보르톡스':'팡구']);
 if(condition!=='vortox')e.manual['0']={[condition]:true};const r=review(e,'0','예언자');e.review=r;
 e=S.approveSnv(e,{result:'이야기꾼이 확정한 정보',choices:[]});e=roundtrip(e);
 assert.equal(S.snvInformationPreview(e,r).falseResult,'이야기꾼이 확정한 정보');assert.equal(e.out.notices[0].result,'이야기꾼이 확정한 정보');
});
test('changing the last demon into a twin waits for pairing',()=>{
 let e=make();e=S.snvCorrect(e,'4',flags(e.players[4],{role:'사악한 쌍둥이'}),'쌍둥이로 변경');
 assert.equal(e.winner,undefined);assert.equal(e.review.task.role,'사악한 쌍둥이');
 e=S.approveSnv(e,{result:'짝 안내',choices:['0']});assert.equal(e.winner,undefined);assert.equal(e.out.notices.length,2);
});
for(const role of ['팡구','노다시','보르톡스','비고르 모르티스'])for(const condition of ['healthy','drunk','poisoned','protected','dead-target','self'])test(`demon attack ${role}/${condition}`,()=>{
 let e=make(['화가','예언자','마녀','현자',role]);e.night=2;
 if(['drunk','poisoned'].includes(condition))e.manual['4']={[condition]:true};
 if(condition==='protected')e.manual['0']={protected:true};
 if(condition==='dead-target')e.players[0].alive=false;
 e.review={...review(e,'4',role),targets:[condition==='self'?'4':'0']};
 e=S.approveSnv(e,{result:'확인',choices:[]});
 if(condition==='self'){assert.equal(e.players[4].alive,false);assert.equal(e.winner,'GOOD');}
 else{assert.equal(e.players[0].alive,!['healthy','dead-target'].includes(condition));assert.equal(e.deaths.length,condition==='healthy'?1:0);}
});
for(const condition of ['healthy','drunk','poisoned'])for(const role of ['마녀','세레노버스','마귀할멈','철학자','뱀조련사'])test(`ability effects ${role}/${condition}`,()=>{
 let e=make([role,'화가','예언자','현자','팡구']);e.night=2;
 if(condition!=='healthy')e.manual['0']={[condition]:true};
 const target=role==='뱀조련사'?'4':'1';
 e.review={...review(e,'0',role),targets:[target],answer:{character:role==='마귀할멈'?'변종':'재봉사'}};
 e=S.approveSnv(e,{result:'확인',choices:[]});const healthy=condition==='healthy';
 if(role==='마녀'||role==='세레노버스')assert.equal(e.effects.length,healthy?1:0);
 if(role==='마귀할멈')assert.equal(e.players[1].role,healthy?'변종':'화가');
 if(role==='철학자'){assert.equal(e.players[0].acquired,healthy?'재봉사':undefined);assert.ok(e.players[0].spent.includes(role));}
 if(role==='뱀조련사'){assert.equal(e.players[0].role,healthy?'팡구':role);assert.equal(e.players[4].role,healthy?role:'팡구');}
});
console.log(`PASS: ${count} storyteller edge cases`);
