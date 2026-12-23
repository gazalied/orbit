import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../relay/worker.ts';
const origin='https://gazalied.github.io',env={ALLOWED_ORIGIN:origin};
const request=(url,from=origin)=>new Request('https://relay.example/track',{method:'POST',headers:{'Origin':from,'Content-Type':'application/json'},body:JSON.stringify({url})});
test('relay restricts origins and forwards only validated Grab targets; upstream denial remains a denial',async()=>{
 const original=globalThis.fetch;
 const calls=[];globalThis.fetch=async (url,options)=>{calls.push(String(url));assert.equal(options.redirect,'manual');return new Response(null,{status:403})};
 try{
  assert.equal((await worker.fetch(request('https://example.org'),env)).status,400);
  assert.equal((await worker.fetch(request('https://sharelocation.grab.com/o/DUMMY_TOKEN_1234','https://evil.test'),env)).status,403);
  assert.equal(calls.length,0);
  const r=await worker.fetch(request('https://sharelocation.grab.com/o/DUMMY_TOKEN_1234'),env);
  assert.equal(r.status,502);assert.equal(r.headers.get('Cache-Control'),'no-store');assert.equal(r.headers.get('Access-Control-Allow-Origin'),origin);
  assert.deepEqual(calls,['https://api.grab.com/api/v1/safety/sharemyride/DUMMY_TOKEN_1234/bookingdetails?fullData=true']);
 }finally{globalThis.fetch=original}
});
