/** ivyord HomeSwap pilot API: private D1 data, same-origin JSON, no payment or external identity collection. */
const HS_ROOT='/homeswap/api';
const HS_COOKIE='__Secure-ivyord_hs';
const HS_MAX_ACCOUNTS=100, HS_MAX_LISTINGS=2, HS_BODY_LIMIT=750000;
const enc=new TextEncoder();
const hash=async s=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(s))),b=>b.toString(16).padStart(2,'0')).join('');
const random=(n=32)=>Array.from(crypto.getRandomValues(new Uint8Array(n)),b=>b.toString(16).padStart(2,'0')).join('');
const now=()=>Math.floor(Date.now()/1000);
const stmt=(db,s,...args)=>db.prepare(s).bind(...args);
const one=(db,s,...args)=>stmt(db,s,...args).first();
const rows=async(db,s,...args)=>(await stmt(db,s,...args).all()).results;
const run=(db,s,...args)=>stmt(db,s,...args).run();
class HttpError extends Error{constructor(status,code){super(code);this.status=status;this.code=code}}
const fail=(status,code)=>{throw new HttpError(status,code)};
const json=(value,status=200,extra={})=>new Response(JSON.stringify(value),{status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer',...extra}});
const text=(x,max,min=1)=>{if(typeof x!=='string')fail(400,'invalid');const v=x.trim().normalize('NFC');if(v.length<min||v.length>max||/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(v))fail(400,'invalid');return v};
const handle=x=>{const s=text(x,30,3).toLowerCase();if(!/^[a-z0-9][a-z0-9_.-]{2,29}$/.test(s))fail(400,'handle');return s};
const country=x=>{const c=text(x,2,2).toUpperCase();if(!/^[A-Z]{2}$/.test(c))fail(400,'invalid');return c};
const int=(x,min,max)=>{if(!Number.isInteger(x)||x<min||x>max)fail(400,'invalid');return x};
const date=x=>{if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x))fail(400,'dates');const d=new Date(x+'T00:00:00Z');if(!Number.isFinite(d.getTime())||d.toISOString().slice(0,10)!==x)fail(400,'dates');return x};
const dates=(a,b)=>{a=date(a);b=date(b);if(a>b||b<new Date().toISOString().slice(0,10)||b>'2035-12-31')fail(400,'dates');return [a,b]};
const publicText=(x,max,min=1)=>{const s=text(x,max,min);if(/https?:\/\/|www\.|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}|(?:\+?\d[\s().-]*){8,}/i.test(s))fail(400,'private_data');return s};
const cookie=(token,age)=>`${HS_COOKIE}=${token}; Path=/homeswap/api; Max-Age=${age}; Secure; HttpOnly; SameSite=Strict`;
const sessionToken=req=>{const v=req.headers.get('Cookie')?.split(';').map(x=>x.trim()).find(x=>x.startsWith(HS_COOKIE+'='))?.split('=')[1];return v&&/^[a-f0-9]{64}$/.test(v)?v:null};
async function user(db,req,required=true){const v=sessionToken(req);const u=v?await one(db,'SELECT u.id,u.handle,u.name FROM hs_sessions s JOIN hs_users u ON u.id=s.uid WHERE s.token_hash=? AND s.expires>? AND u.disabled=0',await hash(v),now()):null;if(!u&&required)fail(401,'login_required');return u||null}
async function issue(db,uid){const token=random(),ts=now();await db.batch([stmt(db,'DELETE FROM hs_sessions WHERE uid=? AND expires<=?',uid,ts),stmt(db,'INSERT INTO hs_sessions(token_hash,uid,expires) VALUES (?,?,?)',await hash(token),uid,ts+86400*14)]);return token}
async function body(req){
 if(!(req.headers.get('Content-Type')||'').toLowerCase().startsWith('application/json'))fail(415,'json_required');
 const length=Number(req.headers.get('Content-Length')||0);if(length>HS_BODY_LIMIT)fail(413,'too_large');
 const reader=req.body?.getReader();if(!reader)fail(400,'invalid');let count=0,chunks=[];while(true){const {done,value}=await reader.read();if(done)break;count+=value.byteLength;if(count>HS_BODY_LIMIT){await reader.cancel();fail(413,'too_large')}chunks.push(value)}
 const buf=new Uint8Array(count);let i=0;for(const c of chunks){buf.set(c,i);i+=c.byteLength}let b;try{b=JSON.parse(new TextDecoder().decode(buf))}catch{fail(400,'invalid')}if(!b||typeof b!=='object'||Array.isArray(b))fail(400,'invalid');return b;
}
async function limit(db,key,max,seconds=3600){
 const t=now(),bucket=Math.floor(t/seconds),k=await hash(key+':'+bucket);
 const v=await one(db,'INSERT INTO hs_buckets(key,n,expires) VALUES (?,1,?) ON CONFLICT(key) DO UPDATE SET n=n+1 WHERE n<? RETURNING n',k,(bucket+1)*seconds,max);
 if(!v)fail(429,'rate_limit');
 // Opportunistic, bounded cleanup avoids collecting permanent IP identifiers.
 if(crypto.getRandomValues(new Uint8Array(1))[0]<8)await run(db,'DELETE FROM hs_buckets WHERE key IN (SELECT key FROM hs_buckets WHERE expires<? LIMIT 100)',t);
}
const ip=req=>req.headers.get('CF-Connecting-IP')||'unknown';
const id=s=>{if(typeof s!=='string'||! /^[a-f0-9]{32}$/.test(s))fail(400,'invalid');return s};
function jpeg(v){if(typeof v!=='string'||v.length>220000||!/^\/9j\/[A-Za-z0-9+/=]+$/.test(v))fail(400,'photo');let s;try{s=atob(v)}catch{fail(400,'photo')}if(s.length<100||s.charCodeAt(0)!==255||s.charCodeAt(1)!==216||s.charCodeAt(s.length-2)!==255||s.charCodeAt(s.length-1)!==217)fail(400,'photo'); // reject metadata-bearing APP1/APP13 and comments before scan
 let i=2;while(i+4<s.length){if(s.charCodeAt(i)!==255)fail(400,'photo');while(s.charCodeAt(i)===255)i++;const m=s.charCodeAt(i++);if(m===218)break;if(m===225||m===237||m===254)fail(400,'photo');const len=s.charCodeAt(i)*256+s.charCodeAt(i+1);if(len<2||i+len>s.length)fail(400,'photo');i+=len}return v}
