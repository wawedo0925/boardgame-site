/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
require.extensions['.ts']=(m,f)=>m._compile(ts.transpileModule(fs.readFileSync(f,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,f);
const {createTestDb}=require('./clocktower-bmr-db.cjs');
const {startSnv,tickSnv,answerSnv,approveSnv,snvProjection,snvDawn,snvExecution,snvCorrect,snvDayAction,snvImpaired}=require('../lib/clocktower/snv-engine.ts');
(async()=>{
const db=await createTestDb();
for(const f of fs.readdirSync('supabase/migrations').filter(f=>f.includes('clocktower')&&f>'20260926010000_clocktower_bad_moon_rising.sql'&&!f.includes('video')).sort()){
 try{await db.exec(fs.readFileSync('supabase/migrations/'+f,'utf8'));}catch(e){console.error('position',e.position,fs.readFileSync('supabase/migrations/'+f,'utf8').slice(Number(e.position)-150,Number(e.position)+150));throw Error(f+': '+e.message,{cause:e});}
}
const ids=Array.from({length:8},(_,i)=>`30000000-0000-0000-0000-${String(i+1).padStart(12,'0')}`),host=ids[0],players=ids.slice(1);
await db.query('insert into auth.users(id) select unnest($1::uuid[])',[ids]);for(const [i,id]of ids.entries())await db.query('insert into public.profiles(id,activity_name,site_role) values($1,$2,$3)',[id,'P'+i,i===0?'MAIN_ADMIN':'MEMBER']);
await db.exec("insert into public.games(name) values('시계탑에 흐른 피')");
const login=id=>db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
const world=async(a,id,d={})=>(await db.query('select public.clocktower_world_rooms($1,$2,$3::jsonb) s',[a,id,JSON.stringify(d)])).rows[0].s;
await login(host);const room=(await world('create',null,{title:'SV 테스트',script:'SNV'})).id;
const snap=async()=>(await db.query('select public.clocktower_live_snapshot($1) s',[room])).rows[0].s;
const raw=(a,d)=>db.query('select public.clocktower_live_command($1,$2,$3::jsonb)',[room,a,JSON.stringify(d)]);
const action=async(a,d={})=>{const s=await snap();return raw(a,{room_id:room,bmr_revision:s.bmr_revision,revision:s.room.flow_revision,...d});};
for(const id of players){await login(id);await world('join',room);}await login(host);
const roles=['시계공','꿈꾸는자','재봉사','수학자','화가','마녀','노다시'];
await action('bmr_save_roles',{rows:players.map((id,i)=>({user_id:id,actual_role:roles[i],shown_role:roles[i]}))});
await action('flow_next');for(const id of players){await login(id);await action('role_ack');}await login(host);await action('flow_next');
async function packet(next){next.out??={notices:[]};const s=await snap();const qid=next.out.resolve?.id??next.review?.request??(next.out.retry?s.requests.find(q=>q.bmr_options?.engine_key===s.snv.engine.waiting?.key)?.id:undefined);const q=s.requests.find(q=>q.id===qid);return {room_id:room,revision:s.room.flow_revision,bmr_revision:s.bmr_revision,engine:next,projection:snvProjection(next),...(q?{request_id:q.id,targets:q.targets,answer:q.bmr_answer??{}}:{})};}
async function commit(next,extra={}){const p={...await packet(next),...extra};await raw('snv_commit',p);return p;}
let s=await snap();let e=startSnv(s.members);const initial=await commit(e);await assert.rejects(()=>raw('snv_commit',initial),/먼저 저장/);
// Storyteller corrections and night execution use the production commit contract.
await db.exec('begin');
try{
 e=(await snap()).snv.engine;e.players[0].role='변종';await commit(e);
 e=(await snap()).snv.engine;
 const executed=snvDayAction(e,{actor:players[0],role:'변종',targets:[],text:'밤중 집착 위반',result:'',execute:true});
 const packetOnce=await commit(executed);await db.exec('savepoint duplicate');await assert.rejects(()=>raw('snv_commit',packetOnce),/먼저 저장/);await db.exec('rollback to duplicate');
 s=await snap();assert.equal(s.snv.engine.players[0].alive,false);assert.deepEqual(s.snv.engine.executed,[]);
 await login(players[0]);s=await snap();assert.equal(s.snv,undefined);assert.equal(s.members.find(m=>m.user_id===players[0]).alive,true,'night death remains hidden until dawn');await login(host);
 // The participant dawn popup must see SNV deaths without private causes/roles.
 await db.exec('savepoint dawn_notice');
 await db.query("update clocktower_live_rooms set phase='DAY' where id=$1",[room]);
 await db.query('update clocktower_live_members set public_alive=alive where room_id=$1',[room]);
 await login(players[0]);s=await snap();assert.deepEqual(s.public_outcomes.night_deaths,[players[0]]);assert.equal(s.snv,undefined);assert.equal(JSON.stringify(s.public_outcomes).includes('role'),false);
 await login(host);assert.deepEqual((await snap()).public_outcomes.night_deaths,[players[0]]);
 await db.query("update clocktower_live_rooms set night=night+1 where id=$1",[room]);assert.deepEqual((await snap()).public_outcomes.night_deaths,[],'old deaths omitted');
 await db.exec('rollback to dawn_notice');await login(host);
 e=(await snap()).snv.engine;const demon=e.players.at(-1);
 await commit(snvCorrect(e,demon.id,{role:demon.role,faction:demon.faction,alive:false,drunk:false,poisoned:false,protected:false},'마지막 악마 수동 사망'));
 await login(players[1]);s=await snap();assert.equal(s.room.phase,'ENDED');assert.equal(s.room.winner,'GOOD');assert.ok(s.room.result_round_id);assert.equal(s.members.find(m=>m.user_id===demon.id).alive,false);
}finally{await db.exec('rollback');await login(host);}
await login(players[0]);s=await snap();assert.equal(s.snv,undefined);assert.equal(s.bmr,undefined);assert.ok(s.members.every(m=>!m.bmr&&!m.actual_role));await assert.rejects(()=>raw('snv_commit',initial),/이야기꾼/);await login(host);
e=(await snap()).snv.engine;await commit({...e,running:true});
for(let i=0;i<80;i++){
 s=await snap();e=s.snv.engine;if(e.finished)break;
 if(e.review){await commit(approveSnv(e,{result:e.review.result||'0',choices:e.review.allowed.slice(0,e.review.choices)}));continue;}
 if(e.waiting){const q=s.requests.find(q=>q.bmr_options?.engine_key===e.waiting.key&&q.status==='OPEN');assert.ok(q,'private request exists');assert.equal(q.bmr_options.script,'SNV');const targets=s.members.filter(m=>q.allow_self||m.user_id!==q.user_id).slice(0,q.target_count).map(m=>m.user_id);await login(q.user_id);await action('reply',{request_id:q.id,targets,answer:{pass:false}});await login(host);s=await snap();await commit(answerSnv(e,s.requests.find(x=>x.id===q.id)));continue;}
 await commit(tickSnv(e));
}
s=await snap();assert.ok(s.snv.engine.finished,'night must terminate');await assert.rejects(()=>commit(snvDawn(s.snv.engine)),/확인/);
for(const q of s.requests.filter(q=>q.status==='RESOLVED'&&!q.acknowledged))await action('ack_offline',{request_id:q.id});for(const id of players)await action('mission_offline',{user_id:id});
s=await snap();await commit(snvDawn(s.snv.engine));
// Private questions never appear in another member's snapshot; public claims do.
await login(players[0]);await action('snv_day_submit',{role:'화가',text:'비밀 질문',targets:[],guesses:[]});
await assert.rejects(()=>action('snv_day_submit',{role:'화가',text:'중복',targets:[],guesses:[]}),/이전 선언/);
await action('snv_day_submit',{role:'곡예사',text:'공개 추측',targets:[],guesses:[{id:players[1],role:'꿈꾸는자'}]});
await login(players[2]);s=await snap();assert.deepEqual(s.snv_claims.map(c=>c.role),['곡예사']);
await login(host);s=await snap();assert.equal(s.snv_claims.length,2);
for(const claim of s.snv_claims){const current=await snap();await commit({...current.snv.engine,out:{notices:[]}},{claim_id:claim.id});}
// Persist special-ability state through the same RPC used by the host UI.
await db.exec('begin');
try{
 s=await snap();e=s.snv.engine;
 e.players[0].spent=['시계공'];e.players[1].role='철학자';e.players[1].acquired='화가';e.players[1].spent=['철학자'];
 await commit(e);
 for(const index of [0,1]){
  s=await snap();const p=s.snv.engine.players[index];
  await commit(snvCorrect(s.snv.engine,p.id,{role:p.role,faction:'EVIL',alive:true,drunk:false,poisoned:false,protected:false},'소속 수정 검증'));
 }
 s=await snap();assert.deepEqual(s.snv.engine.players[0].spent,['시계공']);assert.equal(s.snv.engine.players[1].acquired,'화가');assert.ok(snvImpaired(s.snv.engine,players[4]));
 await login(players[1]);s=await snap();assert.equal(s.members.find(m=>m.user_id===players[1]).faction,'EVIL');assert.equal(s.snv,undefined);await login(host);
 s=await snap();e=s.snv.engine;e.players[3].role='얼뜨기';e.players[3].alive=false;e.manual[players[3]]={drunk:true,poisoned:false,protected:false};await commit(e);
 const declaration={actor:players[3],role:'얼뜨기',targets:[players[0]],text:'공개 선택',result:''};
 s=await snap();await commit(snvDayAction(s.snv.engine,declaration));s=await snap();assert.ok(s.snv.engine.players[3].spent.includes('얼뜨기'));
 const p=s.snv.engine.players[3];await commit(snvCorrect(s.snv.engine,p.id,{role:p.role,faction:p.faction,alive:false,drunk:false,poisoned:false,protected:false},'취함 해제'));
 s=await snap();await commit(snvDayAction(s.snv.engine,declaration));s=await snap();assert.equal(s.snv.engine.winner,undefined);
}finally{await db.exec('rollback');await login(host);}
await action('flow_next');
// Nominations pause before voting until Witch adjudication is persisted.
await action('vote_nominate',{nominator:players[0],nominee:players[1]});s=await snap();const vote=s.votes.find(v=>v.status==='WAITING');assert.ok(vote);
await assert.rejects(()=>action('vote_start',{vote_id:vote.id}),/지목 시/);
e=s.snv.engine;e.done.push('nom:'+vote.id);await commit({...e,out:{notices:[]}},{operation:'nomination'});await action('vote_cancel',{vote_id:vote.id});
s=await snap();await commit(snvExecution(s.snv.engine,null),{operation:'execution',execution:null});s=await snap();assert.equal(s.room.night,2);assert.equal(s.snv.engine.running,false);
// Stored role changes and night deaths must stay private until dawn.
e=s.snv.engine;e.players[0].alive=false;e.players[1].role='팡구';e.players[1].faction='EVIL';await commit(e);
await login(players[2]);s=await snap();assert.equal(s.members.find(m=>m.user_id===players[0]).alive,true);assert.equal(s.members.find(m=>m.user_id===players[1]).shown_role,undefined);assert.equal(s.snv,undefined);
await login(players[1]);s=await snap();assert.equal(s.members.find(m=>m.user_id===players[1]).shown_role,'팡구');assert.equal(s.members.find(m=>m.user_id===players[1]).faction,'EVIL');await login(host);
s=await snap();e={...s.snv.engine,phase:'ENDED',winner:'EVIL',reason:'테스트 종료',out:{notices:[]}};await commit(e);s=await snap();assert.ok(s.room.result_round_id);const rows=(await db.query('select team_name from public.event_round_players where round_id=$1 and not is_gm',[s.room.result_round_id])).rows;assert.ok(rows.every(r=>r.team_name.startsWith('화단에 꽃피운 이단')));
console.log('PASS: SNV fresh database, standalone setup, private requests, revision guards, first night, dawn gate, role-change privacy, result persistence');await db.close();
})().catch(e=>{console.error(e.stack,e.cause?.message,e.cause?.where,e.where);process.exit(1)});
