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
function character(rows,year){
 const game=rows.filter(x=>x.kind===2),screen=rows.filter(x=>x.kind!==2)
 const norm=x=>x.name.trim().toLowerCase().replaceAll('ё','е')
 const minutes=x=>year?0:Number(x.minutes)||0
 const rank=x=>Math.log2(1+minutes(x)/60)+(x.score||0)/2+(x.stage===2?1:0)
 const leader=game.slice().sort((a,b)=>rank(b)-rank(a)||norm(a).localeCompare(norm(b)))[0]
 const types=[
  ['ТАКТИК',/dota|counter-strike|siege|valorant|deadlock|league of legends|chess|цивилизац|civilization/],
  ['АРХИТЕКТОР',/garry.s mod|minecraft|terraria|sims|cities:|factorio|roblox/],
  ['СЦЕНАРИСТ',/sally face|walking dead|beyond:|life is strange|heavy rain|disco elysium|omori|detroit/],
  ['ВЫЖИВШИЙ',/outlast|cry of fear|darkwood|rust|silent hill|resident evil|forest|soma/]]
 const role=leader&&rank(leader)>0?(types.find(([,re])=>re.test(norm(leader)))?.[0]||'ИССЛЕДОВАТЕЛЬ'):leader?'ИГРОК':'ЗРИТЕЛЬ'
 const themes=[
 ['ТЁМНЫХ ИСТОРИЙ','Триллеры и криминальные драмы',/^(ты|барри|настоящий детектив|мой друг дамер|дом, который построил джек|таксист|стрингер|олдбой|машинист|бойцовский клуб|заводной апельсин|американский психопат|семь|семь грехов|остров проклятых|декстер|ганнибал|во все тяжкие|seven|se7en|fight club|true detective|you|barry)$/],
 ['ДРУГИХ МИРОВ','Фантастика и фэнтези',/дюна|интерстеллар|звездные войны|матрица|аватар|гарри поттер|властелин колец|черное зеркало|странные дела|interstellar|dune/],
 ['САТИРЫ','Сатира и комедии',/конь боджек|король комедии|офис|друзья|рик и морти|симпсоны|южный парк|brooklyn nine/],
 ['БОЛЬШОЙ ИГРЫ','Истории об амбициях и риске',/духless|социальная сеть|иллюзия обмана|волк с уолл|основатель|игра на понижение/]]
 const matches=themes.map(([title,desc,re],n)=>({title,desc,n,hits:screen.filter(x=>re.test(norm(x)))})).sort((a,b)=>b.hits.length-a.hits.length)
 const best=matches[0],strong=best.hits.length>=2&&best.hits.length>matches[1].hits.length
 const mood=strong?best.title:!screen.length?'ИГРОВЫХ МИРОВ':screen.filter(x=>x.kind===1).length>screen.length/2?'СЕРИАЛОВ':'БОЛЬШОГО ЭКРАНА'
 const gameLine=leader?[leader.name,minutes(leader)?Math.floor(minutes(leader)/60)+' ч '+minutes(leader)%60+' мин':'',leader.score?'★ '+leader.score+'/10':''].filter(Boolean).join('   /   '):'Пока без игр'
 const filmLine=strong?best.desc+'   '+best.hits.length+' из '+screen.length:'Фильмы — '+screen.filter(x=>!x.kind).length+'   /   Сериалы — '+screen.filter(x=>x.kind).length
 const examples=strong?best.hits.slice(0,2).map(x=>x.name).join('   +   '):''
 let seed=17
 for(const ch of rows.map(x=>[norm(x),x.kind,x.score,minutes(x)].join('|')).sort().join(';'))seed=(Math.imul(seed,31)+ch.charCodeAt(0))>>>0
 return {label:'МОЙ ХАРАКТЕР',num:role,sub:mood,lines:[[gameLine,filmLine,examples]],seed,tint:['#ff481f','#86a1ff','#ebff42','#ff98d5','#62ffcd'][strong?best.n:4]}
}
function poster(x){
 const paper='#fff2d6',ink='#101012',red=x.tint
 let s=x.seed
 const rnd=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)
 function rect(a,b,w,h,color){c.fillStyle=color;c.fillRect(a,b,w,h)}
 function dot(a,b,r,color){c.beginPath();c.arc(a,b,r,0,Math.PI*2);c.fillStyle=color;c.fill()}
 function path(data,color){c.fillStyle=color;c.fill(new Path2D(data))}
 rect(0,0,1080,1920,ink)
 text('REFLECTION.',62,225,65,paper,470,'left',true)
 text('WRAPPED  /  '+(year.value||'ALL TIME'),1018,219,33,red,470,'right')
 c.save();c.beginPath();c.rect(58,265,964,805);c.clip()
 rect(58,265,964,805,red)
 const rays=48+x.seed%64
 for(let j=0;j<rays;j++){
  c.save();c.translate(540,665);c.rotate(j*2*Math.PI/rays);rect(0,0,700,1+rnd()*6,ink);c.restore()
 }
 dot(540,665,375,ink);dot(540,665,318+(x.seed>>>8)%42,paper)
 for(let j=0;j<70;j++)rect(60,270+j*12,960,1+j*.05,ink)
 // Split mask: pixel arcade helmet and film-noir profile.
 path('M540 333 Q800 302 836 520 L810 738 L746 941 L601 1071 H540Z',ink)
 path('M546 383 L669 359 L799 481 L769 554 L805 601 L727 584 L575 636 L656 647 L754 616 L791 628 L735 665 L617 680 L676 716 L780 659 L726 863 L587 1002 L550 990 L651 912 L587 920 L714 790 L594 855 L637 804 L550 791 L584 760 L548 644Z',red)
 path('M577 643 Q669 551 790 611 Q678 714 577 643',ink)
 path('M608 632 Q681 587 763 614 Q682 668 608 632',paper)
 dot(690,624,30,ink);dot(683,618,8,paper)
 path('M547 549 L577 399 L646 384 L778 472 L713 456 L763 523 L684 490 L594 562Z',ink)
 path('M550 870 L674 835 L624 878 L551 889Z',ink)
 for(const [j,row] of ['000011111','001111111','011122222','111222222','112221111','122111111','121111111','111333111','111333311','111133311','111111111','011111111','001111211','001121212','000121212','000011111'].entries()){
  for(let k=0;k<9;k++)if(+row[k])rect(180+k*40,345+j*43,41,44,[null,ink,red,paper][+row[k]])
 }
 for(let j=0;j<52;j++){
  const a=rnd()*950+60,b=rnd()*790+268
  if(a<285||a>807)rect(a,b,10+rnd()*80,3+rnd()*13,rnd()>.5?ink:paper)
 }
 rect(536,265,7,805,paper)
 for(let j=0;j<12500;j++)rect(rnd()*1080,265+rnd()*805,2,2,rnd()>.5?'#0005':'#fff5')
 c.restore()
 const code=x.seed.toString(16).padStart(8,'0').toUpperCase()
 rect(58,1000,302,70,paper);text('RF  /  '+code,78,1047,32,ink,262)
 text(x.num,57,1270,217,paper,960,'left',true)
 text(x.sub,61,1410,140,red,950,'left',true)
 rect(62,1450,956,3,paper)
 const [game,film,examples]=x.lines[0]
 text('01   ИГРЫ',64,1514,30,red,210);text(game,300,1514,43,paper,710)
 text('02   КИНО',64,1604,30,red,210);text(film,300,1604,40,paper,710)
 if(examples)text(examples,300,1662,33,paper,710)
 rect(62,1710,956,3,paper)
 for(let j=0;j<76;j++)rect(62+j*5,1732,1+rnd()*4,40,paper)
 text('МОЙ ХАРАКТЕР   /   '+String(slides.length).padStart(2,'0'),1016,1766,32,paper,525,'right')
}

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

 if(slides[i].tint)return poster(slides[i])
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


