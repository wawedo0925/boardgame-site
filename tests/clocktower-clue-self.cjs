/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,f);
const I=require('../lib/clocktower/information.ts'),N=require('../lib/clocktower/night.ts');
const make=roles=>roles.map((r,i)=>({user_id:String(i),seat:i+1,name:`P${i}`,alive:true,actual_role:r,shown_role:r}));
for(const role of ['사서','수사관'])for(const drunk of [false,true])for(let trial=0;trial<100;trial++){
 const m=make([drunk?'주정뱅이':role,'군인','성자','독살범','임프']);m[0].shown_role=role;
 const d=I.randomInformation(m),c=d.information.clues['0'];assert.notEqual(c.correct,'0');assert.notEqual(c.decoy,'0');assert.deepEqual(I.informationErrors(d.information,undefined,m),[]);
 for(const poisoned of [false,true])for(const prepared of [undefined,d.information]){
  const e=N.beginNight(undefined,1,m);e.information=prepared;e.conditions['0']={poisoned};
  const task={user_id:'0',role,key:role},p=N.propose(task,[],e,m);
  assert.ok(!p.result.includes('P0'),p.result);if(p.falseResult)assert.ok(!p.falseResult.includes('P0'),p.falseResult);
  if(p.drunkMemoryKey){e.drunkFalseAnswers={[p.drunkMemoryKey]:p.result};assert.equal(N.propose(task,[],e,m).result,p.result);}
 }
 const info=structuredClone(d.information);info.clues['0']={role:role==='사서'?'성자':'독살범',correct:role==='사서'?'2':'3',decoy:'0',storytellerEdited:true};
 assert.deepEqual(I.informationErrors(info,undefined,m),[],'manual self inclusion stays legal');
 for(const poisoned of [false,true]){const e=N.beginNight(undefined,1,m);e.information=info;e.conditions['0']={poisoned};assert.ok(N.propose({user_id:'0',role,key:role},[],e,m).result.includes('P0'),'manual self target preserved');}
 delete info.clues['0'].storytellerEdited;const e=N.beginNight(undefined,1,m);e.information=info;assert.ok(!N.propose({user_id:'0',role,key:role},[],e,m).result.includes('P0'),'legacy automatic self target replaced');
}
console.log('PASS: 400 Librarian/Investigator drafts; healthy, drunk, poisoned, fallback, manual self, legacy defaults, stable false-answer memory');
