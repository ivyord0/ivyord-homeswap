import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {languages,translations} from './i18n.js';
import {byCode,filtered,validDates,validDraft,matches,project} from './core.js';
const data=JSON.parse(readFileSync(new URL('./destinations.json',import.meta.url)));
const records=[...data.bulgaria,...data.international],lookup=byCode(records);
test('1250 international + 29 Bulgarian entries and unique ISO codes',()=>{assert.equal(data.international.length,1250);assert.equal(data.bulgaria.length,29);assert.equal(lookup.size,1279);assert.equal(records.filter(r=>r[3]==='country').length,249);assert(records.every(r=>lookup.has(r[2])));assert(data.international.every(r=>r[2]!=='BG'))});
test('all 20 languages cover every interface label',()=>{const html=readFileSync(new URL('./index.html',import.meta.url),'utf8');const labels=[...html.matchAll(/data-(?:i|placeholder)="([^"]+)"/g)].map(m=>m[1]);assert.equal(Object.keys(languages).length,20);for(const l in translations){for(const k of labels)assert(translations[l][k],l+' '+k);assert.deepEqual(Object.keys(translations[l]),Object.keys(translations.en));}});
test('country and region filters',()=>{assert.equal(filtered(records,{country:'BG'}).length,29);assert.equal(filtered(records,{country:'BG',kind:'region'}).length,28);assert.equal(filtered(records,{query:'BG-03'}).length,1);assert.deepEqual(filtered(records,{query:'Варна'}).map(r=>r[0]),['BG-03']);assert.equal(filtered(records,{query:'България',countryName:c=>c==='BG'?'България':c}).length,29)});
test('favorites only',()=>assert.deepEqual(filtered(records,{favoritesOnly:true,favorites:['BG']}).map(r=>r[0]),['BG']));
test('invalid dates rejected',()=>{assert(validDates('2027-01-01','2027-01-02'));assert(!validDates('2027-01-02','2027-01-01'));assert(!validDates('2027-02-31','2027-03-04'));assert(!validDates('2027-01-01','2027-01-01'))});
const draft={alias:'Demo',country:'BG',region:'BG-03',wanted:'DE',from:'2027-01-01',to:'2027-01-15',guests:2,notes:'',consent:true};
test('draft validation',()=>{assert(validDraft(draft,lookup));for(const change of [{alias:''},{guests:13},{consent:false},{country:'ZZ'},{region:'DE-BE'},{wanted:'ZZ'}])assert(!validDraft({...draft,...change},lookup));});
test('reciprocal capacity matching',()=>assert.deepEqual(matches(draft,[{country:'DE',wants:'BG',capacity:2},{country:'DE',wants:'FR',capacity:3},{country:'DE',wants:'BG',capacity:1}]),[{country:'DE',wants:'BG',capacity:2}]));
test('map projection',()=>assert.deepEqual(project(0,0),[500,240]));

test('service worker caches exact versioned app module URLs',()=>{const html=readFileSync(new URL('./index.html',import.meta.url),'utf8'),js=readFileSync(new URL('./app.js',import.meta.url),'utf8'),sw=readFileSync(new URL('./sw.js',import.meta.url),'utf8');const entry=html.match(/<script type="module" src="([^"]+)"/)[1];assert(sw.includes("'./"+entry+"'"));for(const m of js.matchAll(/from '(\.\/[^']+)'/g))assert(sw.includes("'"+m[1]+"'"));});
