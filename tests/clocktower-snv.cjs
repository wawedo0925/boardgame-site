/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
const rules=require('../lib/clocktower/snv.ts'),engine=require('../lib/clocktower/snv-engine.ts');
const roster=roles=>roles.map((r,i)=>({user_id:String(i),name:'P'+i,seat:i+1,alive:true,actual_role:r,shown_role:r}));
function scenario(roles){const e=engine.startSnv(roster(roles));e.running=true;return e;}
function resolve(e,actor,role,targets=[],answer={},choices=[]){e.review={task:{actor:String(actor),role,key:`${e.night}:${role}:${actor}`},targets:targets.map(String),answer,result:'확인',choices:choices.length,allowed:choices.map(String)};return engine.approveSnv(e,{result:'확인',choices:choices.map(String)});}
for(let n=5;n<=15;n++)for(let i=0;i<100;i++)assert.deepEqual(rules.snvSetupErrors(rules.snvRandomRoles(roster(Array(n).fill('')))),[]);
assert.equal(rules.SNV_ROLES.length,25);
assert.ok(rules.SNV_OTHER.indexOf('철학자')<rules.SNV_OTHER.indexOf('뱀조련사'));
let e=scenario(['뱀조련사','화가','마녀','변종','팡구']);e=resolve(e,0,'뱀조련사',[4]);assert.equal(e.players[0].role,'팡구');assert.equal(e.players[0].faction,'EVIL');assert.equal(e.players[4].role,'뱀조련사');assert.ok(engine.snvImpaired(e,'4'));assert.equal(e.players[4].faction,'GOOD');
e=scenario(['화가','예언자','마녀','사랑꾼','팡구']);e.night=2;e=resolve(e,4,'팡구',[3]);assert.equal(e.players[3].role,'팡구');assert.equal(e.players[3].alive,true);assert.equal(e.players[4].alive,false);assert.equal(e.fangUsed,true);assert.ok(!e.effects.some(f=>f.kind==='drunk'));
e.players[0].role='얼뜨기';e=resolve(e,3,'팡구',[0]);assert.equal(e.players[0].alive,false);assert.equal(e.players[3].alive,true);
e=scenario(['화가','예언자','마녀','현자','노다시']);e.players[0].alive=false;assert.deepEqual(engine.snvNeighbors(e,'4'),['3','0']);assert.ok(engine.snvImpaired(e,'0'));assert.ok(!engine.snvImpaired(e,'1'));
e=scenario(['화가','예언자','마녀','현자','비고르 모르티스']);e.night=2;e=resolve(e,4,'비고르 모르티스',[2],{},[1]);assert.equal(e.players[2].alive,false);assert.ok(engine.snvImpaired(e,'1'));assert.ok(engine.snvNextTask(e));e.players[4].alive=false;assert.ok(!engine.snvImpaired(e,'1'));
e=scenario(['화가','예언자','사악한 쌍둥이','현자','팡구']);e=resolve(e,2,'사악한 쌍둥이',[],{},[0]);e.players[4].alive=false;engine.snvCheckWin(e);assert.equal(e.winner,undefined);e.phase='DAY';e=engine.snvExecution(e,'0');assert.equal(e.winner,'EVIL');
e=scenario(['화가','예언자','마녀','현자','보르톡스']);e.phase='DAY';e=engine.snvExecution(e,null);assert.equal(e.winner,'EVIL');
e=scenario(['화가','예언자','마녀','현자','보르톡스']);e.phase='DAY';e.players[0].alive=false;e=engine.snvExecution(e,'0');assert.equal(e.winner,undefined);assert.equal(e.night,2);
e=scenario(['철학자','예언자','마녀','현자','팡구']);e=resolve(e,0,'철학자',[],{character:'예언자'});assert.equal(e.players[0].role,'철학자');assert.equal(e.players[0].acquired,'예언자');assert.ok(engine.snvImpaired(e,'1'));e.players[0].alive=false;assert.ok(!engine.snvImpaired(e,'1'));
e=scenario(['화가','예언자','마녀','현자','팡구']);e=resolve(e,2,'마녀',[0]);e.phase='DAY';e=engine.snvNomination(e,'0');assert.equal(e.players[0].alive,false);assert.deepEqual(e.executed,[]);
e=scenario(['화가','예언자','마녀','현자','팡구']);e=resolve(e,2,'마녀',[0]);e.players[1].alive=false;e.players[3].alive=false;e.phase='DAY';e=engine.snvNomination(e,'0');assert.equal(e.players[0].alive,true);
e=scenario(['얼뜨기','예언자','마녀','현자','팡구']);e.phase='DAY';e.players[0].alive=false;e.players[0].faction='EVIL';e=engine.snvDayAction(e,{actor:'0',role:'얼뜨기',targets:['4'],text:'선택',result:''});assert.equal(e.winner,'GOOD');
e=scenario(['화가','예언자','마귀할멈','현자','팡구']);e=resolve(e,2,'마귀할멈',[0],{character:'예언자'});assert.equal(e.players[0].role,'화가');
// Pit-Hag cannot wake a new Snake Charmer in a slot already passed.
e=scenario(['화가','예언자','마귀할멈','현자','팡구']);e.night=2;e=resolve(e,2,'마귀할멈',[0],{character:'뱀조련사'});assert.equal(e.players[0].role,'뱀조련사');assert.ok(e.done.includes('2:뱀조련사:0'));assert.notEqual(engine.snvNextTask(e)?.role,'뱀조련사');
// An immediate twin victory must not leave a Sweetheart review pending.
e=scenario(['사랑꾼','예언자','사악한 쌍둥이','현자','팡구']);e=resolve(e,2,'사악한 쌍둥이',[],{},[0]);e.phase='DAY';e=engine.snvExecution(e,'0');assert.equal(e.winner,'EVIL');assert.equal(e.review,undefined);
// Juggler declarations accumulate up to five, rather than replacing prior guesses.
e=scenario(['곡예사','예언자','마녀','현자','팡구']);e.phase='DAY';const jug={actor:'0',role:'곡예사',targets:[],text:'선언',result:'',guesses:[{id:'1',role:'예언자'}]};e=engine.snvDayAction(e,jug);e=engine.snvDayAction(e,jug);assert.equal(e.guesses['0'].items.length,2);assert.equal(e.guesses['0'].correct,2);assert.throws(()=>engine.snvDayAction(e,{...jug,guesses:Array(4).fill(jug.guesses[0])}));
console.log('PASS: SNV setup 1100 rosters; role swaps, Fang Gu, poison, retained minions, twins, Vortox, Philosopher, Witch, Klutz, Pit-Hag night order, Juggler limits');
// Sweetheart resolves immediately on death, before the next night's Philosopher.
e=scenario(['철학자','예언자','마녀','사랑꾼','팡구']);e.phase='DAY';e=engine.snvExecution(e,'3');assert.equal(e.phase,'DAY');assert.equal(e.review.task.role,'사랑꾼');e=engine.approveSnv(e,{result:'확인',choices:['0']});assert.ok(engine.snvImpaired(e,'0'));e=engine.snvExecution(e,null);e.running=true;e=engine.tickSnv(e);assert.notEqual(e.review?.task.role,'사랑꾼');
// A dead Sage still receives a request while impaired; its death is not skipped.
e=scenario(['화가','예언자','마녀','현자','팡구']);e.night=2;e.manual['3']={poisoned:true,drunk:false,protected:false};e=resolve(e,4,'팡구',[3]);assert.ok(e.deaths.some(d=>d.id==='3'&&!d.healthy));
e.done.push('2:마녀:2');assert.equal(engine.snvNextTask(e).role,'현자');
// Every full generated setup can finish a first night (including optional passes).
for(let i=0;i<100;i++){
 e=engine.startSnv(rules.snvRandomRoles(roster(Array(10).fill(''))));e.running=true;
 for(let step=0;step<100&&!e.finished&&!e.winner;step++){
  if(e.review){const r=e.review;e=engine.approveSnv(e,{result:r.result||'0',choices:r.allowed.slice(0,r.choices),deaths:[]});}
  else if(e.waiting){const t=e.waiting,pre=rules.snvPreset(t.role),targets=e.players.filter(p=>pre.self||p.id!==t.actor).slice(0,pre.count).map(p=>p.id);e=engine.answerSnv(e,{id:'q',status:'SUBMITTED',bmr_options:{engine_key:t.key},targets:pre.options.pass?[]:targets,bmr_answer:{pass:!!pre.options.pass,character:pre.options.character?'화가':undefined}});}
  else e=engine.tickSnv(e);
 }
 assert.ok(e.finished||e.winner,'generated first night terminates');
}
console.log('PASS: immediate Sweetheart, impaired Sage, 100 generated first-night flows');
for(let i=0;i<100;i++){
 e=engine.startSnv(rules.snvRandomRoles(roster(Array(10).fill(''))));
 for(let day=1;day<=4&&!e.winner;day++){
  e.running=true;
  for(let step=0;step<150&&!e.finished&&!e.winner;step++){
   if(e.review){const r=e.review;e=engine.approveSnv(e,{result:r.result||'0',choices:r.allowed.slice(0,r.choices),deaths:[]});}
   else if(e.waiting){const t=e.waiting,pre=rules.snvPreset(t.role),targets=e.players.filter(p=>(pre.self||p.id!==t.actor)&&(!pre.options.living||p.alive)&&!(t.role==='이발사'&&p.id!==t.actor&&rules.snvKind(p.role)==='악마')).slice(0,pre.count).map(p=>p.id);e=engine.answerSnv(e,{id:'q',status:'SUBMITTED',bmr_options:{engine_key:t.key},targets:pre.options.pass?[]:targets,bmr_answer:{pass:!!pre.options.pass,character:pre.options.character?'화가':undefined}});}
   else e=engine.tickSnv(e);
  }
  assert.ok(e.finished||e.winner,'later nights terminate');if(e.winner)break;
  e=engine.snvDawn(e);const target=e.players.find(p=>rules.snvKind(p.role)!=='악마'&&!p.alive)?.id??null;e=engine.snvExecution(e,target);
  if(e.review)e=engine.approveSnv(e,{result:'확인',choices:e.review.allowed.slice(0,e.review.choices)});
  if(e.phase==='DAY')e=engine.snvExecution(e,null);
 }
}
console.log('PASS: 100 generated multi-night games; no empty decision or infinite loop');
module.exports={roster,scenario,resolve};
