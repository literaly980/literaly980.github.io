'use strict';
const $=id=>document.getElementById(id);
const el=(tag,text,cls)=>{let e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
const btn=(s,fn,cls)=>{let b=el('button',s,cls);b.type='button';b.onclick=fn;return b};
const link=(s,url,cls)=>{let a=el('a',s,cls);a.href=url;if(url.startsWith('https://')){a.target='_blank';a.rel='noopener noreferrer'}return a};
const fmt=(n,digits=2)=>Number.isFinite(n)?n.toLocaleString('ru-RU',{maximumFractionDigits:digits}):'—';
const sign=n=>(n>0?'+':'')+fmt(n);
const rub=n=>fmt(n)+' ₽';
const pick=(s,options,value)=>{s.replaceChildren();for(let [v,text] of options)s.add(new Option(text,v));s.value=String(value)};
const field=(text,input)=>{let l=el('label',text);l.append(input);return l};
let timer;
function notify(msg){clearTimeout(timer);$('notice').hidden=false;$('notice').textContent=msg;timer=setTimeout(()=>$('notice').hidden=true,4000)}
async function copy(s){
 try{await navigator.clipboard.writeText(s);notify('Скопировано')}catch{
 const d=el('dialog'),area=el('textarea');area.rows=8;area.value=s;area.readOnly=true;d.append('Выделенный текст можно скопировать вручную',area,btn('Закрыть',()=>d.close()));document.body.append(d);d.onclose=()=>d.remove();d.showModal();area.select()
 }}
let files=[null,null],version=[0,0],inputs=[],data=null,tab='errors',page=0,filtered=[],pageSize=20;
const names=['Первый прайс','Второй прайс'];
const clearError=()=>$('alert').textContent='';
function err(e){$('alert').textContent=e.message?.match(/[а-я]/i)?e.message:'Не удалось прочитать файл. Попробуйте сохранить его как CSV.'}
function invalidate(){data=null;filtered=[];$('output').hidden=true;$('result').replaceChildren();$('follow').replaceChildren();$('balanceHelp').hidden=true}
function renderFiles(){
 $('tables').replaceChildren();inputs=[];
 names.forEach((title,i)=>{
  const box=el('div',null,'file'),f=files[i],input=el('input');input.type='file';input.accept='.csv,.tsv,.xlsx,.txt';input.hidden=true;
  input.onchange=()=>{if(input.files.length)load(i,input.files[0]);input.value=''};inputs.push(input);
  box.append(el('h3',(i?'02':'01')+' / '+title),input);
  box.ondragover=e=>{e.preventDefault();box.classList.add('over')};box.ondragleave=()=>box.classList.remove('over');
  box.ondrop=e=>{e.preventDefault();box.classList.remove('over');const fs=[...e.dataTransfer.files];if(fs.length>2)return err(Error('Выберите один или два файла.'));if(fs.length===2){load(0,fs[0]);load(1,fs[1])}else if(fs.length===1)load(i,fs[0])};
  const act=el('div',null,'actions');
  box.append(el('p',f?f.name+' · строк с данными '+f.rows.slice(1).filter(a=>a.some(x=>x.trim())).length:i?'Добавьте для сравнения с первым.':'Перетащите сюда один или два файла.'));
  if(f){
   let selectors=el('div',null,'filter');
   if(f.book.names.length>1){
    let sh=el('select');pick(sh,f.book.names.map((v,j)=>[j,v]),f.sheet);sh.onchange=()=>load(i,null,f.book,+sh.value,f.name);box.append(field('Лист',sh))
   }
   for(let k of ['sku','price']){
    let s=el('select');s.id=k+i;
    pick(s,[['','Выбрать…'],...f.rows[0].map((v,j)=>[j,(j+1)+'. '+(v||'Без названия')])],f.map[k]??'');
    s.onchange=()=>{
     if(s.value==='')delete f.map[k];else f.map[k]=Number(s.value);
     for(let key of Object.keys(f.map))if(!['sku','price'].includes(key)&&[f.map.sku,f.map.price].includes(f.map[key]))delete f.map[key];
     renderFiles();run()
    };
    selectors.append(field(k==='sku'?'Артикул':'Цена',s))
   }
   box.append(selectors);
   const info=el('details');info.append(el('summary','Как прочитан файл'),el('small',Object.entries(f.map).map(([k,n])=>fields[k].split('|')[0]+' → '+(f.rows[0][n]||n+1)).join(' · ')));
   for(let a of f.rows.slice(1,4))info.append(el('p',[a[f.map.sku],a[f.map.price]].join(' / ')));
   box.append(info);
   act.append(btn('Убрать',()=>{version[i]++;files[i]=null;renderFiles();run()}))
  }
  const paste=el('textarea');paste.rows=4;paste.placeholder='Вставьте строки с заголовками';paste.maxLength=MAXFILE;paste.setAttribute('aria-label',title+' текстом');
  const entry=el('div');entry.hidden=true;entry.append(paste,btn('Применить',()=>load(i,null,{names:[],read:async()=>csv(paste.value)},0,'Вставка')));
  act.prepend(btn(f?'Заменить':'Выбрать',()=>input.click()),btn('Вставить данные',()=>{entry.hidden=!entry.hidden;if(!entry.hidden)paste.focus()}));
  box.append(act,entry);$('tables').append(box)
 });
 $('ops').hidden=!files.some(Boolean);$('swap').disabled=!files.every(Boolean);
 $('choose').textContent=files.some(Boolean)?files.every(Boolean)?'К результату ↓':'Добавить файл ↑':'Выбрать файл ↑'
}
async function load(i,file,book=null,sheet=0,title=''){
 const mine=++version[i];clearError();invalidate();$('alert').textContent='Читаю таблицу…';
 if(files.some(f=>f?.demo)){files=[null,null];renderFiles()}
 try{
  book=book||await readFile(file);
  let rows=await book.read(sheet);
  if(mine!==version[i])return;
  book.names.length===0&&(book={names:[]});
  files[i]={book,sheet,rows,map:detect(rows[0]),name:title||file.name};
  renderFiles();run()
 }catch(e){
  if(mine!==version[i])return;
  if(book&&book.names.length>1){
   files[i]={book,sheet,rows:[[]],map:{},name:title||file?.name};
  }else files[i]=null;
  renderFiles();run();err(e)
 }
}
function empty(){version=version.map(x=>x+1);files=[null,null];$('strict').checked=false;invalidate();clearError();renderFiles()}
$('clear').onclick=empty;
$('swap').onclick=()=>{version=version.map(x=>x+1);files.reverse();renderFiles();run()};
$('strict').onchange=run;
$('choose').onclick=()=>{let n=files.indexOf(null);if(n<0)$(data?'heading':'tables').scrollIntoView();else inputs[n].click()};
const balanceRows=[
 [['A-108','Кружка',950],['B-243','Кофейник',2100],['C-120','Чашка',1100]],
 [['C-120','Чашка',1100],['B-243','Кофейник',2240],['A-108','Кружка',810]]
].map(rows=>[['Артикул','Название','Цена, ₽'],...rows]);
function balanceExample(){
 const box=$('balanceHelp'),bar=el('div',null,'actions');
 box.hidden=false;
 const [a,b]=files.map(f=>balanceRows[f.example]);
 const sum=rows=>rows.slice(1).reduce((total,row)=>total+row[2],0);
 const corrections=b.slice(1).map(([id,name,price],j)=>{
  const i=a.findIndex(row=>row[0]===id),delta=price-a[i][2];
  return delta?name+' ('+id+') · C'+(i+1)+' → C'+(j+2)+' · '+sign(delta)+' ₽':''
 }).filter(Boolean);
 box.replaceChildren(el('h3','Оба итога по '+rub(sum(a))),
   el('p','Строки переставлены. Если сравнить цены по артикулу, видно, как одна разница погасила другую.'),
   ...corrections.map(t=>el('div',t)));
 for(const [i,rows] of [a,b].entries())bar.append(btn((i?'Второй':'Первый')+' XLSX ↓',()=>{
  const url=URL.createObjectURL(window.makeCatalogBook(rows,['sku','title','price']));
  const a=link('',url);a.download='Reflection-'+(i+1)+'.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
 }));
 bar.append(link('Заказать сверку ↗','#order/compare','go'));box.append(bar);
}
function demo(balance=false){
 if(files.some(f=>f&&!f.demo)&&!confirm('Заменить загруженные таблицы примером?'))return;
 empty();files=demoTables.map((s,i)=>{let rows=balance?balanceRows[i].map(r=>r.map(String)):csv(s);return {name:i?'Новые цены':'Старые цены',book:{names:[]},rows,map:detect(rows[0]),demo:true,example:balance?i:null}});
 renderFiles();run();$('heading').focus({preventScroll:true});$('output').scrollIntoView()
}
$('demo').onclick=()=>demo();
$('balanceDemo').onclick=()=>demo(true);
function run(){
 invalidate();clearError();
 if(!files.some(Boolean))return;
 try{
  let pair=files.map((f,i)=>f&&analyse(f.rows,f.map,'№'+(i+1),$('strict').checked));
  let audits=pair.filter(Boolean),diff=audits.length===2?compare(...audits):null;
  let issues=audits.flatMap(t=>t.issues);
  let count=audits.reduce((n,t)=>n+t.rows.length,0),blocked=audits.reduce((n,t)=>n+t.rows.filter(r=>r.block).length,0);
  const title=diff?'Сравнение прайсов':'Проверка прайса';
  let summary=['Строк '+count,'исключено строк '+blocked,'замечаний '+issues.length].join(' · ')+'.';
  if(diff){
   let matches=[...diff.groups].map(([c,t])=>'Корзина из '+t.n+' поз. '+sign(t.delta/100)+' '+(c==='RUB'?'₽':c||'у. е.'));
   summary+=' '+(matches.join(' · ')||'Нет сопоставимых цен.')+' Исключено кодов с ошибками '+diff.blocked+'.'
  }
  data={diff,issues,title,summary};
  $('output').hidden=false;$('heading').textContent=title;$('sample').hidden=!files.some(f=>f?.demo);$('totals').textContent=summary;
  if(diff&&files.every(f=>Number.isInteger(f.example)&&f.map.sku===0&&f.map.price===2)){
   balanceExample();
   $('totals').textContent='Две цены изменились. Общая разница 0 ₽.';
  }
  $('metrics').replaceChildren();
  const stats=diff?['Дороже','Дешевле','Новый','Исчез'].map(k=>[({Новый:'Новых',Исчез:'Исчезло'})[k]||k,diff.items.filter(o=>o.status===k).length]):[['Строк без блокировок',count-blocked],['Повторы',issues.filter(x=>x.id==='dup').length],['Без цены',issues.filter(x=>x.id==='blank').length],['Правил для файла',audits[0].loaded+3]];
  for(let [label,v] of stats){let d=el('div',label);d.append(el('b',fmt(v)));$('metrics').append(d)}
  $('diff').hidden=!diff;$('errors').textContent='Замечания · '+issues.length;
  selectTab(diff&&diff.items.length?'diff':'errors');
  if(!$('balanceHelp').hidden){$('kind').value='change';filter()}
  const x=diff?'compare':'excel',a=services.find(s=>s.id===x);
  $('follow').replaceChildren(el('h3',diff?'Нужна сверка под ваши правила?':'Проверяете такой файл каждую неделю?'),el('p',a.desc),link('Обсудить задачу · от '+rub(a.price)+' →','#order/'+x,'go'))
 }catch(e){err(e)}
}
function selectTab(key){
 tab=key;let diff=tab==='diff';
 $('diff').setAttribute('aria-pressed',diff);$('errors').setAttribute('aria-pressed',!diff);$('minLabel').hidden=!diff;
 let kinds=diff?new Set(data.diff.items.map(o=>o.status)):new Set(data.issues.map(o=>o.title));
 pick($('kind'),[['','Все строки'],...(diff?[['change','Изменилась цена'],['tag','Сменились параметры']]:[['stop','Блокируют сверку'],['check','Проверить вручную']]),...[...kinds].map(k=>[k,k])],'');
 pick($('sort'),[['','Как в файле'],['key','По артикулу'],...(diff?[['delta','По сумме изменения'],['percent','По проценту']]:[['level','Сначала ошибки']])],'');
 resetFilters()
}
function resetFilters(){$('search').value='';$('kind').value='';$('threshold').value='0';$('sort').value='';filter()}
function filter(){
 if(!data)return;
 let diff=tab==='diff',q=$('search').value.trim().toLowerCase(),kind=$('kind').value,cut=Math.max(0,+$('threshold').value||0),sort=$('sort').value;
 filtered=(diff?data.diff.items:data.issues).filter(o=>{
  if(diff&&cut>0&&Math.abs(o.pct)<cut)return false;
  if(kind&&!(diff?o.status===kind||kind==='change'&&o.delta||kind==='tag'&&(o.tag.length||o.stock):o.level===kind||o.title===kind))return false;
  return !q||[o.key,o.name,o.value,o.title,o.tip,o.status,...(o.tag||[])].some(v=>v&&String(v).toLowerCase().includes(q))
 });
 if(sort==='key'){const coll=new Intl.Collator('ru',{numeric:true});filtered.sort((a,b)=>coll.compare(a.key,b.key))}
 if(sort==='level')filtered.sort((a,b)=>Number(b.level==='stop')-Number(a.level==='stop'));
 if(sort==='delta'||sort==='percent'){let k=sort==='delta'?'delta':'pct';filtered.sort((a,b)=>(b[k]==null?-1:Math.abs(b[k]))-(a[k]==null?-1:Math.abs(a[k])))}
 page=0;paint()
}
function paint(all=false){
 let diff=tab==='diff',n=filtered.length,root=$('result');root.replaceChildren();
 $('count').textContent='Отобрано '+n+' из '+(diff?data.diff.items.length:data.issues.length);
 $('pages').hidden=n<=pageSize;$('prev').disabled=!page;$('next').disabled=(page+1)*pageSize>=n;
 $('num').textContent=(page+1)+' / '+Math.ceil(n/pageSize);
 for(let id of ['csv','xlsx','print'])$(id).disabled=!n;
 if(!n){root.append(el('p',!diff&&!data.issues.length?'Замечаний по распознанным полям нет.':'Нет строк по этим условиям. Попробуйте сбросить фильтры.'));return}
 const row=(header=false)=>el('div',null,'row'+(diff?'':' issue')+(header?' headings':''));
 let h=row(true);for(let t of diff?['Артикул','Статус','Было → стало','Разница']:['Файл · строка','Артикул','Замечание','Что сделать'])h.append(el('span',t));root.append(h);
 for(let o of filtered.slice(all?0:page*pageSize,all?filtered.length:(page+1)*pageSize)){
  let line=row(),a=el('div'),b=el('div'),c=el('div'),d=el('div');
  if(diff){
   a.append(el('b',o.key),el('span',o.name,'sub'));
   b.append(el('span',o.status,o.delta>0?'warn':o.delta<0?'ok':''),el('span',o.tag.join(' · '),'sub'));
   let priceUnit=o.status==='Валюта'?'валюты различаются':o.cur;
   c.append(fmt(o.a)+' → '+fmt(o.b)+' '+priceUnit,el('span','Строки '+(o.from||'—')+' → '+(o.to||'—'),'sub'));
   if(o.delta!=null)d.append(sign(o.delta)+' · '+sign(o.pct)+'%');
   else d.append(['Единицы','Валюта'].includes(o.status)?'Сверить вручную':'—');
   if(o.stock)d.append(el('span','Остаток '+sign(o.stock),'sub'))
  }else{
   a.append(o.label+' · стр. '+o.line,el('span',o.level==='stop'?'Исключена':'Проверить',o.level==='stop'?'warn sub':'sub'));
   b.append(el('b',o.key||'—'));c.append(o.title,el('span',String(o.value).slice(0,160),'sub'));d.append(o.tip)
  }
  line.append(a,b,c,d);root.append(line)
 }
}
$('unfilter').onclick=resetFilters;for(let id of ['sort','kind','threshold','search'])$(id).oninput=filter;
for(let id of ['diff','errors'])$(id).onclick=()=>selectTab(id);
for(let id of ['next','prev'])$(id).onclick=()=>{page+=id==='prev'?-1:1;paint();$('count').scrollIntoView()};
function saveExport(type){
 const diff=tab==='diff',rows=diff?[['Артикул','Статус','Было','Стало','Разница, единица, детали'],...filtered.map(o=>[o.key,o.status,o.a??'',o.b??'',[o.delta==null?'—':sign(o.delta)+' / '+sign(o.pct)+'%',o.status==='Валюта'?'сверить валюту':o.cur,o.name,...o.tag,o.stock?'остаток '+sign(o.stock):'','стр. '+(o.from||'—')+' → '+(o.to||'—')].filter(Boolean).join(' · ')])]:[['Файл / строка','Артикул','Замечание','Значение','Что сделать'],...filtered.map(o=>[o.label+' / '+o.line,o.key,(o.level==='stop'?'Исключена · ':'')+o.title,o.value,o.tip])];
 try{
  const file=type==='xlsx'?window.makeCatalogBook(rows.map(r=>r.map(x=>typeof x==='string'?x.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,'').slice(0,32767):x)),['sku','title','price','available','link']):new Blob([reportCSV(rows)],{type:'text/csv;charset=utf-8'});
  let url=URL.createObjectURL(file),a=link('',url);a.download='Reflection-'+(diff?'prices':'issues')+'.'+type;a.click();setTimeout(()=>URL.revokeObjectURL(url),30000)
 }catch{notify('Не удалось сохранить файл. Попробуйте CSV.')}
}
for(let id of ['csv','xlsx'])$(id).onclick=()=>saveExport(id);
$('summary').onclick=()=>copy(($('sample').hidden?'':'Пример · ')+data.title+'\n'+data.summary+'\n'+$('metrics').innerText);
$('print').onclick=()=>{
 if(filtered.length>500){notify('Для печати отберите до 500 строк или скачайте Excel.');return}
 paint(true);window.print()
};
window.addEventListener('afterprint',()=>{if(data)paint()});
$('share').onclick=()=>copy('https://literaly980.github.io/reflection/price/#'+($('balanceHelp').hidden?'demo':'balance'));
$('columns').textContent=Object.values(fields).map(s=>s.split('|')[0]).join(' · ');
for(let r of rules)$('guide').append(el('li',r.title+'. '+r.tip));
const model={price:['Цена заказа, ₽',3000],hours:['Часы работы',4],edits:['Правки и общение, ч',1],cost:['Расходы, ₽',0],fee:['Комиссия, %',0],tax:['Налог, %',0],target:['Хочу за час, ₽',600],goal:['Цель за 4 недели, ₽',36000],capacity:['Доступно ч/нед.',15]};
const key='reflection.price.defaults.v1';
function budget(){return Object.fromEntries(Object.keys(model).map(k=>[k,$('b-'+k).valueAsNumber]))}
function calc(){
 let root=$('calc');root.replaceChildren();
 try{
  let x=budget(),r=economics(x);$('copyCalc').disabled=false;
  root.append(el('small','На час с учётом правок'),el('h2',rub(r.rate)),el('p',r.rate<x.target?'Ниже цели на '+rub(x.target-r.rate)+' за час.':'Ставка укладывается в цель.'));
  for(let [k,v] of [['Останется за заказ',rub(r.net)],['Доля остатка',fmt(r.margin)+'%'],['Комиссия',rub(r.fees)],['Налог по вашей ставке',rub(r.taxes)],['Цена без убытка',rub(r.zero)],['Цена для цели в час',rub(r.min)],['Запас до потери ставки',r.buffer==null?'—':sign(r.buffer)+' ч'],['Заказов до цели',r.needed==null?'Недостижимо':fmt(r.needed)],['Поместится за 4 недели',fmt(r.orders)],['При полной загрузке',rub(r.possible)]]){
   let l=el('div',null,'line');l.append(el('span',k),el('b',v));root.append(l)
  }
  root.append(el('p',r.net<=0?'Заказ не приносит дохода. Проверьте цену и расходы.':r.possible<x.goal?'До цели при заданной нагрузке не хватает '+rub(x.goal-r.possible)+'.':'По времени цель достижима при наличии заказов.'))
 }catch(e){$('copyCalc').disabled=true;root.append(el('p',e.message,'warn'))}
}
function initBudget(saved={}){
 $('numbers').replaceChildren();
 for(let [k,[label,v]] of Object.entries(model)){
  let f=el('input');f.id='b-'+k;f.type='number';f.min='0';f.step='any';f.value=Number.isFinite(saved[k])?saved[k]:v;f.oninput=calc;$('numbers').append(field(label,f))
 }
 calc()
}
try{initBudget(JSON.parse(localStorage.getItem(key)||'{}'))}catch{initBudget()}
$('resetBudget').onclick=()=>initBudget();
$('save').onclick=()=>{try{let values=budget();economics(values);localStorage.setItem(key,JSON.stringify(values));notify('Расчёт сохранён в этом браузере')}catch{notify('Проверьте числа и разрешение на хранение')}};
$('forget').onclick=()=>{try{localStorage.removeItem(key);initBudget();notify('Сохранённый расчёт удалён')}catch{notify('Хранилище недоступно')}};
$('copyCalc').onclick=()=>copy(Object.entries(budget()).map(([k,v])=>model[k][0]+' — '+v).join('\n')+'\n'+$('calc').innerText);
const drafts=new Map();
function service(id){
 let v=services.find(s=>s.id===id)||services.find(s=>s.id==='compare'),host=$('brief');
 $('menu').replaceChildren();host.replaceChildren();
 for(let x of ['compare','catalog','excel','telegram','landing','qa','android']){
  const s=services.find(s=>s.id===x),a=btn(s.title,()=>{location.hash='order/'+s.id;if(innerWidth<=760)host.scrollIntoView()},'menuitem');
  a.append(el('span','от '+rub(s.price)));a.setAttribute('aria-pressed',s===v);$('menu').append(a)
 }
 let vals=drafts.get(v.id)||{answers:['','',''],text:null};drafts.set(v.id,vals);
 let out=el('textarea');out.rows=7;out.oninput=()=>vals.text=out.value;
 let controls=[];
 function build(){return ['Здравствуйте! '+v.start,...vals.answers.map((s,i)=>s.trim()?v.questions[i]+' — '+s.trim():'')].filter(Boolean).join('\n')}
 host.append(el('h3',v.title),el('p',v.desc));
 for(let [i,k] of v.questions.entries()){
  let f=el('input');f.maxLength=220;f.placeholder='По желанию';f.value=vals.answers[i];f.oninput=()=>{vals.answers[i]=f.value;if(vals.text===null)out.value=build()};controls.push(f);host.append(field(k,f))
 }
 out.value=vals.text??build();host.append(field('Сообщение для Kwork',out));
 const bar=el('div',null,'actions');
 bar.append(btn('Копировать',()=>out.value.trim()?copy(out.value):notify('Сначала добавьте текст')),btn('Собрать заново',()=>{out.value=build();vals.text=null}),btn('Очистить',()=>{drafts.delete(v.id);service(v.id)}));
 host.append(bar,link('Открыть услугу на Kwork ↗',v.url,'go'),el('small','Цены от '+rub(v.price)+'. Перед заказом сверьте объём, цену и срок в карточке. Для другой задачи черновик сохранится до закрытия или обновления вкладки.'))
}
function route(){
 $('notice').hidden=true;
 const [hash,item]=location.hash.slice(1).split('/'),active=['profit','order'].includes(hash)?hash:'check';
 for(let id of ['profit','check','order'])$(id).hidden=id!==active;
 for(let a of document.querySelectorAll('nav a'))if(a.hash==='#'+active)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');
 if(active==='order')service(item);
 if(['balance','demo'].includes(hash)&&files.every(f=>!f||f.demo))demo(hash==='balance');
 else if(!(active==='order'&&item&&innerWidth<=760))window.scrollTo(0,0);
 else $('brief').scrollIntoView()
}
window.addEventListener('hashchange',route);renderFiles();route();
