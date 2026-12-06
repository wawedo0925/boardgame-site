/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript');
let values=[],cursor=0,cleanup;
const react={createContext:()=>({Provider:'provider'}),useContext:()=>{},useCallback:fn=>fn,useEffect:fn=>{cleanup=fn();},useState:initial=>{const i=cursor++;if(!(i in values))values[i]=initial;return [values[i],v=>values[i]=v];},useRef:initial=>{const i=cursor++;if(!(i in values))values[i]={current:initial};return values[i];}};
const mod={exports:{}};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('components/events/ClocktowerConfirm.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText,{module:mod,exports:mod.exports,require:n=>n==='react'?react:n==='./ClocktowerPopup'?{default:'popup'}:require(n)});
function render(){cursor=0;return mod.exports.ClocktowerConfirmProvider({children:'game'});}
const nodes=x=>!x||typeof x!=='object'?[]:Array.isArray(x)?x.flatMap(nodes):[x,...nodes(x.props?.children)];
(async()=>{
 let tree=render(),done=false;
 const request=tree.props.value('현장 미션을 완료했나요?').then(v=>{done=true;return v;});
 await Promise.resolve();assert.equal(done,false,'operation waits for explicit confirmation');
 tree=render();assert.equal(await tree.props.value('duplicate'),false,'duplicate prompt fails closed');
 nodes(tree).find(x=>x.type==='button'&&x.props.children==='취소').props.onClick();assert.equal(await request,false);
 const accepted=render().props.value('승인');tree=render();nodes(tree).find(x=>x.type==='button'&&x.props.children==='확인').props.onClick();assert.equal(await accepted,true);
 const escaped=render().props.value('닫기');tree=render();nodes(tree).find(x=>x.type==='popup').props.onClose();assert.equal(await escaped,false);
 const abandoned=render().props.value('방 이동');render();cleanup();assert.equal(await abandoned,false);
 console.log('PASS: internal confirmation waits, accepts, cancels, rejects duplicate, and cancels on unmount');
})();
