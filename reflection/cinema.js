/* The embed only receives an episode number, series id, and resume second.
   Account state and the player's message channel are kept separate. */
function createCinema({$,clock,mark,show,choose,startEpisode,record,warn,locked,isGuest,signalPlay,endSignal}) {
 const titles={
   sop:{background:'194/486526',tmdb:1398,year:'1999',genre:'Криминальная драма',desc:'Тони Сопрано управляет мафией Нью-Джерси. Дома его ждёт вторая семья. И только психотерапевт знает, чего он боится.'},
   dead:{background:'4/12055',tmdb:1402,year:'2010',genre:'Постапокалипсис',desc:'Рик Граймс просыпается в опустевшей больнице. Мир захватили ходячие мертвецы, а ему нужно найти жену и сына.'}
 }
 const provider='https://www.vidy.st',dialog=$('screen'),rail=$('rail')
 let catalog={},frame=null,last=null,warningTimer,sceneKey='',railKey='',cardKey='',launching=false
 const complete=m=>m.duration>0&&m.seconds>=m.duration-1
 const next=x=>x.episode<x.counts[x.season-1]?[x.season,x.episode+1]:x.season<x.counts.length?[x.season+1,1]:null
 const browseCache={}
 const title=(x,s=x.season,e=x.episode)=>catalog[x.id]?.[s+'.'+e]?.[0]||('Серия '+e)
 function still(x,s=x.season,e=x.episode){
   const path=catalog[x.id]?.[s+'.'+e]?.[2]
   return path?'https://static.tvmaze.com/'+path:'https://images.metahub.space/poster/small/'+x.art+'/img'
 }
 function setPic(img,src){
   if(img.src===src)return
   img.hidden=false
   img.onerror=()=>{img.hidden=true}
   img.src=src
 }
 function move(el){el.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})}
 function meter(el,m){
   const bar=el.querySelector('progress')
   bar.hidden=!m?.duration||!m.seconds
   bar.max=m?.duration||1;bar.value=m?.seconds||0
 }
 function cards(x,all){
   const id=all.map(t=>t.id+'.'+t.season+'.'+t.episode).join()
   if(cardKey!==id){
     cardKey=id
     $('shows').replaceChildren()
     for(const row of all){
       const btn=document.createElement('button')
       btn.dataset.id=row.id
       btn.innerHTML='<img alt=""><span class="roundPlay">▶</span><span class="cardText"><strong></strong><span></span></span><progress hidden></progress>'
       btn.querySelector('strong').textContent=row.title
       const image=btn.querySelector('img')
       image.onerror=()=>{image.onerror=null;image.src=still(row)}
       image.src='https://static.tvmaze.com/uploads/images/original_untouched/'+titles[row.id].background+'.jpg'
       btn.onclick=async()=>{
         if(show().id!==row.id){await choose(row.id);if(show().id===row.id)move($('billboard'))}
         else begin()
       }
       $('shows').append(btn)
     }
   }
   for(const [index,row] of all.entries()){
     const btn=$('shows').children[index],m=mark(row)
     btn.setAttribute('aria-pressed',String(x.id===row.id))
     btn.querySelector('.cardText span').textContent=row.season+' сезон · '+row.episode+' серия'+(m.seconds?' · '+clock(m.seconds):'')
     btn.setAttribute('aria-label',(x.id===row.id?'Смотреть ':'Выбрать ')+row.title)
     btn.querySelector('.roundPlay').textContent=x.id===row.id?'▶':'↗'
     RfTV.liveMark(btn,row.live,'Сейчас')
     meter(btn,m)
   }
 }
 function more(){
   $('leftEp').disabled=rail.scrollLeft<2
   $('rightEp').disabled=rail.scrollLeft+rail.clientWidth>=rail.scrollWidth-2
 }
 rail.addEventListener('scroll',more,{passive:true})
 addEventListener('resize',more)
 function drawRail(x,s){
   const k=x.id+'.'+s
   if(railKey!==k){
     railKey=k
     rail.replaceChildren()
     for(let e=1;e<=x.counts[s-1];e++){
       const b=document.createElement('button')
       b.className='episode'
       b.innerHTML='<span class="epStill"><img alt="" loading="lazy"><b></b><span>▶</span><em hidden></em><progress hidden></progress></span><strong></strong>'
       b.querySelector('b').textContent=String(e).padStart(2,'0')
       b.querySelector('strong').textContent=title(x,s,e)
       b.setAttribute('aria-label','Сезон '+s+', серия '+e+' · '+title(x,s,e))
       setPic(b.querySelector('img'),still(x,s,e))
       b.onclick=()=>begin(s,e)
       rail.append(b)
     }
     requestAnimationFrame(()=>{
       const current=rail.children[x.season===s?x.episode-1:0]
       if(current)rail.scrollLeft=current.offsetLeft-rail.firstChild.offsetLeft
       more()
     })
   }
   Array.from(rail.children).forEach((el,i)=>{
     el.setAttribute('aria-current',String(x.episode===i+1&&x.season===s))
     const point=x.bookmarks[s+'.'+(i+1)]
     meter(el,point)
     const detail=el.querySelector('em')
     detail.textContent=point?(complete(point)?'✓ Просмотрено':point.seconds?clock(point.seconds):''):''
     detail.hidden=!detail.textContent
   })
 }
 function draw(x,all){
   const data=titles[x.id],m=mark(x)
   if(!data)return
   $('account').hidden=isGuest()
   $('shelfLabel').hidden=!!x.live
   RfTV.liveMark($('seriesBrand'),x.live)
   if(sceneKey!==x.id){
     sceneKey=x.id
     $('billboard').dataset.show=x.id
     const scene=$('scene'),logo=$('wordmark')
     scene.classList.remove('loaded')
     scene.onload=()=>scene.classList.add('loaded')
     scene.onerror=()=>{scene.onerror=null;scene.src=still(x)}
     scene.src='https://images.metahub.space/background/'+(innerWidth<600?'medium':'large')+'/'+x.art+'/img'
     logo.classList.remove('loaded')
     logo.onload=()=>logo.classList.add('loaded')
     setPic(logo,'https://images.metahub.space/logo/medium/'+x.art+'/img')
     $('title').textContent=x.title
     $('seriesName').textContent=x.title
     $('rateSeries').href=$('endReview').href='./larp.html#rate='+x.id
     $('year').textContent=data.year
     $('seasons').textContent=x.counts.length+' сезонов'
     $('genre').textContent=data.genre
     $('synopsis').textContent=data.desc
     $('seasonPicker').replaceChildren(...x.counts.map((_,i)=>new Option('Сезон '+(i+1),i+1)))
     $('seasonPicker').value=x.season
   }
   if(browseCache[x.id]!==x.season+'.'+x.episode){
     $('seasonPicker').value=x.season
     browseCache[x.id]=x.season+'.'+x.episode
   }
   $('code').textContent=x.season+' сезон · '+x.episode+' серия'
   $('epName').textContent=title(x)
   $('position').textContent=m.seconds?clock(m.seconds):''
   $('settingsName').textContent=x.title
   $('start').querySelector('span').textContent=complete(m)?(next(x)?'Следующая':'Сначала'):m.seconds?'Продолжить':'Смотреть'
   cards(x,all)
   drawRail(x,Number($('seasonPicker').value))
 }
 function message(text){$('playerStatus').textContent=text}
 function save(force=false){
   if(isGuest()||!last||!frame||locked())return
   if(!force&&Math.abs(last.seconds-last.sent)<6)return
   if(last.seconds===last.sent&&last.duration===last.savedDuration)return
   last.sent=last.seconds;last.savedDuration=last.duration
   record({seconds:last.seconds,duration:last.duration})
 }
 function clear(){
   endSignal()
   clearTimeout(warningTimer)
   clearTimeout(stageTimer)
   $('waiting').hidden=true
   last=null
   frame=null
   $('stage').replaceChildren()
 }
 let sleepAt=0,sleepTimer=0,stageTimer=0
 function resetSleep(){
   sleepAt=0;clearTimeout(sleepTimer);$('nap').value='0'
 }
 function checkSleep(){
   if(!sleepAt)return
   clearTimeout(sleepTimer)
   const left=sleepAt-Date.now()
   if(left>0){sleepTimer=setTimeout(checkSleep,left);return}
   close()
   $('saved').textContent='Таймер сна сработал'
 }
 $('nap').onchange=()=>{
   const minutes=Number($('nap').value)
   resetSleep()
   if(minutes){
     $('nap').value=String(minutes)
     sleepAt=Date.now()+minutes*60000;checkSleep()
   }
 }
 document.addEventListener('visibilitychange',checkSleep)
 addEventListener('pageshow',checkSleep)
 function dismiss(keepTimer=false){
   if(!keepTimer)resetSleep()
   clear()
   if(dialog.open)dialog.close()
 }
 function close(){save(true);dismiss()}
 function mount(startAt){
   clear()
   const x=show(),info=titles[x.id]
   $('playingTitle').textContent=x.title
   $('playingSub').textContent=x.season+' сезон · '+x.episode+' серия · '+title(x)
   $('playNext').disabled=x.season===x.counts.length&&x.episode===x.counts.at(-1)
   if(!dialog.open)dialog.showModal()
   $('endCard').hidden=true
   const url=new URL('/tv/'+info.tmdb+'/'+x.season+'/'+x.episode,provider)
   url.search=new URLSearchParams({color:'ff3926',autoplay:'true',progress:String(startAt),nextEpisode:'false',episodeSelector:'false',autoplayNextEpisode:'false'})
   frame=document.createElement('iframe')
   frame.allow='autoplay; fullscreen; encrypted-media; picture-in-picture'
   frame.referrerPolicy='no-referrer'
   frame.allowFullscreen=true
   frame.title=x.title+' · '+$('code').textContent
   frame.src=url.href
   $('waiting').hidden=false
   stageTimer=setTimeout(()=>{$('waiting').hidden=true},8500)
   $('stage').append(frame)
   message('Загрузка · '+clock(startAt))
   warningTimer=setTimeout(()=>message('Долго загружается? Нажми ▶ в плеере или «Повторить».'),45000)
 }
 async function begin(s,e){
   if(launching||locked())return
   launching=true
   try{
     if(dialog.open){save(true);dismiss(true)}
     const ok=await startEpisode(s,e)
     if(!ok||locked()){resetSleep();return}
     const m=mark(show())
     mount(m.duration&&m.seconds>=m.duration-1?0:m.seconds)
   }catch{warn('Не удалось открыть серию. Проверь подключение.')}
   finally{launching=false}
 }
 addEventListener('message',event=>{
   if(!frame||!frame.isConnected||event.origin!==provider||event.source!==frame.contentWindow||!dialog.open)return
   let data=event.data
   if(typeof data==='string'){try{data=JSON.parse(data)}catch{return}}
   if(data?.type==='MEDIA_DATA'||data?.type==='PLAYER_EVENT')$('waiting').hidden=true
   if(data?.type!=='PLAYER_EVENT')return
   const d=data.data,x=show()
   if(!d||!['play','timeupdate','pause','ended'].includes(d.event))return
   if((d.season!=null&&Number(d.season)!==x.season)||(d.episode!=null&&Number(d.episode)!==x.episode))return
   if(d.event==='pause'||d.event==='ended')endSignal()
   const time=d.timestamp??d.currentTime, duration=Math.ceil(d.duration)
   if(!Number.isFinite(time)||!Number.isFinite(duration)||duration<60||duration>86400||time<0||time>duration)return
   if(!last&&time<1&&mark(x).seconds>5&&d.event!=='ended')return
   if(!isGuest()&&(d.event==='play'||d.event==='timeupdate'))signalPlay(time,d.event==='play')
   clearTimeout(warningTimer)
   if(!last)last={sent:mark(x).seconds,savedDuration:mark(x).duration}
   last.seconds=d.event==='ended'?duration:Math.floor(time)
   last.duration=duration
   save(d.event==='pause'||d.event==='ended')
   if(d.event==='ended'){
     $('endCard').hidden=false
     $('endNext').hidden=!next(x)
     $('endText').textContent=next(x)?'Дальше · '+title(x,...next(x)):'Сериал досмотрен'
   }
   message((d.event==='ended'?'Серия закончилась · ':'')+clock(last.seconds)+' / '+clock(duration)+(isGuest()?'':'  ·  '+$('saved').textContent))
 })
 function setSync(text){
   if(frame&&last)message(clock(last.seconds)+' / '+clock(last.duration)+'  ·  '+text)
 }
 $('closePlayer').onclick=close
 dialog.oncancel=e=>{e.preventDefault();close()}
 $('restart').onclick=()=>mount(0)
 $('retry').onclick=()=>mount(last?.seconds??mark(show()).seconds)
 $('playNext').onclick=()=>{
   const x=show()
   if(x.episode<x.counts[x.season-1])begin(x.season,x.episode+1)
   else if(x.season<x.counts.length)begin(x.season+1,1)
 }
 $('endNext').onclick=()=>$('playNext').click()
 $('endClose').onclick=close
 $('start').onclick=()=>{
   const x=show(),target=next(x)
   if(complete(mark(x))&&target)begin(...target)
   else begin()
 }
 $('browse').onclick=()=>move($('episodes'))
 $('settings').onclick=()=>{$('marks').open=true;move($('marks'))}
 $('seasonPicker').onchange=()=>drawRail(show(),Number($('seasonPicker').value))
 for(const [id,direction] of [['leftEp',-1],['rightEp',1]])$(id).onclick=()=>rail.scrollBy({left:direction*(rail.clientWidth*.85),behavior:'smooth'})
 $('profile').onclick=()=>{$('userMenu').hidden=!$('userMenu').hidden;$('profile').setAttribute('aria-expanded',String(!$('userMenu').hidden))}
 document.addEventListener('click',e=>{if(!e.target.closest('#account')){$('userMenu').hidden=true;$('profile').setAttribute('aria-expanded','false')}})
 async function init(){
   try{
     const r=await fetch('./episodes.json?v=2',{credentials:'omit'})
     if(r.ok)catalog=await r.json()
   }catch{}
 }
 function seasonCounts(id){
   if(!Object.hasOwn(titles,id))return []
   const counts=[]
   for(const k of Object.keys(catalog[id]||{})){
     const [season,episode]=k.split('.').map(Number)
     counts[season-1]=Math.max(episode,counts[season-1]||0)
   }
   return counts
 }
 return {draw,init,save,dismiss,setSync,seasonCounts,open:()=>dialog.open}
}
