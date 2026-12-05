/* eslint-disable @typescript-eslint/no-require-imports */
const assert=require('node:assert/strict'),fs=require('node:fs');
const {createTestDb}=require('./clocktower-bmr-db.cjs');
(async()=>{
 const db=await createTestDb();
 for(const f of fs.readdirSync('supabase/migrations').filter(f=>f.includes('clocktower')&&f>'20260926010000_clocktower_bad_moon_rising.sql'&&!f.includes('video')).sort())await db.exec(fs.readFileSync('supabase/migrations/'+f,'utf8'));
 const host='40000000-0000-0000-0000-000000000001',member='40000000-0000-0000-0000-000000000002';
 for(const [id,name]of [[host,'host'],[member,'member']]){await db.query('insert into auth.users(id) values($1)',[id]);await db.query('insert into public.profiles(id,activity_name,site_role) values($1,$2,$3)',[id,name,id===host?'MAIN_ADMIN':'MEMBER']);}
 await db.exec("insert into public.games(name) values('시계탑에 흐른 피')");
 const login=id=>db.query("select set_config('request.jwt.claim.sub',$1,false)",[id]);
 const world=async(a,id,data={})=>(await db.query('select public.clocktower_world_rooms($1,$2,$3::jsonb) s',[a,id,JSON.stringify(data)])).rows[0].s;
 for(const script of ['TB','BMR','SNV']){
  await login(host);const room=(await world('create',null,{title:script+' controls',script})).id;
  await login(member);await world('join',room);await login(host);
  const role=script==='TB'?'임프':script==='BMR'?'푸카':'노다시';
  await db.query("update public.clocktower_live_members set actual_role=$2,shown_role=$2,bmr='{"+'"life":"ALIVE","faction":"EVIL"'+"}' where room_id=$1",[room,role]);
  await db.query("update public.clocktower_live_rooms set phase='NIGHT',night=1,roles_released=true,night_engine=$2::jsonb where id=$1",[room,JSON.stringify({night:1,cursor:0,tasks:[],finished:false,conditions:{},nightPlayback:{night:1,status:'running'}})]);
  const snap=async()=>(await db.query('select public.clocktower_live_snapshot($1) s',[room])).rows[0].s;
  const raw=(a,d)=>db.query('select public.clocktower_live_command($1,$2,$3::jsonb)',[room,a,JSON.stringify(d)]);
  let s=await snap();const packet={room_id:room,revision:s.room.flow_revision,version:s.engine_version,winner:'EVIL',reason:'승리 조건 확인'};
  await login(member);await assert.rejects(()=>raw('host_end',packet),/이야기꾼/);await login(host);
  await assert.rejects(()=>raw('host_end',{...packet,revision:-1}),/변경/);
  await assert.rejects(()=>raw('host_end',{...packet,reason:''}),/사유/);
  if(script==='TB'){
   await raw('tb_night_control',{...packet,status:'paused'});s=await snap();assert.equal(s.engine.nightPlayback.status,'paused');
   await assert.rejects(()=>raw('tb_night_control',{...packet,status:'running'}),/진행 상태/);
   await assert.rejects(()=>raw('engine_next',{...packet,version:s.engine_version}),/재개/);
   await raw('tb_night_control',{...packet,version:s.engine_version,status:'running'});s=await snap();assert.equal(s.engine.nightPlayback.status,'running');
  }else await assert.rejects(()=>raw('tb_night_control',{...packet,status:'paused'}),/진행 상태/);
  await raw('host_end',packet);s=await snap();assert.equal(s.room.phase,'ENDED');assert.equal(s.room.winner,'EVIL');assert.ok(s.room.result_round_id);
  await assert.rejects(()=>raw('host_end',packet),/변경|사유/);
 }
 console.log('PASS: all scripts shared end authorization, stale/duplicate rejection and result persistence; TB persisted pause/resume and paused dispatch guard');await db.close();
})().catch(e=>{console.error(e.stack,e.where);process.exit(1);});
