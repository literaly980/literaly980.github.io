// Both the diary and the public demo pass their own data. No storage or network access.
window.ReflectionArt=(()=>{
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
function poster(c,x,period,total){
function text(str,x,y,size,color,max=920,align='left',display=false){
 c.fillStyle=color;c.textAlign=align;c.font=display?size+'px Archive,Impact,Arial':'900 '+size+'px Arial'
 c.fillText(str,x,y,max)
}

 const paper='#fff2d6',ink='#101012',red=x.tint
 let s=x.seed
 const rnd=()=>((s=Math.imul(s,1664525)+1013904223>>>0)/4294967296)
 function rect(a,b,w,h,color){c.fillStyle=color;c.fillRect(a,b,w,h)}
 function dot(a,b,r,color){c.beginPath();c.arc(a,b,r,0,Math.PI*2);c.fillStyle=color;c.fill()}
 function path(data,color){c.fillStyle=color;c.fill(new Path2D(data))}
 rect(0,0,1080,1920,ink)
 text('REFLECTION.',62,225,65,paper,470,'left',true)
 text('WRAPPED  /  '+(period||'ALL TIME'),1018,219,33,red,470,'right')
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
 text('МОЙ ХАРАКТЕР   /   '+String(total).padStart(2,'0'),1016,1766,32,paper,525,'right')
}

return {character,poster}
})()
