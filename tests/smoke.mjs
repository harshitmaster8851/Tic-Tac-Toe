import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';

const dir = mkdtempSync(join(tmpdir(),'ttt-smoke-'));
const app = spawn(process.execPath, ['server/local.mjs'],{
  env:{...process.env,PORT:'0',DATA_DIR:dir},stdio:['ignore','pipe','inherit']
});
const timer=setTimeout(()=>app.kill(),15000);
try {
  const port=await new Promise((resolve,reject)=>{
    app.once('exit',()=>reject(new Error('Server exited before starting')));
    app.stdout.on('data',data=>{const match=String(data).match(/port (\d+)/);if (match) resolve(match[1]);});
  });
  const url='http://127.0.0.1:'+port;
  for(const path of ['/','/main.js','/main.css','/icon.svg','/NOTICE.txt','/api/health','/api/leaderboard']){
    const res=await fetch(url+path);
    assert.equal(res.status,200,path);
    if(path==='/')assert.match(await res.text(),/Harshit/);
  }
  const res=await fetch(url+'/api/guest',{method:'POST',body:'{}',headers:{'content-type':'application/json',Origin:url}});
  const {token}=await res.json();
  assert.ok(token);
  const room=await fetch(url+'/api/rooms',{method:'POST',body:'{}',headers:{'content-type':'application/json','X-Play-Session':token}});
  assert.equal((await room.json()).side,'X');
  console.log('Smoke check passed against the built server.');
} finally {
  clearTimeout(timer);
  if(app.exitCode===null && !app.signalCode) { app.kill(); await once(app,'exit'); }
  rmSync(dir,{recursive:true,force:true});
}
