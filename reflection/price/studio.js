'use strict';
// A draft, an uploaded table and a shared selection have independent lifetimes.
// Shared URLs are composed exclusively from service IDs and a fixed public path.
const featured=['compare','catalog','qa'].map(id=>services.find(s=>s.id===id));
function terms(v){
 return 'от '+rub(v.price)+' · '+(v.term||'Срок по согласованию')
}
function exampleTicket(v){
 const demo=v.demo,card=el('div',null,'orderExample');
 const title=el('div',null,'sampleName');
 title.append(el('span','Пример / '+demo.name),el('i'));
 const table=el('table');
 table.setAttribute('aria-label',demo.name);
 for(const [i,row] of [demo.columns,...demo.rows].entries()){
  const line=table.insertRow();
  for(const text of row)line.append(el(i?'td':'th',text))
 }
 const a=link(demo.action+' ↗',demo.url);
 a.target='_blank';a.rel='noopener noreferrer';
 card.append(title,table,el('p',demo.note),a);
 return card
}
function present(host,v,pair=false){
 const name=el(pair?'h2':'h1',v.title);
 name.append(el('span','.'));
 host.replaceChildren(el('div',pair?'Reflection / Kwork':'Богдан Медведев / Kwork','kicker'),name,el('strong',terms(v),'offerTerms'),el('p',v.result||v.desc,'deliverable'));
 if(v.scope)host.append(el('p',v.scope,'scope'));
 if(v.demo)host.append(exampleTicket(v));
 if(pair){
  host.append(link('Составить задание →','#order/'+v.id,'go'))
 }else{
  const open=btn('Составить задание ↓',()=>{
   $('brief').focus({preventScroll:true});$('brief').scrollIntoView()
  },'go draftJump');
  host.append(open)
 }
}
let lastService=featured[0];
function selectService(v){
 lastService=v;
 const menu=$('menu');menu.replaceChildren();
 for(const x of featured){
  const button=btn(x.short,()=>{location.hash='order/'+x.id},'menuitem');
  button.setAttribute('aria-pressed',String(x===v));button.dataset.service=x.id;
  menu.append(button)
 }
 const other=el('select');other.setAttribute('aria-label','Другие услуги');
 pick(other,[['','Ещё услуги'],...services.filter(s=>!featured.includes(s)).map(s=>[s.id,s.title])],featured.includes(v)?'':v.id);
 other.options[0].disabled=true;
 other.onchange=()=>{if(other.value)location.hash='order/'+other.value};
 menu.append(other);
 present($('showcase'),v);
 prepareDraft(v);
 const first=featured.includes(v)?v:featured[0];
 const choices=featured.filter(s=>s!==first);
 const next=el('select');pick(next,choices.map(s=>[s.id,s.title]),choices[0].id);
 const fieldName=field('Второй пример',next);
 const url=el('input');url.readOnly=true;url.setAttribute('aria-label','Публичная ссылка на подборку');
 const single=el('select');pick(single,featured.map(s=>[s.id,s.title]),first.id);
 const show=link('Посмотреть подборку →','#examples');
 function refresh(){
  const pair=[single.value,next.value];
  if(new Set(pair).size!==2||!pair.every(id=>featured.some(s=>s.id===id)))return;
  show.href='#examples/'+pair.join('+');
  url.value='https://literaly980.github.io/reflection/price/'+show.hash
 }
 single.onchange=()=>{
  const options=featured.filter(s=>s.id!==single.value);
  pick(next,options.map(s=>[s.id,s.title]),options.some(s=>s.id===next.value)?next.value:options[0].id);
  refresh()
 };
 next.onchange=refresh;
 const actions=el('div',null,'actions');
 actions.append(btn('Копировать ссылку',()=>copy(url.value),'go'),show);
 $('pairPicker').replaceChildren(field('Первый пример',single),fieldName,url,actions,el('small','В ссылке только две услуги. Файлы, сообщения и личные данные остаются у вас.'));
 refresh()
}
function examples(item){
 const ids=item.split('+'),pair=ids.map(id=>featured.find(s=>s.id===id));
 const container=$('samplePair');container.replaceChildren();
 if(pair.length!==2||pair.includes(undefined)||pair[0]===pair[1]){
  container.append(el('p','Подборка недоступна. Выберите два разных примера в разделе услуг.'));
  return
 }
 for(const v of pair){
  const box=el('article');
  present(box,v,true);container.append(box)
 }
}
function route(){
 $('notice').hidden=true;
 const [hash,item='']=location.hash.slice(1).split('/'),active=['profit','order','examples'].includes(hash)?hash:'check';
 for(const id of ['profit','check','order','examples'])$(id).hidden=id!==active;
 for(const a of document.querySelectorAll('nav a')){
  if(a.hash==='#'+(active==='examples'?'order':active))a.setAttribute('aria-current','page');
  else a.removeAttribute('aria-current')
 }
 if(active==='order')selectService(item?(services.find(s=>s.id===item)||featured[0]):lastService);
 if(active==='examples')examples(item);
 if(['balance','demo'].includes(hash)&&files.every(f=>!f||f.demo))demo(hash==='balance');
 else window.scrollTo(0,0)
}
for(const anchor of $('offerJump').querySelectorAll('a')){
 const v=featured.find(s=>s.id===anchor.hash.split('/')[1]);
 anchor.append(' · '+terms(v)+' ↗')
}
window.addEventListener('hashchange',route);
renderFiles();
route()
