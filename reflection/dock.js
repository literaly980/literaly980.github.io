// Music and the personal archive share one media element and one queue.
window.RfDock = function(api){
  const {room,active,isMusic,icon}=api
  const get=id=>document.getElementById(id)
  const loading=get('mLoading')
  const base=new URL('./',location.href)
  const music=new URL('music.html',base)
  const archive=new URL('larp.html',base)
  if(api.preview)music.search='?public'
  const bar=document.createElement('aside')
  bar.id='rfMini'
  bar.hidden=true
  bar.setAttribute('aria-label','Мини-плеер')
  bar.innerHTML=`<button class="rfExpand" aria-label="Развернуть плеер" title="Открыть музыку">
    <span class="rfSleeve" aria-hidden="true"></span>
    <span class="rfByline" aria-live="polite"><strong dir="auto"></strong><small dir="auto"></small><small id="rfClock" hidden></small></span>
    </button>
    <button class="rfPrevious" aria-label="Предыдущий трек">${icon('prev')}</button>
    <button class="rfPlay"></button>
    <button class="rfNext" aria-label="Следующий трек">${icon('next')}</button>
    <button class="rfUpcoming" aria-label="Очередь и таймер сна">${icon('queue')}</button>
    <button class="rfEnd" aria-label="Закрыть мини-плеер" title="Остановить и закрыть">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>
    </button>
    <input type="range" aria-label="Позиция в треке" min="0" max="1" value="0" step="0.1">`
  document.body.append(bar)
  const el=s=>bar.querySelector(s)
  const play=el('.rfPlay'),seek=el('input')
  let suspended=false,interrupted=null,screen=null,frame=null,observeFilm
  let mountPromise, deckWatcher, controlsOffscreen=false, navigation=0, lastMusic=isMusic()
  const songURL=()=>new URL(music.href)
  const archiveRoot=()=>get('rfArchive')
  function time(t,d){
    if(bar.hidden)return
    if(!Number.isFinite(d)||d<=0){seek.disabled=true;seek.style.setProperty('--pos','0%');return}
    seek.disabled=false
    const n=Math.max(0,Math.min(t||0,d))
    seek.max=d
    seek.value=n
    seek.style.setProperty('--pos',n/d*100+'%')
    seek.setAttribute('aria-valuetext',api.time(Math.floor(n))+' из '+api.time(Math.round(d)))
  }
  let musicKey=''
  function nowPlaying(){
    const t=api.track(),p=api.player()
    if(suspended||!t||!p||p.failed||(!p.playing&&!p.seconds))return null
    return {id:api.id(),title:t.title,artist:t.artist,playing:!!p.playing,mode:t.mode,seconds:Math.floor(p.seconds||0)}
  }
  function paint(){
    const t=api.track(),p=api.player()
    const playing=nowPlaying()
    const signature=playing?playing.id+':'+playing.playing:''
    if(signature!==musicKey){
      musicKey=signature
      window.dispatchEvent(new Event('rf-track'))
    }
    const folded=!isMusic()
    if(!folded&&p?.playing&&!archiveRoot())warmArchive()
    const small=!!(p&&t&&!suspended&&(folded||controlsOffscreen&&p.native))
    const video=!!(small&&!p.native&&folded)
    bar.hidden=!small
    document.documentElement.classList.toggle('hasRfMini',small)
    document.documentElement.classList.toggle('hasRfVideo',video)
    room.classList.toggle('mVideoDock',video)
    room.inert=folded&&!video
    if(!small)return
    const id=api.id()
    if(bar.dataset.id!==id){
      bar.dataset.id=id
      const color=parseInt(id.slice(1,5),16)||19
      el('.rfSleeve').style.setProperty('--h',color%360+'deg')
      el('.rfSleeve').innerHTML=api.album(id,t)
      el('strong').textContent=t.title
      el('.rfExpand').title=t.artist+' — '+t.title
    }
    const artist=api.transportStatus(p)||(p.failed?'Ошибка · открыть плеер':t.artist)
    if(el('small').textContent!==artist)el('small').textContent=artist
    const on=api.canPause(p)
    bar.classList.toggle('playing',!!p.playing)
    const label=p.waitingForNetwork?'Отменить продолжение':on?'Пауза':'Включить'
    if(label!==play.title){
      play.title=label
      play.setAttribute('aria-label',label)
      play.innerHTML=icon(on?'pause':'play',true)
    }
    el('.rfPrevious').disabled=!api.canStep(-1)
    el('.rfNext').disabled=!api.canStep(1)
    time(p.seconds,p.duration||t.durationSeconds)
  }
  function audioFocus(film){
    if(film===suspended)return
    suspended=film
    const p=api.player()
    if(film){
      interrupted=p&&(p.playing||p.native&&!api.media.paused)?p:null
      if(interrupted||p?.waitingForNetwork)api.pause(p)
    }else{
      const resume=interrupted
      interrupted=null
      if(resume&&resume===p&&!p.failed)api.resume(p)
    }
    paint()
  }
  // Inspect only our own episode UI. An embedded video provider can never control the queue.
  function watchFrame(){
    const doc=frame?.contentDocument
    if(!doc)return
    const film=doc.getElementById('film'),theater=doc.getElementById('screen')
    if(!film||!theater)return
    const sync=()=>{
      if(doc===frame?.contentDocument)audioFocus(theater.open||!film.paused&&!film.ended)
    }
    observeFilm?.disconnect()
    observeFilm=new MutationObserver(sync)
    observeFilm.observe(theater,{attributes:true,attributeFilter:['open']})
    for(const ev of ['play','pause','ended','emptied'])film.addEventListener(ev,sync)
    sync()
  }
  function attach(panel,sub){
    if(bar.hidden||!active())return false
    screen=panel;frame=sub
    screen.classList.add('withSoundbar')
    for(const child of archiveRoot().children)if(child!==screen)child.inert=true
    frame.addEventListener('load',watchFrame)
    return true
  }
  function detach(){
    if(!screen)return
    observeFilm?.disconnect()
    frame.removeEventListener('load',watchFrame)
    screen.classList.remove('withSoundbar')
    for(const child of archiveRoot().children)child.inert=false
    screen=frame=null
    audioFocus(false)
    paint()
  }
  window.rfSoundbar={attach,detach,nowPlaying,clip:active=>{if(!screen)audioFocus(active)}}
  function include(tag){
    return new Promise((ok,fail)=>{
      tag.onload=ok;tag.onerror=fail
      document.head.append(tag)
    })
  }
  // Only warm static, public layout assets once audio is playing. Never run
  // archive scripts, request the journal or initialise the office until navigation.
  let prepared, warmPending=false
  function warmArchive(){
    const net=navigator.connection
    if(warmPending||prepared||mountPromise||net?.saveData||net?.effectiveType?.endsWith('2g'))return
    warmPending=true
    setTimeout(async()=>{
      warmPending=false
      if(document.hidden||!isMusic()||!api.player()?.playing||archiveRoot()||mountPromise)return
      if(net?.effectiveType==='3g'){
        const {buffered,currentTime}=api.media
        if(!api.player().native||!buffered.length||buffered.end(buffered.length-1)-currentTime<15)return
      }
      try{
        const {files,styles}=await prepare()
        if(mountPromise)return
        for(const href of [...styles,...files]){
          const link=document.createElement('link')
          link.rel='prefetch'
          link.href=href
          link.fetchPriority='low'
          document.head.append(link)
        }
      }catch{} // Normal navigation can retry a failed speculative request.
    },1400)
  }
  function prepare(){
    if(!prepared)prepared=archiveAssets().catch(error=>{prepared=null;throw error})
    return prepared
  }
  async function archiveAssets(){
    const url=new URL(archive.href)
    url.searchParams.set('ui','entry36')
    const res=await fetch(url,{credentials:'omit',signal:AbortSignal.timeout(12000)})
    if(!res.ok||new URL(res.url).origin!==base.origin)throw Error('archive')
    const doc=new DOMParser().parseFromString(await res.text(),'text/html')
    const content=doc.getElementById('rfArchive')
    if(!content)throw Error('archive')
    const style=doc.querySelector('style')
    const scripts=['notebook','diary','sync','watch-api','portals','download','earnings','hub','rank','evening','picks','trajectory','experiment','manager','casebook','clients','workdesk','planner','sessions','goals','office','visits']
    const styles=['watch','library','owner','hub','picks','earnings','trajectory','manager','casebook','clients','workdesk','planner','notebook','sessions']
    const roots=[doc,...Array.from(doc.querySelectorAll('template[data-archive]'),t=>t.content)]
    const assets=roots.flatMap(root=>Array.from(root.querySelectorAll('script[src],link[rel=stylesheet]'))).map(tag=>
      new URL(tag.getAttribute('src')||tag.getAttribute('href'),base))
    const asset=name=>{
      const url=assets.find(u=>u.origin===base.origin&&u.pathname===base.pathname+name)
      if(!url)throw Error('Missing asset: '+name)
      return url.href
    }
    return {content,style,files:scripts.map(name=>asset(name+'.js')),styles:styles.map(name=>asset(name+'.css'))}
  }
  async function mountArchive(){
    // Retry a dropped layout request only before inserting any archive scripts.
    const {content,style,files,styles}=await prepare().catch(async error=>{
      if(!navigator.onLine)throw error
      await new Promise(resolve=>setTimeout(resolve,350))
      return prepare()
    })
    // Fetch scripts alongside styles, then execute them once in document order.
    const links=styles.map(href=>['stylesheet',href])
    if(document.createElement('link').relList.supports?.('preload')){
      for(const src of files)links.push(['preload',src])
    }
    await Promise.all(links.map(([rel,href])=>{
      const tag=document.createElement('link')
      tag.rel=rel
      if(rel==='preload')tag.as='script'
      tag.href=href
      return include(tag)
    }))
    if(style)document.head.append(document.importNode(style,true))
    content.hidden=isMusic()
    document.body.prepend(document.importNode(content,true))
    await Promise.all(files.map(src=>{
      const tag=document.createElement('script')
      tag.async=false
      tag.src=src
      return include(tag)
    }))
  }
  function ensureArchive(){
    if(!mountPromise&&!archiveRoot())mountPromise=mountArchive()
    return mountPromise||Promise.resolve()
  }
  const inline=()=>location.pathname===archive.pathname&&isMusic()
  function showMusic(){
    if(!active())return
    const here=isMusic()
    room.classList.toggle('mInline',inline())
    room.classList.toggle('mFold',!here)
    paint()
  }
  function ready(){
    deckWatcher?.disconnect()
    const transport=get('mTransport')
    if(transport&&window.IntersectionObserver){
      // The play button can be below the archive tabs or above the queue.
      const visibleRatio=0.6
      deckWatcher=new IntersectionObserver(entries=>{
        if(!isMusic())return
        const hit=entries[entries.length-1]
        controlsOffscreen=hit.intersectionRatio<visibleRatio
        paint()
      },{root:inline()?null:room,threshold:visibleRatio})
      deckWatcher.observe(transport)
    }
    showMusic()
  }
  function reflect(url,pick=false,request=null){
    const here=isMusic()
    const root=archiveRoot()
    if(root)root.hidden=here&&!inline()
    loading.hidden=!here||active()
    if(!inline()&&(here||!url.hash))document.title=(here?'Музыка':'Моё')+' — Reflection'
    if(here&&active())ready();else showMusic()
    if(here){
      if(!active())api.open(request)
      else if(pick)api.pick(url.hash,!!request,request?.eveningQueue)
    }
    if(lastMusic!==here){
      lastMusic=here
      if(document.activeElement!==document.body)document.activeElement?.blur()
      window.dispatchEvent(new Event('rfpage'))
    }
  }
  async function go(url,push=true,playSong=false,eveningQueue){
    const mine=++navigation
    if(push&&url.pathname===music.pathname&&location.pathname===archive.pathname&&!api.preview){
      const params=url.hash.slice(1)
      url=new URL(archive.href)
      url.hash='music'+(params?'&'+params:'')
    }
    const toMusic=url.pathname===music.pathname||url.pathname===archive.pathname&&/^#music(&|$)/.test(url.hash)
    if(!toMusic&&(!archiveRoot()||mountPromise)){
      room.setAttribute('aria-busy','true')
      try{await ensureArchive()}catch{
        mountPromise=null
        if(mine===navigation){
          if(archiveRoot()){location.assign(url);return}
          const tip=get('mToast')
          if(tip){
            tip.textContent='Не удалось открыть «Моё». Проверь соединение и попробуй снова.'
            tip.hidden=false
            setTimeout(()=>tip.hidden=true,5000)
          }else location.assign(url)
        }
        return
      }finally{room.removeAttribute('aria-busy')}
    }
    if(mine!==navigation)return
    if(push&&url.href!==location.href){
      if(toMusic&&screen){
        screen.querySelector('iframe')?.contentWindow.postMessage('rfPanelClose',location.origin)
        return
      }
      history.pushState({rfAudio:true},'',url)
    }
    // A track link is a play action only for this navigation, never for history.
    const track=playSong&&toMusic&&new URLSearchParams(url.hash.slice(1)).get('track')
    reflect(url,push&&toMusic,track?{track,eveningQueue,current:()=>mine===navigation&&url.href===location.href}:null)
  }
  document.addEventListener('click',e=>{
    if(e.defaultPrevented||e.button||e.metaKey||e.ctrlKey||e.altKey||e.shiftKey)return
    const a=e.target.closest('a[href]')
    if(!a||a.target&&a.target!=='_self'||a.hasAttribute('download'))return
    const u=new URL(a.href)
    if(u.origin!==base.origin)return
    if(u.pathname===music.pathname){
      if(u.searchParams.has('public')!==api.preview)return
    }else if(u.pathname===archive.pathname){
      if(u.search||u.hash&&!/^#music(&|$)/.test(u.hash))return
      if(!isMusic()&&!u.hash)return
    }else return
    e.preventDefault()
    go(u,true,a.matches('.hubSong,.pickPlay,.resumeSong'),a.eveningQueue)
  })
  addEventListener('rfhub',()=>go(new URL(location.href),false))
  addEventListener('popstate',()=>{
    if(isMusic()||location.pathname===archive.pathname)go(new URL(location.href),false)
  })
  el('.rfExpand').onclick=()=>{
    if(screen){
      screen.querySelector('iframe')?.contentWindow.postMessage('rfPanelClose',location.origin)
      const wait=()=>{if(!screen)go(songURL());else if(n++<40)setTimeout(wait,40)}
      let n=0
      wait()
    }else if(!isMusic())go(songURL())
    else get('mDeck').scrollIntoView({block:'start'})
  }
  // A swipe must not become a second command on the button under the finger.
  let drag, suppressClick=false
  const byline=el('.rfExpand')
  function releaseSwipe(){
    if(!drag)return
    drag=null
    bar.classList.remove('dragging')
    byline.style.removeProperty('--pull')
    byline.removeAttribute('data-hint')
  }
  bar.addEventListener('pointerdown',e=>{
    if(!e.isPrimary){releaseSwipe();return}
    suppressClick=false
    if(e.button||e.target.closest('input')||!api.player())return
    drag={x:e.clientX,y:e.clientY,id:e.pointerId,player:api.player(),dir:0}
  })
  bar.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!drag.moved){
      if(Math.max(Math.abs(dx),Math.abs(dy))<9)return
      if(Math.abs(dx)<Math.abs(dy)*1.4){releaseSwipe();return}
      drag.moved=suppressClick=true
      bar.setPointerCapture(e.pointerId)
      bar.classList.add('dragging')
    }
    const dir=dx<0?1:-1
    const available=api.canStep(dir)
    drag.dir=available&&Math.abs(dx)>=Math.min(62,bar.clientWidth*.15)?dir:0
    byline.style.setProperty('--pull',Math.sign(dx)*Math.min(34,Math.abs(dx)*(available ? .32 : .08))+'px')
    byline.dataset.hint=available?(dir>0?'Следующий':'Предыдущий'):(dir>0?'Конец очереди':'Первый трек')
  })
  bar.addEventListener('pointerup',e=>{
    if(!drag||drag.id!==e.pointerId)return
    const {dir,player}=drag
    releaseSwipe()
    if(dir&&player===api.player()&&api.canStep(dir))api.move(dir)
  })
  for(const name of ['pointercancel','lostpointercapture'])bar.addEventListener(name,e=>{
    if((e.pointerId===drag?.id&&e.target===bar)||e.type==='pointercancel')releaseSwipe()
  })
  bar.addEventListener('click',e=>{
    if(suppressClick&&e.detail){
      suppressClick=false
      e.preventDefault()
      e.stopImmediatePropagation()
    }
  },true)
  play.onclick=api.toggle
  el('.rfPrevious').onclick=()=>api.move(-1)
  el('.rfNext').onclick=()=>api.move(1)
  el('.rfUpcoming').onclick=api.upcoming
  el('.rfEnd').onclick=()=>{interrupted=null;api.stop()}
  seek.oninput=()=>api.seek(seek.valueAsNumber)
  return {ready,paint,time,blocked:()=>suspended,cancelResume:()=>{interrupted=null}}
}
