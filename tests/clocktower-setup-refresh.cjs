/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript'),vm=require('node:vm');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
const {refreshTbSetup:tb,refreshBmrSetup:bmr}=require('../lib/clocktower/setup-refresh.ts');
const I=require('../lib/clocktower/information.ts'),B=require('../lib/clocktower/bmr-information.ts'),S=require('../lib/clocktower/snv-engine.ts');
const make=roles=>roles.map((r,i)=>({user_id:String(i),seat:i+1,name:`P${i}`,alive:true,actual_role:r,shown_role:r}));
const change=(m,i,r)=>m.map((p,n)=>n===i?{...p,actual_role:r,shown_role:r}:p);
for(let i=0;i<100;i++){
 let m=make(['군인','요리사','초공감자','독살범','임프']),d=tb(m);assert.ok(d);assert.equal(d.red_herring,undefined);
 m=change(m,0,'점쟁이');d=tb(m,d.information,d.red_herring);assert.ok(d.red_herring);assert.deepEqual(I.informationErrors(d.information,d.red_herring,m),[]);const h=d.red_herring;
 m=change(m,1,'수도사');d=tb(m,d.information,h);assert.equal(d.red_herring,h);assert.equal(tb(m,d.information,h),null);
 m=change(m,0,'세탁부');d=tb(m,d.information,h);assert.equal(d.red_herring,undefined);assert.ok(d.information.clues['0']);assert.deepEqual(I.informationErrors(d.information,undefined,m),[]);
 assert.equal(tb(change(m,1,''),d.information),null);
}
let m=make(['선원','여관 주인','도박사','암살자','포']),d=bmr(m);assert.ok(d);m=change(m,0,'할머니');d=bmr(m,d);assert.ok(d.grandchildren['0']);assert.deepEqual(B.bmrInformationErrors(d,m),[]);const child=d.grandchildren['0'];m=change(m,2,'교수');d=bmr(m,d);assert.equal(d.grandchildren['0'],child);assert.equal(bmr(m,d),null);m=change(m,0,'선원');d=bmr(m,d);assert.deepEqual(d.grandchildren,{});
assert.equal(bmr(change(m,1,''),d),null);
m=make(['시계공','꿈꾸는자','재봉사','마녀','보르톡스']);let e=S.startSnv(m);assert.equal(S.snvVortox(e),true);m=change(m,4,'노다시');e=S.startSnv(m);assert.equal(S.snvVortox(e),false);assert.deepEqual(S.snvNeighbors(e,'4'),['2','0']);assert.equal(S.snvImpaired(e,'2'),true);m=change(m,3,'사악한 쌍둥이');e=S.startSnv(m);assert.equal(S.snvNextTask(e).role,'사악한 쌍둥이');assert.deepEqual(e.twins,{});
let ref,cleanup;const mod={exports:{}};vm.runInNewContext(ts.transpileModule(fs.readFileSync('components/events/useClocktowerSetupRefresh.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText,{module:mod,exports:mod.exports,require:()=>({useRef:v=>ref??(ref={current:v}),useEffect:fn=>{cleanup?.();cleanup=fn();}})});
(async()=>{let saves=0;const render=(key,blocked=false)=>mod.exports.useClocktowerSetupRefresh(key,blocked,()=>({ready:true}),async()=>{saves++;return false;});render('a');render('a');await Promise.resolve();assert.equal(saves,1);render('a');await Promise.resolve();assert.equal(saves,1,'failed save does not loop');render('b',true);await Promise.resolve();assert.equal(saves,1);render('b');await Promise.resolve();assert.equal(saves,2);render('c');cleanup();await Promise.resolve();assert.equal(saves,2,'unmount cancels queued save');console.log('PASS: role-change setup regeneration in TB/BMR, preserved eligible targets, incomplete rosters, SNV demon/twin setup, duplicate/failure/unmount guards');})();

