const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),ts=require('typescript');
let values=[],cursor=0,effects=[],now=0,tick,submitted;
const react={useState:initial=>{const i=cursor++;if(!(i in values))values[i]=typeof initial==='function'?initial():initial;return [values[i],v=>values[i]=typeof v==='function'?v(values[i]):v];},useEffect:fn=>effects.push(fn)};
const mod={exports:{}};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('components/events/ClocktowerNightActivity.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2020}}).outputText,{module:mod,exports:mod.exports,require:n=>n==='react'?react:n==='@/lib/clocktower/snv'?{SNV_ROLES:[{name:'시계공'},{name:'팡구'}]}:n==='@/lib/clocktower/bmr'?{BMR_ROLES:[{name:'선원'},{name:'포'}]}:n==='./ClocktowerSeating'?{ClocktowerName:()=>null}:require(n),Date:{now:()=>now},setInterval:fn=>(tick=fn,1),clearInterval:()=>{}});
const props={id:'test',prompt:'선택',members:[{user_id:'a',seat:1,name:'A'},{user_id:'b',seat:2,name:'B'}],count:1,busy:false,seconds:3,onConfirm:p=>submitted=p};
function render(p=props){cursor=0;effects=[];return mod.exports.default(p);}
function nodes(x){if(!x||typeof x!=='object')return [];if(Array.isArray(x))return x.flatMap(nodes);return [x,...nodes(x.props?.children)];}
const buttons=tree=>nodes(tree).filter(n=>n.type==='button');
let tree=render();effects[0]();let all=buttons(tree);
assert.equal(all.at(-1).props.disabled,true);
assert.equal(all[0].props.disabled,true);
all[0].props.onClick();all=buttons(render());assert.equal(all[0].props['aria-pressed'],false);
now=3000;tick();all=buttons(render());assert.equal(all[0].props.disabled,false);assert.equal(all.at(-1).props.disabled,true);
all[0].props.onClick();all=buttons(render());assert.equal(all.at(-1).props.disabled,false);
all.at(-1).props.onClick();assert.equal(submitted.join(','),'a');
// A single choice can be corrected directly by tapping someone else.
all[1].props.onClick();buttons(render()).at(-1).props.onClick();assert.equal(submitted.join(','),'b');
assert.equal(buttons(render({...props,busy:true})).at(-1).props.disabled,true);
values=[];now=0;tree=render({...props,count:0,message:'안내'});effects[0]();assert.equal(buttons(tree).at(-1).props.disabled,true);now=3000;tick();assert.equal(buttons(render({...props,count:0,message:'안내'})).at(-1).props.disabled,false);
for(let i=0;i<100;i++)assert.ok(mod.exports.activityDelay(String(i))>=1&&mod.exports.activityDelay(String(i))<=5);
assert.equal(mod.exports.activityDelay('x',99),5);
console.log('PASS: countdown gates selection and notice, choice required, change selection, busy lock, delay range');
// Two-target cover uses the same selection requirement as the real Fortune Teller.
values=[];now=0;tree=render({...props,count:2});effects[0]();now=3000;tick();
all=buttons(render({...props,count:2}));all[0].props.onClick();
all=buttons(render({...props,count:2}));assert.equal(all.at(-1).props.disabled,true);
all[1].props.onClick();all=buttons(render({...props,count:2}));assert.equal(all.at(-1).props.disabled,false);
all.at(-1).props.onClick();assert.equal(submitted.join(','),'a,b');
console.log('PASS: two distinct targets required before confirmation');
// Character selection and passing share the same delayed controls for real and cover activities.
values=[];now=0;const characterProps={...props,count:0,options:{character:true,pass:true}};
tree=render(characterProps);effects[0]();
assert.equal(nodes(tree).find(n=>n.type==='select').props.disabled,true);
now=3000;tick();tree=render(characterProps);
assert.equal(buttons(tree).at(-1).props.disabled,true);
nodes(tree).find(n=>n.type==='select').props.onChange({target:{value:'포'}});
assert.equal(buttons(render(characterProps)).at(-1).props.disabled,false);
nodes(render(characterProps)).find(n=>n.type==='input').props.onChange({target:{checked:true}});
assert.equal(buttons(render(characterProps)).at(-1).props.disabled,false);
assert.equal(nodes(render(characterProps)).some(n=>n.type==='select'),false);
values=[];now=0;const three={...props,count:3,members:[...props.members,{user_id:'c',seat:3,name:'C'}]};tree=render(three);effects[0]();now=3000;tick();
for(let i=0;i<3;i++){const all=buttons(render(three));assert.equal(all.at(-1).props.disabled,true);all[i].props.onClick();}
buttons(render(three)).at(-1).props.onClick();assert.equal(submitted.join(','),'a,b,c');
console.log('PASS: delayed character/pass controls and three distinct targets');
// Reverse seat order, then deselect/reselect: badges and submitted order must agree.
values=[];now=0;tree=render(three);effects[0]();now=3000;tick();
for(const i of [2,0,1])buttons(render(three))[i].props.onClick();
const badge=i=>nodes(buttons(render(three))[i]).find(n=>n.type==='span'&&n.props['aria-label']);
assert.equal(badge(2).props.children,1);assert.equal(badge(0).props.children,2);assert.equal(badge(1).props.children,3);
buttons(render(three))[0].props.onClick();assert.equal(badge(0),undefined);assert.equal(badge(1).props.children,2);
buttons(render(three))[0].props.onClick();assert.equal(badge(0).props.children,3);
buttons(render(three)).at(-1).props.onClick();assert.equal(submitted.join(','),'c,b,a');
console.log('PASS: visible selection order follows clicks, removal and reselection');
values=[];now=0;
const living={...props,options:{living:true},members:[{user_id:'a',seat:1,alive:false},{user_id:'b',seat:2,alive:true,bmr:{life:'ZOMBIE'}},{user_id:'c',seat:3,alive:true}]};
tree=render(living);effects[0]();now=3000;tick();all=buttons(render(living));
assert.equal(all[0].props.disabled,true);assert.equal(all[1].props.disabled,true);assert.equal(all[2].props.disabled,false);
all[0].props.onClick();all[1].props.onClick();assert.equal(buttons(render(living)).at(-1).props.disabled,true);
all[2].props.onClick();assert.equal(buttons(render(living)).at(-1).props.disabled,false);
const died={...living,members:living.members.map(m=>({...m,alive:false}))};
assert.equal(buttons(render(died)).at(-1).props.disabled,true,'target dying during selection blocks confirmation');
console.log('PASS: living-only requests reject dead and disguised-dead targets in UI');
