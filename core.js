export const PAGE_SIZE=12;
export const normalize=s=>String(s??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();
export const byCode=records=>new Map(records.map(row=>[row[0],row]));
export function filtered(records,{query='',country='',kind='',favoritesOnly=false,favorites=[],countryName=c=>c}={}){
 const q=normalize(query), set=new Set(favorites);
 return records.filter(r=> (!country||r[2]===country)&&(!kind||r[3]===kind)&&(!favoritesOnly||set.has(r[0]))&&(!q||normalize([r[0],r[1],countryName(r[2])].join(' ')).includes(q)));
}
export function validDates(from,to){return /^\d{4}-\d{2}-\d{2}$/.test(from)&&/^\d{4}-\d{2}-\d{2}$/.test(to)&&from<to&&[from,to].every(v=>{const d=new Date(v+'T00:00:00Z');return !isNaN(d)&&d.toISOString().slice(0,10)===v})}
export function validDraft(d,lookup){return typeof d.alias==='string'&&d.alias.trim().length>0&&d.alias.length<=60&&lookup.get(d.country)?.[3]==='country'&&lookup.get(d.wanted)?.[3]==='country'&&(!d.region||(lookup.get(d.region)?.[2]===d.country&&lookup.get(d.region)?.[3]==='region'))&&Number.isInteger(d.guests)&&d.guests>=1&&d.guests<=12&&validDates(d.from,d.to)&&typeof d.notes==='string'&&d.notes.length<=500&&d.consent===true}
export function matches(d,samples){return d?samples.filter(s=>s.country===d.wanted&&s.capacity>=d.guests&&s.wants===d.country):[]}
export function project(lat,lon,w=1000,h=480){return [(lon+180)/360*w,(90-lat)/180*h]}
