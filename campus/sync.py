"""Read the public KhPET two-week schedule. Abort on unexpected tables."""
import json,re,datetime as dt,urllib.request as http, urllib.parse as url,sys,hashlib
from pathlib import Path
import fitz,subprocess
root='https://khpet27.ru'
dest=Path(__file__).with_name('data.json')
def load(path):
 print('Fetching',path,flush=True)
 # The origin sometimes closes large downloads. Resume using validated HTTP byte ranges.
 address=root+url.quote(path,safe='/%')
 curl=['curl','-4','-fsSL','--connect-timeout','8','--max-time','20','--max-filesize','20000000',address]
 try:return subprocess.check_output(curl+['--retry','1','--retry-all-errors'])
 except subprocess.CalledProcessError:
  import concurrent.futures
  headers=subprocess.check_output(curl+['-I','--retry','2']).decode('latin1')
  size=int(re.search(r'(?im)^content-length: *(\d+)',headers)[1])
  assert 0<size<20000000 and 'accept-ranges: bytes' in headers.lower()
  def chunk(a):
   b=min(size,a+11000)-1
   part=subprocess.check_output(curl+['--range',f'{a}-{b}','--retry','2','--retry-all-errors'])
   assert len(part)==b-a+1
   return part
  with concurrent.futures.ThreadPoolExecutor(3) as pool:
   return b''.join(pool.map(chunk,range(0,size,11000)))
def extract(pdf):
 tables={}
 d=fitz.open(stream=pdf,filetype='pdf')
 dates=re.findall(r'\d\d\.\d\d\.20\d\d',d[0].get_text())
 assert len(dates)>=2 and len(d)>=5
 for p in d:
  assert abs(p.rect.width-1190)<2
  words=p.get_text('words',sort=True)
  rows=sorted((y,int(t)) for x,y,a,b,t,*_ in words if 79<x<91 and t.isdigit())
  # Some neighbouring PDF cells share a text span. Split by glyph origin.
  spans=[]
  edges=[base+75.6*i for base in (144.7,673) for i in range(6)]
  for block in p.get_text('rawdict')['blocks']:
   for line in block.get('lines',[]):
    for part in line['spans']:
     current=[]
     for char in part['chars']:
      x,y=char['bbox'][:2]
      if current and any(current[0]['bbox'][0]<a-1 and a-.8<=x<a+.8 for a in edges):
       spans.append((*current[0]['bbox'][:2],''.join(c['c'] for c in current).strip()))
       current=[]
      if current or char['c'].strip():current.append(char)
     if current:spans.append((*current[0]['bbox'][:2],''.join(c['c'] for c in current).strip()))
  for k,(y,n) in enumerate(rows):
   if n==1:
    name=''.join(t for x,v,a,b,t,*_ in words if x<78 and y-2<v<y+12)
    assert re.fullmatch(r'[А-ЯЁA-Z]+-\d\d[а-яa-z]?',name) and name not in tables,name
    tables[name]=[[] for _ in range(12)]
   last=rows[k+1][0] if k+1<len(rows) else y+19
   band=[(x,v,t) for x,v,t in spans if y-1.6<v<last-1.6]
   for i in range(12):
    left=(143.3 if i<6 else 671.6)+75.6*(i%6)
    cells=sorted((x,t) for x,v,t in band if left<=x<left+75.6 and v<y+5.9)
    if not cells:continue
    title=' '.join(t for x,t in cells if x-left<54)
    room=' / '.join(t for x,t in cells if x-left>=54)
    if not title:continue
    if not room and re.match(r'^Иностр?\d',title):
     room=' / '.join(re.findall(r'\d+',title));title='Иностранный язык'
    teachers=[t.split()[0] for x,v,t in band if left<=x<left+75.6 and v>=y+5.9]
    if ' / ' in room:
     teachers=[t for x,v,a,b,t,*_ in words if y+5.9<=v<last-1.6 and (0<=x-left<3 or 37<x-left<41)]
    tables[name][i].append([n,title,room,' / '.join(teachers),p.number+1])
 assert len(tables)>=60 and sum(len(day) for days in tables.values() for day in days)>1500
 return tables,dates[:2]
def announcements(feed):
 found=[]
 for row in feed['items']:
  key=row.get('id','')
  if row.get('status')!='published' or not re.fullmatch('[a-f0-9-]{36}',key):continue
  title=' '.join(row['title'].split())
  body=' '.join(re.sub('<[^>]+>',' ',str(row.get(k) or '')) for k in ['title','description','content'])
  if re.search(r'\b(?:замен[аы]?|отмен\w*|перенос\w*|измен\w*|корректиров\w*)\b.{0,45}\b(?:заняти\w*|расписани\w*|пар[уыа]?|урок\w*|звонк\w*)\b|\bрасписание замен\b|\bзанятия (?:отмен\w*|перенес\w*)', ' '.join(body.split()),re.I):
   found.append(dict(date=row['date'][:10],title=title[:160],url=root+'/news/'+key))
 return found
