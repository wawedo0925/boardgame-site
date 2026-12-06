/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,f);
const I=require('../lib/clocktower/information.ts'),N=require('../lib/clocktower/night.ts');
const make=roles=>roles.map((r,i)=>({user_id:String(i),seat:i+1,name:`P${i}`,alive:true,actual_role:r,shown_role:r}));
function repeats(info){const ids=Object.values(info.clues).filter(c=>!c.none).flatMap(c=>[c.correct,c.decoy]);return ids.length-new Set(ids).size;}
for(let trial=0;trial<150;trial++){
 const m=make(['세탁부','사서','수사관','성자','독살범','임프','군인']);
 const draft=I.randomInformation(m);assert.equal(repeats(draft.information),0);assert.deepEqual(I.informationErrors(draft.information,undefined,m),[]);
 const before=JSON.stringify(draft.information);
 for(const id of ['0','1','2']){const role=m[+id].shown_role,e=N.beginNight(undefined,1,m);e.information=draft.information;e.conditions[id]={poisoned:true};const p=N.propose({user_id:id,role,key:id},[],e,m);const pair=[...p.result.matchAll(/번 P(\d+)/g)].map(x=>x[1]).sort();const c=draft.information.clues[id];assert.deepEqual(pair,[c.correct,c.decoy].sort(),'false proposal preserves nonoverlap allocation');}
 assert.equal(JSON.stringify(draft.information),before);
 // Manual overlap is permitted and is not automatically reassigned.
 const manual=structuredClone(draft.information);manual.clues['0']={role:'군인',correct:'6',decoy:'4',storytellerEdited:true};manual.clues['2']={role:'독살범',correct:'4',decoy:'6',storytellerEdited:true};assert.deepEqual(I.informationErrors(manual,undefined,m),[]);
}
for(let trial=0;trial<100;trial++){
 const m=make(['세탁부','주정뱅이','수사관','독살범','임프']);m[1].shown_role='사서';const draft=I.randomInformation(m);assert.equal(repeats(draft.information),1,'six slots across five people has minimum one repeat');assert.deepEqual(I.informationErrors(draft.information,undefined,m),[]);
}
for(let trial=0;trial<50;trial++){
 const m=make(['세탁부','사서','수사관','독살범','임프']);const draft=I.randomInformation(m);assert.equal(draft.information.clues['1'].none,true);assert.equal(repeats(draft.information),0,'zero-outsider clue consumes no person');
}
console.log('PASS: 150 disjoint allocations + poisoned pair preservation/manual overlap, 100 minimum-overlap five-person allocations, 50 zero-outsider allocations');
