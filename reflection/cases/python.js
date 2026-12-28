// Constrained editor. Only bounded integers and one of three operators enter Python.
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)]
// A public lesson, including links shared via “Поделиться”, sends no analytics.
// An application link records the furthest successful task per link, never code or answers.
function lessonProgress(){
 const args=new URLSearchParams(location.search),ref=args.get('r')
 if(location.origin!=='https://literaly980.github.io'||args.getAll('r').length!==1||
    !/^[A-Za-z0-9_-]{22}$/.test(ref||'')||args.get('via')==='preview'||
    navigator.doNotTrack==='1'||navigator.globalPrivacyControl)return ()=>{}
 const sent=new Set()
 let timer
 const send=stage=>{
  if(document.hidden||sent.has(stage))return
  sent.add(stage)
  try{
   fetch('https://khpet27.ru/job86/event',{method:'POST',credentials:'omit',
    mode:'cors',referrerPolicy:'no-referrer',keepalive:true,cache:'no-store',
    body:'py42:'+ref+':'+stage}).then(res=>{if(!res.ok)sent.delete(stage)}).catch(()=>sent.delete(stage))
  }catch{sent.delete(stage)}
 }
 const seen=()=>{
  clearTimeout(timer)
  if(!document.hidden&&!sent.has('open'))timer=setTimeout(()=>send('open'),2000)
 }
 document.addEventListener('visibilitychange',seen)
 seen()
 const notice=$('#progressNote')
 if(notice)notice.hidden=false
 return send
}
const trackLesson=lessonProgress()
const state={step:0,value:3,op:'>',passed:false,mp:null,busy:false}
const tasks=[
 ['Заправь ракету','Для взлёта нужно ровно 5 единиц топлива. Измени число рядом с <code>fuel</code> и запусти код.','В переменной fuel хранится запас топлива. Было 3, добавь ещё 2. Знак = записывает новое число в переменную.'],
 ['Исправь условие','Взлёт разрешён, когда топлива <strong>не меньше 5</strong>. Выбери знак, который подойдёт и для 5, и для 6.','Знак > означает «строго больше», а >= означает «больше или равно». При 5 > 5 ракета останется на старте.'],
 ['Собери три звезды','Каждый виток даёт одну звезду. Сколько повторов нужно записать в <code>range</code>, чтобы собрать ровно 3?','Цикл for повторяет строку с отступом. range(3) даёт числа 0, 1, 2. Это три повтора, даже если счёт начинается с нуля.']
]
let boot
async function start(){
 if(state.mp)return state.mp
 if(boot)return boot
 $('#runtime').textContent='Загружаю Python…'
 boot=(async()=>{
   try{
    const {loadMicroPython}=await import('./python-runtime/micropython.js')
    const mp=await loadMicroPython({url:new URL('./python-runtime/micropython.wasm',import.meta.url).href,stdout:()=>{}})
    mp.runPython('check = 2+3');if(mp.globals.get('check')!==5)throw new Error('interpreter')
    $('#runtime').textContent='Python работает в браузере'
    $('#runtime').className='ready';state.mp=mp;return mp
   }catch(e){
    $('#runtime').textContent='Не загрузился Python. Проверь интернет.'
    boot=null
    return null
   }
 })()
 return boot
}
function feedback(type,headline,note){
 $('.console').className='console '+type
 $('#icon').textContent=type==='good'?'✓':type==='oops'?'!':'›'
 $('#out').textContent=headline;$('#explain').textContent=note
}
function numeric(){
 return '<span class="adjust"><button type="button" aria-label="Уменьшить" data-change="-1">−</button><output aria-label="Число">'+state.value+'</output><button type="button" aria-label="Увеличить" data-change="1">+</button></span>'
}
function editor(){
 const operators='<span class="adjust op" role="group" aria-label="Выбери знак">'+['>','>=','<'].map((x,i)=>'<button data-op="'+i+'">'+x.replace('<','&lt;')+'</button>').join('')+'</span>'
 let lines
 if(state.step===0)lines=['<u>fuel</u> = '+numeric(),'<b>print</b>(fuel)']
 else if(state.step===1)lines=['<u>fuel</u> = <b>5</b>','<em>if</em> fuel '+operators+' <b>5</b>:','    <b>print</b>(<s>"Взлёт!"</s>)','<em>else</em>:','    <b>print</b>(<s>"Ждём"</s>)']
 else lines=['<u>stars</u> = <b>0</b>','<em>for</em> i <em>in</em> <b>range</b>('+numeric()+'):','    stars += <b>1</b>','<b>print</b>(stars)']
 $('#source').innerHTML=lines.map(l=>'<div class="row">'+l+'</div>').join('')
 refresh()
}
function refresh(){
 if($('#source output'))$('#source output').textContent=state.value
 $$('[data-change]').forEach(b=>b.disabled=state.value+Number(b.dataset.change)<0||state.value+Number(b.dataset.change)>9)
 $$('.op button').forEach(b=>{const chosen=b.textContent===state.op;b.classList.toggle('chosen',chosen);b.setAttribute('aria-pressed',chosen)})
 $('#run').hidden=state.passed
 $('#next').hidden=!state.passed
 $('#next').textContent=state.step===2?'Завершить полёт →':'Дальше →'
}
function scene(n,lift,caption){
 const top=state.step===2?3:5
 $('#scene').classList.toggle('flying',lift)
 $('#state').textContent=caption
 $('#level').textContent=n+' / '+top
 $('#metric').textContent=state.step===2?'Звёзды':'Топливо'
 $('.bars').innerHTML=Array.from({length:top},(_,i)=>'<i class="'+(i<n?'on':'')+'"></i>').join('')
 $$('.loot i').forEach((el,i)=>el.classList.toggle('on',state.step===2&&i<n))
}
function idle(){
 state.passed=false
 refresh()
 if(state.step===0){scene(state.value,false,'На старте');feedback('','Какое число напечатает Python?','Меняй число кнопками − и +. Команда print покажет его на экране.')}
 if(state.step===1){scene(5,false,'Бак полон');feedback('','Взлёт или ожидание?','Python выбирает первую ветку, если условие верно. Иначе он выполняет else.')}
 if(state.step===2){scene(0,true,'На орбите');feedback('','Сколько звёзд получится?','Строка stars += 1 прибавляет одну звезду к счётчику.')}
}
function begin(i,scroll=false){
 state.step=i;state.op='>';state.value=i===0?3:i===1?5:1
 $('#scene').classList.remove('shake')
 $('.mission').hidden=false;$('.end').hidden=true
 $('#journey').textContent='Шаг '+(i+1)+' из 3'
 $$('.ticks i').forEach((el,k)=>el.className=k<i?'past':k===i?'on':'')
 $('#goal').textContent=tasks[i][0];$('#instruction').innerHTML=tasks[i][1]
 $('#help').textContent=tasks[i][2];$('#help').hidden=true;$('#hint').setAttribute('aria-expanded','false')
 editor();idle()
 if(scroll)reveal()
}
function reveal(){
 const lab=$('#lesson')
 if(lab.getBoundingClientRect().top<0||lab.getBoundingClientRect().bottom>innerHeight)lab.scrollIntoView({block:'start'})
}
$('#source').addEventListener('click',e=>{
 const b=e.target.closest('button');if(!b||state.busy)return
 if(b.hasAttribute('data-change'))state.value=Math.max(0,Math.min(9,state.value+Number(b.dataset.change)))
 if(b.hasAttribute('data-op'))state.op=['>','>=','<'][Number(b.dataset.op)]
 idle()
})
$('#hint').onclick=()=>{$('#help').hidden=!$('#help').hidden;$('#hint').setAttribute('aria-expanded',!$('#help').hidden)}
async function run(){
 if(state.busy||state.passed)return
 state.busy=true;$('#run').disabled=true
 const step=state.step
 try{
  const mp=await start()
  if(!mp){feedback('oops','Не удалось загрузить Python','Проверь соединение и нажми «Запустить код» ещё раз.');return}
  if(step!==state.step)return
  const n=state.value
  if(!Number.isInteger(n)||n<0||n>9||!['>','>=','<'].includes(state.op))return
  let ok=false
  if(step===0){
   mp.runPython('fuel = '+n+'\nprint(fuel)')
   const fuel=mp.globals.get('fuel')
   ok=fuel===5
   scene(fuel,false,ok?'Бак полон':'На старте')
   feedback(ok?'good':'oops','Python вывел '+fuel,ok?'Запас топлива равен 5. Теперь разрешим ракете взлететь.':fuel<5?'Не хватает топлива. Прибавь '+(5-fuel)+' и проверь ещё раз.':'Топлива слишком много. Уменьши число на '+(fuel-5)+'.')
  }else if(step===1){
   mp.runPython('fuel = 5\nif fuel '+state.op+' 5:\n    print("Взлёт!")\nelse:\n    print("Ждём")')
   mp.runPython('check = fuel '+state.op+' 5');ok=mp.globals.get('check')
   scene(5,ok,ok?'В полёте':'Ждём')
   feedback(ok?'good':'oops',ok?'Взлёт!':'Ждём',ok?'5 равно 5. Знак >= разрешает старт и при равенстве.':'Условие 5 '+state.op+' 5 ложно. Нужен знак, который учитывает равенство.')
  }else{
   mp.runPython('stars = 0\nfor i in range('+n+'):\n    stars += 1\nprint(stars)')
   const stars=mp.globals.get('stars')
   ok=stars===3;scene(stars,true,ok?'Цель достигнута':'На орбите')
   feedback(ok?'good':'oops','Python вывел '+stars,ok?'Три витка, три звезды. Цикл выполнил команду три раза.':stars<3?'Мало витков. Добавь ещё '+(3-stars)+' и запусти программу.':'Нужно ровно три звезды. Попробуй меньше повторов.')
  }
  state.passed=ok;refresh()
  trackLesson(ok?['fuel','launch','finish'][step]:'run')
  if(!ok){const s=$('#scene');s.classList.remove('shake');void s.offsetWidth;s.classList.add('shake')}
 }catch{feedback('oops','Программа не завершилась','Обнови страницу и попробуй снова.')}
 finally{state.busy=false;$('#run').disabled=false}
}
$('#run').onclick=run
$('#next').onclick=()=>{
 if(!state.passed)return
 if(state.step<2)begin(state.step+1,true)
 else{
  $('#journey').textContent='3 из 3 ✓';$$('.ticks i').forEach(i=>i.className='past')
  $('.mission').hidden=true;$('.end').hidden=false
  $('#lesson').prepend($('.end'));reveal()
 }
}
$('#restart').onclick=$('#again').onclick=()=>begin(0,true)
$('#copy').onclick=async()=>{
 const url=location.href.split(/[?#]/)[0]
 try{
  if(navigator.share){await navigator.share({title:document.title,url});return}
  await navigator.clipboard.writeText(url);$('#copy').textContent='Ссылка скопирована'
 }catch(e){if(e.name!=='AbortError')$('#copy').textContent='Скопируй адрес страницы'}
}
$$('[data-test]').forEach(btn=>btn.onclick=async()=>{
 const n=Number(btn.dataset.test),mp=await start()
 if(!mp||![4,5,6].includes(n)){$('#compare').textContent='Проверь подключение и повтори запуск.';return}
 $$('[data-test]').forEach(b=>b.setAttribute('aria-pressed',b===btn))
 const check=op=>{mp.runPython('check = "Взлёт!" if '+n+' '+op+' 5 else "Ждём"');return mp.globals.get('check')}
 const before=check('>'),after=check('>=')
 trackLesson('ai')
 $('#compare').textContent=n+' > 5 → «'+before+'». '+n+' >= 5 → «'+after+'». '+(before!==after?'Ошибка найдена! Условия расходятся при равенстве.':'Ответы совпадают. А что произойдёт ровно на границе?')
})
begin(0)
start()
