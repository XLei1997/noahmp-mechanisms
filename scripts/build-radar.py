"""Build a minimal OpenAlex discovery index. Run with Python 3.9+ and requests.
Only title, year, first author, DOI and screening flags are retained.
No abstracts are stored. Resume interrupted runs with the same temporary directory.
"""
import json, re, time, sys, html, datetime
from pathlib import Path
import requests

seeds = ['W2160741281','W2135902443']
filters = ['cites:'+'|'.join(seeds), 'title_and_abstract.search:"Noah-MP" OR "NoahMP"']
cache = Path(sys.argv[1])
cache.mkdir(exist_ok=True, parents=True)
session = requests.Session()
pattern = re.compile(r'(?<![a-z])noah[\s\-\u2010-\u2015_]*mp(?![a-z])',re.I)
def simplify(r):
    # Local check avoids relying on search-engine tokenization for model identity.
    title = re.sub(r'\s+', ' ',html.unescape(re.sub('<[^>]+>', '', r['title'] or ''))).strip()
    doi = (r['doi'] or '').lower().removeprefix('https://doi.org/')
    if not title or not re.fullmatch(r'10\.\d{4,9}/[^\s]+',doi) or not r['publication_year']:return
    who = r['authorships'][0]['author']['display_name'] if r['authorships'] else ''
    refs = {x.split('/')[-1] for x in r['referenced_works']}
    tokens = sorted((p,w) for w,ps in (r.get('abstract_inverted_index') or {}).items() for p in ps)
    mention = bool(pattern.search(' '.join(w for p,w in tokens)))
    mask = sum(1<<i for i,w in enumerate(seeds) if w in refs)
    if pattern.search(title):mask |= 4
    if mention:mask |= 8
    if mask:return [doi,r['publication_year'],who or '',title,mask]

for n,q in enumerate(filters):
    for i in range(100):
        file = cache / f'{n}-{i:03d}.json'
        if file.exists(): page=json.loads(file.read_text(encoding='utf8'))
        else:
            params={'filter':q+',type:article,has_doi:true,is_retracted:false','per_page':100,
                'select':'id,title,doi,publication_year,authorships,abstract_inverted_index,referenced_works','page':i+1}
            for retry in range(4):
                try:
                    res=session.get('https://api.openalex.org/works',params=params,timeout=60)
                    if res.status_code in (401,403,429,400): sys.exit(str(res.status_code)+' '+res.text[:230])
                    res.raise_for_status()
                    raw=res.json()
                    break
                except (requests.RequestException, ValueError):
                    if retry==3:raise
                    time.sleep(3+retry*4)
            page={'total':raw['meta']['count'],
                  'items':[a for r in raw['results'] if (a:=simplify(r))]}
            file.write_text(json.dumps(page,ensure_ascii=False),encoding='utf8')
            print(n,i,page['total'],len(page['items']),flush=True)
        if 100*(i+1)>=page['total']:break
    else:raise RuntimeError('Incomplete page traversal')

by_doi={}
for file in sorted(cache.glob('[01]-???.json')):
    for row in json.loads(file.read_text(encoding='utf8'))['items']:
        if row[0] in by_doi:by_doi[row[0]][4]|=row[4]
        else:by_doi[row[0]]=row
rows=sorted(by_doi.values(),key=lambda r:(-r[1],r[0]))
out=Path(__file__).resolve().parent.parent/'public'/'radar'
out.mkdir(exist_ok=True)
def emit(name,data):
    (out/name).write_text(json.dumps(data,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
print('Unique works',len(rows),'Model mentions',sum(bool(r[4]&12) for r in rows))
chunks=[]
for i in range(0,len(rows),1400):
    name='works-'+str(i//1400+1)+'.json'
    chunks.append(name)
    emit(name,rows[i:i+1400])
emit('index.json',dict(checked=datetime.date.today().isoformat(),count=len(rows),parts=chunks))
