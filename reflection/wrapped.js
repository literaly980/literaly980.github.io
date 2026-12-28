(()=>{
const d=document.createElement('dialog')
d.id='rw'
d.setAttribute('aria-label','Reflection Wrapped')
d.innerHTML=`<canvas width="1080" height="1920"></canvas>
<div class="rwtop"><div class="rwprogress"></div><select aria-label="Период"></select>
<button style="margin-left:auto" aria-label="Пауза">Ⅱ</button><button aria-label="Закрыть">✕</button></div>
<output></output><div class="rwbottom"><button aria-label="Назад">←</button><button class="rwshare">Поделиться</button><button aria-label="Скачать PNG">PNG ↓</button><button aria-label="Далее">→</button></div>`
document.body.append(d)
const canvas=d.querySelector('canvas'),c=canvas.getContext('2d'),year=d.querySelector('select'),progress=d.querySelector('.rwprogress'),msg=d.querySelector('output')
const [pause,close,back,share,download,next]=d.querySelectorAll('button')
const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
let slides=[],i=0,time=0,last=0,frame,paused,blob,serial=0
const black='#101014',green='#ccff3e',white='#fff7e7',purple='#5325e7',orange='#ff4423',pink='#ffadf2'
const {character,poster}=window.ReflectionArt
function build(){
 const rows=list.filter(x=>x.stage!==0&&(!year.value||x.date.startsWith(year.value)))
 const groups=[2,0,1].map(k=>rows.filter(x=>x.kind===k))
 const [games,films,series]=groups
 const rated=rows.filter(x=>x.score).sort((a,b)=>b.score-a.score)
 const avg=rated.length?(rated.reduce((s,x)=>s+x.score,0)/rated.length).toFixed(1).replace('.',','):'—'
 const steam=year.value?[]:games.filter(x=>x.minutes>0).sort((a,b)=>b.minutes-a.minutes)
 const duration=m=>Math.floor(m/60).toLocaleString('ru')+' ч '+m%60+' мин'
 const total=duration(steam.reduce((s,x)=>s+x.minutes,0))
 const counts=['Игры','Фильмы','Сериалы'].map((name,j)=>[name,groups[j].length])
 const page=(colors,label,num,sub,lines)=>slides.push({colors,label,num,sub,lines})
 slides=[]
 page([green,black,purple],'МОЙ ДНЕВНИК',String(rows.length),'Игр, фильмов и сериалов',counts)
 if(steam.length)page([purple,white,pink],'STEAM  /  ПО ВРЕМЕНИ',Math.floor(steam.reduce((s,x)=>s+x.minutes,0)/60).toLocaleString('ru')+' ч','За всё время в Steam',steam.slice(0,3).map(x=>[x.name,duration(x.minutes)]))
 for(const [k,items] of groups.entries()){
  if(!items.length)continue
  const top=items.slice().sort((a,b)=>b.score-a.score||b.date.localeCompare(a.date)||(!year.value?(b.minutes||0)-(a.minutes||0):0))
  const done=items.filter(x=>x.stage===2).length
  page([[orange,black,white],[pink,black,purple],[black,white,green]][k],['ИГРЫ','ФИЛЬМЫ','СЕРИАЛЫ'][k],String(items.length),(k?'Досмотрено — ':'Пройдено — ')+done,top.slice(0,3).map(x=>[x.name,x.score?'★ '+x.score+'/10':x.stage===2?(k?'Посмотрел':'Прошёл'):k?'Смотрю':x.played?'Играл':'Играю']))
 }
 if(rated.length)page([green,black,orange],'МОИ ОЦЕНКИ',avg+'/10','Средняя по оценкам · '+rated.length,rated.slice(0,3).map(x=>[x.name,'★ '+x.score+'/10']))
 page([purple,white,green],'REFLECTION','WRAPPED','Мои итоги  /  '+(year.value||'всё время'),[...counts,...(steam.length?[['Steam',total]]:[]),...(rated.length?[['Средняя оценка',avg+'/10']]:[])])
 if(rows.length)slides.push(character(rows,year.value))
 progress.innerHTML='<i><b></b></i>'.repeat(slides.length)
 jump(0)
}
function text(str,x,y,size,color,max=920,align='left',display=false){
 c.fillStyle=color;c.textAlign=align;c.font=display?size+'px Archive,Impact,Arial':'900 '+size+'px Arial'
 c.fillText(str,x,y,max)
}
function paint(t,still=false){

 if(slides[i].tint)return poster(c,slides[i],year.value,slides.length)
 const {colors:[bg,ink,accent],label,num,sub,lines}=slides[i];const fin=num==='WRAPPED'
 const ease=n=>1-(1-Math.min(1,Math.max(0,n)))**4
 const enter=still||reduce?1:ease(t/700),phase=reduce||still?1:t/1000
 c.fillStyle=bg;c.fillRect(0,0,1080,1920)
 c.save();c.beginPath();c.rect(0,275,1080,656);c.clip();c.translate(550,604);c.rotate(-.27+phase*.14)
 for(let j=0;j<28;j++){
  const r=1-j/29
  c.rotate((.065+.031*Math.sin(phase+j*.1))*(1+i%3*.42))
  c.beginPath()
  if(i%3===1)c.roundRect(-600*r,-330*r,1200*r,660*r,90*r)
  else c.ellipse(0,0,635*r,310*r,0,0,Math.PI*2)
  c.fillStyle=j%2?bg:accent;c.fill()
 }
 c.restore()
 c.fillStyle=ink;c.fillRect(66,202,18,40)
 text(label,106,237,42,ink,705)
 text(String(i+1).padStart(2,'0')+' / 0'+slides.length,1010,235,34,ink,190,'right')
 c.save();c.translate(540,600+150*(1-enter));c.rotate(-.105)
 c.scale(.65+.35*enter,.65+.35*enter)
 c.fillStyle=ink;c.fillRect(-525,-169,1050,338)
 text(num,0,110,fin?223:267,bg,985,'center',true);c.restore()
 text(sub,66,1035,60,ink,950)
 const step=lines.length>3?121:182
 lines.forEach(([name,value],j)=>{
  const y=1100+j*step,appear=still||reduce?1:ease((t-150-j*85)/500)
  c.save();c.translate(120*(1-appear),y);c.globalAlpha=appear
  c.fillStyle=ink;c.fillRect(66,0,948,3)
  const v=String(value),w=Math.min(410,Math.max(100,v.length*30))
  const width=920-w
  let size=lines.length>3?51:56
  c.font='900 '+size+'px Arial'
  if(c.measureText(name).width>width&&name.includes(' ')){
   const words=name.split(' ');let a=words.shift()
   while(words.length>1&&a.length+words[0].length<name.length/2)a+=' '+words.shift()
   text(a,66,step*.43,42,ink,width);text(words.join(' '),66,step*.73,42,ink,width)
  }else text(name,66,step*.63,size,ink,width)
  text(v,1014,step*.63,50,ink,w,'right')
  c.restore()
 })
 text('REFLECTION.',66,1760,55,ink,400,'left',true)
 text(year.value||'ВСЁ ВРЕМЯ',1014,1757,36,ink,420,'right')
}
function stop(v){
 paused=v;pause.textContent=v?'▶':'Ⅱ';pause.setAttribute('aria-label',v?'Продолжить':'Пауза')
}
function jump(n){
 i=Math.min(slides.length-1,Math.max(0,n));time=0;last=performance.now();msg.value=''
 stop(reduce||i===slides.length-1);pause.hidden=i===slides.length-1
 back.disabled=!i;next.textContent=i===slides.length-1?'↺':'→'
 const x=slides[i]
 canvas.getAnimations().forEach(a=>a.cancel())
 if(x.tint&&!reduce)canvas.animate([{clipPath:'inset(48% 0)',transform:'scale(1.13)'},{clipPath:'inset(0)',transform:'scale(1)'}],{duration:680,easing:'cubic-bezier(.16,1,.3,1)'})
 canvas.setAttribute('aria-label',[x.label,x.num,x.sub,...x.lines.flat()].join(' · '))
 const id=++serial;blob=null;share.disabled=download.disabled=true;paint(1000,true)
 canvas.toBlob(b=>{if(id===serial){blob=b;share.disabled=download.disabled=false}},'image/png')
 if(!paused)paint(0,false)
}
function tick(now){
 if(!d.open)return
 if(!paused&&!document.hidden)time+=Math.max(0,Math.min(100,now-last))
 last=now
 if(time>=7500)jump(i+1)
 if(!paused)paint(time)
 Array.from(progress.children).forEach((el,j)=>el.firstChild.style.transform='scaleX('+(j<i||i===slides.length-1?1:j===i?time/7500:0)+')')
 frame=requestAnimationFrame(tick)
}
$('rewind').onclick=async()=>{
 if(syncBusy){$('rewind').querySelector('strong').textContent='Загрузка…';$('rewind').disabled=true;try{for(let n=0;n<160&&syncBusy;n++)await new Promise(r=>setTimeout(r,100))}finally{$('rewind').disabled=false;$('rewind').querySelector('strong').textContent='Мои итоги ↗'}}
 await document.fonts.load('80px Archive').catch(()=>{})
 year.replaceChildren(new Option('Всё время',''))
 for(const y of [...new Set(list.filter(x=>x.date&&x.stage!==0).map(x=>x.date.slice(0,4)))].sort().reverse())year.add(new Option(y,y))
 d.showModal();build();if(location.hash==='#character')jump(slides.length-1);frame=requestAnimationFrame(tick)
}
year.onchange=build
d.onclose=()=>{cancelAnimationFrame(frame);serial++;blob=null;slides=[];canvas.width=1080}
pause.onclick=()=>{if(paused&&i===slides.length-1)jump(0);else{stop(!paused);if(paused)paint(1000,true)}}
close.onclick=()=>d.close()
back.onclick=()=>jump(i-1)
next.onclick=()=>jump((i+1)%slides.length)
let start
canvas.onpointerdown=e=>{start=e.clientX;canvas.setPointerCapture(e.pointerId)}
canvas.onpointerup=e=>{const dx=e.clientX-start;const forward=Math.abs(dx)>32?dx<0:e.offsetX>canvas.clientWidth*.35;forward?next.click():back.click()}
d.onkeydown=e=>{if(e.target===year)return;if(e.key==='ArrowRight')next.click();if(e.key==='ArrowLeft')back.click()}
function save(){
 if(!blob){msg.value='Карточка готовится. Нажми ещё раз.';return}
 const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download='Reflection-Wrapped-'+(year.value||'all')+'-'+(i+1)+'.png';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
 msg.value='Карточка скачана. Прикрепи PNG к посту в Telegram.'
}
download.onclick=()=>{stop(true);paint(1000,true);save()}
share.onclick=async()=>{
 stop(true);paint(1000,true)
 if(!blob){msg.value='Карточка готовится. Нажми ещё раз.';return}
 const files=[new File([blob],'Reflection-Wrapped.png',{type:'image/png'})]
 try{if(navigator.canShare?.({files})){await navigator.share({files});return}}catch(e){if(e.name==='AbortError')return}
 save()
}
if(['#character','#wrapped'].includes(location.hash))$('rewind').click()
})()


