(()=>{
 const $=s=>document.querySelector(s)
 const movies=[['Интерстеллар','Дюна','Матрица'],['Конь БоДжек','Друзья','Офис'],['Семь','Таксист','Машинист']]
 const canvas=$('.print canvas'),ctx=canvas.getContext('2d')
 const buttons=id=>Array.from(document.querySelectorAll('#'+id+' button'))
 let game=0,theme=0,raf
 function draw(){
  const time=Number($('#hours').value)
  $('output').textContent=time+' ч'
  const data=[{name:buttons('games')[game].textContent,kind:2,stage:1,minutes:time*60},...movies[theme].map(name=>({name,kind:theme===1?1:0,stage:2}))]
  const x=ReflectionArt.character(data,'')
  ReflectionArt.poster(ctx,x,'DEMO',1)
  $('.result').textContent=x.num+' '+x.sub
  canvas.setAttribute('aria-label',x.num+' '+x.sub+', '+x.lines[0].join(', '))
  $('.print').style.setProperty('--tint',x.tint)
  for(const [key,n] of [['games',game],['themes',theme]])buttons(key).forEach((el,j)=>el.setAttribute('aria-pressed',j===n))
 }
 for(const key of ['games','themes'])buttons(key).forEach((btn,j)=>btn.onclick=()=>{
  if(key==='games')game=j
  else theme=j
  draw()
  if(!matchMedia('(prefers-reduced-motion: reduce)').matches)canvas.animate([{scale:.94,rotate:'-6deg'},{scale:1,rotate:'0deg'}],{duration:320,easing:'ease-out'})
 })
 $('#hours').oninput=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(draw)}
 $('#savePrint').onclick=()=>{
  draw()
  canvas.toBlob(file=>{
   if(!file)return
   const a=document.createElement('a')
   a.href=URL.createObjectURL(file);a.download='Reflection-Poster.png';a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),30000)
  })
 }
 draw();document.fonts.load('80px Archive').then(draw,draw)
})()