def daily(feed,groups,term,bells):
 import html
 first,last=[dt.datetime.strptime(d,'%d.%m.%Y').date() for d in term]
 output={}
 for entry in feed['items']:
  key=entry.get('id','')
  title=re.fullmatch(r'Замены занятий на (\d{2}\.\d{2}\.\d{4})',entry.get('title','').strip())
  if not title or entry.get('status')!='published' or not re.fullmatch('[a-f0-9-]{36}',key):continue
  try:date=dt.datetime.strptime(title[1],'%d.%m.%Y').date()
  except ValueError:continue
  if not first<=date<=last:continue
  text=re.sub(r'(?i)</p>|<br\s*/?>|</div>','\n',entry.get('content') or '')
  lines=html.unescape(re.sub('<[^>]+>','',text)).splitlines()
  staged={}
  for line in lines:
   if not line.strip():continue
   fields=[' '.join(x.split()) for x in line.split('|')]
   if len(fields) not in (3,6) or any(not x or len(x)>100 for x in fields):break
   group,slot,kind=fields[:3]
   if group not in groups or not re.fullmatch(r'[1-9] пара',slot):break
   n=int(slot[0])
   moved=re.fullmatch(r'Перенос на ([1-9]) пару',kind)
   if (kind=='Отмена' and len(fields)!=3) or (kind!='Отмена' and (len(fields)!=6 or (not moved and kind!='Замена'))):break
   to=int(moved[1]) if moved else n
   if max(n,to)>len(bells) or (moved and n==to):break
   items=staged.setdefault(group,[])
   if any({n,to}.intersection([x['n'],x['to']]) for x in items):break
   items.append(dict(n=n,to=to,kind=kind,details=fields[3:]))
  else:
   if staged:
    # The official feed is newest first. Only one complete sheet per group/day.
    for group,items in staged.items():
     output.setdefault(date.isoformat(),{}).setdefault(group,dict(url=root+'/news/'+key,items=items))
 return output

def main():
 local='--local' in sys.argv
 if local:js=Path('students.js').read_text('utf8')
 else:
  page=load('/students').decode()
  mainjs=re.search(r'src="(/assets/index-[\w-]+\.js)"',page)[1]
  assets=load(mainjs).decode()
  js=load('/assets/'+re.search(r'\bStudents-[\w-]+\.js',assets)[0]).decode()
 docs=re.findall(r'href:"(/documents/[^"]+\.pdf)"',js)
 path=next(p for p in docs if 'основное расписание' in p.lower())
 pdf=Path('0.pdf').read_bytes() if local else load(path)
 groups,term=extract(pdf)
 bells=re.findall(r'label:"\d пара",start:"([\d:]+)",end:"([\d:]+)"',js)
 assert len(bells)>=6
 old=json.loads(dest.read_text('utf8')) if dest.exists() else {}
 changes={}
 for g,days in groups.items():
  if g in old.get('groups',{}) and term==old.get('term'):
   changed=[i for i,day in enumerate(days) if [a[:4] for a in day]!=[a[:4] for a in old['groups'][g][i]]]
   if changed:changes[g]=changed
 stamp=dt.datetime.now(dt.timezone.utc).isoformat(timespec='minutes')
 data=dict(groups=groups,term=term,bells=bells,pdf=root+path,checked=stamp,hash=hashlib.sha256(pdf).hexdigest(),notices=[root+p for p in docs if re.search('замен|изменени',p,re.I)])
 try:
  payload=Path('news.json').read_bytes() if local else subprocess.check_output(['curl','-fsSL','--max-time','30','--max-filesize','3000000',root+'/api/news?limit=30'])
  feed=json.loads(payload)
  data.update(news=announcements(feed),daily=daily(feed,groups,term,bells),newsChecked=stamp)
 except (OSError,ValueError,TypeError,KeyError,subprocess.CalledProcessError):
  data.update(daily=old.get('daily',{}) if term==old.get('term') else {},news=old.get('news',[]),newsChecked=old.get('newsChecked'))
 if changes and old.get('hash')!=data['hash']:data.update(changes=changes,changedAt=stamp)
 elif term==old.get('term'):data.update(changes=old.get('changes',{}),changedAt=old.get('changedAt'))
 dest.write_text(json.dumps(data,ensure_ascii=False,separators=(',',':')),'utf8')
 print(len(groups),term,sum(len(day) for days in groups.values() for day in days))
if __name__=='__main__':main()
