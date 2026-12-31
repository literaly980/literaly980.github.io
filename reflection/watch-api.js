(() => {
  const ownerKey='rfOwner2', endpoint='https://khpet27.ru/drop/diary'
  async function send(data, keepalive=false) {
    const headers={'Content-Type':'application/json'}
    if(data.watch!=='public'){
      const secret=localStorage.getItem(ownerKey)||''
      if(!/^[a-f0-9]{64}$/.test(secret))throw Object.assign(Error(),{status:403})
      const bytes=Uint8Array.from(secret.match(/../g),v=>parseInt(v,16))
      const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
      headers.Authorization='Bearer '+Array.from(digest,x=>x.toString(16).padStart(2,'0')).join('')
    }
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),14500)
    try{
      const res=await fetch(endpoint,{method:'POST',headers,body:JSON.stringify(data),credentials:'omit',
        cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal,keepalive})
      const json=await res.json().catch(()=>({}))
      if(!res.ok)throw Object.assign(Error(),{status:res.status,...json})
      return json
    }finally{clearTimeout(timer)}
  }
  function poster(img,show){
    img.referrerPolicy='no-referrer'
    img.alt=''
    img.onerror=()=>{img.style.visibility='hidden'}
    img.src='https://images.metahub.space/poster/small/'+show.art+'/img'
  }
  function liveMark(el,on,label='Смотрит прямо сейчас'){
    const existing=el.querySelector(':scope > .rfAir')
    el.classList.toggle('hasAir',!!on)
    if(!on){existing?.remove();return}
    if(existing)return
    const badge=document.createElement('span')
    badge.className='rfAir'
    badge.innerHTML='<i aria-hidden="true"><em></em><em></em><em></em><em></em><em></em></i>'
    badge.append(label)
    el.append(badge)
  }
  window.RfTV={send,poster,ownerKey,liveMark}
  const strip=document.getElementById('rfNow')
  if(!strip)return
  const panel=document.getElementById('seriesPanel')
  const row=strip.querySelector('.tvShows')
  if(localStorage.getItem('reflectionDiary.v1'))document.body.classList.add('editor')
  let busy=false,fingerprint='',frame,fromClick=false,lastGameSet='',publicGames=[],canShare=false
  const showId=id=>typeof id==='string'&&/^[a-z][a-z0-9_-]{0,47}$/.test(id)
  const showParam=()=>new URLSearchParams(location.search).get('show')
  function openShow(show,push=false){
    if(!showId(show)||frame)return
    fromClick=push
    if(push)history.pushState({watch:show},'',location.pathname+'?show='+show)
    frame=document.createElement('iframe')
    frame.title='Сериал · Reflection'
    frame.allow='autoplay; fullscreen; picture-in-picture; encrypted-media'
    frame.allowFullscreen=true
    frame.src='./watch.html?v=episode35'+(show==='now'?'':'&show='+show)
    panel.replaceChildren(frame)
    if(window.rfSoundbar?.attach(panel,frame))panel.show()
    else panel.showModal()
  }
  function closePanel(){
    if(!frame)return
    frame.remove();frame=null
    panel.close()
    window.rfSoundbar?.detach()
    showNow()
  }
  function exitPanel(){
    closePanel()
    if(fromClick)history.back()
    else history.replaceState(null,'',location.pathname)
  }
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&!document.getElementById('rfQueue')?.open&&panel.open&&panel.classList.contains('withSoundbar'))panel.oncancel(e)
  })
  panel.oncancel=e=>{
    e.preventDefault()
    if(!frame)return
    const old=frame
    frame.contentWindow.postMessage('rfPanelClose',location.origin)
    setTimeout(()=>{if(frame===old)exitPanel()},500)
  }
  window.addEventListener('popstate',()=>{if(showParam())openShow(showParam());else closePanel()})
  window.addEventListener('message',e=>{
    if(!frame||e.origin!==location.origin||e.source!==frame.contentWindow||e.data?.type!=='rfPanel')return
    const {action,id}=e.data
    if(action==='back')exitPanel()
    if(action==='logout')location.replace('./larp.html')
    if(action==='rate'&&['sop','dead'].includes(id)){
      closePanel()
      history.replaceState(null,'',location.pathname+'#rate='+id)
      sync()
    }
  })
  if(showParam())openShow(showParam())
  if(location.hash==='#wrapped')history.replaceState(null,'',location.pathname)
  function updateLibrary(games,owner){
    const stamp=JSON.stringify([games,owner])
    if(stamp===lastGameSet)return
    lastGameSet=stamp;publicGames=games;canShare=owner
    const local=!!localStorage.getItem('reflectionDiary.v1')
    document.body.classList.toggle('editor',owner||local)
    document.body.classList.toggle('author',owner)
    if(!owner&&!local){
      guestTitles=games.map(({name,steam})=>({name,kind:2,stage:2,score:0,review:'',date:'',poster:steam?[
        'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/'+steam+'/library_600x900.jpg',
        'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/'+steam+'/header.jpg']:null}))
    }
    draw()
  }
  function finishKey(x){return (x.name||'').trim().toLowerCase()}
  function finished(x){return x.kind===2&&x.stage===2&&!x.played}
  let publishing=false
  async function publish(games){
    if(!canShare||publishing||localStorage.getItem('rfPending2')||!$('merge').hidden)return false
    publishing=true
    try{
      await send({watch:'publishGames',games,rev:Number(localStorage.getItem('rfRevision2'))})
      updateLibrary(games,true)
      return true
    }catch{return false}finally{publishing=false}
  }
  window.shareControl=(entry,card)=>{
    if(!canShare||!finished(entry))return
    const key=finishKey(entry),visible=publicGames.some(g=>finishKey(g)===key)
    const b=document.createElement('button')
    b.className='gamePublic'
    b.textContent=visible?'Скрыть от гостей':'Показать всем'
    b.title='Только название и обложка игры'
    b.setAttribute('aria-pressed',String(visible))
    b.onclick=async()=>{
      b.disabled=true
      const next=publicGames.filter(x=>finishKey(x)!==key)
      if(!visible)next.push({name:entry.name,steam:/^\d{1,10}$/.test(entry.steam)?String(entry.steam):''})
      const ok=await publish(next)
      b.disabled=false
      $('msg').textContent=ok?(visible?'Игра скрыта':'Всем видны название и обложка игры'):'Подожди синхронизации и повтори.'
    }
    card.append(b)
  }
  // Expose only what the tiles need, never bookmarks or media addresses.
  let currentShow=null,currentGame=null
  window.RfTV.activity=()=>({show:currentShow,game:currentGame})
  const signal=()=>window.dispatchEvent(new Event('rf-activity'))
  function drawShows(items,owner){
    const hash=JSON.stringify([owner,items.map(x=>[x.id,x.visible,x.season,x.episode,!!x.live,x.title,x.art,x.updated])])
    if(hash===fingerprint)return
    fingerprint=hash
    const latest=items.find(x=>x.live)||(owner?[...items].sort((a,b)=>b.updated-a.updated)[0]:items.find(x=>x.id===currentShow?.id))||items[0]
    currentShow=latest?{id:latest.id,title:latest.title,season:latest.season,episode:latest.episode,
      art:latest.art,live:!!latest.live,hidden:latest.visible===false}:null
    strip.hidden=!items.length
    const ids=new Set()
    for(const x of items){
      if(!showId(x.id))continue
      ids.add(x.id)
      let el=row.querySelector('[data-series="'+x.id+'"]')
      if(!el){
        el=document.createElement('a')
        el.dataset.series=x.id
        el.href='./larp.html?show='+x.id
        el.onclick=e=>{
          if(e.button||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return
          e.preventDefault();openShow(x.id,true)
        }
        el.innerHTML='<img alt=""><div><strong></strong><span></span></div><b aria-hidden="true">▶</b>'
        const art=el.firstChild
        art.referrerPolicy='no-referrer'
        art.onerror=()=>{art.onerror=null;poster(art,x)}
        const still={sop:'194/486526',dead:'4/12055'}[x.id]
        if(still)art.src='https://static.tvmaze.com/uploads/images/original_untouched/'+still+'.jpg'
        else poster(art,x)
        row.append(el)
      }
      el.querySelector('strong').textContent=x.title
      el.querySelector('div span').textContent=x.season+' сезон · '+x.episode+' серия'+(x.visible===false?' · Скрыто':'')
      el.classList.toggle('recentEpisode',x===latest)
      liveMark(el,!!x.live)
    }
    for(const el of [...row.children])if(!ids.has(el.dataset.series))el.remove()
    signal()
  }
  // No profile identifier, launch time or other Steam account data is rendered.
  const gameSpot=document.getElementById('steamSpot')
  const gameLink=document.getElementById('steamCard')
  const gameSettings=document.getElementById('steamOptions')
  const shareSteam=document.getElementById('shareSteam')
  const gameNote=document.getElementById('steamNote')
  let pendingSwitch=false,gameKey='',staleGame,toggleVersion=0
  function displayGame(game){
    clearTimeout(staleGame)
    if(!game||!/^[1-9]\d{0,9}$/.test(game.id)||!game.title){
      gameSpot.hidden=true
      gameLink.removeAttribute('href')
      const art=gameSpot.querySelector('img')
      art.onerror=art.onload=null;art.removeAttribute('src')
      gameKey=''
      if(currentGame){currentGame=null;signal()}
      return
    }
    staleGame=setTimeout(()=>displayGame(null),18000)
    if(gameKey===game.id&&currentGame?.title===game.title)return
    currentGame={id:String(game.id),title:game.title}
    signal()
    gameKey=game.id
    const name=game.title
    const title=document.getElementById('steamTitle')
    title.textContent=name
    title.classList.toggle('longName',name.length>26)
    gameLink.href='https://store.steampowered.com/app/'+game.id+'/'
    gameLink.setAttribute('aria-label','Играет прямо сейчас — '+name+'. Открыть в Steam в новой вкладке')
    const img=new Image()
    img.alt='';img.referrerPolicy='no-referrer';img.decoding='async';img.fetchPriority='high'
    const base='https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/'+game.id+'/'
    const covers=[base+'library_hero.jpg',base+'header.jpg','https://cdn.akamai.steamstatic.com/steam/apps/'+game.id+'/header.jpg']
    img.onerror=()=>{
      if(covers.length)img.src=covers.shift()
      else img.hidden=true
    }
    img.onload=()=>img.classList.add('loaded')
    gameSpot.querySelector('.gameBackdrop').replaceChildren(img)
    img.src=covers.shift()
    gameSpot.hidden=false
  }
  function gameState(data,owner,stamp){
    if(stamp!==toggleVersion||pendingSwitch)return
    if(gameSettings)gameSettings.hidden=!owner
    if(owner&&shareSteam){
      shareSteam.checked=data.steamEnabled===true
      gameNote.textContent=!shareSteam.checked?'Статус скрыт':data.steam?'Всем видно название игры и обложку':'Игра сейчас не отображается'
    }
    displayGame(data.steam)
  }
  if(shareSteam)shareSteam.onchange=async()=>{
    pendingSwitch=true;shareSteam.disabled=true;toggleVersion++
    const enabled=shareSteam.checked
    try{
      const data=await send({watch:'steamSwitch',enabled})
      if(data.steamEnabled!==enabled)throw Error()
      if(!enabled)displayGame(null)
      gameNote.textContent=enabled?'Показ статуса включён':'Статус скрыт'
    }catch{
      shareSteam.checked=!enabled
      gameNote.textContent='Не удалось изменить видимость. Повтори попытку.'
    }finally{shareSteam.disabled=false;pendingSwitch=false;toggleVersion++}
  }
  function clearActivity(){
    displayGame(null)
    for(const el of row.children)liveMark(el,false)
    if(currentShow?.live){currentShow.live=false;signal()}
    fingerprint=''
  }
  addEventListener('offline',clearActivity)
  addEventListener('pagehide',()=>displayGame(null))
  async function showNow(){
    if(document.hidden||busy)return
    busy=true
    try{
      const stamp=toggleVersion
      let owner=false,data
      if(localStorage.getItem(ownerKey)){
        try{data=await send({watch:'load',library:true});owner=true}catch{}
      }
      if(!owner)data=await send({watch:'public',library:true})
      gameState(data,owner,stamp)
      drawShows(data.items,owner)
      updateLibrary(data.games||[],owner)
      // When a finished title is removed or its status changes, remove its shared card too.
      if(owner&&typeof isSynced!=='undefined'&&isSynced&&!localStorage.getItem('rfPending2')&&!dialog.open){
        const games=publicGames.filter(g=>list.some(x=>finished(x)&&finishKey(g)===finishKey(x)))
        if(games.length!==publicGames.length)await publish(games)
      }
    }catch{
      clearActivity()
    }finally{busy=false}
  }
  showNow()
  addEventListener('pageshow',showNow)
  addEventListener('online',showNow)
  document.addEventListener('visibilitychange',showNow)
  setInterval(()=>{if(!panel.open)showNow()},5000)
})()