const selectListing='l.id,l.title,l.country,l.city,l.kind,l.guests,l.bedrooms,l.from_date,l.to_date,l.wants,l.description,l.photo_count,l.status,l.created,l.updated,u.name AS host,u.handle AS host_handle';
async function ownerListing(db,lid,u){const l=await one(db,'SELECT * FROM hs_listings WHERE id=? AND uid=?',lid,u.id);if(!l)fail(404,'not_found');return l}
async function threadFor(db,tid,u){const t=await one(db,'SELECT * FROM hs_threads WHERE id=? AND (owner=? OR requester=?)',tid,u.id,u.id);if(!t)fail(404,'not_found');return t}
function listingInput(b){const [from,to]=dates(b.from,b.to);let photos=b.photos;if(!Array.isArray(photos)||photos.length>3)fail(400,'photo');photos=photos.map(jpeg);if(b.permission!==true)fail(400,'permission');if(!['house','apartment','other'].includes(b.kind))fail(400,'invalid');return {title:publicText(b.title,90,4),country:country(b.country),city:publicText(b.city,90,2),kind:b.kind,guests:int(b.guests,1,16),bedrooms:int(b.bedrooms,0,12),from,to,wants:b.wants?country(b.wants):'',description:publicText(b.description,1000,10),photos}}
export async function homeswapApi(req,env){
 try{
 const u=new URL(req.url),p=u.pathname.slice(HS_ROOT.length),m=req.method,db=env.HOMESWAP_DB;
 if(!db)return json({error:'not_configured'},503);
 if(u.hostname!=='ivyord.com'&&u.hostname!=='www.ivyord.com'&&u.hostname!=='localhost')return json({error:'not_found'},404);
 if(!['GET','POST','PATCH','DELETE'].includes(m))fail(405,'method');
 if(m!=='GET'&&(req.headers.get('Origin')!==u.origin||req.headers.get('Sec-Fetch-Site')==='cross-site'))fail(403,'origin');
 if(p==='/health'&&m==='GET'){await one(db,'SELECT id FROM hs_users LIMIT 1');return json({ok:true,version:'1.1.0',pilotCap:HS_MAX_ACCOUNTS})}
 if(p==='/register'&&m==='POST'){
  await limit(db,'register:'+ip(req),5,86400);const b=await body(req),h=handle(b.handle),name=publicText(b.name,50,2);if(b.adult!==true||b.accept!==true)fail(400,'permission');
  const uid=random(16),key=random(),kh=await hash(key);
  const added=await one(db,'INSERT INTO hs_users(id,handle,name,key_hash,created) SELECT ?,?,?,?,? WHERE (SELECT COUNT(*) FROM hs_users WHERE disabled=0)<? ON CONFLICT(handle) DO NOTHING RETURNING id',uid,h,name,kh,now(),HS_MAX_ACCOUNTS);
  if(!added){if(await one(db,'SELECT id FROM hs_users WHERE handle=?',h))fail(409,'handle_taken');fail(409,'pilot_full')}
  const token=await issue(db,uid);return json({user:{id:uid,handle:h,name},accessKey:key},201,{'Set-Cookie':cookie(token,1209600)})
 }
 if(p==='/login'&&m==='POST'){
  await limit(db,'login:'+ip(req),25);const b=await body(req),h=handle(b.handle);if(typeof b.key!=='string'||! /^[a-f0-9]{64}$/.test(b.key))fail(401,'credentials');
  const u=await one(db,'SELECT id,handle,name FROM hs_users WHERE handle=? AND key_hash=? AND disabled=0',h,await hash(b.key));if(!u)fail(401,'credentials');const token=await issue(db,u.id);return json({user:u},200,{'Set-Cookie':cookie(token,1209600)})
 }
 if(p==='/logout'&&m==='POST'){const token=sessionToken(req);if(token)await run(db,'DELETE FROM hs_sessions WHERE token_hash=?',await hash(token));return json({ok:true},200,{'Set-Cookie':cookie('',0)})}
 if(p==='/me'&&m==='GET')return json({user:await user(db,req,false)});
 if(p==='/listings'&&m==='GET'){
  const c=u.searchParams.get('country')||'',q=(u.searchParams.get('q')||'').trim().normalize('NFC').slice(0,80),g=Number(u.searchParams.get('guests')||1),offset=Number(u.searchParams.get('offset')||0);if(c)country(c);int(g,1,16);int(offset,0,2000);
  let where=['l.status=\'active\'','u.disabled=0','l.guests>=?','l.to_date>=?'],a=[g,new Date().toISOString().slice(0,10)];
  if(c){where.push('l.country=?');a.push(c)}
  if(q){where.push('(instr(lower(l.city),lower(?))>0 OR instr(lower(l.title),lower(?))>0)');a.push(q,q)}
  const f=u.searchParams.get('from'),t=u.searchParams.get('to');if(f||t){const [from,to]=dates(f,t);where.push('l.from_date<=?','l.to_date>=?');a.push(from,to)}
  const list=await rows(db,'SELECT '+selectListing+' FROM hs_listings l JOIN hs_users u ON l.uid=u.id WHERE '+where.join(' AND ')+' ORDER BY l.updated DESC LIMIT 25 OFFSET ?',...a,offset);
  return json({listings:list.slice(0,24),more:list.length>24});
 }
 const photoPath=p.match(/^\/photo\/([a-f0-9]{32})\/([0-2])$/);
 if(photoPath&&m==='GET'){const row=await one(db,'SELECT p.jpeg FROM hs_photos p JOIN hs_listings l ON l.id=p.listing_id JOIN hs_users u ON u.id=l.uid WHERE p.listing_id=? AND p.slot=? AND l.status=\'active\' AND u.disabled=0',photoPath[1],Number(photoPath[2]));if(!row)fail(404,'not_found');return new Response(Uint8Array.from(atob(row.jpeg),c=>c.charCodeAt(0)),{headers:{'Content-Type':'image/jpeg','X-Content-Type-Options':'nosniff','Cache-Control':'no-store','Content-Security-Policy':"default-src 'none'",'Referrer-Policy':'no-referrer'}})}
 const a=await user(db,req);
 if(m!=='GET')await limit(db,'write:'+a.id,120);
 if(p==='/my-listings'&&m==='GET')return json({listings:await rows(db,'SELECT '+selectListing+' FROM hs_listings l JOIN hs_users u ON l.uid=u.id WHERE l.uid=? ORDER BY l.updated DESC',a.id)});
 if(p==='/listings'&&m==='POST'){
  const b=listingInput(await body(req)),lid=random(16),ts=now();const inserted=await one(db,'INSERT INTO hs_listings(id,uid,title,country,city,kind,guests,bedrooms,from_date,to_date,wants,description,photo_count,status,created,updated) SELECT ?,?,?,?,?,?,?,?,?,?,?,?,?,\'draft\',?,? WHERE (SELECT COUNT(*) FROM hs_listings WHERE uid=?)<? RETURNING id',lid,a.id,b.title,b.country,b.city,b.kind,b.guests,b.bedrooms,b.from,b.to,b.wants,b.description,b.photos.length,ts,ts,a.id,HS_MAX_LISTINGS);
  if(!inserted)fail(409,'listing_limit');
  await db.batch([...b.photos.map((v,i)=>stmt(db,'INSERT INTO hs_photos(listing_id,slot,jpeg) VALUES (?,?,?)',lid,i,v)),stmt(db,"UPDATE hs_listings SET status='active' WHERE id=? AND uid=?",lid,a.id)]);return json({id:lid},201)
 }
 const lp=p.match(/^\/listings\/([a-f0-9]{32})$/);
 if(lp&&m==='PATCH'){const l=await ownerListing(db,lp[1],a),b=await body(req);if(l.status==='moderated')fail(403,'moderated');
  if(b.action==='pause'||b.action==='activate'){await run(db,'UPDATE hs_listings SET status=?,updated=? WHERE id=? AND uid=?',b.action==='pause'?'paused':'active',now(),l.id,a.id);return json({ok:true})}
  const x=listingInput(b);await db.batch([stmt(db,'UPDATE hs_listings SET title=?,country=?,city=?,kind=?,guests=?,bedrooms=?,from_date=?,to_date=?,wants=?,description=?,photo_count=?,updated=? WHERE id=? AND uid=?',x.title,x.country,x.city,x.kind,x.guests,x.bedrooms,x.from,x.to,x.wants,x.description,x.photos.length,now(),l.id,a.id),stmt(db,'DELETE FROM hs_photos WHERE listing_id=?',l.id),...x.photos.map((v,i)=>stmt(db,'INSERT INTO hs_photos(listing_id,slot,jpeg) VALUES (?,?,?)',l.id,i,v))]);return json({ok:true})
 }
 if(lp&&m==='DELETE'){await ownerListing(db,lp[1],a);await run(db,'DELETE FROM hs_listings WHERE id=? AND uid=?',lp[1],a.id);return json({ok:true})}
 if(p==='/threads'&&m==='GET'){return json({threads:await rows(db,'SELECT t.id,t.listing_id,t.requester,t.owner,t.from_date,t.to_date,t.state,t.created,l.title,CASE WHEN t.owner=? THEN r.name ELSE o.name END AS other FROM hs_threads t JOIN hs_listings l ON l.id=t.listing_id JOIN hs_users r ON r.id=t.requester JOIN hs_users o ON o.id=t.owner WHERE (t.owner=? OR t.requester=?) ORDER BY t.created DESC LIMIT 100',a.id,a.id,a.id)})}
 if(p==='/threads'&&m==='POST'){
  const b=await body(req),lid=id(b.listing),[f,t]=dates(b.from,b.to),message=publicText(b.message,800,3);const l=await one(db,"SELECT id,uid,from_date,to_date FROM hs_listings WHERE id=? AND status='active'",lid);if(!l||l.uid===a.id)fail(404,'not_found');if(f<l.from_date||t>l.to_date)fail(400,'dates');
  await limit(db,'requests:'+a.id,10,86400);const tid=random(16),ts=now();try{await db.batch([stmt(db,'INSERT INTO hs_threads(id,listing_id,requester,owner,from_date,to_date,created) VALUES (?,?,?,?,?,?,?)',tid,lid,a.id,l.uid,f,t,ts),stmt(db,'INSERT INTO hs_messages(id,tid,sender,body,created) VALUES (?,?,?,?,?)',random(16),tid,a.id,message,ts)])}catch{fail(409,'request_exists')}return json({id:tid},201)
 }
 const tp=p.match(/^\/threads\/([a-f0-9]{32})$/);
 if(tp&&m==='GET'){const t=await threadFor(db,tp[1],a);return json({thread:t,messages:await rows(db,'SELECT m.id,m.body,m.sender,m.created,u.name FROM hs_messages m JOIN hs_users u ON m.sender=u.id WHERE m.tid=? ORDER BY m.created,m.id LIMIT 200',t.id)})}
 if(tp&&m==='POST'){
  const t=await threadFor(db,tp[1],a),b=await body(req);if(t.state==='declined'||t.state==='closed')fail(409,'thread_closed');
  if(b.action){if(!['accept','decline','close'].includes(b.action))fail(400,'invalid');if((b.action==='accept'||b.action==='decline')&&(a.id!==t.owner||t.state!=='requested'))fail(403,'permission');const state={accept:'accepted',decline:'declined',close:'closed'}[b.action];await run(db,'UPDATE hs_threads SET state=? WHERE id=? AND state=?',state,t.id,t.state);return json({ok:true})}
  const msg=publicText(b.message,800,2);const count=await one(db,'SELECT COUNT(*) AS n FROM hs_messages WHERE tid=?',t.id);if(count.n>=200)fail(409,'message_limit');await run(db,'INSERT INTO hs_messages(id,tid,sender,body,created) VALUES (?,?,?,?,?)',random(16),t.id,a.id,msg,now());return json({ok:true},201)
 }
 if(p==='/reports'&&m==='POST'){const b=await body(req),lid=id(b.listing),reason=publicText(b.reason,500,5);const l=await one(db,'SELECT uid FROM hs_listings WHERE id=?',lid);if(!l||l.uid===a.id)fail(404,'not_found');await limit(db,'report:'+a.id,5,86400);await run(db,'INSERT INTO hs_reports(id,reporter,listing_id,reason,created) VALUES (?,?,?,?,?) ON CONFLICT(reporter,listing_id) DO NOTHING',random(16),a.id,lid,reason,now());return json({ok:true})}
 if(p==='/account'&&m==='DELETE'){const b=await body(req);if(b.confirm!=='DELETE')fail(400,'permission');await run(db,'DELETE FROM hs_users WHERE id=?',a.id);return json({ok:true},200,{'Set-Cookie':cookie('',0)})}
 return json({error:'not_found'},404);
 }catch(e){if(e instanceof HttpError)return json({error:e.code},e.status);console.error('HomeSwap API internal error',String(e?.message||e).slice(0,100));return json({error:'unavailable'},503)}
}
