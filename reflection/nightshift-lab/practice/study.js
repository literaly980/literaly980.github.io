import {questions, tracks} from './questions.js'
const $=s=>document.querySelector(s)
const storage='reflection-practice-v1'
const memory={}
function unavailable(){$('#save').textContent='Прогресс до закрытия страницы'}
function load(key){
 const data=memory[key]||{answers:{},retry:false}
 if(memory[key])return data
 try{
  const raw=JSON.parse(localStorage.getItem(storage+key)||'null')
  if(raw&&raw.answers&&typeof raw.answers==='object'){
   for(const [id,value] of Object.entries(raw.answers))
    if(questions[id]?.[0]===key&&[0,1,2].includes(value))data.answers[id]=value
   data.retry=raw.retry===true
  }
 }catch{unavailable()}
 memory[key]=data
 return data
}
function save(k){try{localStorage.setItem(storage+k,JSON.stringify(memory[k]))}catch{unavailable()}}
const items=k=>questions.map((v,i)=>v[0]===k?i:-1).filter(i=>i>=0)
const passed=k=>items(k).filter(i=>questions[i][5]===load(k).answers[i]).length
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
function render(){
 const track=Object.hasOwn(tracks,location.hash.slice(1))?location.hash.slice(1):'front'
 const [title,path,task,prompt,tests,hint,answer,discussion]=tracks[track]
 const state=load(track),answers=state.answers
 $('#tabs').innerHTML=Object.entries(tracks).map(([k,v])=>'<a href="#'+k+'" aria-current="'+(track===k)+'">'+v[0]+'<span>'+passed(k)+' / 8 верно</span></a>').join('')
 const group=items(track)
 const index=group.find(i=>answers[i]===undefined)
 const quiz=$('#quiz')
 $('#lab').innerHTML='<small>Практика · '+title+' / 25 минут</small><h2>'+task+'</h2><p>'+prompt+'</p><p>'+tests+'</p>'+
 '<details><summary>Подсказка</summary><p>'+hint+'</p></details><details><summary>Разбор и ответ для интервью</summary><pre>'+esc(answer)+'</pre><p>'+discussion+'</p></details>'+
 '<a class="action" target="_blank" rel="noopener" href="https://education.tbank.ru/start/'+path+'/">Условия программы '+title+' ↗</a>'
 if(index===undefined){
   const missed=group.filter(i=>answers[i]!==questions[i][5])
   quiz.innerHTML='<small>Результат · '+title+'</small><h2>'+passed(track)+' из 8 правильных</h2><p>'+
    (missed.length?'Повтори темы — '+missed.map(i=>questions[i][1]).join(', ')+'.':'Все ответы верны. Попробуй решить практическое задание без подсказки.')+'</p>'+
    (missed.length?'<button class="cta" id="retry">Повторить ошибки · '+missed.length+'</button>':'')+'<button id="restart">Пройти блок заново</button>'
   if(missed.length)$('#retry').onclick=()=>{missed.forEach(i=>delete answers[i]);state.retry=true;save(track);render()}
   $('#restart').onclick=()=>{state.answers={};state.retry=false;save(track);render()}
   return
 }
 const [,topic,promptQ,example,choices,correct,why]=questions[index]
 quiz.innerHTML='<small>'+(state.retry?'Повтор':'Вопрос')+' · '+(Object.keys(answers).length+1)+' / 8　'+topic+'</small><h2>'+promptQ+'</h2><pre>'+esc(example)+'</pre>'+
 choices.map((c,i)=>'<button data-answer="'+i+'">'+esc(c)+'</button>').join('')+'<div id="result"></div>'
 quiz.querySelectorAll('button').forEach((btn,idx)=>btn.onclick=()=>{
   if(answers[index]!==undefined)return
   answers[index]=idx;save(track)
   $('#tabs a[aria-current=true] span').textContent=passed(track)+' / 8 верно'
   quiz.querySelectorAll('button').forEach((b,j)=>{
    b.disabled=true
    if(j===correct){b.className='right';b.prepend('✓ ')}
    else if(j===idx){b.className='wrong';b.prepend('× ')}
   })
   $('#result').innerHTML='<b class="'+(idx===correct?'':'miss')+'">'+(idx===correct?'Верно':'Разберём ошибку')+'</b>'+esc(why)+'<button class="cta" id="next">'+(Object.keys(answers).length===8?'Показать результат':'Следующий вопрос →')+'</button>'
   $('#next').onclick=()=>{render();quiz.scrollIntoView({block:'start'});quiz.querySelector('button')?.focus({preventScroll:true})}
 })
}
window.addEventListener('hashchange',render)
render()
