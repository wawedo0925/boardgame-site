const { PGlite } = require(process.env.PGLITE_MODULE || "@electric-sql/pglite");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const db = new PGlite();
const id = n => "00000000-0000-0000-0000-" + String(n).padStart(12,"0");
const status = async n => (await db.query("select my_birthday_benefit($1) as s",[id(n)])).rows[0].s;
const join = n => db.query("select join_birthday_event($1)",[id(n)]);
async function run() {
  await db.exec(`
    create role anon; create role authenticated; create schema auth;
    create table auth.users(id uuid primary key);
    insert into auth.users values ('${id(1)}');
    set app.actor='${id(1)}';
    create function auth.uid() returns uuid language sql as $$select current_setting('app.actor')::uuid$$;
    create function is_main_admin() returns boolean language sql as $$select true$$;
    create table notifications(recipient_id uuid,type text,title text,message text,dedupe_key text);
    create table events(id uuid primary key,started_at timestamptz, ended_at timestamptz,event_status text default 'OPEN',
      event_kind text default 'BOARDGAME', is_half_night boolean default false,participation_fee int default 10000,
      title text default '[목/정기] 보드게임 Vol.1',recurrence_base_title text,max_participants int);
    create table event_participants(event_id uuid,user_id uuid,attendance_status text default 'PRESENT',gm_pending boolean default false,participation_role text default 'PLAYER');
    create table event_waitlist(event_id uuid,user_id uuid);
    create table event_refund_requests(event_id uuid,user_id uuid);
    create function join_event_with_capacity(uuid) returns text language plpgsql as $$
    begin
      insert into event_participants(event_id,user_id) values($1,auth.uid());
      insert into notifications values('330488c9-cce1-4758-a70a-3ff63b676ea8','EVENT_JOINED','새 참가자','회원님이 1/7 보겜에 참가했습니다.',
        'participant:'||$1||':'||auth.uid()||':insert:'||gen_random_uuid());
      return 'JOINED';
    end $$;
    insert into events(id,started_at,ended_at) values
      ('${id(2)}','2026-12-20 07:00Z','2026-12-20 10:00Z'),
      ('${id(3)}','2027-01-07 10:00Z','2027-01-07 13:00Z'),
      ('${id(4)}','2027-01-14 10:00Z','2027-01-14 13:00Z'),
      ('${id(5)}','2027-01-31 15:00Z','2027-01-31 18:00Z');
    set app.clock='2026-12-31 15:00Z';
  `);
  await db.exec(fs.readFileSync('supabase/migrations/20260921010000_event_arrival.sql','utf8'));
  await db.exec(fs.readFileSync('supabase/migrations/20260921020000_murder_late_notification.sql','utf8').split('do $$\ndeclare source text; anchor text;')[0].split('do $$\r\ndeclare source text; anchor text;')[0]+'commit;');
  await db.exec(fs.readFileSync('supabase/migrations/20261218010000_birthday_benefit.sql','utf8')
    .replaceAll('now()',"current_setting('app.clock')::timestamptz"));
  await db.exec(fs.readFileSync('supabase/migrations/20261229020000_short_free_join_notices.sql','utf8'));
  await db.exec(`insert into auth.users values ('${id(99)}'); set app.actor='${id(99)}'; select save_my_birthday(2,29)`);
  await db.exec(fs.readFileSync('supabase/migrations/20261229030000_lock_saved_birthday.sql','utf8'));
  await assert.rejects(db.exec('select save_my_birthday(1,15)'), /BIRTHDAY_ALREADY_SAVED/);
  assert.equal((await status(3)).birthday,'02-29');
  await db.exec(`set app.actor='${id(1)}'`);
  await assert.rejects(db.exec('select save_my_birthday(2,30)'));
  await db.exec('select save_my_birthday(1,15)');
  await assert.rejects(join(3));
  await db.exec(`insert into event_participants(event_id,user_id,attendance_status) values('${id(2)}',auth.uid(),'ABSENT')`);
  assert.equal((await status(3)).eligible,false);
  await db.exec("update event_participants set attendance_status='PRESENT'; set app.clock='2026-12-31 14:59Z'");
  assert.equal((await status(3)).eligible,false);
  await db.exec("set app.clock='2026-12-31 15:00Z'");
  assert.equal((await status(3)).eligible,true);
  assert.equal((await status(5)).eligible,false);
  await db.exec(`update events set title='[팟 데이] 팟참가자만' where id='${id(4)}'`);
  await assert.rejects(join(4));
  await db.exec(`update events set title='[목/정기] 보드게임 Vol.2' where id='${id(4)}'`);
  await assert.rejects(db.query("select join_birthday_event($1,'2027-01-07 14:00Z')",[id(3)]));
  assert.equal((await status(3)).eligible,true);
  await db.query("select join_birthday_event($1,'2027-01-07 11:15Z')",[id(3)]);
  const notice=(await db.query("select * from notifications")).rows[0];
  assert.equal(notice.title,'늦참 20:15');
  assert.equal(notice.message,'회원님이 1/7 보겜에 무료 참했습니다(생일)');
  await assert.rejects(db.query('select owner_event_birthdays($1)',[id(3)]));
  await db.exec("set app.actor='330488c9-cce1-4758-a70a-3ff63b676ea8'");
  assert.equal((await db.query('select owner_event_birthdays($1) as labels',[id(3)])).rows[0].labels[id(1)],'1월 15일');
  await db.exec(`set app.actor='${id(1)}'`);
  assert.equal((await status(3)).applied,true);
  await assert.rejects(join(4));
  await assert.rejects(db.exec(`insert into event_refund_requests values('${id(3)}',auth.uid())`));
  await db.exec(`delete from event_participants where event_id='${id(3)}'`);
  await join(4);
  assert.equal((await db.query("select count(*) as n from notifications where title='무료 참여' and message='회원님이 1/7 보겜에 무료 참했습니다(생일)'")).rows[0].n,1);
  await assert.rejects(db.exec('select save_my_birthday(2,1)'), /BIRTHDAY_ALREADY_SAVED/);
  assert.equal((await status(3)).birthday,'01-15');
  await db.exec("set app.clock='2027-01-31 15:00Z'");
  await assert.rejects(join(5));
  assert.equal((await status(5)).used,true);
  console.log("PASS birthday benefit");
  await require('./challengers-awards.cjs')(db,id);
}
run().catch(e=>{console.error(e.message,e.stack);process.exitCode=1}).finally(()=>db.close());
