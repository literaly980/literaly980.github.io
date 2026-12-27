const $=id=>document.getElementById(id)
const D=86400000,kh=()=>new Date(Date.now()+36000000),today=()=>Math.floor(+kh()/D),dow=d=>(d+3)%7
const fmt=(d,o)=>new Date(d*D).toLocaleDateString('ru-RU',{timeZone:'UTC',...o})
const date=d=>fmt(d,{day:'numeric',month:'short'}).replace('.','')
const stamp=d=>new Date(d).toLocaleString('ru-RU',{timeZone:'Asia/Vladivostok',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
const parse=s=>Date.parse(s.split('.').reverse().join('-'))/D
const get=k=>{try{return localStorage.getItem('campus:'+k)}catch{}}
const save=(k,v)=>{try{localStorage.setItem('campus:'+k,v)}catch{}}
const node=(tag,text,cls)=>{let el=document.createElement(tag);if(text!=null)el.textContent=text;if(cls)el.className=cls;return el}
const days=['Понедельник','Вторник','Среда','Четверг','Пятница','Суббота','Воскресенье']
let db,group,selected=today()+(dow(today())===6?1:0),start,end,example=false
const urlGroup=new URLSearchParams(location.search).get('g')
let shift=0
function week(d){return (Math.floor((d-start+dow(start))/7)+shift+20000)%2}
function rows(d){return dow(d)===6?[]:db.groups[group][week(d)*6+dow(d)]}
const tick=()=>{$('clock').textContent=kh().toISOString().slice(11,16)}
tick();setInterval(()=>{tick();if(db)render()},60000)
function apply(data){
 if(!data.groups||!data.term||!data.bells||db&&db.checked>=data.checked)return
 db=data;start=parse(db.term[0]);end=parse(db.term[1]);shift=Number(get(db.term[0]))||0
 const candidate=group||urlGroup||get('group')
 example=!Object.hasOwn(db.groups,candidate)||example
 group=Object.hasOwn(db.groups,candidate)?candidate:Object.hasOwn(db.groups,'ИСП-21с')?'ИСП-21с':Object.keys(db.groups)[0]
 $('content').hidden=false;$('pick').disabled=false;$('error').hidden=true
 save('copy',JSON.stringify(data));render()
}
const sheet=d=>db.daily?.[new Date(d*D).toISOString().slice(0,10)]?.[group]
function updateRows(base,plan){
 const live=new Map(base.map(r=>[r[0],r])),changes=new Map(),notes=[]
 for(const item of plan?.items||[]){
  const {n,to,kind,details}=item
  const old=live.get(n)
  if(n!==to&&live.has(to)){
   notes.push('Перенос '+n+' → '+to+' пересекается с другой парой. Проверь лист замен.')
   continue
  }
  if(kind==='Отмена'||n!==to){
   live.delete(n)
   notes.push(n+' пара'+(old?' · '+old[1]:'')+(n===to?' отменена':' перенесена на '+to+' пару'))
  }
  if(kind!=='Отмена'){
   live.set(to,[to,...details,old?.[4]])
   changes.set(to,n!==to?'Перенос с '+n+' пары':'Замена'+(old?' · вместо «'+old[1]+'»':''))
  }
 }
 return {lessons:[...live.values()].sort((a,b)=>a[0]-b[0]),changes,notes}
}
function sourceLink(plan){
 const a=node('a','Лист замен на сайте ХПЭТа ↗')
 a.href=plan.url;a.target='_blank';a.rel='noopener'
 return a
}

function render(){
 let idx=dow(selected),w=week(selected),baseRows=rows(selected),valid=selected>=start&&selected<=end
 const plan=valid&&sheet(selected)
 const {lessons,changes,notes}=updateRows(baseRows,plan)
 let base=selected-idx
 $('range').textContent=date(base)+' – '+date(base+6)
 $('day').textContent=days[idx]
 $('week').textContent='Неделя '+(w+1)+' ⇄'
 $('label').textContent=example?'ВЫБРАТЬ ГРУППУ':'МОЯ ГРУППА'
 $('group').textContent=group
 $('month').textContent=fmt(selected,{month:'short'}).replace('.','')
 $('num').textContent=fmt(selected,{day:'2-digit'})
 $('days').replaceChildren()
 for(let i=0;i<7;i++){
  const d=base+i,b=node('button',fmt(d,{weekday:'short'}).toUpperCase(),d===today()?'current':'')
  b.append(node('b',fmt(d,{day:'numeric'})));b.setAttribute('aria-pressed',String(i===idx))
  if(sheet(d))b.classList.add('revised')
  b.setAttribute('aria-label',days[i]+', '+date(d)+(sheet(d)?', есть замены':''));b.onclick=()=>{selected=d;render()};$('days').append(b)
 }
 const warning=[]
 if(!valid)warning.push('Вне семестра '+db.term.join(' – ')+'. Ниже только образец недели.')
 if(example)warning.push('Для примера показана группа '+group+'. Выбери свою вверху.')
 if(Date.now()-Date.parse(db.checked)>86400000)warning.push('Данные старше суток. Сверься с сайтом ХПЭТа.')
 $('alert').textContent=warning.join(' ')
 if(plan){
  const box=node('div',null,'revision')
  box.append(node('b','Изменения на '+date(selected)))
  for(const note of notes)box.append(node('div',note))
  box.append(sourceLink(plan))
  $('alert').append(box)
 }
 let now=kh().toISOString().slice(11,16)
 let prefix=(valid?(selected===today()?'Сегодня':selected===today()+1?'Завтра':date(selected)):'Образец')+'  ·  '
 let summary=lessons.length?lessons.length+' '+(['пар','пара','пары','пары','пары'][lessons.length]||'пар')+'  ·  '+db.bells[lessons[0][0]-1][0]+' – '+db.bells[lessons.at(-1)[0]-1][1]:'Нет пар в сетке'
 $('lessons').replaceChildren()
 let flagged=false
 for(const [j,[num,name,room,teacher,page]] of lessons.entries()){
  const [a,b]=db.bells[num-1],on=valid&&selected===today()&&now>=a&&now<b
  const next=valid&&selected===today()&&!flagged&&a>now
  const item=node('article',null,'lesson'+(on?' now':''))
  item.style.setProperty('--delay',j*38+'ms')
  let time=node('time',a);time.append(node('span',b))
  const text=node('div',null,'subject')
  if(changes.has(num))text.append(node('span',changes.get(num),'film revisionLabel'))
  if(on||next){
   flagged=true;text.append(node('span',on?'СЕЙЧАС':'ДАЛЬШЕ','film'))
   summary=(on?'До '+b:'С '+a)+(room?' · ауд. '+room:'')
  }
  let title=changes.has(num)?name:name.replace(/^Физическая культ.*$/,'Физическая культура').replace(/^Элементы высшей$/,'Элементы высшей математики').replace(/^Операционные сис$/,'Операционные системы')
  text.append(node('h2',title),node('p',num+' пара'+(teacher?' · '+teacher:'')))
  const place=node('strong',room||'—');place.prepend(node('span','ауд.'))
  item.append(time,text,place);$('lessons').append(item)
 }
 if(!lessons.length)$('lessons').append(node('p',idx===6?'Воскресенье. В расписании выходной.':'На этот день в основной сетке пар не указано.','empty'))
 $('summary').textContent=prefix+summary
 $('pdf').href=db.pdf+'#page='+(baseRows[0]?.[4]||1)
 $('changeText').textContent=plan?'Есть лист на '+date(selected):db.news?.length?'Есть объявления об изменении занятий':db.notices.length?'Опубликованы документы с изменениями':db.changes?.[group]?'Изменилось основное расписание':'Ежедневные замены не подтверждены'
 $('parity').textContent='Неделя '+(w+1)+(shift?' · поправка вручную.':' · расчёт от '+db.term[0]+'.')+' Сверь номер с группой.'
 $('stamp').textContent='Проверено '+stamp(db.checked)+' по Хабаровску. Сетка до '+db.term[1]+'. Названия в PDF сокращены.';network()
}
function openBox(title){
 $('modalTitle').textContent=title;$('query').hidden=true;$('list').replaceChildren();$('modal').showModal()
}
$('close').onclick=()=>$('modal').close()
$('modal').onclick=e=>{if(e.target===$('modal')&&e.clientX<$('modal').getBoundingClientRect().left)$('modal').close()}
function filter(){
 const norm=s=>s.toLowerCase().replace(/[-\s]/g,'').replaceAll('c','с')
 let opts=node('div',null,'options')
 for(const g of Object.keys(db.groups).filter(g=>norm(g).includes(norm($('query').value)))){
  let b=node('button',g,g===group?'chosen':'')
  b.onclick=()=>{group=g;example=false;save('group',g);history.replaceState(null,'','?g='+encodeURIComponent(g));$('modal').close();render()}
  opts.append(b)
 }
 $('list').replaceChildren(opts.childElementCount?opts:node('p','Такой группы нет в PDF. Попробуй ввести только цифры.'))
}
$('query').oninput=filter
$('pick').onclick=()=>{openBox('Выбери группу');$('query').hidden=false;$('query').value='';filter();$('query').focus()}
$('mainTab').onclick=()=>window.scrollTo({top:0,behavior:'smooth'})
$('news').onclick=$('status').onclick=()=>{
 if(!db)return
 openBox('Изменения · '+group)
 let list=$('list')
 const available=Object.keys(db.daily||{}).filter(key=>db.daily[key][group]).sort()
 if(!sheet(selected))list.append(node('p','На '+date(selected)+' нет подтверждённого листа для '+group+'. Сверься со старостой или учебной частью.'))
 for(const key of available){
  const d=Date.parse(key)/D
  const btn=node('button','Показать '+date(d)+' · '+sheet(d).items.length+' изм.','bell')
  btn.onclick=()=>{selected=d;render();$('modal').close();$('day').scrollIntoView()}
  list.append(btn,sourceLink(sheet(d)))
 }
 for(let url of db.notices){let a=node('a','Документ ХПЭТа ↗');a.href=url;list.append(a)}
 list.append(node('h3','Объявления ХПЭТа'))
 for(const item of db.news||[]){
  const a=node('a',item.date+' · '+item.title+' ↗')
  if(!item.url.startsWith('https://khpet27.ru/news/'))continue
  a.href=item.url;list.append(a)
 }
 list.append(node('p',db.newsChecked?'Последняя проверка новостей · '+stamp(db.newsChecked):'Новости пока не проверены'))
 const source=node('a','Как сообщали о заменах в 2024 году ↗')
 source.href='https://t.me/khpet27/5669';list.append(source)
 list.append(node('h3','Основное расписание'))
 const updates=db.changes?.[group]
 list.append(node('p',updates?'Последние изменения от '+stamp(db.changedAt)+' · '+updates.map(i=>days[i%6]+' (нед. '+(1+Math.floor(i/6))+')').join(', '):'Для этой группы пока нет зарегистрированных изменений в основном PDF.'))
 let a=node('a','Страница техникума ↗');a.href='https://khpet27.ru/students#schedule';list.append(a)
}
$('bells').onclick=()=>{if(!db)return;openBox('Расписание звонков');db.bells.forEach(([a,b],i)=>{let el=node('div',null,'bell');el.append(node('b',i+1+' пара'),node('span',a+' — '+b));$('list').append(el)})}
$('prev').onclick=()=>{selected-=7;render()};$('next').onclick=()=>{selected+=7;render()}
$('today').onclick=()=>{selected=today();render()}
$('week').onclick=$('switch').onclick=()=>{shift=1-shift;save(db.term[0],shift);render();toast('Неделя изменена для этого устройства')}
let timer
function toast(s){clearTimeout(timer);$('toast').hidden=false;$('toast').textContent=s;timer=setTimeout(()=>$('toast').hidden=true,3200)}
$('share').onclick=async()=>{
 let url=location.origin+location.pathname+'?g='+encodeURIComponent(group)
 try{if(navigator.share)await navigator.share({title:'CAMPUS · '+group,url})
 else{await navigator.clipboard.writeText(url);toast('Ссылка на группу скопирована')}}
 catch(e){if(e.name!=='AbortError')prompt('Ссылка на группу',url)}
}
async function load(url){
 const ctl=new AbortController();const timeout=setTimeout(()=>ctl.abort(),18000)
 const r=await fetch(url,{cache:'no-store',signal:ctl.signal});clearTimeout(timeout)
 if(!r.ok)throw Error('fetch')
 apply(await r.json())
}
async function update(manual=false){
 $('refresh').disabled=true
 const results=await Promise.allSettled([load('data.json'),load('https://raw.githubusercontent.com/literaly980/literaly980.github.io/master/campus/data.json')])
 $('refresh').disabled=false
 if(!db){$('summary').textContent='Расписание недоступно';$('error').hidden=false}
 if(manual)toast(results[1].status==='fulfilled'?'Последняя проверка · '+stamp(db.checked):'Нет связи с обновлениями. Показана сохранённая копия.')
}
$('refresh').onclick=()=>update(true)
try{const cached=JSON.parse(get('copy'));if(cached)apply(cached)}catch{}
update()
setInterval(()=>{if(!document.hidden)update()},900000)
if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{})
function network(){
 if(!navigator.onLine)$('stamp').textContent='Нет сети · сохранённая копия от '+stamp(db.checked)
}
window.addEventListener('offline',()=>{if(db)network()})
window.addEventListener('online',()=>update())
