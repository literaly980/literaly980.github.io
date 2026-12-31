const $=id=>document.getElementById(id),key='reflectionDiary.v1',dialog=document.querySelector('dialog'),tabs=['Все','В планах','Сейчас','Завершено']
let guestTitles=[],stageFilter=-1
let list=['Духless','Социальная сеть','Иллюзия обмана'].map((name,i)=>({name,kind:0,stage:2,date:'',score:i?0:7,review:i?'':'Ларповый фильм.'})),filter=-1,editing=-1
function valid(a){return Array.isArray(a)&&a.every(r=>r&&(!r.poster||Array.isArray(r.poster)&&r.poster.length===2&&r.poster.every(u=>typeof u==="string"&&(!u||u.startsWith("https://"))))&&['name','review','date'].every(k=>typeof r[k]==='string')&&r.name.trim()&&r.name.length<=120&&r.review.length<=8000&&(!r.date||/^\d{4}-\d\d-\d\d$/.test(r.date))&&[0,1,2].includes(r.kind)&&[0,1,2].includes(r.stage)&&Number.isInteger(r.score)&&r.score>=0&&r.score<=10)}
let locked=false
try{let raw=localStorage.getItem(key);if(raw!==null){list=JSON.parse(raw);if(!valid(list))throw Error()}}catch{list=[];locked=true;$('msg').textContent='Не удалось прочитать архив. Проверь доступ к хранилищу или восстанови копию.'}
const status=k=>k===2?['Хочу сыграть','Играю','Прошёл','Играл']:['Хочу посмотреть','Смотрю','Посмотрел']
const today=()=>new Date(Date.now()-new Date().getTimezoneOffset()*60000).toISOString().slice(0,10)
tabs.forEach((v,i)=>{const b=document.createElement('button');b.textContent=v;b.onclick=()=>{stageFilter=i-1;draw()};$('tabs').append(b)})
for(let i=0;i<=10;i++)$('score').add(new Option(i?i+' / 10':'Без оценки',i))
function draw(){
 if($('libraryShelf').hidden){
   window.dispatchEvent(new Event('rf-draw'))
   return
 }
 Array.from($('tabs').children).forEach((b,i)=>{
   b.setAttribute('aria-pressed',i===stageFilter+1)
   b.textContent=(filter===2?['Все','В планах','Играю','Прошёл']:tabs)[i]
 })
 const q=$('find').value.trim().toLowerCase(),rows=[...guestTitles,...list].filter(r=>($("sort").selectedIndex!==3||!r.score)&&(filter<0||filter===r.kind)&&(stageFilter<0||r.stage===stageFilter&&!r.played)&&(r.name+' '+r.review).toLowerCase().includes(q)).sort((a,b)=>$('sort').selectedIndex===2?(b.minutes||0)-(a.minutes||0):$('sort').selectedIndex===1?b.score-a.score:b.date.localeCompare(a.date))
 $('libraryShelf').classList.toggle('noSeries',filter===1&&!rows.length&&stageFilter===-1&&!q)
 const rated=rows.filter(r=>r.score).map(r=>r.score)
 $('total').textContent='Записей — '+rows.length+(rated.length?' · '+RfFeeling.summary(rated):'')
 const minutes=rows.reduce((n,x)=>n+(Number(x.minutes)||0),0)
 if(minutes)$('total').textContent+=' · Steam '+Math.floor(minutes/60).toLocaleString('ru')+' ч '+minutes%60+' мин'
 $('graph').replaceChildren()
 $('graph').hidden=!rated.length
 for(const {word,n,color} of RfFeeling.counts(rated)){
   const b=document.createElement('b')
   b.title=word+' · '+n
   b.style.background=color
   b.style.height=100*n/Math.max(1,rated.length)+'%'
   $('graph').append(b)
 }
 const shelf=$('shelf');shelf.replaceChildren()
 if(!rows.length)shelf.textContent=q?'Ничего не найдено':filter===1?'Оценок сериалов здесь пока нет.':stageFilter===2&&filter===2?'Пока нет пройденных игр.':'Здесь пока пусто.'
 for(const r of rows){
 const a=document.createElement('article')
 a.innerHTML='<div class="art"><div class="line"><small></small><b></b></div><h2></h2></div><p></p><div class="line"><small></small><button>Изменить</button></div>'
 a.style.setProperty('--tone',['#ff7959','#b4a1ff','#bbf76f'][r.kind])
 if(r.name==='Духless')a.firstChild.classList.add('car')
 if(r.poster?.[0]){const art=a.firstChild;const im=img(...r.poster);im.onload=()=>art.classList.add('withPic');art.prepend(im)}
 if(!r.poster&&!localStorage.getItem(key)&&!localStorage.getItem('rfOwner2')){
   const id={'Социальная сеть':'tt1285016','Иллюзия обмана':'tt1670345'}[r.name]
   if(id){const art=a.firstChild;const im=img('https://images.metahub.space/poster/small/'+id+'/img');im.onload=()=>art.classList.add('withPic');art.prepend(im)}
 }
 a.querySelector('small').textContent=$('kind').options[r.kind].text
 a.querySelector('b').hidden=!r.score
 a.querySelector('b').textContent=r.score?RfFeeling.label(r.score):''
 a.querySelector('h2').textContent=r.name
 a.querySelector('p').textContent=[r.minutes?'Steam · '+Math.floor(r.minutes/60)+' ч '+r.minutes%60+' мин':'',r.review.trim()||(r.kind===0?'Рецензия в разработке':'')].filter(Boolean).join(' · ')
 if(!r.review.trim()&&r.kind===0)a.querySelector('p').classList.add('draftReview')
 a.querySelectorAll('small')[1].textContent=(r.played?'Играл':status(r.kind)[r.stage])+' '+r.date.split('-').reverse().join('.')
 a.querySelector('button').onclick=()=>openEntry(list.indexOf(r))
 const btn=a.querySelector('button')
 btn.textContent=r.score?'Изменить':'Оценить'
 btn.setAttribute('aria-label',btn.textContent+' — '+r.name)
 if(document.body.classList.contains('editor'))a.firstChild.onclick=btn.onclick
 window.shareControl?.(r,a)
 shelf.append(a)
 }
 shelf.scrollLeft=0
 window.dispatchEvent(new Event('rf-draw'))
}
function stages(i){$('stage').replaceChildren(...status($('kind').selectedIndex).map(x=>new Option(x)));$('stage').selectedIndex=i===3&&$('kind').selectedIndex!==2?1:i}
function planFields(){
 const planned=$('stage').selectedIndex===0
 $('planFields').hidden=!planned
 $('planRuntime').hidden=$('kind').selectedIndex===2
 $('planMinutes').disabled=!planned||$('kind').selectedIndex===2
}
$('stage').onchange=planFields
$('kind').onchange=()=>{stages($('stage').selectedIndex);planFields()}
function openEntry(i){
 seq++;clearTimeout(timer);selected=list[i]?.poster||"";$("choices").replaceChildren()
 editing=i;let r=list[i]||{name:'',kind:Math.min(2,Math.max(filter,0)),stage:2,review:'',score:0}
 $('err').textContent='';$('caption').textContent=i<0?'Новая запись':'Правка записи';$('remove').hidden=i<0
 for(const k of ['name','score','review'])$(k).value=r[k]
 $('feelEntry').replaceChildren(RfFeeling.group(r.score,n=>{$('score').value=n}))
 $('date').value=i<0?today():r.date;$('kind').selectedIndex=r.kind;stages(r.played?3:r.stage)
 $('planMinutes').value=r.planMinutes||'';$('planMood').value=r.planMood||'';planFields();dialog.showModal()
}
function save(rows,restore=false){
 if(locked&&!restore||!valid(rows))throw Error()
 localStorage.setItem(key,JSON.stringify(rows));locked=false;list=rows;dialog.close();if(cipher){localStorage.setItem(dirtyKey,1);sync()}$('find').value='';$('msg').textContent='';draw()
}
$('add').onclick=()=>openEntry(-1)
$('cancel').onclick=()=>dialog.close()
document.querySelector('form').onsubmit=e=>{
 e.preventDefault();const r={...list[editing],poster:selected,name:$('name').value.trim(),kind:$('kind').selectedIndex,stage:$('stage').selectedIndex,score:+$('score').value,date:$('date').value,review:$('review').value.trim()}
 r.played=r.stage===3
 if(r.stage===0){
   if(r.kind<2&&$('planMinutes').value)r.planMinutes=Number($('planMinutes').value)
   else delete r.planMinutes
   r.planMood=$('planMood').value
 }
 if(r.played)r.stage=1
 if(r.kind!==list[editing]?.kind||r.name!==list[editing]?.name){delete r.pickTags;delete r.pickId}
 if(r.kind!==2||r.name!==list[editing]?.name){delete r.minutes;delete r.steam}
 if(!r.name){$('err').textContent='Введи название';return}
 stageFilter=-1
 try{save([r,...list.filter((x,i)=>i!==editing)]);if(!(r.stage===0&&$('evePlans').getAttribute('aria-pressed')==='true')&&(filter!==-1||$('rfArchive').dataset.view==='library')&&filter!==r.kind)window.dispatchEvent(new CustomEvent('rf-kind',{detail:r.kind}));fillPoster(r)}catch{$('err').textContent='Не удалось сохранить. Проверь хранилище браузера.'}
}
$('remove').onclick=()=>{if(confirm('Удалить запись?'))try{save(list.filter((x,i)=>i!==editing))}catch{$('err').textContent='Не удалось удалить'}}
$('sort').onchange=$('find').oninput=draw
for(let [id,n] of [['next',1],['prev',-1]])$(id).onclick=()=>$('shelf').scrollBy({left:n*($('shelf').firstElementChild?.offsetWidth+18||300),behavior:'smooth'})
$('backup').onclick=()=>{const a=document.createElement('a');a.download='Reflection-'+today()+'.json';a.href=URL.createObjectURL(new Blob([JSON.stringify(list,null,2)],{type:'application/json'}));a.click();setTimeout(()=>URL.revokeObjectURL(a.href),10000)}
$('restore').onclick=()=>$('file').click()
let importRun=0
function closePreview(){
 importRun++
 const modal=$('restoreCheck')
 if(modal){modal.close();modal.remove()}
}
window.addEventListener('pagehide',closePreview)
window.addEventListener('storage',e=>{if(!e.key||e.key===ownerKey)closePreview()})
$('file').onchange=async e=>{
 const file=e.target.files[0]
 e.target.value=''
 if(!file||RfNotebook.restoring()||!document.body.classList.contains('editor'))return
 const run=++importRun,owner=localStorage.getItem(ownerKey)
 function current(){return run===importRun&&localStorage.getItem(ownerKey)===owner&&document.body.classList.contains('editor')}
 let rows
 try{
  rows=JSON.parse((await file.text()).replace(/^\uFEFF/,''))
  if(!valid(rows)||!RfNotebook.readable(rows))throw Error()
 }catch{
  if(current())RfNotebook.preview([],[],null,'Нужен JSON дневника с корректными названиями, датами и оценками. Ничего не изменилось.')
  return
 }
 if(!current())return
 const snapshot=JSON.stringify(list),baseline=localStorage.getItem(key),revision=localStorage.getItem(revKey)
 RfNotebook.preview(list,rows,next=>{
  if(!current()||localStorage.getItem(key)!==baseline||JSON.stringify(list)!==snapshot||localStorage.getItem(revKey)!==revision)
   return 'Дневник изменился. Открой файл ещё раз, чтобы сверить заново.'
  if(!$('merge').hidden)return 'Сначала объедини версии дневника на двух устройствах.'
  if(!valid(next))return 'Данные не прошли проверку.'
  const pending=localStorage.getItem(dirtyKey)
  try{
   if(baseline&&!locked)localStorage.setItem('rfPrevious',baseline)
   if(cipher)localStorage.setItem(dirtyKey,'1')
   localStorage.setItem(key,JSON.stringify(next))
  }catch{
   if(cipher&&!pending)localStorage.removeItem(dirtyKey)
   return 'Не удалось сохранить копию. Проверь свободное место в браузере.'
  }
  list=next;locked=false;filter=stageFilter=-1
  $('find').value='';$('msg').textContent=''
  draw()
  notice.textContent='Дневник обновлён · записей '+list.length
  if(cipher){isSynced=false;setTimeout(sync,0)}
 })
}
