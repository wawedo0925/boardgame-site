const assert = require("node:assert/strict");
const fs = require("node:fs");

module.exports = async function checkAwards(db, id) {
  await db.exec(fs.readFileSync("supabase/migrations/20261225010000_challengers_awards.sql","utf8")
    .replaceAll("now()", "current_setting('app.clock')::timestamptz"));
  const status = async n => (await db.query("select my_challengers_benefit($1) as s",[id(n)])).rows[0].s;
  const join = (n,time=null) => db.query("select join_challengers_event($1,$2)",[id(n),time]);
  const leave = n => db.query("delete from event_participants where user_id=auth.uid() and event_id=$1",[id(n)]);
  await db.exec("set app.clock='2026-12-25 00:00Z'");
  for(let n=10;n<=16;n++){
    await db.query("insert into events(id,started_at,ended_at) values($1,$2,$3)",
      [id(n),'2027-01-'+n+' 10:00Z','2027-01-'+n+' 13:00Z']);
  }
  assert.equal(await status(10),null);
  await assert.rejects(join(10));
  for(const [user,place,limit] of [[21,1,null],[22,2,5],[23,3,3],[24,5,1],[25,5,1]]){
    await db.exec(`insert into auth.users values('${id(user)}'); set app.actor='${id(user)}';
      insert into challengers_awards(user_id,place) values(auth.uid(),${place});`);
    assert.equal((await status(10)).allowance,limit);
    await assert.rejects(join(5)); // February, Seoul
    await db.exec(`update events set is_half_night=true where id='${id(10)}'`);
    await assert.rejects(join(10));
    await db.exec(`update events set is_half_night=false,title='[팟 데이] 팟참가자만' where id='${id(10)}'`);
    await assert.rejects(join(10));
    await db.exec(`update events set title=default,max_participants=0 where id='${id(10)}'`);
    await assert.rejects(join(10));
    await db.exec(`update events set max_participants=null where id='${id(10)}'`);
    await assert.rejects(join(10,'2027-01-10 17:00Z'));
    assert.equal((await status(10)).used,0);
    await join(10,'2027-01-10 11:00Z');
    assert.equal((await status(10)).applied,true);
    await assert.rejects(join(10));
    await assert.rejects(db.exec(`insert into event_refund_requests values('${id(10)}',auth.uid())`));
    await leave(10);
    assert.equal((await status(10)).used,0);
    for(let i=0;i<(limit??6);i++)await join(10+i);
    assert.equal((await status(16)).used,limit??6);
    if(limit)await assert.rejects(join(16));
    else assert.equal((await status(16)).eligible,true);
  }
  await db.exec("set app.clock='2027-01-11 00:00Z'");
  await leave(10);
  assert.equal((await status(16)).used,1);
  console.log("PASS Challengers awards, limits, scope, arrival, rollback, cancellation and refund");
};
