(() => {
 'use strict'
 if(window===window.top){
   const show=new URLSearchParams(location.search).get('show')
   location.replace('./larp.html?show='+(['sop','dead'].includes(show)?show:'now')+location.hash)
   return
 }
 const $=id=>document.getElementById(id), {send,poster,ownerKey}=RfTV, video=$('film')
 const key=x=>x.season+'.'+x.episode
 const mark=x=>x.bookmarks[key(x)]||{seconds:0,duration:0}
 const pad=n=>String(n).padStart(2,'0')
 const clock=sec=>pad(Math.floor(sec/60))+':'+pad(Math.floor(sec%60))
 const getTime=str=>{
   if(/^\d{1,6}$/.test(str))str=str.length<=2?str+':00':str.slice(0,-2)+':'+str.slice(-2)
   if(!/^\d{1,4}:[0-5]\d$/.test(str))return NaN
   const [m,s]=str.split(':').map(Number)
   return m*60+s
 }
 const note=text=>{
   $('msg').textContent=text
   if(text&&!$('screen').open)$('msg').scrollIntoView({block:'nearest'})
 }
 const help=text=>$('playerMsg').textContent=text
 const flag=text=>{$('saved').textContent=text;cinema.setSync(text)}
 let items=[],active,busy=false,editing=false,block=false,pending,ready=false,loading=false
 let playerURL='',subtitleURL='',generation=0,flushTimer=0,authSession,refreshing=false
 // Replaying the last seconds for context must never move a synced bookmark backwards.
 let resumePoint=0
 const inLeadIn=sec=>resumePoint>0&&sec>=resumePoint-3&&sec<resumePoint
 let guest=false,screening=null,guestQuery=false
 const signal=playbackSignal(send)
 function signalPlay(position,immediate=false){
   if(!guest&&!block&&active&&authSession===localStorage.getItem(ownerKey))signal.update(active,position,immediate)
 }
 const cinema=createCinema({
   signalPlay,endSignal:signal.stop,
   $,clock,mark,isGuest:()=>guest,show:()=>screening||active,choose:chooseShow,startEpisode,ownEpisode,record:data=>store(data,true),warn:note,
   locked:()=>block||!active||$('desk').hidden||(!guest&&authSession!==localStorage.getItem(ownerKey))
 })
 $('saveEpisode').onclick=()=>{
   const row=screening||active
   if(row)parent.postMessage({type:'rfPanel',action:'download',id:row.id,season:row.season,episode:row.episode},location.origin)
 }
 const pathId=new URLSearchParams(location.search).get('show')
 const pair=location.hash.match(/^#join=([a-f0-9]{64})$/)?.[1]
 if(location.hash)history.replaceState(null,'',location.pathname+location.search)
 function lock(denied){
   cinema.dismiss()
   stop()
   $('desk').hidden=true;$('account').hidden=true
   $('logout').hidden=true
   $('gate').hidden=false
   $('gateTitle').textContent=denied?'Личная панель.':'Нет соединения.'
   $('gateText').textContent=denied?'На ПК в админке Reflection открой «Подключить телефон» и отсканируй QR-код камерой. Затем открой сериал в «Моём».':'Проверь подключение к интернету и попробуй ещё раз.'
   $('again').hidden=denied
 }
 function stop(){
   signal.stop()
   resumePoint=0
   generation++
   ready=false
   video.pause()
   video.removeAttribute('src')
   video.replaceChildren()
   video.load()
   if(playerURL)URL.revokeObjectURL(playerURL)
   if(subtitleURL)URL.revokeObjectURL(subtitleURL)
   playerURL=subtitleURL=''
   $('playerArea').hidden=true
   $('playerInfo').textContent=''
 }
 function options(el,count,value){
   el.replaceChildren(...Array.from({length:count},(_,i)=>new Option(i+1,i+1,false,i+1===value)))
 }
 function paint(){
   const x=active,m=mark(x)
   cinema.draw(x,items)
   $('time').textContent=clock(m.seconds)+(m.duration?' / '+clock(m.duration):'')
   $('stream').href=x.source
   if(!editing){
     options($('season'),x.counts.length,x.season)
     options($('episode'),x.counts[x.season-1],x.episode)
     $('stamp').value=clock(m.seconds)
     $('public').checked=x.visible
   }
   $('nextEp').disabled=x.season===x.counts.length&&x.episode===x.counts.at(-1)
   refreshCopy(x,m)
   $('resume').hidden=!(m.path||m.url)
   $('resume').textContent='Продолжить с '+clock(m.seconds)
   $('url').placeholder=x.disk?'Ссылка Диска сохранена · открыть':'Публичная ссылка Диска или MP4'
 }
 // Save only time, episode and revision. Never cache media links or credentials here.
 function readDraft(id){
   try{return JSON.parse(localStorage.getItem('rfTvDraft.'+id))}catch{return null}
 }
 function writeDraft(x,change){
   const draft={episode:x.episode,season:x.season,rev:x.rev,seconds:change.seconds,duration:change.duration,at:Date.now()}
   try{localStorage.setItem('rfTvDraft.'+x.id,JSON.stringify(draft))}catch{}
   return draft
 }
 function forgetDraft(id,draft){
   if(!draft)return
   try{if(readDraft(id)?.at===draft.at)localStorage.removeItem('rfTvDraft.'+id)}catch{}
 }
 function recover(){
   const x=active,draft=readDraft(x.id)
   if(!draft||busy||pending||block)return
   if(draft.rev!==x.rev||draft.season!==x.season||draft.episode!==x.episode||
     !Number.isInteger(draft.seconds)||!Number.isInteger(draft.duration)||draft.seconds<0||
     draft.duration<draft.seconds||draft.duration>86400||Date.now()-draft.at>86400000){
     forgetDraft(x.id,draft);return
   }
   if(draft.seconds===mark(x).seconds){forgetDraft(x.id,draft);return}
   store({seconds:draft.seconds,duration:draft.duration},true)
 }
 function select(id){
   if(busy||pending||block||loading)return note('Сначала дождись сохранения или обнови отметку.')
   if(editing)return note('Сначала сохрани время.')
   stop()
   $('playerBox').open=false
   $('files').replaceChildren()
   $('url').value=''
   help('');note('')
   active=items.find(x=>x.id===id)||items[0]
   history.replaceState(null,'','?show='+active.id)
   paint()
   flag(mark(active).seconds||mark(active).duration?'Синхронизировано':'Без отметки')
   recover()
 }
 function replace(row){
   items[items.findIndex(i=>i.id===row.id)]=row
   active=row
 }
 function conflict(row,local){
   pending=null;block=true;cinema.dismiss();stop();editing=false
   $('conflict').hidden=false
   const describe=x=>x.season+' сезон · '+x.episode+' серия · '+clock(x.seconds??mark(x).seconds)
   $('conflictText').textContent='Сохранено — '+describe(row)+'\nЗдесь — '+describe(local)+'\nОставил новую отметку.'
   flag('Новая отметка');$('conflict').scrollIntoView({block:'center'})
   $('loadFresh').onclick=()=>{block=false;$('conflict').hidden=true;replace(row);select(row.id);refresh()}
 }
 async function store(change={},auto=false){
   if(guest||block||!active||authSession!==localStorage.getItem(ownerKey))return false
   if(busy){
     if(auto){pending=change;writeDraft(active,change)}
     else note('Идёт сохранение. Попробуй ещё раз через секунду.')
     return false
   }
   busy=true
   pending=null
   const row=active
   const draft=auto?writeDraft(row,change):null
   const data={watch:'save',id:row.id,rev:row.rev,season:row.season,episode:row.episode,...change}
   const version=generation
   note('');flag('Сохраняю…')
   try{
     const {item}=await send(data,true)
     if(authSession!==localStorage.getItem(ownerKey))return false
     forgetDraft(row.id,draft)
     if(pending)writeDraft(item,pending)
     replace(item)
     if(!item.visible)signal.stop()
     if(!auto)editing=false
     if(version===generation)paint()
     flag('Сохранено ✓')
     return true
   }catch(err){
     if(err.status===409){
       forgetDraft(row.id,draft)
       const x=err.current
       if(auto&&key(x)===key(row)&&mark(x).seconds===change.seconds&&mark(x).duration===change.duration){
         replace(x);paint();flag('Сохранено ✓');return true
       }
       conflict(x,{...row,...change})
     }
     else if(err.status===403)lock(true)
     else if(err.status===400){forgetDraft(row.id,draft);note('Проверь номер серии, время или формат ссылки.');flag('Не сохранено')}
     else{
       flag(auto?'Отметка на устройстве':'Нет связи')
       if(auto)pending=pending||change
       else note('Нет ответа сервера. Изменения не сохранены, попробуй ещё раз.')
     }
     return false
   }finally{
     busy=false
     if(pending&&!block){
       clearTimeout(flushTimer)
       flushTimer=setTimeout(()=>{if(pending&&!busy)store(pending,true)},active.rev!==row.rev?0:6000)
     }
   }
 }
 async function refresh(){
   if(guest)return loadPublic()
   if(cinema.open()||refreshing||!active||busy||block||loading||pending||editing||!video.paused||document.hidden||$('desk').hidden)return
   refreshing=true
   const old=active
   try{
     const fresh=(await send({watch:'load'})).items
     if(cinema.open()||old!==active||busy||pending||block||editing||!video.paused||loading||document.hidden)return
     items=fresh
     const row=items.find(x=>x.id===old.id)
     if(row.rev<=old.rev){cinema.draw(active,items);return}
     const a=mark(old),b=mark(row)
     const changed=key(row)!==key(old)||a.path!==b.path||a.url!==b.url||a.disk!==b.disk
     replace(row)
     if(changed)select(row.id)
     else{
       paint()
       if(ready&&Math.abs(video.currentTime-b.seconds)>1){resumePoint=0;video.currentTime=b.seconds}
     }
     flag('Обновлено ✓')
   }catch(err){if(err.status===403)lock(true);else flag('Нет связи')}
   finally{refreshing=false}
 }
 function checkpoint(){
   if(cinema.open()){cinema.save(true);return}
   if(!ready||block||!active||!Number.isFinite(video.duration)||video.seeking||editing)return
   const duration=Math.ceil(video.duration),seconds=Math.floor(video.currentTime)
   if(inLeadIn(seconds))return
   if(resumePoint)$('playerInfo').textContent='Автосохранение включено'
   resumePoint=0
   if(!duration||seconds<0||(!busy&&!pending&&mark(active).seconds===seconds&&mark(active).duration===duration))return
   store({seconds,duration},true)
 }
 async function jump(season,episode){
   if(busy||loading||block||pending||editing){
     options($('season'),active.counts.length,active.season)
     options($('episode'),active.counts[active.season-1],active.episode)
     return note('Сохрани время или дождись синхронизации, затем выбери серию.')
   }
   const previous=active
   if(ready){
     const current=Math.floor(video.currentTime),seconds=inLeadIn(current)?resumePoint:current,duration=Math.ceil(video.duration)
     stop()
     if(Number.isFinite(duration)&&seconds!==mark(active).seconds&&!await store({seconds,duration})){paint();return}
   }else stop()
   $('files').replaceChildren()
   $('url').value=''
   help('')
   $('playerBox').open=false
   if(!await store({season,episode})){paint();return false}
   if(previous.id===active.id)paint()
   return true
 }
 function play(src){
   ready=false
   $('playerBox').open=true
   $('playerArea').hidden=false
   $('playerInfo').textContent='Открываю видео…'
   video.src=src
   $('playerArea').scrollIntoView({block:'start'})
   video.play().catch(()=>{if(!video.error)$('playerInfo').textContent='Нажми ▶ для просмотра'})
 }
 video.addEventListener('playing',()=>{if(ready&&!video.paused)signalPlay(video.currentTime,true)})
 video.addEventListener('timeupdate',()=>{if(ready&&!video.paused&&!video.seeking&&!video.ended&&video.readyState>=2)signalPlay(video.currentTime)})
 for(const name of ['pause','waiting','ended','emptied','seeking','error'])video.addEventListener(name,()=>{if(!cinema.open())signal.stop()})
 video.onloadedmetadata=()=>{
   if(!video.hasAttribute('src'))return
   const sec=mark(active).seconds
   if(sec>0&&sec<video.duration-1){
     resumePoint=sec
     video.currentTime=Math.max(0,sec-3)
   }
   else if(sec>0&&sec>=video.duration-1&&Math.abs(mark(active).duration-video.duration)<=1)video.currentTime=0
   else if(sec>0&&sec>=video.duration){
     video.pause();help('Эта запись короче сохранённой отметки. Проверь файл и серию.');return
   }
   ready=true
   $('playerInfo').textContent=resumePoint?'С '+clock(Math.max(0,sec-3))+' · отметка '+clock(sec):'Автосохранение включено'
 }
 video.onerror=()=>{if(video.hasAttribute('src')){ready=false;help('Не удалось воспроизвести видео. Проверь доступ к файлу и формат. Лучше всего MP4 с H.264.');$('playerInfo').textContent='Видео недоступно'}}
 for(const evt of ['pause','seeked','ended'])video.addEventListener(evt,checkpoint)
 video.addEventListener('timeupdate',()=>{if(ready&&!busy&&Math.abs(Math.floor(video.currentTime)-mark(active).seconds)>=8)checkpoint()})
 // Only an explicit "save" stores the video. The cross-device bookmark never contains a local file.
 const canRead=()=>!guest&&!block&&active&&authSession&&authSession===localStorage.getItem(ownerKey)
 const episodeId=x=>x.id+'/'+key(x)
 const status=text=>$('copyStatus').textContent=text
 let shownCopy='',namespace,copyVersion=0
 function size(bytes){
   if(bytes<1024)return bytes+' Б'
   const unit=bytes>=1073741824?3:bytes>=1048576?2:1
   return (bytes/1024**unit).toLocaleString('ru-RU',{maximumFractionDigits:2})+' '+['','КБ','МБ','ГБ'][unit]
 }
 async function space(){
   try{
     const {quota,usage}=await navigator.storage.estimate()
     if(Number.isFinite(quota)&&Number.isFinite(usage)&&quota>=0&&usage>=0)return Math.max(0,quota-usage)
   }catch{}
   return null
 }
 function showSpace(available){
   $('copySpace').textContent=available===null?'Браузер не сообщил, сколько места доступно.':'В браузере свободно около '+size(available)
 }
 async function copy(id,action='get',file){
   if(!canRead())throw Error()
   namespace??=crypto.subtle.digest('SHA-256',new TextEncoder().encode('reflection:video:'+authSession))
   const slot=Array.from(new Uint8Array(await namespace)).join('.')+'/'+id
   return new Promise((resolve,reject)=>{
     const db=indexedDB.open('rfEpisodeCache',1)
     db.onupgradeneeded=()=>db.result.createObjectStore('videos')
     db.onerror=()=>reject(db.error)
     db.onsuccess=()=>{
       const handle=db.result
       try{
         if(!canRead())throw Error()
         const tx=handle.transaction('videos',file||action==='delete'?'readwrite':'readonly')
         const videos=tx.objectStore('videos')
         const op=file?videos.put(file,slot):videos[action](slot)
         tx.oncomplete=()=>resolve(op.result)
         tx.onabort=()=>reject(tx.error)
       }catch(error){reject(error)}
       finally{handle.close()}
     }
   })
 }
 function refreshCopy(x,m){
   const id=episodeId(x)
   $('adFree').hidden=$('ownOption').hidden=!canRead()
   if(!canRead()||id===shownCopy)return
   shownCopy=id
   $('ownLabel').textContent=x.season+' сезон · '+x.episode+' серия'
   const version=++copyVersion
   const current=()=>version===copyVersion&&canRead()&&id===shownCopy
   $('playCopy').hidden=$('forgetCopy').hidden=$('exportCopy').hidden=true
   $('copySpace').textContent=''
   space().then(free=>{if(current())showSpace(free)})
   $('adFree').textContent=m.url||m.path?'▶ Своя серия':'Свой файл · без рекламы'
   status('')
   copy(id).then(found=>{
     if(!current()||!found)return
     $('playCopy').hidden=$('forgetCopy').hidden=$('exportCopy').hidden=false
     $('exportCopy').textContent='Скачать копию · '+size(found.size)
     $('adFree').textContent='▶ Копия без рекламы'
     status('Копия готова. «Продолжить» откроет её автоматически.')
   }).catch(()=>{if(current())status('Хранилище недоступно. Можно открыть файл один раз.')})
 }
 function openBox(){
   $('playerBox').open=true
   $('playerBox').scrollIntoView({block:'start'})
 }
 function localVideo(file){
   stop();help('')
   playerURL=URL.createObjectURL(file)
   play(playerURL)
 }
 async function ownEpisode(){
   if(!canRead())return
   const id=episodeId(active),version=generation,m=mark(active)
   const file=await copy(id).catch(()=>null)
   if(!canRead()||episodeId(active)!==id||version!==generation)return ()=>{}
   if(file)return ()=>localVideo(file)
   if(m.path||m.url)return ()=>{openBox();$('resume').click()}
   if(video.hasAttribute('src'))return ()=>{openBox();video.play().catch(()=>help('Нажми ▶ на видео.'))}
 }
 $('adFree').onclick=$('playCopy').onclick=async()=>{
   if(!canRead())return
   const use=await ownEpisode()
   if(use)use()
   else openBox()
 }
 $('ownOption').onclick=()=>{$('closePlayer').click();openBox()}
 $('useEmbed').addEventListener('click',()=>{if(ready){video.pause();checkpoint()}stop()},true)
 $('keepFile').onclick=()=>$('keepInput').click()
 $('exportCopy').onclick=async()=>{
   if(!canRead())return
   const id=episodeId(active)
   const file=await copy(id).catch(()=>null)
   if(!canRead()||id!==episodeId(active))return
   if(!file)return status('Копия недоступна. Выбери файл ещё раз.')
   const a=document.createElement('a')
   const ext=file.name?.match(/\.(mp4|m4v|webm|mov|mkv)$/i)?.[0]||''
   a.download='S'+pad(active.season)+'E'+pad(active.episode)+ext
   a.href=URL.createObjectURL(file)
   a.click()
   setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 }
 $('keepInput').onchange=async()=>{
   const file=$('keepInput').files[0]
   $('keepInput').value=''
   if(!file||!canRead())return
   if(loading||busy||pending||editing)return note('Сначала дождись сохранения отметки.')
   if(!file.size||!file.type.startsWith('video/')&&!/\.(mp4|m4v|webm|mov|mkv)$/i.test(file.name))return status('Выбери видео, например MP4.')
   const id=episodeId(active)
   const version=++copyVersion
   const current=()=>canRead()&&id===episodeId(active)&&version===copyVersion
   status('Проверяю место для '+size(file.size)+'…')
   $('keepFile').disabled=$('forgetCopy').disabled=true
   try{
     const free=await space()
     if(!current())return
     showSpace(free)
     if(free!==null&&file.size>free){
       status('Недостаточно места для '+size(file.size)+'. Освободи ещё '+size(file.size-free)+' или выбери «Открыть один раз».')
       return
     }
     localVideo(file)
     status('Сохраняю серию · '+size(file.size))
     await copy(id,'put',file)
     if(current()){shownCopy='';refreshCopy(active,mark(active))}
   }catch{
     if(current())status('Копия не сохранилась. Проверь свободное место. Сейчас видео открыто один раз.')
   }finally{$('keepFile').disabled=$('forgetCopy').disabled=false}
 }
 $('forgetCopy').onclick=async()=>{
   if(!canRead()||!confirm('Удалить копию этой серии из браузера? Твой файл и отметка времени сохранятся.'))return
   const id=episodeId(active)
   try{
     await copy(id,'delete')
     if(canRead()&&episodeId(active)===id){
       if(playerURL){checkpoint();stop()}
       shownCopy='';refreshCopy(active,mark(active));status('Копия удалена.')
     }
   }catch{status('Не удалось удалить копию. Попробуй ещё раз.')}
 }
 $('pick').onclick=()=>$('file').click()
 $('file').onchange=()=>{
   const f=$('file').files[0]
   if(!f)return
   $('file').value=''
   if(loading||busy||block||editing)return note('Сначала сохрани время или дождись синхронизации.')
   localVideo(f)
 }
 $('captions').onclick=()=>$('subs').click()
 $('subs').onchange=async()=>{
   const file=$('subs').files[0],version=generation
   if(!file)return
   $('subs').value=''
   if(file.size>2e6)return help('Субтитры должны быть меньше 2 МБ.')
   let text=(await file.text()).replace(/^\uFEFF/,'').replace(/\r/g,'')
   if(version!==generation)return
   if(!text.includes('-->'))return help('Нужны субтитры SRT или WebVTT.')
   if(!text.startsWith('WEBVTT'))text='WEBVTT\n\n'+text.replace(/(\d\d:\d\d:\d\d),(\d{3})/g,'$1.$2')
   video.replaceChildren()
   if(subtitleURL)URL.revokeObjectURL(subtitleURL)
   subtitleURL=URL.createObjectURL(new Blob([text],{type:'text/vtt'}))
   const t=document.createElement('track')
   t.kind='subtitles';t.default=true;t.label='Мои субтитры';t.src=subtitleURL
   t.onload=()=>{t.track.mode='showing';help('')}
   t.onerror=()=>help('Не удалось прочитать субтитры.')
   video.append(t);t.track.mode='showing'
 }
 async function source(url,path='/',file=false){
   if(busy||pending||block||loading||editing)return note('Сначала сохрани отметку и дождись синхронизации.')
   stop();loading=true;help('Подключаю…');$('files').replaceChildren()
   const version=generation
   try{
     if(!url)throw Error()
     const u=new URL(url)
     if(u.protocol!=='https:'||u.username||u.password)throw Error()
     if(/^(disk\.(360\.)?yandex\.(ru|com)|yadi\.sk)$/.test(u.hostname)){
       const disk=u.origin+u.pathname.replace(/\/$/,'')
       const result=await send({watch:'disk',disk,path,file})
       if(version!==generation)return
       if(file){
         if((mark(active).disk!==disk||mark(active).path!==path)&&!await store({disk,path}))return
         play(result.href)
       }else{
         if(active.disk!==disk&&!await store({disk}))return
         function button(name,p,isFile){
           const b=document.createElement('button');b.textContent=name
           b.onclick=()=>source(disk,p,isFile);$('files').append(b)
         }
         if(path!=='/')button('← Назад',path.slice(0,path.lastIndexOf('/'))||'/',false)
         for(const entry of result.items)button((entry.folder?'▸ ':'▶ ')+entry.name,entry.path,!entry.folder)
         if(!result.items.length)return help('Здесь нет видео. Проверь папку.')
       }
     }else{
       if(!/\.(mp4|webm|mov|m4v)$/i.test(u.pathname))throw Error()
       if(mark(active).url!==url&&!await store({url}))return
       play(url)
     }
     $('url').value='';help('')
   }catch(err){
     help(err.error==='disk'?'Нет доступа к файлу на Диске. Проверь общую ссылку.':'Нужна публичная ссылка Яндекс Диска или прямая HTTPS-ссылка на видео MP4 / WebM.')
   }finally{loading=false}
 }
 $('link').onclick=()=>source($('url').value.trim()||active.disk)
 $('resume').onclick=()=>{const m=mark(active);if(m.path)source(m.disk,m.path,true);else source(m.url)}
 $('stamp').onfocus=()=>$('stamp').select()
 $('stamp').oninput=()=>{editing=true;flag('Изменено')}
 $('stamp').onkeydown=ev=>{if(ev.key==='Enter')$('save').click()}
 for(const [id,diff] of [['back30',-30],['plus30',30]]){
   $(id).onclick=()=>{
     const sec=getTime($('stamp').value.trim())
     if(!Number.isFinite(sec))return note('Введи время, например 12:35.')
     $('stamp').value=clock(Math.min(mark(active).duration||86400,Math.max(0,sec+diff)))
     editing=true;flag('Изменено')
   }
 }
 $('save').onclick=async()=>{
   const seconds=getTime($('stamp').value.trim()),duration=mark(active).duration
   if(!Number.isFinite(seconds)||seconds>86400)return note('Введи минуты и секунды, например 12:35 или 1235.')
   if(duration&&seconds>duration)return note('Видео короче этой отметки.')
   if(await store({seconds,duration})&&ready){resumePoint=0;video.currentTime=seconds}
 }
 $('season').onchange=()=>jump(+$('season').value,1)
 $('episode').onchange=()=>jump(active.season,+$('episode').value)
 $('nextEp').onclick=()=>active.episode===active.counts[active.season-1]?jump(active.season+1,1):jump(active.season,active.episode+1)
 $('public').onchange=async()=>{
   if(editing||!await store({visible:$('public').checked})){
     $('public').checked=active.visible
     if(editing)note('Сначала сохрани время.')
   }
 }
 $('logout').onclick=()=>{
   if(!confirm('Отключить дневник и удалить его локальную копию на этом устройстве? Несинхронизированные правки будут потеряны.'))return
   cinema.dismiss();stop()
   for(const k of ['rfTvDraft.sop','rfTvDraft.dead',ownerKey,'reflectionDiary.v1','rfRevision2','rfPending2','rfPrevious'])localStorage.removeItem(k)
   parent.postMessage({type:'rfPanel',action:'logout'},location.origin)
 }
 $('again').onclick=()=>location.reload()
 addEventListener('storage',e=>{if(e.key===ownerKey||!e.key)location.reload()})
 addEventListener('pagehide',checkpoint)
 addEventListener('pageshow',refresh)
 addEventListener('online',()=>pending?store(pending,true):refresh())
 document.addEventListener('visibilitychange',()=>document.hidden?checkpoint():refresh())
 setInterval(()=>{if(!guest)refresh()},20000)
 setInterval(()=>{if(guest)refresh()},5000)
 // Close the overlay before navigating. A final checkpoint survives unloading the iframe.
 function leave(action,id){
   checkpoint();signal.stop()
   parent.postMessage({type:'rfPanel',action,id},location.origin)
 }
 $('closeSeries').onclick=()=>leave('back')
 for(const id of ['rateSeries','endReview'])$(id).onclick=e=>{e.preventDefault();if(!guest)leave('rate',active.id)}
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!cinema.open()&&!document.fullscreenElement)leave('back')})
 addEventListener('message',e=>{
   if(e.origin===location.origin&&e.source===parent&&e.data==='rfPanelClose')leave('back')
 })
 async function settled(){
   if(editing){note('Сначала сохрани время.');$('marks').open=true;$('marks').scrollIntoView();return false}
   if(ready){video.pause();checkpoint()}
   for(let i=0;i<70&&(busy||pending||refreshing||loading);i++)await new Promise(r=>setTimeout(r,100))
   if(busy||pending||refreshing||loading||block){note('Проверь соединение и дождись синхронизации.');return false}
   if(ready)stop()
   return true
 }
 // Guests only receive the public feed. A guest's playback never moves the owner's episode.
 function publicSelect(id){
   active=items.find(x=>x.id===id)||items[0]
   screening=null
   history.replaceState(null,'','?show='+active.id)
   cinema.draw(active,items)
 }
 async function loadPublic(catalogReady){
   if(guestQuery||cinema.open()||document.hidden)return
   guestQuery=true
   try{
     const [data]=await Promise.all([send({watch:'public'}),catalogReady])
     if(cinema.open())return
     const visible=data.items.map(({id,title,art,season,episode,live})=>({
       id,title,art,season,episode,live,counts:cinema.seasonCounts(id),bookmarks:{}
     })).filter(x=>x.counts[x.season-1]>=x.episode&&x.episode>0)
     if(data.items.length&&!visible.length)throw Error()
     items=visible
     if(!items.length){
       active=screening=null
       $('desk').hidden=true;$('gate').hidden=false
       $('gateTitle').textContent='Пока тихо.'
       $('gateText').textContent='У Reflection пока нет открытых сериалов.'
       $('again').hidden=false
       return
     }
     publicSelect(active?.id||pathId||items.find(x=>x.live)?.id)
     $('gate').hidden=true;$('desk').hidden=false
   }catch{
     if(!active)lock(false)
     else {for(const r of items)r.live=false;cinema.draw(active,items);note('Не удалось обновить список. Показываю последнюю загрузку.')}
     return
   }finally{guestQuery=false}
   note('')
 }
 async function openPublic(){
   document.body.classList.add('publicCinema')
   for(const id of ['account','settings','marks','playerBox','stream','rateSeries','endReview','saved'])$(id).hidden=true
   $('shelfHeading').textContent='Сериалы'
   $('shelfLabel').textContent='СЕРИАЛ'
   const catalogReady=cinema.init()
   guest=true
   if(document.hidden)await catalogReady
   await loadPublic(catalogReady)
 }
 async function chooseShow(id){
   if(guest)return publicSelect(id)
   if(!await settled())return
   select(id)
 }
 async function startEpisode(season,episode){
   if(guest){
     screening={...active,season:season||active.season,episode:episode||active.episode}
     return true
   }
   if(!await settled())return false
   if(season&&(active.season!==season||active.episode!==episode))return jump(season,episode)
   return true
 }
 async function init(){
   let prev
   try{prev=localStorage.getItem(ownerKey)}catch{return openPublic()}
   if(!prev&&!pair)return openPublic()
   if(pair)localStorage.setItem(ownerKey,pair)
   try{
     authSession=localStorage.getItem(ownerKey)
     const dataReady=authSession?cinema.init():Promise.resolve()
     items=(await send({watch:'load'})).items
     await dataReady
     select(pathId||items.slice().sort((a,b)=>b.updated-a.updated)[0].id)
     $('gate').hidden=true;$('desk').hidden=false;$('logout').hidden=false
     send({owner:true}).then(({office})=>{
       if(/^https:\/\/khpet27\.ru\/workspace-[a-z0-9]+\/$/.test(office)){
         $('office').href=office;$('office').hidden=false
       }
     }).catch(()=>{})
   }catch(err){
     if(pair&&prev&&prev!==pair)localStorage.setItem(ownerKey,prev)
     else if(pair&&err.status===403)localStorage.removeItem(ownerKey)
     if(err.status===403)return openPublic()
     lock(false)
   }
 }
 init().catch(()=>lock(false))
})()

