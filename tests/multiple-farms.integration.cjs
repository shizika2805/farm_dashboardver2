// This test creates and removes test accounts and must only run on a disposable database.
const assert = require('node:assert/strict');
const { randomUUID } = require('node:crypto');
const { Client } = require('pg');
if (process.env.ALLOW_TEST_ACCOUNT_WRITES !== 'disposable' || !process.env.TEST_BASE_URL || !process.env.DATABASE_URL) throw Error('Use a disposable test app and database only.');
const base = process.env.TEST_BASE_URL.replace(/\/$/,'');
let cookie = '', ids = [];
async function request(path, method='GET', body) {
  const r = await fetch(base+path, {method, headers:{...(body ? {'Content-Type':'application/json'} : {}), ...(cookie ? {Cookie:cookie} : {})}, ...(body ? {body:JSON.stringify(body)} : {})});
  const session=r.headers.getSetCookie().map(c=>c.split(';')[0]).find(c=>c.startsWith('look-updrone-session=') && c!=='look-updrone-session=');
  if (session) cookie=session;
  const data=await r.json(); return {status:r.status, data};
}
async function main() {
 const db=new Client({connectionString:process.env.DATABASE_URL}); await db.connect();
 try {
  const key=randomUUID(); let r=await request('/api/auth','POST',{action:'register',fullName:'Test Farmer',email:`farms-${key}@example.test`,password:'Password123',confirmPassword:'Password123'});
  assert.equal(r.status,201,JSON.stringify(r)); ids.push(r.data.user.id); const primary=r.data.user.id;
  const details={farmName:'First Farm',location:'Town',crops:['tomato'],boundary:[[14,121],[14.001,121],[14.001,121.001]]};
  r=await request('/api/setup','POST',details); assert.equal(r.status,200,JSON.stringify(r));
  const capture={type:'capture',dataUrl:'data:image/png;base64,YWJj',clientId:randomUUID(),detections:[{crop:'tomato',status:'disease',confidence:90,box:[0,0,.1,.1]}]};
  r=await request('/api/captures','POST',{...capture,farmId:primary}); assert.equal(r.status,201,JSON.stringify(r));
  r=await request('/api/farms','POST',{...details,farmName:'Second Farm',crops:['chili']}); assert.equal(r.status,201,JSON.stringify(r)); const second=r.data.id;
  r=await request('/api/farms'); assert.equal(r.data.farms.length,2); assert.equal(r.data.selectedFarmId,second);
  r=await request('/api/farm'); assert.equal(r.data.user.farmName,'Second Farm'); assert.equal(r.data.scans.length,0); assert.equal(r.data.captures.length,0);
  r=await request('/api/captures','POST',{...capture,clientId:randomUUID(),farmId:second}); assert.equal(r.status,201,JSON.stringify(r));
  // A queued upload created on the original farm remains there after switching.
  r=await request('/api/captures','POST',{...capture,clientId:randomUUID(),farmId:primary}); assert.equal(r.status,201,JSON.stringify(r));
  // A paired drone writes to the selected farm.
  r=await request('/api/farm','PATCH',{action:'device-token'}); assert.equal(r.status,200,JSON.stringify(r));
  const device=await fetch(base+'/api/device',{method:'POST',headers:{Authorization:'Bearer '+r.data.token,'Content-Type':'application/json'},body:JSON.stringify({detections:[{crop:'chili',status:'pest',confidence:90,box:[0,0,.1,.1]}]})}); assert.equal(device.status,200);
  r=await request('/api/farm?dashboardDays=7&farmId='+second); assert.equal(r.data.groups.reduce((s,g)=>s+g.count,0),2);
  r=await request('/api/farm?dashboardDays=7&farmId='+primary); assert.equal(r.data.groups.reduce((s,g)=>s+g.count,0),2);
  r=await request('/api/farms','PATCH',{farmId:primary}); assert.equal(r.status,200,JSON.stringify(r));
  r=await request('/api/farm'); assert.equal(r.data.user.farmName,'First Farm'); assert.equal(r.data.scans.length,2); assert.equal(r.data.captures.length,2);
  const stranger = randomUUID(); ids.push(stranger);
  await db.query("insert into farm_users(id,username,farm_name,full_name) values($1,$2,'Other Farm','Other')",[stranger,`stranger-${stranger}`]);
  await db.query("insert into farms(id,user_id,name) values($1,$1,'Other Farm')",[stranger]);
  r=await request('/api/farms','PATCH',{farmId:stranger}); assert.equal(r.status,404);
  r=await request('/api/farm?dashboardDays=7&farmId='+stranger); assert.equal(r.status,404);
  r=await request('/api/captures','POST',{...capture,clientId:randomUUID(),farmId:randomUUID()}); assert.equal(r.status,404);
  console.log('PASS: farm creation, selection, per-farm scans/photos/summaries, drone routing, queued upload destination and cross-account access checks');
 } finally { if(ids.length) await db.query('delete from farm_users where id = any($1::uuid[])',[ids]); await db.end(); }
}
main().catch(e=>{console.error(e);process.exitCode=1});
