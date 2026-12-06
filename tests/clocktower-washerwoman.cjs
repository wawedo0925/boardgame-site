/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,f);
const I=require('../lib/clocktower/information.ts'),N=require('../lib/clocktower/night.ts');
const make=roles=>roles.map((r,i)=>({user_id:String(i),seat:i+1,name:`P${i}`,alive:true,actual_role:r,shown_role:r}));
const task={user_id:'0',role:'세탁부',key:'washer'};
function check(text){assert.ok(text);assert.ok(!text.includes('P0'),text);assert.ok(!text.includes('세탁부'),text);assert.equal([...text.matchAll(/번 P(\d+)/g)].length,2,text);}
for(const drunk of [false,true])for(let i=0;i<100;i++){
 const m=make([drunk?'주정뱅이':'세탁부','군인','요리사','독살범','임프']);m[0].shown_role='세탁부';
 const d=I.randomInformation(m),c=d.information.clues['0'];assert.notEqual(c.correct,'0');assert.notEqual(c.decoy,'0');assert.notEqual(c.correct,c.decoy);assert.notEqual(c.role,'세탁부');assert.deepEqual(I.informationErrors(d.information,undefined,m),[]);
 for(const legacy of [undefined,{role:'세탁부',correct:'0',decoy:'1'},{role:'군인',correct:'1',decoy:'0'},{role:'세탁부',correct:'2',decoy:'3'}]){
  const e=N.beginNight(undefined,1,m);if(legacy)e.information={...d.information,clues:{'0':legacy}};
  for(const poisoned of [false,true]){e.conditions['0']={poisoned};const p=N.propose(task,[],e,m);check(p.result);if(drunk||poisoned){check(p.truthResult);check(p.falseResult);assert.notEqual(p.truthResult,p.falseResult);const ids=[...p.falseResult.matchAll(/번 P(\d+)/g)].map(x=>x[1]);const role=p.falseResult.match(/중 한 명은 (.+)입니다/)[1];assert.ok(ids.every(id=>I.registeredRole(m[+id],e.information)!==role));e.drunkFalseAnswers={[p.drunkMemoryKey]:p.falseResult};assert.equal(N.propose(task,[],e,m).result,p.falseResult);}}
 }
}
const m=make(['세탁부','군인','요리사','독살범','임프']),d=I.randomInformation(m);
for(const c of [{role:'세탁부',correct:'0',decoy:'1'},{role:'군인',correct:'1',decoy:'0'}])assert.ok(I.informationErrors({...d.information,clues:{'0':c}},undefined,m).some(x=>x.includes('본인을 제외')));
const sparse=make(['세탁부','집사','성자','남작','임프']),s=I.randomInformation(sparse);assert.ok(I.informationErrors(s.information,undefined,sparse).some(x=>x.includes('다른 주민으로 감지')));const p=N.propose(task,[],N.beginNight(undefined,1,sparse),sparse);assert.equal(p.result,'');assert.equal(p.requiresChoice,true);
console.log('PASS: 200 drafts; healthy/drunk/poisoned results, legacy self/role clues, truthful reference, false answers, stable memory, validation, no eligible Townsfolk');