// An authenticated, short-lived playback signal. It never writes bookmarks.
function playbackSignal(send) {
 const session=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')
 let seq=0, current=null, lastBeat=0, timeout, previous=-1, movedAt=0
 function emit(row,playing) {
   send({watch:'presence',session,seq:++seq,playing,...row},!playing).catch(()=>{})
 }
 function stop(){
   clearTimeout(timeout)
   if(current)emit(current,false)
   current=null;previous=-1;lastBeat=movedAt=0
 }
 function update(x,position,immediate=false){
   if(!x||!x.visible||!Number.isFinite(position)||(document.hidden&&!document.pictureInPictureElement)){
     stop();return
   }
   if(current&&(current.id!==x.id||current.season!==x.season||current.episode!==x.episode))stop()
   const now=performance.now()
   if(!immediate && (previous<0||position<=previous)){
     previous=position
     return
   }
   previous=position
   movedAt=now
   if(!current||now-lastBeat>5500){
     current={id:x.id,season:x.season,episode:x.episode}
     lastBeat=now;emit(current,true)
   }
   clearTimeout(timeout)
   timeout=setTimeout(()=>{if(performance.now()-movedAt>=9900)stop()},10000)
 }
 addEventListener('pagehide',stop)
 addEventListener('offline',stop)
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&!document.pictureInPictureElement)stop()})
 return {stop,update}
}
