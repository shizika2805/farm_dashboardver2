const assert = require('node:assert/strict');
if (process.env.ALLOW_TEST_ACCOUNT_WRITES !== 'disposable' || !process.env.TEST_BASE_URL) {
  console.error('Use only a disposable test database. Set TEST_BASE_URL and ALLOW_TEST_ACCOUNT_WRITES=disposable.');
  process.exit(1);
}
const base = process.env.TEST_BASE_URL.replace(/\/$/, '');
const suffix = require('node:crypto').randomBytes(8).toString('hex');
const farmerName = `Test Farmer ${suffix}`;
const email = `new-${suffix}@example.test`;
const otherEmail = `another-${suffix}@example.test`;
async function req(path, data, cookie) {
  const response = await fetch(base + path, {method: data ? 'POST' : 'GET', headers: {...(data ? {'Content-Type':'application/json'} : {}), ...(cookie ? {Cookie:cookie} : {})}, ...(data ? {body:JSON.stringify(data)} : {})});
  const result = await response.json();
  const cookies = response.headers.getSetCookie();
  const session = cookies.map(c => c.split(';')[0]).find(c => c.startsWith('look-updrone-session=') && c !== 'look-updrone-session=');
  return {status:response.status, result, cookie:session};
}
async function main() {
  let r = await req('/api/auth', {action:'register', fullName:farmerName, email:email, password:'Password123', confirmPassword:'different'}); assert.equal(r.status,400); console.log('PASS: server rejects mismatched passwords');
  r = await req('/api/auth', {action:'register', fullName:farmerName, email:email.toUpperCase(), password:'Password123', confirmPassword:'Password123'}); assert.equal(r.status,201, JSON.stringify(r)); assert.ok(r.cookie && r.result.recoveryCode); assert.equal(r.result.user.setupComplete,false); const recoveryCode = r.result.recoveryCode; let cookie = r.cookie; console.log('PASS: registration creates a session and requires farm setup');
  r = await req('/api/setup', {farmName:'Test Farm',location:'Test Town',crops:['tomato'],boundary:[[14.74,121.14],[14.741,121.14],[14.741,121.141]]}); assert.equal(r.status,401); console.log('PASS: unauthenticated setup is rejected');
  r = await req('/api/farm', null, cookie); assert.equal(r.status,200, JSON.stringify(r)); assert.equal(r.result.user.setupComplete,false); console.log('PASS: new account reports setup incomplete');
  r = await req('/api/setup', {farmName:'Test Farm',location:'Test Town',crops:['tomato'],boundary:[[14.74,121.14],[14.741,121.14],[14.741,121.141]]}, cookie); assert.equal(r.status,200, JSON.stringify(r));
  r = await req('/api/farm', null, cookie); assert.equal(r.status,200, JSON.stringify(r)); assert.equal(r.result.user.setupComplete,true); assert.equal(r.result.user.farmName,'Test Farm'); assert.deepEqual(r.result.user.farmCrops,['tomato']); assert.equal(r.result.user.farmBoundary.length,3); console.log('PASS: farm details and boundary are saved');
  r = await req('/api/auth', {action:'logout'}, cookie); assert.equal(r.status,200); r = await req('/api/farm',null,cookie); assert.equal(r.status,401); console.log('PASS: logout invalidates the session');
  r = await req('/api/auth', {action:'login',identifier:email.toUpperCase(),password:'Password123'}); assert.equal(r.status,200, JSON.stringify(r)); console.log('PASS: email login is case-insensitive');
  r = await req('/api/auth', {action:'login',identifier:farmerName.toLowerCase(),password:'Password123'}); assert.equal(r.status,200, JSON.stringify(r)); console.log('PASS: farmer name login works');
  r = await req('/api/auth', {action:'login',identifier:farmerName.toLowerCase(),password:'wrong-password'}); assert.equal(r.status,401); console.log('PASS: incorrect password is rejected');
  r = await req('/api/auth', {action:'register',fullName:farmerName,email:otherEmail,password:'Password123',confirmPassword:'Password123'}); assert.equal(r.status,201, JSON.stringify(r));
  r = await req('/api/auth', {action:'login',identifier:farmerName,password:'Password123'}); assert.equal(r.status,401); console.log('PASS: ambiguous name and password cannot select an account');
  r = await req('/api/auth/recovery', {action:'offline-reset',identifier:email,recoveryCode,password:'NewPassword123'}); assert.equal(r.status,200, JSON.stringify(r));
  r = await req('/api/auth/recovery', {action:'offline-reset',identifier:email,recoveryCode,password:'NewPassword123'}); assert.equal(r.status,400); r = await req('/api/auth',{action:'login',identifier:email,password:'NewPassword123'}); assert.equal(r.status,200); console.log('PASS: offline recovery resets the password and code is single-use');

}
main().catch(error=>{console.error(error);process.exit(1)});
