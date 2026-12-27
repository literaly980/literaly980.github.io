'use strict';
const $=q=>document.querySelector(q), git='https://github.com/literaly980/', keywords=["python","java","javascript","js","c++","c#","php","go","kotlin","sql","postgresql","mysql","mongodb","git","linux","docker","html","css","react","angular","vue","django","flask","fastapi","selenium","playwright","pytest","postman","api","rest","qa","тестирование","автотест","jira","1с","excel","bitrix","agile","scrum","ci/cd","bash","linux","сети","тест-кейс"];
const list=[
 ['api','Проверки API','Python · pytest','api_tests','Проверяю ответы REST API. Здесь три проверки из моего набора на pytest перенесены в браузер. Можно отправить запросы к JSONPlaceholder или проверить локальные примеры.'],
 ['web','Сайт ХПЭТ','Веб · интерфейс','https://khpet27.ru/','Участвовал в разработке и поддержке сайта Хабаровского промышленно-экономического техникума. Работал со страницами специальностей, навигацией, контактами и проверкой опубликованных изменений. Сравните два снимка главной страницы.'],
 ['jobs','Анализ вакансий','Python · CSV','job_finder','В Python-утилите получаю вакансии через API «Работы России» и считаю частоту навыков. В этой версии можно вставить свои тексты. Одна строка — одна вакансия. Повторы навыка в одной строке считаются один раз.'],
 ['qa','Разбор дефекта','QA · Playwright','manual_testing','В учебном магазине Swag Labs нашёл ошибку в каталоге и оформил баг-репорт. Здесь воспроизвёл сценарий BUG-01 с собственными иллюстрациями. Сравните один каталог под двумя пользователями.'],
 ['budget','СтудБюджет','Android · Kotlin','StudBudget','В Android-приложении расходы хранятся в SharedPreferences. В браузере повторил расчёт дневного лимита 1 500 ₽. Попробуйте добавить расходы и перезагрузить страницу.'],
 ['day','Философия дня','Android · истории','filosofiya-dnya','Короткие вопросы с выбором и дневником решений. Это веб-версия одного сценария из моего Android-приложения. В полной версии есть интерактивные истории и озвученные эпизоды.']
];
function get(key,initial){try{return JSON.parse(localStorage.getItem('bm-demo-'+key))??initial}catch{return initial}}
function save(key,value){try{localStorage.setItem('bm-demo-'+key,JSON.stringify(value));return true}catch{return false}}
const money=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽';
let chosen='',generation=0;
function select(id,focus=false){
 const index=Math.max(0,list.findIndex(x=>x[0]===id)),[key,title,stack,repo,description]=list[index];
 chosen=key;generation++;
 $('#list').innerHTML=list.map(([k,t,s],i)=>'<button aria-pressed="'+(k===key)+'" data-demo="'+k+'"><span class="num">0'+(i+1)+'</span><span>'+t+'<small>'+s+'</small></span><span class="arr">↗</span></button>').join('');
 const a=$('#project');
 a.innerHTML='<div class="line"><h3>'+title+'</h3><a target="_blank" rel="noopener" href="'+(repo.startsWith('https:')?repo:git+repo)+'">'+(key==='web'?'Открыть сайт':'Код на GitHub')+' ↗</a></div><p>'+description+'</p><div id="demo" class="demo"></div>';
 ({api,web,jobs,qa,budget,day})[key]($('#demo'));
 if(focus){a.focus({preventScroll:true});if(innerWidth<=850)a.scrollIntoView({block:'start'})}
}
$('#list').onclick=e=>{let b=e.target.closest('button');if(b){history.replaceState(null,'','#'+b.dataset.demo);select(b.dataset.demo,true)}};
function navigate(){let k=location.hash.slice(1);if(list.some(v=>v[0]===k)){select(k);$(innerWidth<=850?'#project':'#projects').scrollIntoView()}else if(!chosen)select('api')}
window.addEventListener('hashchange',navigate);
function api(box){
 box.classList.add('dark');
 box.innerHTML='<div class="line"><small>● REST / GET</small><small id="source">JSONPlaceholder</small></div><pre id="result" aria-live="polite">GET  /posts/1       → 200 и поля записи\nGET  /posts         → 100 записей\nGET  /posts/99999   → 404</pre><div class="actions"><button class="primary" id="run">▶ Запустить тесты</button><button id="sample">Локальный пример</button></div><details hidden><summary>Посмотреть ответ и проверки</summary><pre id="raw"></pre></details>';
 const tests=[['/posts/1',200,d=>d?.id===1&&d.userId===1&&typeof d.title==='string'&&typeof d.body==='string'],['/posts',200,d=>Array.isArray(d)&&d.length===100],['/posts/99999',404,()=>true]];
 async function run(local,broken=false){
  const current=generation;
  const fixture=[{id:1,title:'Пример записи',body:'Текст',userId:1},Array.from({length:broken?99:100},(_,i)=>({id:i+1})),{}];
  box.querySelectorAll('button').forEach(b=>b.disabled=true);
  $('#result').textContent='Выполняю проверки…';$('#source').textContent=local?'Локальные данные':'Запросы к серверу';
  const results=await Promise.all(tests.map(async([path,expected,check],i)=>{
   const ac=new AbortController(),timer=setTimeout(()=>ac.abort(),8000);
   try{
    const r=local?null:await fetch('https://jsonplaceholder.typicode.com'+path,{signal:ac.signal,cache:'no-store',credentials:'omit'});
    const code=local?expected:r.status,data=local?fixture[i]:await r.json();
    return {path,code,ok:code===expected&&check(data),details:i===1?{records:data?.length}:data}
   }catch{return {path,code:'нет ответа',ok:false,offline:true}}finally{clearTimeout(timer)}
  }));
  if(current!==generation)return;
  const fails=results.filter(v=>v.offline).length;
  $('#result').textContent=results.map(r=>(r.offline?'—':r.ok?'✓':'×')+' '+r.path+'  →  '+r.code+(r.details?.records!=null?' · '+r.details.records+' записей':'')).join('\n')+'\n\nПройдено: '+results.filter(v=>v.ok).length+' из 3'+(fails?' · Сеть недоступна для части запросов. Выберите локальный пример.':'');
  $('#raw').textContent=JSON.stringify(results,null,2);box.querySelector('details').hidden=false;
  box.querySelectorAll('button').forEach(b=>b.disabled=false);
  if(!$('#broken')){const b=document.createElement('button');b.id='broken';b.textContent='Подставить 99 записей';b.onclick=()=>run(true,true);box.querySelector('.actions').append(b)}
 }
 $('#run').onclick=()=>run(false);$('#sample').onclick=()=>run(true)
}
function web(box){
 box.classList.add('screens');
 box.innerHTML='<div class="actions"><button id="desktop">Ноутбук</button><button id="mobile">Телефон</button></div><img id="shot" alt="Главная страница сайта ХПЭТ"><div class="subtitle"><small id="width"></small></div>';
 function show(m){$('#shot').src=m?'mobile.jpg':'desktop.jpg';$('#width').textContent=(m?'390 × 800':'1340 × 800')+' · снимок 27.12.2026';$('#desktop').className=m?'':'primary';$('#mobile').className=m?'primary':''}
 $('#desktop').onclick=()=>show(false);$('#mobile').onclick=()=>show(true);show(innerWidth<680)
}
function jobs(box){
 box.innerHTML='<label for="vac">Тексты вакансий</label><textarea id="vac" maxlength="16000">QA — Python, pytest, SQL, REST API\nРазработчик Python, FastAPI и PostgreSQL\nТестировщик — SQL, Postman, API, Python</textarea><div class="actions"><button class="primary" id="analyse">Посчитать навыки</button><button id="csv">Скачать CSV ↓</button></div><div id="result" aria-live="polite"></div><small>Данные обрабатываются на устройстве.</small>';
 let stats=[];
 function analyze(){
 const rows=$('#vac').value.toLowerCase().split(/\n/).map(x=>x.trim()).filter(Boolean);
 stats=[...new Set(keywords)].map(k=>{const re=new RegExp('(^|[^a-zа-я0-9])'+k.replace(/[+]/g,'\\+')+'(?![a-zа-я0-9])','i');return [k,rows.filter(r=>re.test(r)).length]}).filter(r=>r[1]).sort((a,b)=>b[1]-a[1]);
 $('#result').innerHTML=stats.slice(0,20).map(([k,n])=>'<div class="bar"><div class="line"><b>'+k+'</b><small>'+n+' из '+rows.length+'</small></div><i style="width:'+100*n/rows.length+'%"></i></div>').join('')||'<p>Совпадений нет. Попробуйте Python, QA или SQL.</p>';$('#csv').disabled=!stats.length;
 }
 $('#analyse').onclick=analyze;$('#vac').oninput=analyze;
 $('#csv').onclick=()=>{analyze();const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeffНавык;Вакансий\r\n'+stats.map(x=>x.join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.download='skills.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)};analyze()
}
function qa(box){
 box.innerHTML='<div class="actions"><button id="normal">standard_user</button><button id="problem">problem_user</button></div><div class="products"></div><button id="assert">Проверить изображения</button><p id="result" aria-live="polite"></p><a href="'+git+'manual_testing/blob/main/bug-reports.md" target="_blank" rel="noopener">Баг-репорты ↗</a>';
 const icons=['<rect x="14" y="16" width="36" height="41" rx="8" fill="#ff824e"/><path d="M25 16V9H39V16M20 33H44V49H20Z"/>','<path d="M15 43L25 22H39L50 43Z" fill="#ffffa6"/><path d="M24 43H41V53H24ZM25 22V11H39V22M27 27V39"/>','<path d="M7 18L24 9Q32 21 40 9L57 18L51 31L46 28V55H18V28L13 31Z" fill="#98cbb6"/>'];
 function change(wrong){$('.products').innerHTML=['Рюкзак','Фонарь','Футболка'].map((name,i)=>'<div><svg aria-hidden="true" viewBox="0 0 64 64" fill="none" stroke="#1b2b25" stroke-width="3">'+icons[wrong?0:i]+'</svg>'+name+'</div>').join('');$('#result').textContent='';$('#problem').className=wrong?'primary':'';$('#normal').className=wrong?'':'primary'}
 $('#normal').onclick=()=>change(false);$('#problem').onclick=()=>change(true);
 $('#assert').onclick=()=>{const n=new Set([...box.querySelectorAll('svg')].map(e=>e.innerHTML)).size;$('#result').textContent=n===3?'✓ Три разных изображения. Проверка пройдена.':'× BUG-01 · Ожидалось три разных изображения, найдено '+n+'. У всех товаров одна картинка.'};change(false)
}
function budget(box){
 const key='budget-'+new Date().toLocaleDateString('sv-SE');let rows=get(key,[]);
 box.innerHTML='<small>ПОТРАЧЕНО ЗА ДЕНЬ</small><div class="amount"></div><div class="bar"><i></i></div><div id="result" aria-live="polite"></div><form class="ledger"><input type="number" step=".01" min=".01" max="1000000" placeholder="Сумма, ₽" aria-label="Сумма в рублях" required><select aria-label="Категория"><option>Еда</option><option>Транспорт</option><option>Учёба</option><option>Другое</option></select><button class="primary">Добавить расход</button></form><div id="rows"></div><small>Только в этом браузере · для демонстрации</small>';
 function render(){
 const total=rows.reduce((s,r)=>s+r.amount,0)/100;
 $('.amount').textContent=money(total);$('.bar i').style.width=Math.min(100,total/15)+'%';$('#result').className=total>1500?'alert':'';$('#result').textContent=total>1500?'Лимит превышен на '+money(total-1500):'До лимита осталось '+money(1500-total);
 $('#rows').replaceChildren();rows.forEach((v,i)=>{const r=document.createElement('div'),b=document.createElement('button');r.className='receipt';r.textContent=v.name+' · '+money(v.amount/100);b.textContent='Удалить';b.onclick=()=>{rows.splice(i,1);save(key,rows);render()};r.append(b);$('#rows').append(r)})}
 $('.ledger').onsubmit=e=>{e.preventDefault();const input=box.querySelector('input');rows.push({amount:Math.round(input.valueAsNumber*100),name:box.querySelector('select').value});save(key,rows);input.value='';render()};render()
}
function day(box){
 box.classList.add('story');box.innerHTML='<small>ВОПРОС ДНЯ</small><h3>Вы нашли старое фото.</h3><p>На снимке друг, с которым давно не общались. Что вы сделаете?</p><div class="actions"><button>Поделюсь с другом</button><button>Оставлю себе</button></div><p id="result" aria-live="polite"></p><small>История хранится в этом браузере. Ничего не отправляется.</small>';
 let rows=get('days',[]);
 function history(){const r=$('#result');r.replaceChildren();if(!rows.length)return;r.textContent='Мои дни';rows.forEach(v=>{let p=document.createElement('div');p.textContent=v.date+' · '+v.answer;r.append(p)});const b=document.createElement('button');b.textContent='Очистить историю';b.onclick=()=>{rows=[];save('days',rows);history()};r.append(b)}
 box.querySelectorAll('button').forEach(b=>b.onclick=()=>{let date=new Date().toLocaleDateString('ru-RU');rows=[{date,answer:b.textContent},...rows.filter(v=>v.date!==date)];save('days',rows);history()});history();
 box.insertAdjacentHTML('afterend','<a class="more" href="'+git+'filosofiya-dnya/releases/latest" target="_blank" rel="noopener">Релиз Android · APK ↗</a>')
}
navigate();

