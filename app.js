import {languages,translations} from './i18n.js?v=1.0.0-r4';
import {PAGE_SIZE,byCode,filtered,validDates,validDraft,matches,project,bgRegionName} from './core.js?v=1.0.0-r4';
const $=id=>document.getElementById(id);
const readStore=(key,fallback)=>{try{return JSON.parse(localStorage.getItem('ivyord.homeswap.v1.'+key))??fallback}catch{return fallback}};
const saveStore=(key,value)=>{try{localStorage.setItem('ivyord.homeswap.v1.'+key,JSON.stringify(value));return true}catch{return false}};
let lang=new URLSearchParams(location.search).get('lang')||readStore('lang',navigator.language?.split('-')[0]||'en');if(!languages[lang])lang='en';
let state=readStore('data',{favorite:[],draft:null,messages:[],rating:null});
if(!state||!Array.isArray(state.favorite)||!Array.isArray(state.messages))state={favorite:[],draft:null,messages:[],rating:null};
let page=0, selectedSample=null, mapPoints=[];
const t=k=>translations[lang][k]??translations.en[k]??k;
const data=await fetch('./destinations.json').then(r=>{if(!r.ok)throw Error('Directory unavailable');return r.json()}).catch(()=>null);
if(!data){document.body.textContent='HomeSwap: destination data unavailable. Reload after connecting to the internet.';throw Error('Missing destination catalog')}
const records=[...data.bulgaria,...data.international],lookup=byCode(records);
const countries=records.filter(r=>r[3]==='country');
const samples=[
 {id:'bg-varna',city:'Varna',country:'BG',capacity:4,wants:'DE',icon:'🏡'},
 {id:'bg-sofia',city:'Sofia',country:'BG',capacity:3,wants:'FR',icon:'🏙️'},
 {id:'fr-paris',city:'Paris',country:'FR',capacity:3,wants:'BG',icon:'🏠'},
 {id:'de-berlin',city:'Berlin',country:'DE',capacity:4,wants:'BG',icon:'🏘️'},
 {id:'es-barcelona',city:'Barcelona',country:'ES',capacity:4,wants:'BG',icon:'🏡'},
 {id:'it-rome',city:'Roma',country:'IT',capacity:2,wants:'BG',icon:'🏛️'},
 {id:'gr-athens',city:'Athens',country:'GR',capacity:5,wants:'BG',icon:'🏠'},
 {id:'jp-tokyo',city:'Tokyo',country:'JP',capacity:2,wants:'BG',icon:'🏙️'},
 {id:'us-new-york',city:'New York',country:'US',capacity:4,wants:'BG',icon:'🏙️'},
 {id:'au-sydney',city:'Sydney',country:'AU',capacity:4,wants:'BG',icon:'🏡'},
 {id:'br-rio',city:'Rio de Janeiro',country:'BR',capacity:3,wants:'BG',icon:'🏘️'},
 {id:'za-cape-town',city:'Cape Town',country:'ZA',capacity:3,wants:'BG',icon:'🏠'}
];
const countryName=c=>{try{return new Intl.DisplayNames([lang],{type:'region'}).of(c)||lookup.get(c)?.[1]||c}catch{return lookup.get(c)?.[1]||c}};
const name=r=>r[3]==='country'?countryName(r[0]):lang==='bg'?(bgRegionName(r[0])||r[1]):r[1];
const sampleCity=s=>lang==='bg'?({Varna:'Варна',Sofia:'София',Paris:'Париж',Berlin:'Берлин',Barcelona:'Барселона',Roma:'Рим',Athens:'Атина',Tokyo:'Токио','New York':'Ню Йорк',Sydney:'Сидни','Rio de Janeiro':'Рио де Жанейро','Cape Town':'Кейптаун'}[s.city]||s.city):s.city;
const num=n=>new Intl.NumberFormat(lang).format(n);
const flag=c=>[...c].map(x=>String.fromCodePoint(127397+x.charCodeAt(0))).join('');
const node=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n};
const button=(text,cls,fn)=>{const n=node('button',cls,text);n.type='button';n.onclick=fn;return n};
function option(value,label){const n=node('option','',label);n.value=value;return n}
function options(id,rows,empty=true){const el=$(id),old=el.value;el.replaceChildren();if(empty)el.append(option('',t('all')));rows.forEach(r=>el.append(option(r[0],name(r))));if([...el.options].some(o=>o.value===old))el.value=old}
function regionOptions(){const old=$('homeRegion').value;options('homeRegion',records.filter(r=>r[3]==='region'&&r[2]===$('homeCountry').value));if(lookup.get(old)?.[2]===$('homeCountry').value)$('homeRegion').value=old}
function persist(){return saveStore('data',state)}
function status(id,success){$(id).textContent=t(success?'savedOk':'invalid')}
function setLanguage(l){lang=languages[l]?l:'en';saveStore('lang',lang);document.documentElement.lang=lang;document.documentElement.dir=lang==='ar'?'rtl':'ltr';document.querySelectorAll('a[href^="market.html"]').forEach(a=>a.href='market.html?lang='+lang);$('world').setAttribute('aria-label',t('mapNote'));document.querySelector('nav').setAttribute('aria-label',t('explore'));$('language').value=lang;document.querySelectorAll('[data-i]').forEach(e=>e.textContent=t(e.dataset.i));document.querySelectorAll('[data-placeholder]').forEach(e=>e.placeholder=t(e.dataset.placeholder));const sorted=[...countries].sort((a,b)=>name(a).localeCompare(name(b),lang));for(const id of ['country','sampleCountry','homeCountry','wanted'])options(id,sorted,id==='country'||id==='sampleCountry');regionOptions();render();renderSamples();renderPlan();if(!($('map-panel').hidden))drawMap();if(navigator.serviceWorker?.controller)$('offline').textContent=t('offline')}
function mapLink(r){const a=node('a','',t('map'));a.href='https://www.openstreetmap.org/search?query='+encodeURIComponent(r[1]+(r[3]==='region'?', '+lookup.get(r[2])?.[1]:''));a.target='_blank';a.rel='noopener noreferrer';return a}
function card(r){const a=node('article','destination-card'),top=node('div','card-top'),fav=state.favorite.includes(r[0]);const star=button(fav?'★':'☆','star',()=>{state.favorite=state.favorite.includes(r[0])?state.favorite.filter(x=>x!==r[0]):[...state.favorite,r[0]];persist();render()});star.setAttribute('aria-pressed',String(fav));star.setAttribute('aria-label',t('saved')+': '+name(r));top.append(node('span','flag',flag(r[2])),star);a.append(top,node('h3','',name(r)),node('span','subtext',r[3]==='region'?countryName(r[2])+' · '+t('region'):t('country')));const links=node('div','card-links');links.append(mapLink(r),button(t('sampleHomes'),' ',()=>{$('sampleCountry').value=r[2];renderSamples();$('samples').scrollIntoView()}));a.append(links);return a}
function render(){const q=filtered(records,{query:$('query').value,country:$('country').value,kind:$('kind').value,favoritesOnly:$('saved-only').checked,favorites:state.favorite,countryName,displayName:name});const total=Math.max(1,Math.ceil(q.length/PAGE_SIZE));page=Math.min(page,total-1);$('results').textContent=num(q.length)+' / '+num(records.length)+' · '+t('explore');$('page').textContent=num(page+1)+' / '+num(total);$('prev').disabled=page===0;$('next').disabled=page+1>=total;const items=q.slice(page*PAGE_SIZE,(page+1)*PAGE_SIZE);$('cards').replaceChildren(...(items.length?items.map(card):[node('div','empty',t('empty'))]));}
function sampleCard(s){const a=node('article','destination-card');a.append(node('div','sample-art',s.icon),node('span','sample-tag',t('demo')),node('h3','',sampleCity(s)+' · '+countryName(s.country)),node('span','subtext',t('guests')+': '+s.capacity),node('span','subtext',t('destination')+': '+countryName(s.wants)),button(t('request'),'btn secondary',()=>openRequest(s)));return a}
function renderSamples(){const list=samples.filter(s=>(!$('sampleCountry').value||s.country===$('sampleCountry').value)&&s.capacity>=Math.max(1,Number($('sampleGuests').value)||1));$('sampleCards').replaceChildren(...(list.length?list.map(sampleCard):[node('div','empty',t('empty'))]))}
function openRequest(s){selectedSample=s;$('requestForm').reset();$('requestTarget').textContent=sampleCity(s)+' · '+countryName(s.country);$('requestStatus').textContent='';if(state.draft){$('requestForm').elements.from.value=state.draft.from;$('requestForm').elements.to.value=state.draft.to}$('requestDialog').showModal()}
function renderPlan(){const a=$('myDraft'),m=$('match');a.replaceChildren();m.replaceChildren();if(state.draft&&validDraft(state.draft,lookup)){const d=state.draft,box=node('div','entry');box.append(node('strong','',d.alias+' · '+countryName(d.country)),node('p','',d.from+' → '+d.to+' · '+t('guests')+': '+d.guests),node('p','',t('destination')+': '+countryName(d.wanted)),node('p','',d.notes));a.append(box);const found=matches(d,samples);m.append(node('h3','',t('sampleHomes')),node('p','',t('sampleNote')));if(found.length)found.forEach(s=>m.append(sampleCard(s)));else m.append(node('p','',t('empty')))}else a.append(node('p','',t('empty')));
const messages=state.messages.filter(x=>samples.some(s=>s.id===x.id)&&typeof x.message==='string');$('messages').replaceChildren(...(messages.length?messages.map(v=>{const s=samples.find(s=>s.id===v.id),b=node('div','entry');b.append(node('strong','',sampleCity(s)+' · '+t('demo')),node('p','',v.from+' → '+v.to),node('p','',v.message),button(t('remove'),'btn secondary',()=>{state.messages=state.messages.filter(x=>x!==v);persist();renderPlan()}));return b}):[node('p','',t('empty'))]));$('ratingStatus').textContent=state.rating?t('rating')+': '+state.rating+'/5 · '+t('demo'):''}
function fillDraft(){if(!state.draft||!validDraft(state.draft,lookup))return;const d=state.draft,form=$('homeForm');['alias','country','guests','from','to','wanted','notes'].forEach(k=>form.elements[k].value=d[k]);regionOptions();form.elements.region.value=d.region;form.elements.consent.checked=d.consent}
function drawMap(){const c=$('world'),ctx=c.getContext('2d');const w=c.width,h=c.height;ctx.fillStyle='#dce7e1';ctx.fillRect(0,0,w,h);ctx.strokeStyle='#afc2b6';ctx.lineWidth=1;for(let lon=-150;lon<=150;lon+=30){const[x]=project(0,lon,w,h);ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke()}for(let lat=-60;lat<=60;lat+=30){const[,y]=project(lat,0,w,h);ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()}mapPoints=[];countries.filter(r=>r[4]).forEach(r=>{const[x,y]=project(...r[4],w,h);const active=r[0]===$('country').value;ctx.beginPath();ctx.arc(x,y,active?8:3.5,0,Math.PI*2);ctx.fillStyle=active?'#ba6e24':r[0]==='BG'?'#9e752a':'#265f4c';ctx.fill();mapPoints.push({x,y,r})});const current=mapPoints.find(p=>p.r[0]===$('country').value);if(current){ctx.fillStyle='#15372c';ctx.font='bold 16px system-ui';ctx.textAlign=current.x>w*.75?'right':'left';ctx.fillText(countryName(current.r[0]),current.x+(current.x>w*.75?-10:10),Math.max(16,current.y-10))}}
$('world').addEventListener('click',e=>{const rect=$('world').getBoundingClientRect(),x=(e.clientX-rect.left)*$('world').width/rect.width,y=(e.clientY-rect.top)*$('world').height/rect.height;let nearest=mapPoints.map(p=>[Math.hypot(p.x-x,p.y-y),p]).sort((a,b)=>a[0]-b[0])[0];if(nearest&&nearest[0]<22){$('country').value=nearest[1].r[0];page=0;render();drawMap()}});
$('map-view').onclick=()=>{$('map-panel').hidden=false;$('map-view').setAttribute('aria-pressed','true');$('list-view').setAttribute('aria-pressed','false');drawMap()};$('list-view').onclick=()=>{$('map-panel').hidden=true;$('map-view').setAttribute('aria-pressed','false');$('list-view').setAttribute('aria-pressed','true')};
for(const id of ['query','country','kind','saved-only'])$(id).addEventListener(id==='query'?'input':'change',()=>{page=0;render();if(!$('map-panel').hidden)drawMap()});
$('prev').onclick=()=>{page=Math.max(0,page-1);render()};$('next').onclick=()=>{page++;render()};$('reset').onclick=()=>{$('query').value='';$('country').value='';$('kind').value='';$('saved-only').checked=false;page=0;render();if(!$('map-panel').hidden)drawMap()};
for(const id of ['sampleCountry','sampleGuests'])$(id).addEventListener('input',renderSamples);
$('homeCountry').onchange=regionOptions;
$('homeForm').onsubmit=e=>{e.preventDefault();const f=new FormData(e.target),d=Object.fromEntries(f);d.alias=d.alias.trim();d.notes=d.notes.trim();d.guests=Number(d.guests);d.consent=f.has('consent');if(!validDraft(d,lookup)){status('formStatus',false);return}state.draft=d;status('formStatus',persist());renderPlan()};
$('requestForm').onsubmit=e=>{e.preventDefault();const d=Object.fromEntries(new FormData(e.target));d.message=d.message.trim();if(!selectedSample||!validDates(d.from,d.to)||!d.message||d.message.length>500){status('requestStatus',false);return}state.messages.push({...d,id:selectedSample.id});if(!persist()){status('requestStatus',false);return}$('requestDialog').close();renderPlan();$('my-home').scrollIntoView()};
$('cancel').onclick=()=>$('requestDialog').close();
$('ratingForm').onsubmit=e=>{e.preventDefault();state.rating=Number(new FormData(e.target).get('rating'));persist();renderPlan()};
$('export').onclick=()=>{const blob=new Blob([JSON.stringify({version:1,demo:true,...state},null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=node('a');a.href=url;a.download='ivyord-homeswap-local.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)};
$('clear').onclick=()=>{if(!confirm(t('clear')+'?'))return;state={favorite:[],draft:null,messages:[],rating:null};persist();$('homeForm').reset();regionOptions();$('formStatus').textContent='';render();renderPlan()};
Object.entries(languages).forEach(([code,label])=>$('language').append(option(code,label)));
$('language').onchange=()=>{const l=$('language').value,u=new URL(location.href);u.searchParams.set('lang',l);history.replaceState(history.state,'',u.href);setLanguage(l)};
let dark=readStore('dark',matchMedia('(prefers-color-scheme: dark)').matches);document.body.classList.toggle('dark',dark);$('theme').onclick=()=>{dark=!dark;document.body.classList.toggle('dark',dark);saveStore('dark',dark)};
setLanguage(lang);if(!state.draft){$('homeCountry').value='BG';$('wanted').value='DE';regionOptions()}fillDraft();
if('serviceWorker'in navigator&&location.protocol!=='file:'){navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>$('offline').textContent=t('offline')).catch(()=>{});}
