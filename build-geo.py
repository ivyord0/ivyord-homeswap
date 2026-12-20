"""Generate 320,000 actual GeoNames populated places (not sovereign countries).
Source: https://download.geonames.org/export/dump/allCountries.zip, CC BY 4.0.
No generated or fabricated place records. Priority: country representation and population.
"""
import json,sys,zipfile,heapq,re,collections,pathlib
SOURCE='https://download.geonames.org/export/dump/allCountries.zip'
N=320000
out=pathlib.Path(sys.argv[2] if len(sys.argv)>2 else '.');out.mkdir(parents=True,exist_ok=True)
heap=[];best={};n=0
with zipfile.ZipFile(sys.argv[1]) as z:
    member=next(x for x in z.namelist() if x.endswith('.txt') and not x.endswith('readme.txt'))
    for raw in z.open(member):
        try:
            r=raw.decode('utf-8').rstrip('\r\n').split('\t')
            if len(r)<19 or r[6]!='P' or r[7] in ('PPLQ','PPLH','PPLW','PPLX') or not re.fullmatch('[A-Z]{2}',r[8]):continue
            gid=int(r[0]);population=int(r[14] or 0);country=r[8]
            name=r[1].strip();ascii_name=r[2].strip() or name
            if not name or len(name)>90 or len(ascii_name)>90:continue
            # Prefer populated cities and villages; guarantee each represented country.
            score=(population,1 if r[7] in ('PPLC','PPLA','PPLA2','PPLA3','PPLA4') else 0,-gid)
            item=(score,gid,country,name,ascii_name,round(float(r[4]),4),round(float(r[5]),4))
            n+=1
            if country not in best or item>best[country]:best[country]=item
            if len(heap)<N:heapq.heappush(heap,item)
            elif item>heap[0]:heapq.heapreplace(heap,item)
        except (ValueError,UnicodeError,IndexError):continue
chosen={i[1]:i for i in best.values()}
for item in sorted(heap,reverse=True):
    if len(chosen)>=N:break
    chosen[item[1]]=item
assert len(chosen)==N,(len(chosen),n)
groups=collections.defaultdict(dict)
for _,gid,c,name,ascii_name,lat,lon in chosen.values():
    groups[c[0].lower()].setdefault(c,[]).append([gid,name,ascii_name,lat,lon])
counts={}
for letter,countries in sorted(groups.items()):
    for c,values in countries.items():
        values.sort(key=lambda x:(x[1].casefold(),x[0]));counts[c]=len(values)
    (out/f'geo-{letter}.json').write_text(json.dumps(countries,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
meta={'total':N,'countries':len(counts),'counts':counts,'source':SOURCE,'license':'CC BY 4.0','attribution':'GeoNames, https://www.geonames.org/','selection':'Populated places (feature class P); excluded historical/abandoned/neighborhood records; priority by population and country representation.'}
(out/'geo-meta.json').write_text(json.dumps(meta,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
assert sum(counts.values())==N
print(json.dumps({'total':N,'countries':len(counts),'source_candidates':n,'files':len(groups)+1}))
