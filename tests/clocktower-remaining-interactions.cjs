/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
const T=require('../lib/clocktower/night.ts'),B=require('../lib/clocktower/bmr-engine.ts');
const roster=roles=>roles.map((role,i)=>({user_id:String(i),name:'P'+i,seat:i+1,alive:true,actual_role:role,shown_role:role}));
let checks=0;
// The source can lose and regain its ability during the same night. Manual
// poisoning of the target must survive removal of the Poisoner's own effect.
for(const loss of ['dead','changed','drunk','poisoned'])for(const independent of [false,true]){
 const m=roster(['임프','독살범','수도사','군인','점쟁이']);const e=T.beginNight(undefined,2,m);
 e.poison={source:'1',target:'2',night:2};e.protection={source:'2',target:'3',night:2};
 if(independent)e.conditions['2']={poisoned:true};
 const task={user_id:'0',role:'임프',key:'attack'};e.conditions['3']={drunk:true};
 assert.equal(T.propose(task,['3'],e,m).victim,'3');
 if(loss==='dead')m[1].alive=false;
 if(loss==='changed')m[1].actual_role='임프';
 if(loss==='drunk'||loss==='poisoned')e.conditions['1']={[loss]:true};
 assert.equal(T.impaired(m[2],e,m),independent);
 assert.equal(T.propose(task,['3'],e,m).victim,independent?'3':undefined);
 checks++;
}
function task(e,role,night=2){e=structuredClone(e);e.phase='NIGHT';e.night=night;e.tasks=[{actor:e.players.find(p=>p.role===role).id,role,key:'check:'+role+night}];e.cursor=0;e.finished=false;delete e.pending;delete e.review;delete e.waiting;return B.advanceBmr(e,{type:'tick'});}
function answer(e,targets,answer={}){return B.advanceBmr(e,{type:'answer',id:'q',targets,answer});}
for(const role of ['교수','암살자','궁정대신'])for(const bad of ['drunk','poisoned']){
 let e=B.startBmr(roster([role,'포','어릿광대','선원','건달','할머니','객실 청소부']));
 e.manual={0:{drunk:bad==='drunk',poisoned:bad==='poisoned',protected:false}};
 if(role==='교수')e.players[2].life='DEAD';
 e=answer(task(e,role),role==='궁정대신'?[]:['2'],{character:'포'});
 assert.equal(e.players[0].spent,true);assert.equal(e.players[2].life,role==='교수'?'DEAD':'ALIVE');assert.equal(B.bmrImpaired(e,'1'),false);
 e.manual['0']={drunk:false,poisoned:false,protected:false};e=task(e,role,3);assert.equal(e.waiting,undefined,'recovery does not restore a spent ability');checks++;
}
for(const loss of ['dead','changed','drunk','poisoned']){
 let e=B.startBmr(roster(['궁정대신','포','교수','선원','할머니','암살자','객실 청소부']));
 e=answer(task(e,'궁정대신',1),[],{character:'포'});assert.equal(B.bmrImpaired(e,'1'),true);
 if(loss==='dead')e.players[0].life='DEAD';
 if(loss==='changed')e.players[0].role='화가';
 if(loss==='drunk'||loss==='poisoned')e.manual={0:{drunk:loss==='drunk',poisoned:loss==='poisoned',protected:false}};
 assert.equal(B.bmrImpaired(e,'1'),false);checks++;
}
for(const role of ['악마의 변호사','구마사제'])for(const impaired of [false,true]){
 let e=B.startBmr(roster([role,'포','교수','선원','할머니','어릿광대','객실 청소부']));
 e.manual={0:{drunk:impaired,poisoned:false,protected:false}};
 e=answer(task(e,role),['2']);e=answer(task(e,role,3),['2']);assert.ok(e.out.retry,'consecutive target forbidden even if previous ability failed');checks++;
}
for(const targetRole of ['건달','암살자','포']){
 let e=B.startBmr(roster(['교수',targetRole,'선원','어릿광대','할머니','객실 청소부','포']));e.players[1].life='DEAD';
 e=answer(task(e,'교수'),['1']);assert.equal(e.players[1].life,'DEAD');assert.equal(e.players[0].spent,true);checks++;
}
console.log(`PASS: ${checks} additional TB/BMR source-loss, independent poisoning, spent ability, target-history and resurrection interactions`);
