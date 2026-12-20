import test from 'node:test';
import assert from 'node:assert/strict';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
import {homeswapApi,purgeExpiredSelfies} from './market-api.js';
const db=new DatabaseSync(':memory:');db.exec('PRAGMA foreign_keys=ON;'+readFileSync('schema.sql','utf8'));
class D1 {prepare(sql){let args=[];const s=db.prepare(sql);return {bind(...v){args=v;return this},first(){return Promise.resolve(s.get(...args)||null)},all(){return Promise.resolve({results:s.all(...args)})},run(){return Promise.resolve({meta:s.run(...args)})}}}async batch(list){db.exec('BEGIN');try{const results=[];for(const s of list)results.push(await s.run());db.exec('COMMIT');return results}catch(e){db.exec('ROLLBACK');throw e}}}
const env={HOMESWAP_DB:new D1()};
const call=async(path,method='GET',b,session='',origin='https://ivyord.com')=>{let headers={'Origin':origin,'CF-Connecting-IP':'test-ip','Content-Type':'application/json'};if(session)headers.Cookie=session;const r=await homeswapApi(new Request('https://ivyord.com/homeswap/api'+path,{method,headers,body:b===undefined?undefined:JSON.stringify(b)}),env);return{status:r.status,data:await r.json(),cookie:r.headers.get('Set-Cookie')?.split(';')[0],headers:r.headers}};
const sample={title:'Garden Apartment',country:'BG',city:'Varna',kind:'apartment',guests:3,bedrooms:2,from:'2028-01-01',to:'2029-01-01',description:'Comfortable apartment by the park.',wants:'DE',permission:true,photos:[]};
test('real two-user lifecycle and authorization',async()=>{
 const health=await call('/health');assert.equal(health.status,200);
 const a=await call('/register','POST',{handle:'alice_test',name:'Alice Test',adult:true,accept:true});assert.equal(a.status,201);assert.match(a.data.accessKey,/^[a-f0-9]{64}$/);assert.match(a.headers.get('Set-Cookie'),/HttpOnly; SameSite=Strict/);
 const b=await call('/register','POST',{handle:'bob_test',name:'Bob Test',adult:true,accept:true});assert.equal(b.status,201);
 const c=await call('/register','POST',{handle:'carol_test',name:'Carol Test',adult:true,accept:true});assert.equal(c.status,201);
 assert.equal((await call('/me','GET',undefined,a.cookie)).data.user.handle,'alice_test');
 assert.equal((await call('/listings','POST',sample)).status,401);
 assert.equal((await call('/listings','POST',sample,a.cookie,'https://evil.example')).status,403);
 assert.equal((await call('/listings','POST',{...sample,description:'Call +359 123456789'},a.cookie)).status,400);
 let l=await call('/listings','POST',sample,a.cookie);assert.equal(l.status,201,JSON.stringify(l));const lid=l.data.id;
 let publicPage=await call('/listings?country=BG&guests=2');assert.equal(publicPage.data.listings.length,1);assert.equal(publicPage.data.listings[0].host,'Alice Test');assert.ok(!JSON.stringify(publicPage.data).includes('key_hash'));
 assert.equal((await call('/listings/'+lid,'PATCH',{action:'pause'},b.cookie)).status,404);
 let request=await call('/threads','POST',{listing:lid,from:'2028-02-01',to:'2028-02-06',message:'Would you like an exchange?'},b.cookie);assert.equal(request.status,201,JSON.stringify(request));const tid=request.data.id;
 assert.equal((await call('/threads/'+tid,'GET',undefined,c.cookie)).status,404);
 assert.equal((await call('/threads/'+tid,'POST',{action:'accept'},b.cookie)).status,403);
 assert.equal((await call('/threads/'+tid,'POST',{action:'accept'},a.cookie)).status,200);
 assert.equal((await call('/threads/'+tid,'POST',{message:'Thank you for confirming'},a.cookie)).status,201);
 let thread=await call('/threads/'+tid,'GET',undefined,b.cookie);assert.equal(thread.data.thread.state,'accepted');assert.equal(thread.data.messages.length,2);
 assert.equal((await call('/reports','POST',{listing:lid,reason:'Test moderation report'},b.cookie)).status,200);
 assert.equal((await call('/listings/'+lid,'PATCH',{action:'pause'},a.cookie)).status,200);
 assert.equal((await call('/listings?country=BG')).data.listings.length,0);
 assert.equal((await call('/listings/'+lid,'PATCH',{action:'activate'},a.cookie)).status,200);
 assert.equal((await call('/logout','POST',{},a.cookie)).status,200);assert.equal((await call('/me','GET',undefined,a.cookie)).data.user,null);
 const login=await call('/login','POST',{handle:'alice_test',key:a.data.accessKey});assert.equal(login.status,200);
 assert.equal((await call('/account','DELETE',{confirm:'DELETE'},login.cookie)).status,200);
 assert.equal((await call('/me','GET',undefined,login.cookie)).data.user,null);assert.equal((await call('/listings')).data.listings.length,0);assert.equal((await call('/threads')).status,401);
});
test('market interface contains complete 20-language translations',async()=>{const {validateMarket,market}=await import('./market-i18n.js');assert.equal(Object.keys(market).length,20);assert.deepEqual(validateMarket(),[])});
test('email registration, verified sign-in, generic reset, profile, agreements, incidents and safety',async()=>{
 const originalFetch=globalThis.fetch,requests=[],users=new Map(),sessionMap=new Map();let sequence=0;
 globalThis.fetch=async (url,opt)=>{
  assert.match(String(url),/^https:\/\/identitytoolkit\.googleapis\.com\/v1\/accounts:/);
  const op=String(url).split('accounts:')[1].split('?')[0],b=JSON.parse(opt.body);requests.push({op,b:{...b,password:b.password?'[redacted]':undefined}});
  const ok=x=>new Response(JSON.stringify(x),{status:200}),error=()=>new Response(JSON.stringify({error:{message:'INVALID_LOGIN_CREDENTIALS'}}),{status:400});
  const issue=user=>{const token='test-token-'+(++sequence);sessionMap.set(token,user);return{idToken:token,localId:user.localId}};
  if(op==='signUp'){if(users.has(b.email))return error();let u={email:b.email,password:b.password,emailVerified:false,localId:'mock-provider-'+(++sequence)};users.set(b.email,u);return ok(issue(u))}
  if(op==='signInWithPassword'){let u=users.get(b.email);return u?.password===b.password?ok(issue(u)):error()}
  if(op==='update'){let u=sessionMap.get(b.idToken);if(!u)return error();u.displayName=b.displayName;return ok(issue(u))}
  if(op==='lookup'){let u=sessionMap.get(b.idToken);if(!u)return error();return ok({users:[{localId:u.localId,emailVerified:u.emailVerified,displayName:u.displayName}]})}
  if(op==='sendOobCode'){return b.requestType==='VERIFY_EMAIL'?sessionMap.has(b.idToken)?ok({email:sessionMap.get(b.idToken).email}):error():users.has(b.email)?ok({email:b.email}):error()}
  if(op==='delete'){const u=sessionMap.get(b.idToken);if(!u)return error();users.delete(u.email);return ok({})}
  return error();
 };
 env.HOMESWAP_FIREBASE_KEY='mock-key';
 try{
  const aEmail='test-owner@example.test',bEmail='test-guest@example.test',pwd='Unique-Test-Password-1';
  const reg=async(email,name)=>call('/email-register','POST',{email,password:pwd,name,adult:true,accept:true});
  assert.equal((await reg(aEmail,'Owner Example')).status,202);
  assert.equal((await reg(bEmail,'Guest Example')).status,202);
  assert.equal(requests.filter(x=>x.op==='sendOobCode'&&x.b.requestType==='VERIFY_EMAIL').length,2);
  assert.equal((await call('/email-login','POST',{email:aEmail,password:pwd})).status,403);
  const reset=await call('/forgot-password','POST',{email:aEmail}),unknown=await call('/forgot-password','POST',{email:'unknown@example.test'});assert.equal(reset.status,202);assert.deepEqual(reset.data,unknown.data);
  users.get(aEmail).emailVerified=true;users.get(bEmail).emailVerified=true;
  const a=await call('/email-login','POST',{email:aEmail,password:pwd}),b=await call('/email-login','POST',{email:bEmail,password:pwd});assert.equal(a.status,200);assert.equal(b.status,200);assert.equal(a.data.user.authMode,'email');assert.match(a.headers.get('Set-Cookie'),/Max-Age=3600/);
  assert.ok(!JSON.stringify(db.prepare('SELECT * FROM hs_users').all()).includes(aEmail));assert.ok(!JSON.stringify(db.prepare('SELECT * FROM hs_users').all()).includes(pwd));
  assert.equal((await call('/register','POST',{handle:'new_legacy',name:'Legacy',adult:true,accept:true})).status,403);
  assert.equal((await call('/profile','PATCH',{name:'Updated Owner'},a.cookie)).status,200);
  assert.equal((await call('/profile','GET',undefined,a.cookie)).data.name,'Updated Owner');
  assert.equal((await call('/selfie/challenge','POST',{consent:true},a.cookie)).status,403);
  assert.equal((await call('/profile','GET',undefined,a.cookie)).data.verification,'not_requested');
  env.HOMESWAP_SELFIE_ENABLED='true';env.HOMESWAP_REVIEWER_UID=users.get(bEmail).localId;
  assert.equal((await call('/review/selfies','GET',undefined,a.cookie)).status,403);
  assert.equal((await call('/review/selfies','GET',undefined,b.cookie)).data.reviews.length,0);
  assert.equal((await call('/selfie/challenge','POST',{consent:false},a.cookie)).status,400);
  const challenge=await call('/selfie/challenge','POST',{consent:true},a.cookie);assert.equal(challenge.status,201);
  const aid=a.data.user.id;
  const jpeg=readFileSync('test-photo.jpg').toString('base64');
  assert.equal((await call('/selfie/submit','POST',{consent:true,photo:jpeg,code:'WRONG'},a.cookie)).status,409);
  assert.equal((await call('/selfie/submit','POST',{consent:true,photo:jpeg,code:challenge.data.code},a.cookie)).status,201);
  assert.equal((await call('/selfie/submit','POST',{consent:true,photo:jpeg,code:challenge.data.code},a.cookie)).status,409);
  assert.equal((await call('/review/selfies','GET',undefined,b.cookie)).data.reviews.length,1);
  assert.equal((await call('/profile','GET',undefined,a.cookie)).data.verification,'pending');
  assert.equal((await call('/profile','GET',undefined,a.cookie)).data.challenge,null);
  const fakeReview=await call('/review/selfie/'+aid,'POST',{decision:'checked',confirm:true},a.cookie);assert.equal(fakeReview.status,403);
  const response=await homeswapApi(new Request('https://ivyord.com/homeswap/api/review/selfie/'+aid,{headers:{Cookie:b.cookie}}),env);assert.equal(response.status,200);assert.equal(response.headers.get('Cache-Control'),'private, no-store');assert.deepEqual(Buffer.from(await response.arrayBuffer()),Buffer.from(jpeg,'base64'));
  assert.equal((await call('/review/selfie/'+aid,'POST',{decision:'checked',confirm:true},b.cookie)).status,200);
  assert.equal((await call('/profile','GET',undefined,a.cookie)).data.verification,'checked');
  assert.equal(db.prepare('SELECT jpeg FROM hs_selfie_reviews WHERE uid=?').get(aid).jpeg,null);
  assert.equal((await call('/selfie/withdraw','DELETE',{},a.cookie)).status,200);
  const second=await call('/selfie/challenge','POST',{consent:true},a.cookie);assert.equal(second.status,201);
  db.prepare('UPDATE hs_selfie_reviews SET expires=0 WHERE uid=?').run(aid);await purgeExpiredSelfies(env);
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM hs_selfie_reviews WHERE uid=?').get(aid).n,0);
  const ad=await call('/listings','POST',sample,a.cookie);assert.equal(ad.status,201);
  const th=await call('/threads','POST',{listing:ad.data.id,from:'2028-04-01',to:'2028-04-08',message:'Request to exchange'},b.cookie);assert.equal(th.status,201);const tid=th.data.id;
  assert.equal((await call('/threads/'+tid,'POST',{action:'accept'},a.cookie)).status,200);
  const terms={action:'propose',termsVersion:'2026-12-20-draft-v1',checkout:'11:00',timezone:'Europe/Sofia',inventory:'Inventory agreed',rules:'No smoking inside',consent:true};
  assert.equal((await call('/agreements/'+tid,'POST',terms,b.cookie)).status,403);
  assert.equal((await call('/agreements/'+tid,'POST',terms,a.cookie)).status,201);
  assert.equal((await call('/agreements/'+tid,'GET',undefined,b.cookie)).data.agreement.version,1);
  assert.equal((await call('/agreements/'+tid,'POST',{...terms,checkout:'12:00'},a.cookie)).data.version,2);
  assert.equal((await call('/agreements/'+tid,'POST',{action:'accept',termsVersion:terms.termsVersion,version:1,consent:true},b.cookie)).status,409);
  assert.equal((await call('/agreements/'+tid,'POST',{action:'accept',termsVersion:terms.termsVersion,version:2,consent:true},b.cookie)).status,200);
  assert.equal((await call('/agreements/'+tid,'POST',terms,a.cookie)).status,409);
  assert.equal((await call('/listings/'+ad.data.id,'DELETE',{},a.cookie)).status,409);
  const c=await call('/cases','POST',{thread:tid,category:'damage',description:'The sofa was damaged during the exchange.',consent:true},b.cookie);assert.equal(c.status,201);
  assert.equal((await call('/cases','GET',undefined,b.cookie)).data.cases[0].id,c.data.id);
  assert.equal((await call('/cases','GET',undefined,a.cookie)).data.cases.length,0);
  env.HOMESWAP_AI={run:async(model,params)=>{assert.equal(model,'@cf/google/gemma-4-26b-a4b-it');assert.ok(params.max_completion_tokens<=400);return {choices:[{message:{content:'Mock assistant answer'}}]}}};
  const urgent=await call('/assistant','POST',{question:'Има опасност, какво да правя?',lang:'bg',aiConsent:true});assert.equal(urgent.data.source,'guide');assert.equal(urgent.data.escalate,true);
  const german=await call('/assistant','POST',{question:'Der Gast droht mit Gewalt',lang:'de',aiConsent:true});assert.equal(german.data.source,'guide');assert.equal(german.data.topic,'urgent');
  const guide=await call('/assistant','POST',{question:'Как да се регистрирам?',lang:'bg',aiConsent:false});assert.equal(guide.data.source,'guide');
  const ai=await call('/assistant','POST',{question:'How do I register?',lang:'en',aiConsent:true});assert.equal(ai.data.source,'ai');assert.equal(ai.data.answer,'Mock assistant answer');
  assert.equal((await call('/assistant','POST',{question:'My email is test@example.test',lang:'en',aiConsent:true})).status,400);
 }finally{globalThis.fetch=originalFetch;delete env.HOMESWAP_FIREBASE_KEY;delete env.HOMESWAP_AI;delete env.HOMESWAP_SELFIE_ENABLED;delete env.HOMESWAP_REVIEWER_UID}
});
test('trust translation keys and eight community clauses',async()=>{const {validateTrust,rules}=await import('./trust-i18n.js');assert.deepEqual(validateTrust(),[]);assert.equal(Object.keys(rules).length,20);for(const clause of Object.values(rules))assert.equal(clause.length,8)});
