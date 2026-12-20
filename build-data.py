"""Reproducible directory from Debian iso-codes, with tzdb reference coordinates."""
import json, collections, pathlib, re
base=pathlib.Path('/usr/share/iso-codes/json')
countries=json.loads((base/'iso_3166-1.json').read_text())['3166-1']
sub=json.loads((base/'iso_3166-2.json').read_text())['3166-2']
def coordinate(s):
    m=re.fullmatch(r'([+-])(\d{2})(\d{2})(\d{2})?([+-])(\d{3})(\d{2})(\d{2})?',s)
    if not m: return None
    a,b,c,d,e,f,g,h=m.groups()
    return [round((1 if a=='+' else -1)*(int(b)+int(c)/60+int(d or 0)/3600),3),round((1 if e=='+' else -1)*(int(f)+int(g)/60+int(h or 0)/3600),3)]
coords={}
for line in pathlib.Path('/usr/share/zoneinfo/zone.tab').read_text().splitlines():
    p=line.split('\t')
    if not line.startswith('#') and len(p)>=3:
        coords.setdefault(p[0],coordinate(p[1]))
rows=[]; groups=collections.defaultdict(list)
for c in sorted(countries,key=lambda c:c['alpha_2']):
    code=c['alpha_2']; rows.append([code,c['name'],code,'country',coords.get(code)])
for s in sub:
    code=s['code'].split('-')[0]
    groups[code].append((s['code'],s['name'],code,'region',None))
for g in groups.values():g.sort(key=lambda r:r[0])
# All 248 non-BG ISO entities, then 1,002 subdivisions distributed across countries.
international=[r for r in rows if r[0]!='BG']
bg=[r for r in rows if r[0]=='BG']+groups.pop('BG')
# Round robin gives representation to many countries; include higher-level subdivisions first.
for code,g in groups.items():
    parents={s.get('parent') for s in sub if s['code'].startswith(code+'-')}
    g.sort(key=lambda r:(0 if r[0] in parents else 1,r[0]))
while len(international)<1250:
    for code in sorted(groups):
        if groups[code] and len(international)<1250:international.append(groups[code].pop(0))
    if not any(groups.values()):break
assert len(international)==1250 and len(bg)==29 and len({r[0] for r in international+bg})==1279
pathlib.Path('destinations.json').write_text(json.dumps({'version':1,'international':international,'bulgaria':bg},ensure_ascii=False,separators=(',',':'))+'\n')
