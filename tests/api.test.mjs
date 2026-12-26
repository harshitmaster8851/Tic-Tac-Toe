import test from 'node:test';
import assert from 'node:assert/strict';
import { api, PAGES } from '../server/api.mjs';
import { openDatabase } from '../server/db.mjs';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

function client(db) {
  return async function call(path, as=null, data, status=200, origin=PAGES) {
    const headers = { Origin: origin, 'Content-Type':'application/json' };
    if (as) headers['X-Play-Session']=as.token;
    const req = new Request('https://game.example/api/'+path,{
      method:data === undefined?'GET':'POST',headers,body:JSON.stringify(data)
    });
    const response = await api(req, db);
    const result=await response.json();
    assert.equal(response.status,status,path+' '+(result.error || ''));
    return result;
  };
}
function setup(t) {
  const db=openDatabase();
  t.after(()=>db.close());
  return {db,call:client(db)};
}

async function players(call, guest=false) {
  const a=await call('register',null,{name:'Blue_X'});
  const b=await call(guest?'guest':'register',null,{name:'Orange_O'});
  const {code}=await call('rooms',a,{});
  const path='rooms/'+code;
  return {a,b,path};
}
async function play(call, a, b, path, moves) {
  let room=await call(path+'/join',b,{});
  for (const [i,c] of Array.from(moves).entries())
    room=await call(path+'/move',i%2?b:a,{cell:+c,version:room.version});
  return room;
}

test('registration, case-insensitive uniqueness, key login, logout and session expiry',async t=>{
  const {db,call}=setup(t);
  await call('register',null,{name:'<b>'},400);
  const p=await call('register',null,{name:'Rookie'});
  await call('register',null,{name:'rookie'},409);
  const user=await call('me',p);
  assert.equal(user.name,'Rookie');
  assert.equal(user.key,undefined);
  await call('logout',p,{});
  await call('me',p,undefined,401);
  await call('login',null,{key:'0'.repeat(48)},401);
  const signed=await call('login',null,{key:p.key});
  assert.equal(signed.name,'Rookie');
  assert.notEqual(signed.token,p.token);
  await db.prepare('UPDATE sessions SET expires=0').bind().run();
  await call('history',signed,undefined,401);
});

test('only a participant can read a match and a third player cannot join',async t=>{
  const {call}=setup(t);
  const {a,b,path}=await players(call);
  const c=await call('guest',null,{});
  await call(path,c,undefined,403);
  await call(path+'/move',a,{cell:4,version:0},409);
  let r=await call(path+'/join',b,{});
  assert.equal(r.side,'O');
  assert.equal((await call(path+'/join',a,{})).side,'X');
  await call(path+'/join',c,{},409);
  await call(path+'/leave',c,{},403);
  assert.ok(!JSON.stringify(r).includes('key_hash'));
});

test('turn order, bounds, version, occupied cells and concurrent moves',async t=>{
  const {call}=setup(t);
  const {a,b,path}=await players(call);
  await call(path+'/join',b,{});
  const go=(p,cell,version,status)=>call(path+'/move',p,{cell,version},status);
  await go(b,2,1,409);
  for (const index of [-1,9,2.5,null,'2']) await go(a,index,1,400);
  await go(a,1,0,409);
  const race=await Promise.allSettled([go(a,0,1,200),go(a,1,1,200)]);
  assert.equal(race.filter(x=>x.status==='fulfilled').length,1);
  assert.equal(race.find(x=>x.status==="rejected").reason.actual,409);
  assert.equal((await call(path,a)).moves.length,1);
  await go(b,Number((await call(path,a)).moves),2,409);
});

test('server derives ranked win, private histories, and a single score per match',async t=>{
  const {call}=setup(t);
  const {a,b,path}=await players(call);
  const r=await play(call,a,b,path,'03142');
  assert.equal(r.result,'X');
  await call(path+'/move',b,{cell:6,version:r.version},409);
  await call(path+'/leave',b,{},409);
  assert.deepEqual((await call('leaderboard')).players.map(p=>[p.name,p.points]),[['Blue_X',3],['Orange_O',0]]);
  assert.equal((await call('history',a)).matches[0].side,'X');
  assert.equal((await call('history',b)).matches[0].side,'O');
  const c=await call('guest',null,{});
  assert.deepEqual((await call('history',c)).matches,[]);
  await call('history',null,undefined,401);
});

test('a draw earns each player one point', async t=>{
  const {call}=setup(t);
  const {a,b,path}=await players(call);
  assert.equal((await play(call,a,b,path,'013425768')).result,'D');
  assert.deepEqual((await call('leaderboard')).players.map(p=>p.points),[1,1]);
});

test('guest results stay unranked and early exits earn no points',async t=>{
  const {call}=setup(t);
  const {a,b,path}=await players(call,true);
  const r=await play(call,a,b,path,'03142');
  assert.equal(r.ranked,false);
  assert.deepEqual((await call('leaderboard')).players,[]);
  const next=await call('rooms',a,{});
  assert.equal((await call('rooms/'+next.code+'/leave',a,{})).result,'cancelled');
  assert.equal((await call('history',a)).matches.length,1);
});

test('resignation after both moves, idle expiry and invalid origin',async t=>{
  const {call,db}=setup(t);
  const {a,b,path}=await players(call);
  await play(call,a,b,path,'04');
  assert.equal((await call(path+'/leave',a,{})).result,'O');
  const next=await call('rooms',a,{});
  await db.prepare('UPDATE matches SET updated=0').bind().run();
  await call('rooms/'+next.code+'/join',b,{},410);
  await call('health',null,undefined,403,'https://not-allowed.example');
  const res=await api(new Request('https://game.example/api/rooms',{method:'OPTIONS',headers:{Origin:PAGES}}),db);
  assert.equal(res.headers.get('access-control-allow-origin'),PAGES);
  assert.equal(res.status,204);
});

test('reopening persistent storage preserves profiles and applies schema only once',async t=>{
  const dir=mkdtempSync(join(tmpdir(),'ttt-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=join(dir,'test.db');
  const db=openDatabase(file);
  const p=await client(db)('register',null,{name:'Returning'});
  db.close();
  const reopened=openDatabase(file);
  t.after(()=>reopened.close());
  assert.equal((await client(reopened)('me',p)).name,'Returning');
});
