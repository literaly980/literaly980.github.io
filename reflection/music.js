// Private music room. All data comes from the authenticated diary endpoint.
;(() => {
  const entry = document.getElementById('musicEntry')
  const access = document.getElementById('musicAccess')
  const {send, ownerKey} = window.RfTV
  const getKey = () => {
    try{return localStorage.getItem(ownerKey)}catch{return null}
  }
  const icons = {
    back: 'M20 12H4m7-7-7 7 7 7',
    play: 'M6 4l13 8-13 8Z',
    pause: 'M6 4h3v16H6zM15 4h3v16h-3z',
    prev:'M5 5v14m14 0L8 12l11-7z', next:'M19 5v14M5 5l11 7-11 7z',
    save:'M12 20.5 3.8 12.4C-1 6.6 6 0 12 6.5 18 0 25 6.6 20.2 12.4Z',
    more:'M5 12h14M12 5v14', hide:'M5 12h14', restore:'M5 9h10a5 5 0 0 1 0 10h-3M9 4 4 9l5 5',
    shuffle:'M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3-1 4-3m6-7c1-1 2-2 4-2h2m-3-3 3 3-3 3',
    arrow:'M5 19 19 5M6 5h13v13', retry:'M20 5v6h-6m6 0a8 8 0 1 0-2 7',
    check:'M4 13l5 5L20 6'
  }
  const icon = (k,fill=false) => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="${fill?'currentColor':'none'}" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[k]}"/></svg>`
  const escape = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
  const time = x => [Math.floor(x/3600)||null,Math.floor(x/60)%60,x%60].filter(n=>n!==null).map((n,i)=>String(n).padStart(i?2:1,'0')).join(':')
  const button = (action,desc,svg,style='',attrs='') => `<button type="button" class="mIcon ${style}" data-action="${action}" title="${desc}" aria-label="${desc}" ${attrs}>${svg}</button>`
  const room = document.createElement('dialog')
  room.id='musicRoom'
  room.setAttribute('aria-label','Моя музыка')
  document.body.append(room)
  const find = id => room.querySelector('#'+id)
  const tabs = {radio:'Для тебя', queue:'Очередь', saved:'Сохранено', recent:'История'}
  let lib, account, mode, current, view, player, queue=[], batch=0, ordered=[], generation=0
  let toastTimer, lastChecked=0, change=0, opening=false, undo, writes=Promise.resolve()
  const yt = 'https://www.youtube.com'
  const active = () => room.open && account && account===getKey()
  const group = () => lib.modes.find(x=>x.id===mode)
  const notice = text => { access.textContent=text; access.hidden=!text }
  function toast(text,action,label) {
    if (!active()) return
    const box=find('mToast')
    box.innerHTML=escape(text)+(action?`<button data-action="${action}">${label}</button>`:'')
    box.hidden=false
    clearTimeout(toastTimer)
    toastTimer=setTimeout(()=>{box.hidden=true},5200)
  }
  function leave() {
    generation++
    opening=false
    if (location.hash==='#music') history.replaceState(null,'',location.pathname+location.search)
    if(room.open) room.close()
    stop()
    account=lib=undo=current=null
    queue=[];ordered=[]
    room.replaceChildren()
    clearTimeout(toastTimer)
    notice('')
  }
  function lock() {
    leave()
    entry.hidden=true
    notice('Музыка доступна на устройствах, подключённых к «Моему». Подключить телефон можно через личную панель.')
  }
  function controls(){
    room.innerHTML=`<div class="mShell">
      <div class="mTop"><button data-action="back">${icon('back')}Моё</button>
       <span>REFLECTION<span>.</span></span><span class="mPersonal">Личная коллекция</span>
      </div>
      <div class="mHead"><h2>Музыка<span>.</span></h2><button id="mResume" hidden data-action="resume"></button></div>
      <div id="mModes"></div>
      <div class="mBody">
        <section class="mDeck" id="mDeck" aria-label="Плеер">
          <div id="mVideo"></div>
          <div id="mNow"></div>
          <div id="mTransport"></div>
          <div id="mHelp" hidden role="status"></div>
          <div id="mExternal"></div>
        </section>
        <section class="mLibrary" aria-label="Библиотека">
          <div id="mTabs" role="group" aria-label="Список треков"></div>
          <div id="mList"></div>
        </section>
      </div>
      <div id="mToast" hidden role="status"></div>
    </div>`
  }
  function art(focus) {
    // Two matching record sleeves, drawn locally before a track is requested.
    if(!focus) return `<span class="mDisc" aria-hidden="true"><i></i></span>`
    return `<svg aria-hidden="true" viewBox="0 0 220 140" class="mSky">
      <circle cx="146" cy="58" r="44" fill="#f3edc6"/>
      <path d="M56 20v17M48 28h16M201 33v10M196 38h10M88 60v10M83 65h10" stroke="#fff" stroke-width="2"/>
      <path d="M0 126Q45 125 101 81T220 72V140H0" fill="#403ac2"/>
      <path d="M0 140Q70 89 113 99T220 52V140" fill="#222078"/>
      <path d="M0 140Q94 137 150 100T220 80V140" fill="#100f3c"/>
      <path d="m154 91 17-11 17 10v17l-34 10Z" fill="#100f3c"/>
      <path d="M162 94h5v7h-5zM170 94h5v7h-5z" fill="#ffef9f"/>
    </svg>`
  }
  const pos = id => {
    const n=lib.positions[id]||0, d=lib.tracks[id].durationSeconds
    return n>=5 && (!d||n<d-8) ? n : 0
  }
  function modes(){
    room.dataset.mode=mode
    find('mModes').innerHTML=lib.modes.map((p,i)=>{
      const total=p.tracks.reduce((acc,id)=>acc+lib.tracks[id].durationSeconds,0)
      const length= total<3600?time(total):Math.floor(total/3600)+' ч '+Math.floor(total/60)%60+' мин'
      return `<button class="mMode" data-action="mode" data-id="${p.id}" aria-pressed="${mode===p.id}" aria-label="Включить подборку ${escape(p.title)}">${art(i)}
        <span class="mLabel">${i?'02 / LO-FI':'01 / ПОП-ПАНК'}</span><strong>${escape(p.title)}</strong>
        <span class="mBits"><b>${icon('play',true)}</b>${p.tracks.length} ${i?'микса':'треков'} · ${length}</span></button>`
    }).join('')
    const last=lib.recent[0]
    const b=find('mResume')
    b.hidden=!last||!!player
    if(!b.hidden)b.innerHTML=icon('play',true)+'<span>Продолжить · '+escape(lib.tracks[last].title)+'</span>'+(pos(last)?time(pos(last)):'')
  }
  const savedBtn = id => {
    const on=lib.saved.includes(id)
    return button('save',on?'Убрать из сохранённых':'Сохранить в Моё',icon('save',on),on?'mLiked':'',`data-id="${id}" aria-pressed="${on}"`)
  }
  function deck(){
    const t=lib.tracks[current]
    const playing=player?.playing
    find('mDeck').classList.toggle('isPlaying',!!playing)
    if(!player) {
      find('mVideo').innerHTML=`<button data-action="toggle" class="mSleeve" aria-label="Включить ${escape(t.title)}">
        ${art(t.mode==='focus')}<span>${icon('play',true)}</span><b>R<span>/</span>F</b></button>`
    }
    const p=lib.modes.find(m=>m.id===t.mode)
    find('mNow').innerHTML=`<div><span class="mKicker">${playing?'Сейчас играет':player?'Выбрано':escape(p.title)}</span>
       <strong>${escape(t.title)}</strong><span>${escape(t.artist)}${!player&&pos(current)?' · с '+time(pos(current)):''}</span></div>${savedBtn(current)}`
    find('mTransport').innerHTML=button('shuffle','Перемешать очередь',icon('shuffle'))+
      button('prev','Предыдущий трек',icon('prev'))+
      button('toggle',playing?'Пауза':'Включить',icon(playing?'pause':'play',true),'mMain')+
      button('next','Следующий трек',icon('next'))+
      button('again','С начала',icon('retry'))
    const link=yt+'/watch?v='+current+(pos(current)?'&t='+pos(current):'')
    const fullQueue = player?.failed && p.tracks.includes(current) && queue.length > 1 && queue.length<=20 && queue.every(id=>p.tracks.includes(id))
      ? '<a href="'+yt+'/watch_videos?video_ids='+[...queue.slice(queue.indexOf(current)),...queue.slice(0,queue.indexOf(current))].slice(0,20).join(',')+'" target="_blank" rel="noopener noreferrer">Вся очередь '+icon('arrow')+'</a>' : ''
    find('mExternal').innerHTML=`<a href="${link}" target="_blank" rel="noopener noreferrer">Открыть на YouTube ${icon('arrow')}</a>`+fullQueue
  }
  function list(renew=false){
    if(renew) {
      ordered=[...group().recommendations]
      batch=0
    }
    const ids=view==='queue'?group().tracks:view==='radio'?ordered.filter(x=>!lib.saved.includes(x)&&!lib.hidden.includes(x)):lib[view]
    const pageSize=6
    if(batch>=ids.length)batch=0
    const rows=view==='radio'?ids.slice(batch,batch+pageSize):ids
    find('mTabs').innerHTML=Object.entries(tabs).map(([v,name])=>`<button data-action="tab" data-id="${v}" aria-pressed="${view===v}">${name}${v==='saved'&&lib.saved.length?`<sup>${lib.saved.length}</sup>`:''}</button>`).join('')
    const hint=view==='radio'?`<div class="mWhy"><span>По подборке «${escape(group().title)}»</span>${ids.length>pageSize?'<button data-action="rotate">'+icon('retry')+' Другие</button>':''}</div>`:''
    const html=rows.map((id,i)=>{
      const t=lib.tracks[id], on=current===id && player, tick=pos(id)
      const label=escape(t.artist)+' — '+escape(t.title)
      const detail=escape(t.artist)+(tick?' · с '+time(tick):'')
      return `<div class="mRow ${on?'mActive':''}" data-track="${id}">
        <button data-action="track" data-id="${id}" aria-label="${on&&player.playing?'Пауза':'Включить'} · ${label}">
          <span class="mNum">${on?icon(player.playing?'pause':'play',true):String(i+1+batch).padStart(2,'0')}</span>
          <span class="mThumb" data-cover="${t.mode}"><img alt="" loading="lazy" decoding="async" referrerpolicy="no-referrer" src="https://i.ytimg.com/vi/${id}/mqdefault.jpg"></span>
          <span class="mText"><strong>${escape(t.title)}</strong><span>${detail}</span></span>
          <span class="mDuration">${t.durationSeconds?time(t.durationSeconds):''}</span>
        </button>
        ${view==='radio'?button('hide','Меньше похожих',icon('hide'),'mHide','data-id="'+id+'"'):''}${savedBtn(id)}</div>`
    }).join('')
    const empty=view==='recent'?'Здесь появятся треки, которые ты слушал в плеере.':view==='saved'?'Нажми на сердечко у трека, чтобы сохранить его здесь.':'В этой подборке больше нет новых треков.'
    const hidden=lib.hidden.filter(x=>lib.tracks[x].mode===mode)
    find('mList').innerHTML=hint+(html||`<div class="mEmpty">${empty}<button data-action="tab" data-id="${view==='radio'?'queue':'radio'}">${view==='radio'?'К трекам':'К рекомендациям'}</button></div>`)+
      (view==='radio'&&hidden.length?`<details class="mHidden"><summary>Скрытые · ${hidden.length}</summary>${hidden.map(id=>`<div>${escape(lib.tracks[id].title)}${button('restore','Вернуть в подборку',icon('restore'),'','data-id="'+id+'"')}</div>`).join('')}</details>`:'')
  }
  function showTab(next) {
    view=next
    sessionStorage.setItem('rfMusicView',view)
    list(true)
  }
  function persistProgress(p=player) {
    if(!p?.session || !p.started || account!==getKey())return
    const position=Math.max(0,Math.floor(p.seconds||0))
    if(p.sent===position || position>(lib.tracks[p.id].durationSeconds||86400))return
    p.sent=position
    lib.positions[p.id]=position
    send({music:'progress',id:p.id,pos:position,session:p.session},true).catch(()=>{
      p.sent=-1
      if(p===player)toast('Не удалось сохранить позицию')
    })
  }
  function stop(){
    if(!player)return
    persistProgress()
    clearInterval(player.handshake)
    clearTimeout(player.timeout)
    player.frame.remove()
    player=null
  }
  function help(text) {
    const el=find('mHelp')
    el.textContent=text
    el.hidden=!text
  }
  function post(p,event) {
    p.frame.contentWindow?.postMessage(JSON.stringify({...event,id:1,channel:'widget'}),yt)
  }
  function cmd(p,func,...args){post(p,{event:'command',func,args})}
  function start(id, from, zero=false) {
    if(!active() || !lib.tracks[id])return
    stop()
    current=id
    if(from?.includes(id))queue=[...from]
    if(!queue.includes(id))queue=[id]
    const frame=document.createElement('iframe')
    const seconds=zero?0:pos(id)
    frame.title='YouTube · '+lib.tracks[id].title
    frame.allow='autoplay; encrypted-media; fullscreen; picture-in-picture'
    frame.allowFullscreen=true
    frame.referrerPolicy='strict-origin-when-cross-origin'
    frame.src=yt+'/embed/'+id+'?'+new URLSearchParams({autoplay:1,playsinline:1,enablejsapi:1,origin:location.origin,start:seconds,rel:0})
    const p=player={id,frame,seconds,started:false,playing:false}
    find('mVideo').replaceChildren(frame)
    help('')
    modes();deck();list()
    // Keep YouTube code inside its cross-origin player, away from diary credentials.
    p.handshake=setInterval(()=>post(p,{event:'listening'}),280)
    p.timeout=setTimeout(()=>{
      clearInterval(p.handshake)
      if(!p.ready){p.failed=true;deck()}
      if(!p.started)help(p.ready?'Нажми ▶ в окне YouTube. Если ролик недоступен, открой его по ссылке ниже.':'Плеер не ответил. Открой трек на YouTube или повтори попытку.')
    },12000)
    if(innerWidth<790)find('mDeck').scrollIntoView({block:'start'})
  }
  function move(dir){
    if(!queue.length)return
    start(queue[(queue.indexOf(current)+dir+queue.length)%queue.length])
  }
  function toggle(){
    if(!player||player.failed)return start(current)
    if(!player.ready)return start(current)
    cmd(player,player.playing?'pauseVideo':'playVideo')
  }
  function state(p,n){
    if(n===p.state)return
    p.state=n
    p.playing=n===1
    if(n===1) {
      clearTimeout(p.timeout)
      help('')
      p.failed=false
      if(!p.started){
        p.started=true
        lib.recent=[p.id,...lib.recent.filter(x=>x!==p.id)]
        send({music:'play',id:p.id},true).then(result=>{
          if(p===player){p.session=result.session;persistProgress(p)}
        }).catch(e=>{if(p===player)failure(e)})
      }
    } else if(n===2)persistProgress(p)
    else if(n===0 && p.started) {
      p.seconds=0
      persistProgress(p)
      if(queue.indexOf(p.id)<queue.length-1)return move(1)
      help('Очередь закончилась. Выбери новую подборку или включи её ещё раз.')
    }
    deck();list()
  }
  window.addEventListener('message',e=>{
    const p=player
    if(!p || e.origin!==yt || e.source!==p.frame.contentWindow || !active())return
    let m
    try{m=JSON.parse(e.data)}catch{return}
    if(!m)return
    if(m.event==='onReady'&&!p.ready){
      p.ready=true
      clearInterval(p.handshake)
      for(const type of ['onStateChange','onError','onAutoplayBlocked'])cmd(p,'addEventListener',type)
    }
    if(m.event==='onAutoplayBlocked')help('Для запуска нажми ▶ в окне YouTube.')
    if(m.event==='onError'||m.info?.videoData?.errorCode){
      clearTimeout(p.timeout)
      if(!p.failed){
        p.failed=true
        p.playing=false
        deck()
        help('Не удалось запустить трек здесь. Попробуй открыть его в YouTube.')
      }
      return
    }
    if(m.event==='onStateChange')state(p,m.info)
    if(m.event==='infoDelivery'||m.event==='initialDelivery'){
      if(Number.isFinite(m.info?.currentTime) && p.state!==0) {
        p.seconds=m.info.currentTime
        if(p.playing && Math.abs(p.seconds-(p.sent||0))>=15)persistProgress(p)
      }
      if(Number.isInteger(m.info?.playerState))state(p,m.info.playerState)
    }
  })
  function failure(e) {
    if(e.status===403)lock()
    else toast('Нет связи. Изменения не сохранены.','refresh','Обновить')
  }
  function update(action,id) {
    const g=generation
    const saved=action==='save'
    // Apply single-track mutations in click order. Never replace the entire server library.
    change++
    writes=writes.then(async()=>{
      if(g!==generation||!active())return
      try{
        const data=await send({music:action,id})
        if(g!==generation||!active())return
        lib=data
        change++
        deck();list(action==='restore'||action==='unsave')
        if(action==='hide' && queue.includes(id) && current!==id) queue=queue.filter(k=>k!==id)
        if(saved)toast('Сохранено в «Моё»','saved','Открыть')
        else if(action==='restore') toast('Трек снова в рекомендациях')
        else {
          undo={id,action:action==='hide'?'restore':'save'}
          toast(action==='hide'?'Будет меньше похожих':'Убрано из сохранённых','undo','Вернуть')
        }
      }catch(e){if(g===generation)failure(e)}
    })
  }
  async function refresh(fresh=false){
    const g=generation, version=change
    if(!active())return
    lastChecked=Date.now()
    try {
      const data=await send({music:fresh?'fresh':'state'})
      if(!active()||g!==generation||change!==version)return
      if(player?.started) {
        data.recent=[current,...data.recent.filter(x=>x!==current)]
        data.positions[current]=Math.floor(player.seconds)
      }
      if(JSON.stringify(data)===JSON.stringify(lib))return
      lib=data
      modes();deck();list(!player)
    }catch(e){if(g===generation&&(!fresh||e.status===403))failure(e)}
  }
  room.addEventListener('click',e=>{
    const b=e.target.closest('button[data-action]')
    if(!b||!active())return
    const {action,id}=b.dataset
    find('mToast').hidden=true
    switch(action) {
      case 'back':leave();break
      case 'mode':
        mode=id
        sessionStorage.setItem('rfMusicMode',mode)
        showTab('radio')
        start(group().tracks[0],group().tracks)
        break
      case 'resume':{
        const k=lib.recent[0]
        mode=lib.tracks[k].mode
        showTab('queue')
        start(k,group().tracks.includes(k)?group().tracks:lib.recent)
        break
      }
      case 'track':{
        if(player?.id===id){toggle();break}
        const ids=view==='radio'?ordered.filter(x=>!lib.saved.includes(x)&&!lib.hidden.includes(x)):view==='queue'?group().tracks:lib[view]
        start(id,ids)
        break
      }
      case 'tab':showTab(id);break
      case 'saved':showTab('saved');find('mTabs').scrollIntoView({block:'nearest'});break
      case 'rotate':batch+=6;list();break
      case 'toggle':toggle();break
      case 'again':start(current,queue,true);break
      case 'next':move(1);break
      case 'prev':move(-1);break
      case 'shuffle':{
        const ids=[...queue]
        for(let i=ids.length-1;i>0;i--){
          const j=Math.floor(Math.random()*(i+1))
          ;[ids[i],ids[j]]=[ids[j],ids[i]]
        }
        if(ids.length>1&&ids[0]===current)ids.push(ids.shift())
        start(ids[0],ids)
        break
      }
      case 'save':update(lib.saved.includes(id)?'unsave':'save',id);break
      case 'hide':case 'restore':update(action,id);break
      case 'undo':if(undo)update(undo.action,undo.id);break
      case 'refresh':refresh();break
    }
  })
  room.addEventListener('error',e=>{if(e.target.tagName==='IMG')e.target.hidden=true},true)
  room.addEventListener('cancel',e=>{e.preventDefault();leave()})
  async function open(){
    if(room.open||opening)return
    if(!getKey()){lock();return}
    const g=++generation
    const key=getKey()
    opening=true
    notice('Открываю музыку…')
    try{
      const data=await send({music:'state'})
      if(g!==generation||key!==getKey())return
      if(!data.modes?.length)throw Error()
      lib=data
      account=key
      entry.hidden=false
      notice('')
      mode=lib.modes.find(x=>x.id===sessionStorage.getItem('rfMusicMode'))?.id||lib.modes[0].id
      const v=sessionStorage.getItem('rfMusicView')
      view=Object.hasOwn(tabs,v)?v:'radio'
      queue=[...group().tracks]
      current=queue[0]
      controls()
      modes();deck();list(true)
      if(location.hash!=='#music')history.pushState(null,'',location.pathname+'#music')
      room.showModal()
      room.scrollTop=0
      refresh(true)
    }catch(e){
      if(g!==generation)return
      if(e.status===403)lock()
      else notice('Музыка временно недоступна. Проверь соединение и открой раздел ещё раз.')
    }finally{if(g===generation)opening=false}
  }
  function route(){
    if(location.hash==='#music')open()
    else if(room.open||opening)leave()
    else notice('')
  }
  function checkOwner(){
    if(!getKey()){entry.hidden=true;return}
    if(document.querySelector('nav .ownerLink'))entry.hidden=false
  }
  entry.addEventListener('click',e=>{if(!e.metaKey&&!e.ctrlKey){e.preventDefault();open()}})
  new MutationObserver(checkOwner).observe(document.querySelector('nav[aria-label="Разделы Reflection"]'),{childList:true})
  checkOwner()
  addEventListener('hashchange',route)
  addEventListener('storage',e=>{if(e.key===ownerKey||!e.key){entry.hidden=true;leave();checkOwner()}})
  addEventListener('online',()=>refresh())
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)persistProgress()
    else if(room.open){
      if(!active())lock()
      else if(Date.now()-lastChecked>4000)refresh()
    }
  })
  addEventListener('pagehide',()=>{if(room.open)stop()})
  addEventListener('pageshow',e=>{if(e.persisted&&room.open){leave();open()}})
  route()
})()
