import sys,zipfile,struct,json
from pathlib import Path
from collections import defaultdict
out=Path('web/campuses');out.mkdir(exist_ok=True)
states={p.stem:[] for p in Path('web/counties').glob('*.json')}
with zipfile.ZipFile(sys.argv[1]) as z:
 for b in z.open('EDGE_GEOCODE_PUBLICSCH_2425.TXT'):
  a=b.decode('utf-8',errors='replace').strip().split('|')
  if len(a)>=11 and a[0].isdigit() and a[6] in states:
   states[a[6]].append([a[0],a[2],a[5],a[9] if a[9].isdigit() else '',0])
with zipfile.ZipFile(sys.argv[2]) as z:
 f=z.open(next(n for n in z.namelist() if n.lower().endswith('.dbf')))
 h=f.read(32);n,header,width=struct.unpack('<IHH',h[4:12]);fields=[]
 for i in range((header-33)//32):
  c=f.read(32);fields.append((c[:11].split(b'\0')[0].decode(),c[16]))
 f.read(1)
 for i in range(n):
  r=f.read(width);p=1;d={}
  if not r or r[0]==42:continue
  for k,w in fields:d[k]=r[p:p+w].decode('utf8',errors='replace').strip();p+=w
  if d['STATE'] in states:states[d['STATE']].append([d['PPIN'],d['NAME'].title(),d['CITY'].title(),d['STFIP']+d['CNTY'] if d['CNTY'].isdigit() else '',1])
for k,v in states.items():(out/(k+'.json')).write_text(json.dumps(v,ensure_ascii=False,separators=(',',':')))
print('School records:',sum(map(len,states.values())),'jurisdictions:',len(states))
