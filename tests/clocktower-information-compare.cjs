/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
const S=require('../lib/clocktower/snv-engine.ts'),B=require('../lib/clocktower/bmr-engine.ts');
const members=roles=>roles.map((r,i)=>({user_id:String(i),name:'P'+i,seat:i+1,actual_role:r,shown_role:r,alive:true}));
for(const condition of ['drunk','poisoned']){
 const e=S.startSnv(members(['곡예사','재봉사','마녀','현자','팡구']));e.night=2;e.guesses['0']={day:1,items:[],correct:2};e.manual['0']={drunk:false,poisoned:false,protected:false,[condition]:true};
 e.review={task:{actor:'0',role:'곡예사',key:'test'},request:'request',targets:[],answer:{},result:'2',choices:0,allowed:[],hint:''};
 const snapshot=JSON.stringify(e),p=S.snvInformationPreview(e,e.review);
 assert.equal(p.impaired,true);assert.equal(p.truth,'2');assert.equal(p.falseResult,'3');assert.equal(JSON.stringify(e),snapshot);
 const approved=S.approveSnv(e,{result:'4',choices:[]});assert.deepEqual(approved.out.resolve,{id:'request',result:'4'});assert.equal(approved.review,undefined);assert.throws(()=>S.approveSnv(approved,{result:'4',choices:[]}));
}
{
 const e=S.startSnv(members(['재봉사','예언자','마녀','현자','보르톡스']));const r={task:{actor:'0',role:'재봉사',key:'test'},targets:['1','3'],answer:{}};
 const p=S.snvInformationPreview(e,r);assert.equal(p.vortox,true);assert.equal(p.truth,'같은 소속입니다.');assert.equal(p.falseResult,'다른 소속입니다.');
}
{
 const e=B.startBmr(members(['객실 청소부','선원','암살자','교수','샤발로스']));e.awake=['1'];e.manual={'0':{drunk:true,poisoned:false,protected:false}};
 const op={kind:'task',task:{actor:'0',role:'객실 청소부',key:'test'},targets:['1','3'],answer:{}};
 const snapshot=JSON.stringify(e),p=B.bmrInformationPreview(e,op);assert.equal(p.truth,'1명');assert.equal(p.falseResult,'2명');assert.equal(p.status,'취함');assert.equal(JSON.stringify(e),snapshot);
}
console.log('Information comparison: impaired previews, Vortox, non-mutating preview and final-only approval passed');
