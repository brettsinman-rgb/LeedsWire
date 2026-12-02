import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import fs from 'node:fs';
import vm from 'node:vm';
import ts from 'typescript';
import { zipSync, strToU8 } from 'fflate';
const require=createRequire(import.meta.url);
const security=require('../.test-build/src/lib/security.js');
const push=require('../.test-build/src/lib/pushValidation.js');
const {ownsPushSubscription}=require('../.test-build/src/lib/pushOwnership.js');
const {ratingVisitor}=require('../.test-build/src/lib/ratingVisitor.js');
const {extractBoundedHtml5Zip}=require('../.test-build/src/lib/adCreatives.js');
const {authenticateSupabaseAdmin}=require('../.test-build/src/lib/admin/supabaseIdentity.js');
const {readAdminSessionValue,createAdminSessionCookieValue}=require('../.test-build/src/lib/admin/auth.js');
process.env.SUPABASE_URL='https://fixture.invalid';process.env.SUPABASE_SERVICE_ROLE_KEY='test-only';process.env.LEEDSWIRE_ADMIN_PASSWORD='test-only';
const originalFetch=globalThis.fetch;
let checks=0;
function check(fn){fn();checks++;}
async function rejects(fn,pattern){await assert.rejects(fn,pattern);checks++;}
for(const endpoint of ['http://127.0.0.1','https://127.0.0.1/x','https://[::1]/x','https://169.254.169.254/latest/meta-data','https://localhost/x','https://fcm.googleapis.com.evil.invalid/fcm/send/x','https://fcm.googleapis.com@evil.invalid/fcm/send/x','https://fcm.googleapis.com:444/fcm/send/x','https://fcm.googleapis.com/fcm/send/x#fragment','https://fcm.googleapis.com/fcm/send/x?redirect=https://evil.invalid','https://evil.invalid'])check(()=>assert.equal(push.isAllowedPushEndpoint(endpoint),false));
for(const endpoint of ['https://fcm.googleapis.com/fcm/send/token','https://updates.push.services.mozilla.com/wpush/v2/token','https://web.push.apple.com/Qtoken','https://wns2-par02p.notify.windows.com/w/?token=fixture'])check(()=>assert.equal(push.isAllowedPushEndpoint(endpoint),true));
check(()=>assert.equal(push.validatePushSubscription({endpoint:'https://fcm.googleapis.com/fcm/send/token',keys:{p256dh:'bad',auth:'bad'}}),null));
const proof=Buffer.alloc(16,4).toString('base64url');
check(()=>assert.equal(ownsPushSubscription(proof,proof),true));check(()=>assert.equal(ownsPushSubscription(Buffer.alloc(16,3).toString('base64url'),proof),false));check(()=>assert.equal(ownsPushSubscription(null,proof),false));
for(const target of ['//evil.invalid','/\\evil.invalid'])check(()=>assert.equal(push.shapePushPayload({destinationUrl:target}).destinationUrl,'/'));
const request=(body,headers={})=>new Request('https://www.leedswire.com/api/test',{method:'POST',body,headers});
await rejects(()=>security.readBoundedJson(request('{bad',{'content-type':'application/json'})),/Invalid JSON/);
await rejects(()=>security.readBoundedJson(request('{}',{'content-type':'text/plain'})),/JSON is required/);
await rejects(()=>security.readBoundedJson(request('x'.repeat(8193),{'content-type':'application/json'})),/too large/);
await rejects(()=>security.readBoundedBody(request('{}',{'content-length':'999999'}),10),/too large/);
check(()=>assert.throws(()=>security.requireSameOrigin(request('{}',{origin:'https://evil.invalid'})),/Cross-site/));
check(()=>assert.throws(()=>security.requireSameOrigin(request('{}',{'sec-fetch-site':'cross-site'})),/Cross-site/));
check(()=>security.requireSameOrigin(request('{}',{origin:'https://www.leedswire.com'})));
delete process.env.VERCEL; check(()=>assert.equal(security.clientAddress(new Headers({'x-forwarded-for':'1.2.3.4'})),'local-or-untrusted-proxy'));
process.env.VERCEL='1'; check(()=>assert.equal(security.clientAddress(new Headers({'x-forwarded-for':'1.2.3.4'})),'1.2.3.4'));delete process.env.VERCEL;
globalThis.fetch=async()=>Response.json(false);await rejects(()=>security.enforceRateLimit('test','test',3,60),/Too many/);
globalThis.fetch=async()=>new Response('',{status:503});await rejects(()=>security.enforceRateLimit('test','test',3,60),/unavailable/);
// PostgREST returns an empty 204 for void session RPCs, not JSON null.
globalThis.fetch=async()=>new Response(null,{status:204});
for(const name of ['issue_admin_session','revoke_admin_session']) {
  assert.equal(await security.securityRpc(name,{}),undefined);checks++;
}
// No-content must never be mistaken for permission to log in or skip throttling.
await rejects(()=>security.enforceRateLimit('test','test',3,60),/Too many/);
assert.equal(await readAdminSessionValue(createAdminSessionCookieValue()),null);checks++;
globalThis.fetch=async()=>Response.json(true);
await security.enforceRateLimit('test','test',3,60);checks++;
globalThis.fetch=async()=>new Response('not-json',{status:200});
await rejects(()=>security.securityRpc('read_admin_session',{}),SyntaxError);
globalThis.fetch=async()=>new Response(null,{status:401});
await rejects(()=>security.securityRpc('issue_admin_session',{}),/unavailable/);
const visitor=ratingVisitor(new Request('https://www.leedswire.com/api/article-ratings'));
check(()=>assert.equal(ratingVisitor(new Request('https://www.leedswire.com/api/article-ratings',{headers:{cookie:`leedswire_rating_visitor=${visitor.value}`}})).id,visitor.id));
check(()=>assert.notEqual(ratingVisitor(new Request('https://www.leedswire.com/api/article-ratings',{headers:{cookie:`leedswire_rating_visitor=${visitor.value.slice(0,-1)}z`}})).id,visitor.id));
check(()=>assert.equal(new TextDecoder().decode(extractBoundedHtml5Zip(zipSync({'index.html':strToU8('<h1>Ad</h1>'),'style.css':strToU8('body{color:red}')}))['index.html']),'<h1>Ad</h1>'));
check(()=>assert.throws(()=>extractBoundedHtml5Zip(zipSync({'../escape.html':strToU8('bad')})),/Unsafe/));
check(()=>assert.throws(()=>extractBoundedHtml5Zip(zipSync(Object.fromEntries(Array.from({length:201},(_,i)=>[`${i}.txt`,strToU8('x')])))),/limits/));
check(()=>assert.throws(()=>extractBoundedHtml5Zip(zipSync({'bomb.bin':new Uint8Array(11*1024*1024)},{level:1})),/limits/));
check(()=>assert.throws(()=>extractBoundedHtml5Zip(zipSync({'a.bin':new Uint8Array(9*1024*1024),'b.bin':new Uint8Array(9*1024*1024),'c.bin':new Uint8Array(9*1024*1024)},{level:1})),/limits/));
const forged=zipSync({'index.html':strToU8('small')});for(let i=0;i<forged.length-24;i++){if(forged[i]===0x50&&forged[i+1]===0x4b&&forged[i+2]===1&&forged[i+3]===2){new DataView(forged.buffer).setUint32(i+24,0xffffffff,true);break;}}
check(()=>assert.throws(()=>extractBoundedHtml5Zip(forged),/limits/));
const uid='00000000-0000-4000-8000-000000000001',sid='00000000-0000-4000-8000-000000000002';
const jwt=aal=>`test.${Buffer.from(JSON.stringify({sub:uid,session_id:sid,aal,exp:Math.floor(Date.now()/1000)+3600})).toString('base64url')}.fixture`;
let allowed=true,verified=true,aal='aal1',factor=true;
const calls=[];
globalThis.fetch=async(url,init)=>{
 calls.push(new URL(url).pathname);
 if(url.includes('/token?'))return Response.json({access_token:jwt('aal1')});
 if(url.endsWith('/user'))return verified?Response.json({id:uid,email_confirmed_at:'2026-01-01',factors:factor?[{id:'factor',factor_type:'totp',status:'verified'}]:[],user_metadata:{admin:true}}):new Response('',{status:401});
 if(url.includes('/leedswire_admins?'))return Response.json(allowed?[{require_mfa:true}]:[]);
 if(url.endsWith('/challenge'))return Response.json({id:'challenge'});
 if(url.endsWith('/verify')){assert.equal(JSON.parse(init.body).code,'123456');return Response.json({access_token:jwt(aal)});}
 throw new Error('Unexpected mock request');
};
await rejects(()=>authenticateSupabaseAdmin('owner@example.invalid','password',''),/rejected/);
await rejects(()=>authenticateSupabaseAdmin('owner@example.invalid','password','123456'),/rejected/);
aal='aal2';check(()=>assert.ok(calls.includes('/auth/v1/user')));
assert.deepEqual(await authenticateSupabaseAdmin('owner@example.invalid','password','123456'),{userId:uid,authSessionId:sid,assurance:'aal2'});checks++;
allowed=false;await rejects(()=>authenticateSupabaseAdmin('owner@example.invalid','password','123456'),/rejected/);
allowed=true;verified=false;await rejects(()=>authenticateSupabaseAdmin('owner@example.invalid','password','123456'),/rejected/);
verified=true;factor=false;await rejects(()=>authenticateSupabaseAdmin('owner@example.invalid','password','123456'),/rejected/);
assert.equal(await readAdminSessionValue('v1.old-static-cookie'),null);checks++;
globalThis.fetch=async()=>Response.json(null);assert.equal(await readAdminSessionValue(createAdminSessionCookieValue()),null);checks++;
// Existing unsafe stored records must be blocked before VAPID setup or transport.
const serviceSource=ts.transpileModule(fs.readFileSync('src/lib/pushService.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
const serviceExports={};
const deps={'server-only':{},'web-push':{default:{sendNotification:()=>{throw new Error('Unexpected outbound transport');}}},'@/lib/pushValidation':push,'@/lib/pushConfig':{getPushConfig:()=>{throw new Error('Unsafe destination reached configuration');}},'@/lib/pushStore':{}};
vm.runInNewContext(serviceSource,{exports:serviceExports,require:name=>{assert.ok(Object.hasOwn(deps,name));return deps[name];}});
const blocked=await serviceExports.sendPushToSubscription({endpoint:'https://169.254.169.254/private'},{});
check(()=>assert.equal(blocked.sent,false));check(()=>assert.equal(blocked.failureCategory,'payload'));
globalThis.fetch=originalFetch;
console.log(`Security boundary tests: ${checks} checks passed (no external network)`);
