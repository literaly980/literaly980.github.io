/* The embed only receives an episode number, series id, and resume second.
   Account state and the player's message channel are kept separate. */
function createCinema({$,clock,mark,show,choose,startEpisode,ownEpisode,record,warn,locked,isGuest,signalPlay,endSignal}) {
 const titles={
   sop:{background:'194/486526',tmdb:1398,year:'1999',genre:'Криминальная драма',desc:'Тони Сопрано управляет мафией Нью-Джерси. Дома его ждёт вторая семья. И только психотерапевт знает, чего он боится.'},
   dead:{background:'4/12055',tmdb:1402,year:'2010',genre:'Постапокалипсис',desc:'Рик Граймс просыпается в опустевшей больнице. Мир захватили ходячие мертвецы, а ему нужно найти жену и сына.'}
 }
 const provider='https://www.vidy.st',dialog=$('screen'),rail=$('rail')
 let catalog={},frame=null,last=null,warningTimer,sceneKey='',railKey='',cardKey='',launching=false
 const complete=m=>m.duration>0&&m.seconds>=m.duration-1
 const next=x=>x.episode<x.counts[x.season-1]?[x.season,x.episode+1]:x.season<x.counts.length?[x.season+1,1]:null
 const previous=x=>x.episode>1?[x.season,x.episode-1]:x.season>1?[x.season-1,x.counts[x.season-2]]:null
 const captions=createCaptions($)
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
       const art=titles[row.id]?.background
       image.src=art?'https://static.tvmaze.com/uploads/images/original_untouched/'+art+'.jpg':still(row)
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
   const data=titles[x.id]||{year:'',genre:'Сериал',desc:''},m=mark(x)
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

 // Intro timing is episode-specific. Don't count from page load or playerReady:
 // connecting, pre-roll and buffering can all take longer than the opening.
 let openings={},openingTask=null,openingTarget=0,openingTimeout=0,openingStart=0,seekPending=false
 const opening=$('skipIntro'),fileOpening=$('skipFileIntro'),fileVideo=$('film')
 function loadOpenings(){
   if(!openingTask)openingTask=fetch('./intro-marks.json?v=intro1',{credentials:'omit'})
     .then(r=>r.ok?r.json():Promise.reject())
     .then(data=>{openings=data;updateFileOpening()})
     .catch(()=>{openingTask=null})
 }
 function introRange(x,duration,source){
   const parts=openings[x?.id]?.[x?.season+'.'+x?.episode]
   if(!Array.isArray(parts)||!Number.isFinite(duration)||duration<60)return null
   const [start,end,seconds,refStart,refEnd,refSeconds]=parts
   let from=start,to=end
   const dist=Math.abs(duration-seconds)
   // PAL versions and alternate cuts may have a different cold open.
   if(dist>3&&refSeconds>0&&Math.abs(duration-refSeconds)<=3){
     from=refStart;to=refEnd
   }else if(dist>3&&Math.abs(duration-seconds*24/25.025)<=3){
     from*=duration/seconds;to*=duration/seconds
   }else if(dist>3&&(source==='file'||source==='original')){
     // Unknown edits should never jump past the first scene.
     return null
   }
   if(!Number.isFinite(from)||!Number.isFinite(to)||from<0||to-from<8||to>duration-1)return null
   return [from,Math.floor(to)]
 }
 function hideOpening(){
   clearTimeout(openingTimeout)
   opening.hidden=true;openingTarget=0
 }
 function paintOpening(button,from,to,time,running){
   const remaining=to-time
   button.hidden=false
   const bar=button.querySelector('i')
   if(bar.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
     for(const a of bar.getAnimations())a.cancel()
     bar.animate([{transform:'scaleX('+remaining/(to-from)+')'},{transform:'scaleX(0)'}],
       {duration:remaining*1000,fill:'forwards'}).playbackRate=running?1:0
   }
 }
 function updateOpening(t,event,duration){
   if(event==='ended'||finished||!frame?.isConnected||!dialog.open||document.hidden){hideOpening();return}
   const bounds=introRange(show(),duration,voice)
   if(!bounds||t>=bounds[1]||(!last&&resumeAt>=bounds[1]&&t+.5<resumeAt)){
     hideOpening();return
   }
   const [from,to]=bounds
   if(t<from){
     hideOpening()
     // This embed only reports about once a minute. Bridge a short gap
     // from a real progress event if the whole opening could be missed.
     // A newer report, a hidden tab or a new frame invalidates this timer.
     const gap=from-t
     if(voice==='ru'&&event==='timeupdate'&&t>0&&gap<=36&&to-t<=66){
       const player=frame,anchor=performance.now()
       openingTimeout=setTimeout(()=>{
         if(player!==frame||document.hidden||locked()||finished||!frame?.isConnected)return
         const estimate=t+(performance.now()-anchor)/1000
         if(estimate>=from&&estimate<to)updateOpening(estimate,'estimated',duration)
       },(gap+.35)*1000)
     }
     return
   }
   const paused=event==='pause'
   const same=!opening.hidden&&openingTarget===to
   openingTarget=to
   clearTimeout(openingTimeout)
   const now=performance.now()
   if(!same||now-openingStart>800||paused){
     openingStart=now
     paintOpening(opening,from,to,t,!paused)
   }
   if(!paused)openingTimeout=setTimeout(hideOpening,(to-t)*1000)
 }
 opening.onclick=()=>{
   const to=openingTarget
   if(!to||opening.hidden||launching||locked()||finished||!frame?.isConnected||!dialog.open)return
   hideOpening()
   save(true)
   mount(to,true)
   message('После заставки · '+clock(to))
 }
 function updateFileOpening(){
   const range=introRange(show(),fileVideo.duration,'file'),t=fileVideo.currentTime
   if(!range||fileVideo.seeking||fileVideo.ended||fileVideo.error||!fileVideo.hasAttribute('src')||
      t<range[0]||t>=range[1]){
     fileOpening.hidden=true;return
   }
   paintOpening(fileOpening,range[0],range[1],t,!fileVideo.paused)
 }
 for(const evt of ['timeupdate','playing','pause','seeked','loadedmetadata','durationchange'])
   fileVideo.addEventListener(evt,updateFileOpening)
 for(const evt of ['seeking','emptied','ended','error'])
   fileVideo.addEventListener(evt,()=>{fileOpening.hidden=true})
 fileOpening.onclick=()=>{
   const range=introRange(show(),fileVideo.duration,'file'),t=fileVideo.currentTime
   if(!range||fileOpening.hidden||fileVideo.seeking||t<range[0]||t>=range[1])return
   fileOpening.hidden=true;fileVideo.currentTime=range[1]
 }
 document.addEventListener('visibilitychange',()=>{
   if(document.hidden)hideOpening()
   else updateFileOpening()
 })


 // A single deadline per finished episode, even when the embed echoes "ended".
 const ending=$('endCard')
 let tick=0,deadline=0,finished=false
 function cancelNext(reason='Автопереход отменён'){
   clearTimeout(tick);deadline=0
   $('autoCancel').hidden=true
   $('endClock').hidden=true
   $('endNote').textContent=reason
 }
 function resetNext(){
   cancelNext('')
   finished=false
   ending.hidden=true
 }
 function countNext(){
   clearTimeout(tick)
   if(!deadline||!dialog.open||!frame||ending.hidden||locked())return
   if(document.hidden||sleepAt||$('epBox').open||$('ccBox').open||$('nativeBox').open||$('voiceBox')?.open){
     cancelNext(sleepAt?'Таймер сна включён':'Автопереход на паузе')
     return
   }
   const remaining=Math.max(0,deadline-performance.now())
   const seconds=Math.ceil(remaining/1000)
   $('endSeconds').textContent=seconds
   $('endArc').setAttribute('stroke-dashoffset',String(100-remaining/80))
   if(remaining>0){
     tick=setTimeout(countNext,Math.min(remaining,80))
     return
   }
   cancelNext('Открываю…')
   skip(next)
 }
 function showEnding(x){
   hideOpening()
   if(finished)return
   finished=true
   clearTimeout(warningTimer)
   const target=next(x)
   $('endNext').hidden=!target
   $('endText').textContent=target?title(x,...target):'Сериал досмотрен'
   $('endKicker').textContent=target?'Дальше · Сезон '+target[0]+' · Серия '+target[1]:x.title
   $('endReview').hidden=isGuest()
   $('endReview').classList.toggle('guestReview',isGuest())
   if(target)setPic($('nextStill'),still(x,...target))
   else $('nextStill').hidden=true
   ending.hidden=false
   if(frame===document.fullscreenElement)document.exitFullscreen().catch(()=>{})
   hideOffer()
   if(voice!=='original'){frame.remove();$('waiting').hidden=true}
   if(!target){cancelNext('Это была последняя серия');return}
   $('autoCancel').hidden=false
   $('endClock').hidden=false
   $('endNote').textContent='До следующей серии'
   deadline=performance.now()+8000
   countNext()
   if(deadline)$('autoCancel').focus({preventScroll:true})
 }
 $('autoCancel').onclick=()=>{cancelNext();$('endNext').focus({preventScroll:true})}
 document.addEventListener('visibilitychange',()=>{if(deadline&&document.hidden)cancelNext()})
 addEventListener('pagehide',()=>{if(deadline)cancelNext()})
 for(const id of ['epMenu','ccMenu','voiceMenu','nap']){
   $(id)?.addEventListener('click',()=>{if(deadline)cancelNext()})
 }
 $('nap').addEventListener('change',()=>{if(deadline)cancelNext()})



 // Keep the language preference on this device and scoped to one show.
 const dubSite='https://soprano-online.org',dubFrame='https://kurolesya.link',multiSite='https://api.ninsel.ws'
 let hook=0,offerTimer
 let voice='',resumeAt=0,soon=false,subtitleTimer,preferred={},nativeId=null
 function getVoice(x){
   let choice=preferred[x.id]
   try{choice=choice||localStorage.getItem('rf.audio.v2.'+x.id)}catch{}
   if(choice==='original'&&titles[x.id]?.tmdb){
     // The old S05E04 transfer actually plays S05E01.
     if(x.id==='sop'&&x.season===5&&x.episode===4)return 'ru'
     return choice
   }
   if(choice==='ru'||x.id!=='sop')return 'ru'
   return 'goblin'
 }
 function playbackURL(x,startAt){
   voice=getVoice(x)
   resumeAt=startAt
   soon=false;nativeId=null;hook=0
   const label=voice==='goblin'?'Пучков':voice==='ru'?'Русская':'Оригинал'
   $('voiceLabel').textContent=label
   $('voiceMenu').title='Озвучка · '+label
   $('voiceMenu').setAttribute('aria-label',$('voiceMenu').title)
   $('voiceMenu').dataset.ru=String(voice!=='original')
   if(voice==='ru'){
     $('ccLang').textContent=''
     $('ccMenu').dataset.active='no'
     $('ccMenu').title='Субтитры в видео'
     $('ccMenu').setAttribute('aria-label',$('ccMenu').title)
     $('ccMenu').setAttribute('aria-controls','nativeBox')
     const kp={sop:79848,dead:508161}[x.id]
     const url=new URL('/embed/'+(kp?'kp/'+kp:'imdb/'+encodeURIComponent(x.art)),multiSite)
     url.search=new URLSearchParams({season:x.season,episode:x.episode,time:startAt,autoplay:'1'})
     return url
   }
   $('ccMenu').setAttribute('aria-controls','ccBox')
   captions.load(x,startAt,voice)
   if(voice==='goblin'){
     const url=new URL('/api/player.php',dubSite)
     url.search=new URLSearchParams({season:x.season,episode:x.episode,provider:'veoveo'})
     return url
   }
   const url=new URL('/tv/'+titles[x.id].tmdb+'/'+x.season+'/'+x.episode,provider)
   url.search=new URLSearchParams({color:'ff3926',autoplay:'true',progress:String(startAt),nextEpisode:'false',episodeSelector:'false',autoplayNextEpisode:'false'})
   return url
 }
 function hideOffer(){
   clearTimeout(offerTimer);$('voiceHelp').hidden=true
 }
 $('voiceHelp').onclick=()=>$('voiceMenu').click()
 $('voiceMenu').onclick=()=>{
   const x=show(),choices=$('voiceChoices'),at=finished?0:last?.seconds??resumeAt
   const badCut=x.id==='sop'&&x.season===5&&x.episode===4
   choices.replaceChildren()
   function option(key,name,detail){
     const b=document.createElement('button')
     b.dataset.voice=key
     b.setAttribute('aria-pressed',String(key===voice))
     b.innerHTML='<span></span><small></small>'
     b.firstChild.textContent=name;b.lastChild.textContent=detail
     b.onclick=()=>{
       $('voiceBox').close()
       if(key===voice||launching||locked())return
       preferred[x.id]=key
       try{localStorage.setItem('rf.audio.v2.'+x.id,key)}catch{}
       save(true)
       mount(finished?0:last?.seconds??resumeAt)
     }
     choices.append(b)
   }
   if(x.id==='sop')option('goblin','Дмитрий Пучков · Гоблин','Одноголосый перевод · русские субтитры по кнопке CC')
   option('ru',x.id==='dead'?'LostFilm и другие озвучки':x.id==='sop'?'Другой плеер · озвучки и оригинал':'Русская озвучка',
     (at?'С '+clock(at)+' · ':'')+(x.id==='sop'?'Пучкова можно выбрать в меню звука, если дорожка доступна':'Выбор дорожки и субтитров внутри видео'))
   if(!badCut&&titles[x.id]?.tmdb)option('original','Оригинал','Английская дорожка · субтитры по кнопке CC')
   $('voiceBox').showModal()
 }
 function accepts(origin){
   if(voice==='goblin')return origin===dubFrame||origin===dubSite
   return origin===(voice==='ru'?multiSite:provider)
 }
 // Normalize the public events of each embedded player. Never persist an
 // estimated playhead and never count the early credits notification as an end.
 function dubbed(data){
   if(!data||typeof data!=='object')return
   const x=show(),goblin=voice==='goblin'
   const name=goblin?data.eventName:data.event
   const ready=goblin?data.__vv==='ready'||name==='episodeVariantChanged':name==='playerReady'
   if((ready||name==='startWatching')&&!last&&!finished){
     $('waiting').hidden=true
     clearTimeout(warningTimer)
     message($('voiceLabel').textContent+(resumeAt?' · Место '+clock(resumeAt):'')+' · '+(goblin?'CC над видео':'Озвучка и CC в видео'))
   }
   if(!goblin&&name==='playerReady'&&!hook){
     hook=1;frame.contentWindow.postMessage('playlist hook',multiSite)
   }
   if(name==='startWatching'){
     hook=2;hideOffer()
     nativeId=data.id
     if(!isGuest())signalPlay(resumeAt,true)
   }
   if(['pause','waiting','seeking','adStart'].includes(name))hideOpening()
   if(name==='endedSoon'){hideOpening();soon=true;return}
   const changed=name===(goblin?'episodeChanged':'changeEpisode')
   const progress=goblin?data.payload:data
   if(name===(goblin?'timeProgressChanged':'viewProgress')){
     if(!goblin&&nativeId!=null&&data.id!=null&&nativeId!==data.id)return
     const currentTime=Number(goblin?progress?.currentTime:progress.time),duration=Number(progress?.duration)
     if(!Number.isFinite(currentTime)||!Number.isFinite(duration)||duration<60||duration>86400||currentTime<0||currentTime>duration)return
     hideOffer()
     if(duration-currentTime>90)soon=false
     return {event:'timeupdate',currentTime,duration}
   }
   if(!changed&&name!=='ended')return
   const target=next(x)
   const s=Number(data.season),e=Number(data.episode)
   if(changed&&!goblin&&s===x.season&&e===x.episode)return
   if(changed&&(!(soon||last&&last.duration-last.seconds<=16)||
       (!goblin&&target&&(s!==target[0]||e!==target[1])))){
     if(!goblin&&Number.isInteger(s)&&Number.isInteger(e)&&e>0&&e<=x.counts[s-1])begin(s,e)
     else{
       save(true);clear();message('Выбери серию в меню «Серии» над видео.')
       $('epMenu').click()
     }
     return
   }
   const duration=last?.duration||Math.ceil(Number(data.duration))||mark(x).duration
   if(!duration){endSignal();showEnding(x);message('Серия закончилась');return}
   return {event:'ended',currentTime:duration,duration}
 }
 function syncCaptions(t,event,duration){
   if(voice==='ru')return
   captions.time(t,event,duration)
   clearInterval(subtitleTimer)
   if(voice!=='goblin'||event!=='timeupdate')return
   // The voice-over player publishes an actual timestamp every ten seconds.
   // Interpolate display only. Hide the line when reports stop (pause/buffering).
   const anchor=performance.now()
   subtitleTimer=setInterval(()=>{
     const elapsed=(performance.now()-anchor)/1000
     if(elapsed>10.7||t+elapsed>=duration){
       clearInterval(subtitleTimer);captions.time(t,'ended',duration)
     }else captions.time(t+elapsed,'timeupdate',duration)
   },120)
 }

 function clear(){
   hideOpening()
   clearInterval(subtitleTimer)
   hideOffer()
   resetNext()
   captions.clear()
   for(const box of [$('epBox'),$('ccBox'),$('voiceBox'),$('nativeBox')])if(box.open)box.close()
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
   if(document.fullscreenElement===$('projection'))document.exitFullscreen().catch(()=>{})
   if(dialog.open)dialog.close()
 }
 function close(){save(true);dismiss()}
 function mount(startAt,fromIntro=false){
   clear()
   const x=show()
   $('playingTitle').textContent=x.title
   $('playingSub').textContent=x.season+' сезон · '+x.episode+' серия · '+title(x)
   updateButtons(x)
   if(!dialog.open)dialog.showModal()
   $('endCard').hidden=true
   seekPending=fromIntro
   let url=playbackURL(x,startAt)
   if(voice==='goblin'&&fromIntro){
     url=new URL('https://khpet27.ru/drop/intro')
     url.search=new URLSearchParams({s:x.season,e:x.episode,t:startAt})
   }
   frame=document.createElement('iframe')
   frame.allow=voice==='goblin'
     ? ['autoplay','fullscreen','encrypted-media','picture-in-picture'].map(p=>p+' '+dubFrame).join('; ')
     : 'autoplay; fullscreen; encrypted-media; picture-in-picture'
   if(voice!=='original')frame.setAttribute('sandbox','allow-scripts allow-same-origin allow-presentation')
   frame.referrerPolicy=voice==='goblin'?'origin':'no-referrer'
   frame.allowFullscreen=true
   frame.title=x.title+' · '+$('playingSub').textContent
   frame.src=url.href
   $('waiting').hidden=false
   if(voice!=='original')offerTimer=setTimeout(()=>{
     if(!dialog.open||finished||!frame||last||nativeId!=null)return
     message(voice==='goblin'?'Нажми ▶ или выбери другой плеер':'Долгая загрузка?')
     $('voiceHelp').hidden=false
   },20000)
   stageTimer=setTimeout(()=>{$('waiting').hidden=true},8500)
   $('stage').append(frame)
   message('Загрузка · '+clock(startAt))
   warningTimer=setTimeout(()=>message('Долго загружается? Нажми ▶ или перезагрузи серию кнопкой ↻.'),45000)
 }
 async function begin(s,e,embedOnly=false){
   if(launching||locked())return
   launching=true
   const switching=dialog.open
   try{
     if(switching){
       save(true);clear()
       $('endCard').hidden=true
       $('waiting').hidden=false
       message('Переключаю серию…')
       for(const id of ['playNext','playPrev','epMenu','ccMenu','voiceMenu','retry','restart','wide'])$(id).disabled=true
     }
     const ok=await startEpisode(s,e)
     if(switching&&!dialog.open)return
     if(!ok||locked()){dismiss();if(!locked()&&$('msg').textContent)move($('msg'));return}
     if(!isGuest()&&!embedOnly){
       const use=await ownEpisode()
       if(locked()||(switching&&!dialog.open))return
       if(use){
         if(switching)dismiss()
         use()
         return
       }
     }
     const m=mark(show())
     mount(m.duration&&m.seconds>=m.duration-1?0:m.seconds)
   }catch{dismiss();warn('Не удалось открыть серию. Проверь подключение.')}
   finally{launching=false}
 }
 addEventListener('message',event=>{
   if(!frame||!frame.isConnected||!accepts(event.origin)||event.source!==frame.contentWindow||!dialog.open)return
   let data=event.data
   if(voice==='ru'&&data==='playlist hooked'&&hook===1){
     hook=2;frame.contentWindow.postMessage('playlist hooked play',multiSite);return
   }
   if(typeof data==='string'){try{data=JSON.parse(data)}catch{return}}
   if(voice!=='original')data={type:'PLAYER_EVENT',data:dubbed(data)}
   if(data?.type==='MEDIA_DATA'||data?.type==='PLAYER_EVENT')$('waiting').hidden=true
   if(data?.type!=='PLAYER_EVENT')return
   const d=data.data,x=show()
   if(!d||!['play','timeupdate','pause','ended'].includes(d.event))return
   if((d.season!=null&&Number(d.season)!==x.season)||(d.episode!=null&&Number(d.episode)!==x.episode))return
   if(d.event==='pause'||d.event==='ended')endSignal()
   const time=d.timestamp??d.currentTime, duration=Math.ceil(d.duration)
   if(!Number.isFinite(time)||!Number.isFinite(duration)||duration<60||duration>86400||time<0||time>duration)return
   if(finished){
     if(d.event!=='play'||time>duration-2)return
     resetNext()
   }
   if(time>=resumeAt-1)seekPending=false
   updateOpening(time,d.event,d.duration)
   syncCaptions(time,d.event,d.duration)
   if(voice==='goblin'&&!last&&time+15<resumeAt&&d.event!=='ended'){
     message('Пучков · Сохранено '+clock(resumeAt)+' · Перемотай до этой отметки')
     if(!isGuest())signalPlay(time,false)
     return
   }
   if(!last&&time<1&&mark(x).seconds>5&&d.event!=='ended')return
   if(!isGuest()&&(d.event==='play'||d.event==='timeupdate'))signalPlay(time,d.event==='play')
   clearTimeout(warningTimer)
   if(!last)last={sent:mark(x).seconds,savedDuration:mark(x).duration}
   last.seconds=d.event==='ended'?duration:Math.floor(time)
   last.duration=duration
   save(d.event==='pause'||d.event==='ended')
   if(d.event==='ended')showEnding(x)
   message((d.event==='ended'?'Серия закончилась · ':'')+clock(last.seconds)+' / '+clock(duration)+(isGuest()?'':'  ·  '+$('saved').textContent))
 })
 function setSync(text){
   if(frame&&last)message(clock(last.seconds)+' / '+clock(last.duration)+'  ·  '+text)
 }
 $('closePlayer').onclick=close
 dialog.oncancel=e=>{e.preventDefault();if(deadline)cancelNext();else close()}
 $('restart').onclick=()=>mount(0)
 $('retry').onclick=()=>seekPending?mount(resumeAt,true):mount(last?.seconds??resumeAt)
 function updateButtons(x){
   for(const id of ['epMenu','ccMenu','voiceMenu','retry','restart','wide'])$(id).disabled=false
   for(const [id,target,boundary] of [['playPrev',previous(x),'Первая серия'],['playNext',next(x),'Последняя серия']]){
     $(id).disabled=!target
     $(id).title=target?target[0]+' сезон · '+target[1]+' серия · '+title(x,...target):boundary
   }
 }
 function skip(fn){
   const target=fn(show())
   if(target)begin(...target)
 }
 $('playPrev').onclick=()=>skip(previous)
 $('playNext').onclick=()=>skip(next)
 const picker=$('epBox'),season=$('epSeason'),list=$('quickEpisodes')
 for(const box of [picker,$('ccBox'),$('voiceBox'),$('nativeBox')]){
   box.querySelector('[data-dismiss]').onclick=()=>box.close()
   box.addEventListener('click',e=>{
     if(e.target!==box)return
     const r=box.getBoundingClientRect()
     if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)box.close()
   })
 }
 function showList(){
   const x=show(),s=Number(season.value)
   list.replaceChildren()
   for(let e=1;e<=x.counts[s-1];e++){
     const current=x.season===s&&e===x.episode,m=x.bookmarks[s+'.'+e]
     const b=document.createElement('button')
     b.dataset.episode=e
     b.setAttribute('aria-current',String(current))
     b.innerHTML='<b></b><span></span><small></small>'
     b.firstChild.textContent=String(e).padStart(2,'0')
     b.querySelector('span').textContent=title(x,s,e)
     b.lastChild.textContent=current?'Сейчас':m&&complete(m)?'✓':m?.seconds?clock(m.seconds):''
     b.onclick=()=>{picker.close();if(!current)begin(s,e)}
     list.append(b)
   }
   list.scrollTop=0
   list.querySelector('[aria-current=true]')?.scrollIntoView({block:'center'})
 }
 season.onchange=showList
 $('epMenu').onclick=()=>{
   const x=show()
   season.replaceChildren(...x.counts.map((_,i)=>new Option('Сезон '+(i+1),i+1)))
   season.value=x.season
   picker.showModal();showList()
 }
 $('ccMenu').onclick=()=>$(voice==='ru'?'nativeBox':'ccBox').showModal()
 $('wide').hidden=$('fullHint').hidden=!document.fullscreenEnabled
 $('wide').onclick=async()=>{
   try{await $('projection').requestFullscreen()}catch{message('Браузер не разрешил полноэкранный режим')}
 }
 $('exitWide').onclick=()=>document.exitFullscreen().catch(()=>{})


 $('endNext').onclick=()=>$('playNext').click()
 $('endClose').onclick=close
 $('start').onclick=()=>{
   const x=show(),target=next(x)
   if(complete(mark(x))&&target)begin(...target)
   else begin()
 }
 $('useEmbed').onclick=()=>begin(null,null,true)
 $('browse').onclick=()=>move($('episodes'))
 $('settings').onclick=()=>{$('marks').open=true;move($('marks'))}
 $('seasonPicker').onchange=()=>drawRail(show(),Number($('seasonPicker').value))
 for(const [id,direction] of [['leftEp',-1],['rightEp',1]])$(id).onclick=()=>rail.scrollBy({left:direction*(rail.clientWidth*.85),behavior:'smooth'})
 $('profile').onclick=()=>{$('userMenu').hidden=!$('userMenu').hidden;$('profile').setAttribute('aria-expanded',String(!$('userMenu').hidden))}
 document.addEventListener('click',e=>{if(!e.target.closest('#account')){$('userMenu').hidden=true;$('profile').setAttribute('aria-expanded','false')}})
 async function init(){
   loadOpenings()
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
