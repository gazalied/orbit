import test from 'node:test';
import assert from 'node:assert/strict';
import {validateGrabLink,validateRelay,normalizeTracking,loadTracking} from '../lib/tracking.mjs';
import {distance,sample,pathBetween,RiderMotion} from '../lib/rider-motion.ts';
import {readFileSync} from 'node:fs';
const token='DUMMY_TOKEN_123456789';
const full='https://sharelocation.grab.com/o/'+token;
test('validated link and no private query/fragment transfer',()=>{
 const link=validateGrabLink(full+'?unused=extra#abc');
 assert.equal(link.url,full);assert.match(link.endpoint,/api\.grab\.com/);
 assert.throws(()=>validateGrabLink('https://sharelocation.grab.com.evil.test/o/'+token));
 assert.throws(()=>validateGrabLink('https://user:pw@sharelocation.grab.com/o/'+token));
 assert.throws(()=>validateRelay('http://unsafe.test/track'));
 assert.throws(()=>validateRelay('https://relay.example/track?token=x'));
});
test('normalization of actual Grab response shape and terminal state',()=>{
 let d=normalizeTracking({booking:{bookingState:'ORDER_EXECUTED',pickup:{keywords:'Public place',location:{latitude:-6.2,longitude:106.82}}},route:{steps:[{latitude:-6.2,longitude:106.82}]}},full);
 assert.equal(d.status,'Delivered');assert.equal(d.ended,true);assert.deepEqual(d.route,[[106.82,-6.2]]);
});
test('direct transport has permit-free request, relay is optional and does not redirect',async()=>{
 const f=async(url,options)=>{assert.equal(url,validateGrabLink(full).endpoint);assert.equal(options.credentials,'omit');assert.equal(options.referrerPolicy,'no-referrer');return new Response(JSON.stringify({booking:{bookingState:'PICKING_UP'}}))};
 const d=await loadTracking(full,'',undefined,f);assert.equal(d.status,'Picking up your order');
 await assert.rejects(loadTracking('https://app.grab.com/s/abc123','',undefined,f),/relay/);
 await assert.rejects(loadTracking(full,'',undefined,async()=>{throw new TypeError('CORS')}),/self-hosted relay/);
 const r=await loadTracking(full,'https://relay.example/track',undefined,async(url,options)=>{assert.equal(options.redirect,'error');assert.deepEqual(JSON.parse(options.body),{url:full});return new Response(JSON.stringify({status:'Out for delivery'}))});assert.equal(r.status,'Out for delivery');
});
test('public landmark demo route and rider motion math are retained',()=>{
 const route=JSON.parse(readFileSync(new URL('../lib/demo-route.json',import.meta.url),'utf8'));
 assert.ok(route.length>10);assert.deepEqual(sample(route,0).point,route[0]);assert.deepEqual(sample(route,1).point,route.at(-1));
 const rider=new RiderMotion();rider.target(route[0],route,0,true);rider.target(route[5],route,1000);rider.tick(11000);assert.ok(distance(rider.point,route[5])<1);
 assert.ok(pathBetween(route[0],route[5],route).length>2);
});
