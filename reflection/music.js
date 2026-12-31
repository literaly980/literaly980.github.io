// The public channel never sends device credentials or playback events.
;(() => {
  const preview=new URLSearchParams(location.search).has('public')
  let guest=true
  const retry=document.getElementById('mRetry')
  const access = document.getElementById('musicAccess')
  const {send, ownerKey} = window.RfTV
  const getKey = () => {
    try{return localStorage.getItem(ownerKey)}catch{return null}
  }
  const icons = {
    expand:'M9 4H4v5m11-5h5v5M4 15v5h5m11-5v5h-5',
    shrink:'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5',
    loud:'M3 9h4l5-4v14l-5-4H3zM15 8q4 4 0 8m3-11q7 7 0 14',
    quiet:'M3 9h4l5-4v14l-5-4H3zM15 8q4 4 0 8',
    silent:'M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5',
    back: 'M20 12H4m7-7-7 7 7 7',
    play: 'M6 4l13 8-13 8Z',
    pause: 'M6 4h3v16H6zM15 4h3v16h-3z',
    prev:'M5 5v14m14 0L8 12l11-7z', next:'M19 5v14M5 5l11 7-11 7z',
    save:'M12 20.5 3.8 12.4C-1 6.6 6 0 12 6.5 18 0 25 6.6 20.2 12.4Z',
    more:'M5 12h14M12 5v14', hide:'M5 12h14', restore:'M5 9h10a5 5 0 0 1 0 10h-3M9 4 4 9l5 5',
    shuffle:'M3 6h2c6 0 7 12 13 12h3m-3-3 3 3-3 3M3 18h2c2 0 3-1 4-3m6-7c1-1 2-2 4-2h2m-3-3 3 3-3 3',
    arrow:'M5 19 19 5M6 5h13v13', retry:'M20 5v6h-6m6 0a8 8 0 1 0-2 7',
    queue:'M3 5h18M3 11h18M3 17h9m4-2 5 3-5 3z',
    moon:'M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z',
    close:'M6 6l12 12M18 6 6 18', up:'M6 12l6-6 6 6M12 6v14M5 3h14',
    check:'M4 13l5 5L20 6'
  }
  const icon = (k,fill=false) => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="${fill?'currentColor':'none'}" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[k]}"/></svg>`
  const escape = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
  const time = x => [Math.floor(x/3600)||null,Math.floor(x/60)%60,x%60].filter(n=>n!==null).map((n,i)=>String(n).padStart(i?2:1,'0')).join(':')
  const button = (action,desc,svg,style='',attrs='') => `<button type="button" class="mIcon ${style}" data-action="${action}" title="${desc}" aria-label="${desc}" ${attrs}>${svg}</button>`
  const room = document.createElement('main')
  room.id='musicRoom';room.hidden=true
  room.setAttribute('aria-label','Моя музыка')
  document.body.append(room)
  const find = id => room.querySelector('#'+id)
  const tabs = {radio:'Только новое', queue:'Все треки', saved:'Сохранено', recent:'История'}
  let lib, account, mode, current, view, player, queue=[], batch=0, ordered=[], generation=0
  let toastTimer, lastChecked=0, change=0, opening=null, undo, writes=Promise.resolve()
  const media=new Audio()
  media.crossOrigin='anonymous'
  media.preload='metadata'
  const levelKey='rf-volume-1'
  const soundKey='rf-sound-25'
  let separate=true,motion='auto',levels={}
  try{
    const sound=JSON.parse(localStorage.getItem(soundKey))
    separate=sound?.separate!==false
    if(['auto','soft','off'].includes(sound?.motion))motion=sound.motion
    if(sound?.levels&&typeof sound.levels==='object')levels=sound.levels
  }catch{}
  function keepSound(){
    try{localStorage.setItem(soundKey,JSON.stringify({separate,motion,levels}))}catch{}
  }
  function switchLevel(key){
    if(!separate||!loudness)return
    const n=levels[key]
    if(Number.isInteger(n)&&n>0&&n<=100)loudness=lastLoudness=n
    drawLevel()
  }
  function intensity(){
    return reduced.matches||motion==='off'?'off':motion==='soft'||navigator.connection?.saveData?'soft':'auto'
  }
  function soundSettings(){
    const pref=find('mMotion')
    pref.value=motion
    pref.onchange=()=>{motion=pref.value;keepSound();rhythm()}
    const split=find('mSplit')
    split.checked=separate
    split.onchange=()=>{
      separate=split.checked
      if(separate&&loudness)levels[lib.tracks[player?.id||current]?.mode||mode]=loudness
      keepSound()
    }
    room.dataset.rhythm=intensity()
  }
  let loudness=65, lastLoudness=65, audioBus, gain
  try{
    const saved=JSON.parse(localStorage.getItem(levelKey))
    if(Number.isInteger(saved?.level)&&saved.level>=0&&saved.level<=100)loudness=saved.level
    if(saved?.last>0&&saved.last<=100)lastLoudness=Number(saved.last)
  }catch{}
  function drawLevel(){
    const slider=find('mLevel')
    if(!slider)return
    slider.value=loudness
    slider.setAttribute('aria-valuetext',loudness+'%')
    slider.style.setProperty('--level',loudness+'%')
    find('mPercent').textContent=loudness+'%'
    const btn=find('mMute')
    btn.setAttribute('aria-label',btn.title=loudness?'Выключить звук':'Вернуть звук')
    btn.innerHTML=icon(!loudness?'silent':loudness>50?'loud':'quiet')
  }
  const reduced=matchMedia('(prefers-reduced-motion: reduce)')
  let analyser, spectrum, frameId, lastDraw=0, phase=0, low=0, mid=0, high=0
  // The same deck stays mounted, including the cross-origin video and the queue.
  let stage=null, idleTimer
  function wakeStage(keyboard=false){
    if(!stage)return
    clearTimeout(idleTimer)
    room.classList.remove('mQuiet')
    if(keyboard||!player?.playing||reduced.matches)return
    idleTimer=setTimeout(()=>{
      if(stage&&player?.playing&&!stage.dragging&&!reduced.matches)room.classList.add('mQuiet')
    },3100)
  }
  function stageTrack(t){
    if(!stage)return
    if(!t){closeStage();return}
    room.classList.toggle('mFilm',!!player&&!player.native)
    if(stage.track!==current){
      cancelTap()
      clearHeart()
      stage.track=current
      stage.colors=RfCover.palette(current)
      const [ink,tone,light,pearl]=stage.colors
      for(const [k,v] of Object.entries({ink,tone,light,pearl}))room.style.setProperty('--stage-'+k,v)
      const backdrop=find('mBackdrop')
      backdrop.innerHTML=album(current,t)
      if(!room.classList.contains('mQuiet'))wakeStage()
    }
  }
  function stageButton(expanded){
    const b=find('mExpand')
    b.setAttribute('aria-pressed',String(expanded))
    b.setAttribute('aria-label',b.title=expanded?'Свернуть плеер':'На весь экран')
    b.innerHTML=icon(expanded?'shrink':'expand')
  }
  function openStage(){
    if(stage||!active()||!isMusic()||!lib.tracks[current])return
    const siblings=[...document.body.children].filter(n=>n!==room&&!n.contains(room)&&!n.inert&&!n.matches('script,link,style'))
    stage={siblings,scroll:room.scrollTop,page:window.scrollY,system:false}
    for(const n of siblings)n.inert=true
    room.classList.add('mStage')
    document.documentElement.classList.add('rfListening')
    stageButton(true)
    stageTrack(lib.tracks[current])
    room.scrollTop=0
    find('mDeck').focus({preventScroll:true})
    rhythm()
    // Safari on iPhone can limit element fullscreen. The fixed layout also works without it.
    if(document.fullscreenEnabled&&room.requestFullscreen&&!document.fullscreenElement){
      const opened=stage
      try{
        room.requestFullscreen({navigationUI:'hide'}).then(()=>{
          if(stage===opened)stage.system=true
          else if(!stage&&document.fullscreenElement===room)document.exitFullscreen().catch(()=>{})
        }).catch(()=>{})
      }catch{}
    }
  }
  function closeStage(restore=true){
    if(!stage)return
    cancelTap()
    clearHeart()
    clearSwipe()
    const old=stage
    stage=null
    clearTimeout(idleTimer)
    if(document.fullscreenElement===room)document.exitFullscreen().catch(()=>{})
    for(const n of old.siblings)n.inert=false
    room.classList.remove('mStage','mQuiet','mFilm')
    document.documentElement.classList.remove('rfListening')
    find('mBackdrop').replaceChildren()
    stageButton(false)
    rhythm()
    if(restore&&isMusic()){
      room.scrollTop=old.scroll
      window.scrollTo({top:old.page,behavior:'instant'})
      find('mExpand').focus({preventScroll:true})
    }
  }
  document.addEventListener('fullscreenchange',()=>{
    if(!stage)return
    if(document.fullscreenElement===room)stage.system=true
    else if(!document.fullscreenElement&&stage.system)closeStage()
  })
  for(const event of ['rfpage','popstate','hashchange','rfhub']){
    window.addEventListener(event,()=>{if(stage&&!isMusic())closeStage(false)})
  }
  window.addEventListener('pagehide',()=>closeStage(false))
  reduced.addEventListener?.('change',()=>wakeStage())
  function clearHeart(){
    clearTimeout(stage.heartTimer)
    find('mHeart')?.remove()
  }
  function showHeart(view,id){
    if(stage!==view||current!==id||!active())return
    clearHeart()
    find('mToast').hidden=true
    const burst=document.createElement('div')
    burst.id='mHeart'
    burst.setAttribute('role','status')
    burst.innerHTML=`<span>В избранном</span>
      <svg viewBox="0 0 100 100" aria-hidden="true">
        <defs><linearGradient id="mHeartTint" x2=".4" y2="1">
          <stop stop-color="#ffbaa0"/><stop offset=".38" stop-color="#ff5142"/><stop offset="1" stop-color="#ed124b"/>
        </linearGradient></defs>
        <path fill="url(#mHeartTint)" stroke="#fff8ee" stroke-width="3" d="M50 91C39 83 6 61 6 35C6 10 35 3 50 24C65 3 94 10 94 35C94 61 61 83 50 91Z"/>
        <path d="M16 35Q18 21 31 21" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="5" stroke-linecap="round"/>
      </svg>`
    if(!reduced.matches){
      for(let i=0;i<8;i++){
        const spark=document.createElement('i')
        spark.style.setProperty('--angle',i*45+12+'deg')
        burst.append(spark)
      }
    }
    // Leave the embedded video and its controls unobstructed.
    find(room.classList.contains('mFilm')?'mNow':'mVideo').append(burst)
    stage.heartTimer=setTimeout(()=>burst.remove(),1050)
  }
  function cancelTap(){
    clearTimeout(stage.tap?.timer)
    stage.tap=null
  }
  function tapCover(drag,ended){
    stage.ignoreClick=true
    if(current!==drag.track||drag.player!==player||!active())return
    const first=drag.first
    if(first&&drag.started-first.ended<=320&&first.surface===drag.surface&&first.track===current&&first.player===player&&
       Math.hypot(first.x-drag.x,first.y-drag.y)<42){
      if(guest)toast('Войди в «Моё», чтобы сохранять треки')
      else if(lib.saved.includes(current))showHeart(stage,current)
      else update('save',current,stage)
      if(!room.classList.contains('mQuiet'))wakeStage()
      return
    }
    // A single tap must not pause playback before the second touch can arrive.
    const {surface,track,player:source,quiet,x,y}=drag
    // A paused canvas can delay input delivery during its fade. Judge the pair
    // by event timestamps but allow queued touches to arrive before resuming.
    const delay=drag.touch&&!source?.playing?520:300
    const timer=setTimeout(()=>{
      stage.tap=null
      if(document.hidden||!active()||current!==track||player!==source)return
      wakeStage()
      if(!quiet&&surface.id==='mVideo')toggle()
    },delay)
    stage.tap={timer,surface,track,player:source,x,y,ended}
  }
  // Keep the embedded player's own controls usable. Its caption is a swipe surface too.
  function clearSwipe(){
    const drag=stage?.swipe
    if(!drag)return
    stage.swipe=null
    drag.surface.style.removeProperty('transform')
    if(room.hasPointerCapture(drag.id))room.releasePointerCapture(drag.id)
  }
  function finishGesture(e){
    if(!stage)return
    const drag=stage.swipe
    if(drag&&drag.id!==e.pointerId)return
    stage.dragging=false
    if(!drag){wakeStage();return}
    clearSwipe()
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    const dir=dx<0?1:-1
    const moved=drag.moved||Math.max(Math.abs(dx),Math.abs(dy))>=10
    if(!moved&&e.type==='pointerup'){tapCover(drag,e.timeStamp);return}
    // A touch can generate a click on the new cover after pointerup.
    stage.ignoreClick=true
    if(e.type==='pointerup'&&drag.touch&&drag.horizontal!==false&&drag.player===player&&drag.track===current&&
       Math.abs(dx)>=drag.threshold&&Math.abs(dx)>Math.abs(dy)*1.5&&canStep(dir)){
      move(dir)
    }
    if(!room.classList.contains('mQuiet'))wakeStage()
    if(reduced.matches||!drag.surface.isConnected)return
    const changed=current!==drag.track
    const offset=changed?dir*46:drag.pull
    if(offset)stage.slide=drag.surface.animate([
      {transform:'translateX('+offset+'px)',opacity:changed ? .55 : 1},
      {transform:'translateX(0)',opacity:1}
    ],{duration:260,easing:'cubic-bezier(.2,.8,.25,1)'})
  }
  room.addEventListener('pointermove',e=>{
    if(stage&&e.pointerType==='mouse')wakeStage()
    const drag=stage?.swipe
    if(!drag||e.pointerId!==drag.id)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    if(!drag.moved){
      if(Math.max(Math.abs(dx),Math.abs(dy))<10)return
      drag.moved=true
      drag.horizontal=drag.touch&&Math.abs(dx)>Math.abs(dy)*1.5
      if(drag.horizontal)room.setPointerCapture(e.pointerId)
    }
    if(!drag.horizontal||reduced.matches)return
    drag.pull=44*Math.tanh(dx/130)
    drag.surface.style.transform='translateX('+drag.pull+'px)'
  })
  room.addEventListener('pointerdown',e=>{
    if(!stage)return
    const first=stage.tap
    cancelTap()
    if(!e.isPrimary||stage.swipe){
      stage.ignoreClick=true
      clearSwipe()
      return
    }
    stage.dragging=true
    stage.ignoreClick=room.classList.contains('mQuiet')&&e.pointerType!=='mouse'
    const surface=e.target.closest('#mVideo, #mNow')
    if(surface&&!e.button){
      clearTimeout(idleTimer)
      stage.slide?.cancel()
      stage.swipe={surface,player,track:current,id:e.pointerId,x:e.clientX,y:e.clientY,first,
        quiet:stage.ignoreClick,touch:e.pointerType==='touch',started:e.timeStamp,
        threshold:Math.max(42,Math.min(72,surface.clientWidth*.17))}
      return
    }
    wakeStage()
  })
  for(const event of ['pointerup','pointercancel'])window.addEventListener(event,finishGesture)
  room.addEventListener('lostpointercapture',e=>{
    if(e.target===room&&stage?.swipe?.id===e.pointerId)finishGesture(e)
  })
  room.addEventListener('click',e=>{
    if(!stage)return
    if(stage.ignoreClick&&e.detail){
      stage.ignoreClick=false
      e.preventDefault()
      e.stopImmediatePropagation()
      return
    }
    wakeStage()
  },true)
  window.addEventListener('keydown',e=>{
    if(!stage||e.isComposing||e.metaKey||e.ctrlKey||e.altKey)return
    cancelTap()
    e.stopPropagation()
    wakeStage(e.key==='Tab')
    if(e.key==='Tab'){
      const nodes=[...room.querySelectorAll('button:not(:disabled),input:not(:disabled),a[href],iframe')].filter(n=>n.getClientRects().length)
      const first=nodes[0],last=nodes.at(-1)
      if(e.shiftKey&&(e.target===first||!nodes.includes(e.target))){e.preventDefault();last?.focus()}
      else if(!e.shiftKey&&e.target===last){e.preventDefault();first?.focus()}
      return
    }
    if(e.key==='Escape'||e.key.toLowerCase()==='f'){e.preventDefault();closeStage();return}
    if(e.target.matches('input'))return
    if(e.code==='Space'&&!e.target.closest('button:focus-visible')){e.preventDefault();if(!e.repeat)toggle()}
    else if(['ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();if(!e.repeat)move(e.key==='ArrowLeft'?-1:1)}
    else if(['ArrowUp','ArrowDown'].includes(e.key)){e.preventDefault();setLevel(loudness+(e.key==='ArrowUp'?5:-5))}
  },true)

  // Floating layers are driven by the existing analyser. The artwork itself stays sharp.
  function paintStage(ctx,w,h,measured){
    const [,tone,light,pearl]=stage.colors
    const height=Math.min(h,w*.92)
    const y=h*(innerWidth>innerHeight*1.65&&innerHeight<=610 ? .5 : .405)
    // On narrow phones the sleeve fills the width. Let the wave crest above it.
    const crest=innerHeight>innerWidth*1.3?h*.205:y
    const amplitude=height*(.055+low*.092+mid*.043)
    const spin=phase*.54
    ctx.globalCompositeOperation='lighter'
    const wash=(x,y,r,color,a)=>{
      const halo=ctx.createRadialGradient(x,y,0,x,y,r)
      halo.addColorStop(0,color)
      halo.addColorStop(1,color+'00')
      ctx.fillStyle=halo;ctx.globalAlpha=a
      ctx.fillRect(x-r,y-r,2*r,2*r)
    }
    wash(w*(.25+.13*Math.cos(spin)),y-height*.16,height*(.51+low*.14),tone,.32+low*.18)
    wash(w*(.68+.18*Math.sin(spin)),y+height*.12,height*(.49+mid*.16),light,.16+mid*.23)
    const gradient=ctx.createLinearGradient(0,0,w,0)
    for(const [stop,c] of [[0,light],[.24,pearl],[.5,tone],[.76,pearl],[1,light]])gradient.addColorStop(stop,c)
    ctx.strokeStyle=gradient
    const lines=25,steps=Math.min(200,Math.ceil(w/6))
    for(let i=0;i<lines;i++){
      const k=(i-12)/12
      ctx.beginPath()
      for(let j=0;j<=steps;j++){
        const x=j/steps
        const bin=1+Math.floor(Math.abs(x*2-1)*72)
        const accent=measured?(spectrum[bin]/255-mid)*.19:0
        const arc=Math.sin(x*7+spin+k*.89)+.57*Math.sin(x*10.6-phase*.94+k*1.63)
        const overtone=(.16+mid*.28)*Math.cos(x*17+phase*1.32-k*.45)
        ctx.lineTo(x*w,crest+amplitude*(arc+overtone+.58*k+accent))
      }
      ctx.globalAlpha=i===12 ? .48+.3*mid : .043+(1-Math.abs(k))*.072
      ctx.lineWidth=i===12?1.7:1
      ctx.stroke()
    }
    ctx.fillStyle=pearl
    const count=w<720?58:124
    for(let i=1;i<=count;i++){
      const depth=(i*67%103)/103
      const a=(i*.61803+.012*Math.sin(spin+i)+.06)%1
      const b=(i*.72533-spin*.023*(.25+depth))%1
      const dot=measured?spectrum[i*3%150]/255:mid
      const r=(.5+1.1*depth+dot*1.6)*(w<720?.74:1)
      ctx.globalAlpha=(.13+depth*.32+high*.42)*(.72+.28*Math.sin(phase+i))
      ctx.beginPath()
      ctx.arc(w*a,h*((b+1)%1),r,0,2*Math.PI)
      ctx.fill()
    }
  }

  function rhythm(){
    cancelAnimationFrame(frameId)
    const canvas=find('mRhythm')
    if(!canvas)return
    room.classList.toggle('mBackgroundTab',document.hidden)
    const p=player
    const strength=intensity()
    room.dataset.rhythm=strength
    const running=p?.playing&&isMusic()&&!document.hidden&&strength!=='off'&&loudness>0
    canvas.classList.toggle('live',!!running)
    if(strength==='off'){
      canvas.getContext('2d')?.clearRect(0,0,canvas.width,canvas.height)
      const ink=room.querySelector('.jacketSignal')
      if(ink)ink.getContext('2d')?.clearRect(0,0,ink.width,ink.height)
    }
    if(!running)return
    const ctx=canvas.getContext('2d')
    if(!ctx)return
    const jacket=room.querySelector('.mNativeArt .jacketSignal')
    const measured=!!(p.native&&analyser)
    canvas.dataset.signal=measured?'audio':'clock'
    const colors=({focus:['#8284ff','#72cbff','#8b52f4'],molly:['#ff4540','#ff9963','#ed457d'],files:['#ae6aff','#61bfef','#ff8667']})[lib.tracks[p.id]?.mode]||['#be7cff','#8490ff','#fa6855']
    function band(a,b){
      let n=0
      for(let i=a;i<b;i++)n+=spectrum[i]*spectrum[i]
      return Math.sqrt(n/(b-a))/255
    }
    function draw(t){
      if(player!==p||!p.playing||!isMusic()||document.hidden||reduced.matches||!loudness){canvas.classList.remove('live');return}
      frameId=requestAnimationFrame(draw)
      const dt=Math.min(64,t-lastDraw)
      if(dt<(strength==='soft'?62:32))return
      lastDraw=t
      const w=Math.min(innerWidth*1.2,1500)|0,h=Math.min(innerHeight*1.1,1050)|0
      if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
      // The cross-origin iframe only exposes playback time. Never request the microphone.
      const clock=p.seconds||0
      if(measured)analyser.getByteFrequencyData(spectrum)
      const bass=measured?band(1,6):.32+.12*Math.sin(t*.002+clock*.1)
      low+=(bass-low)*(bass>low ? .68 : .17)
      mid+=((measured?band(6,48):.28)-mid)*.32
      high+=((measured?band(48,180):.13)-high)*.23
      const scale=strength==='soft' ? .38 : 1
      phase+=dt*(.00054+low*.0013+high*.0009)*scale
      const amp=Math.min(h*.23,125)*(.3+low*.82+mid*.55)*scale
      ctx.clearRect(0,0,w,h)
      if(stage){paintStage(ctx,w,h,measured);return}
      ctx.globalCompositeOperation='lighter'
      for(let side=0;side<2;side++){
        const x=side?w:0,y=h*(.51+.16*Math.sin(phase+side*3))
        const glow=ctx.createRadialGradient(x,y,0,x,y,Math.min(w*.62,h*.9)*(.67+low*.42))
        glow.addColorStop(0,colors[side]);glow.addColorStop(1,colors[side]+'00')
        ctx.fillStyle=glow;ctx.globalAlpha=.11+low*.28;ctx.fillRect(0,0,w,h)
      }
      const ink=ctx.createLinearGradient(0,0,w,0)
      ink.addColorStop(0,colors[0]);ink.addColorStop(.49,colors[2]);ink.addColorStop(1,colors[1])
      ctx.strokeStyle=ink
      for(let i=0;i<17;i++){
        const k=(i-8)/8
        ctx.beginPath()
        for(let j=0;j<=116;j++){
          const x=j/116
          const bend=Math.sin(phase+x*6.9+k*.86)
          const ripple=Math.sin(x*13-phase*1.4+k*1.2)*(.2+mid*.45)
          const fine=measured?(spectrum[1+Math.round(x*x*90)]/255-mid)*.16:0
          ctx.lineTo(x*w,h*.55+amp*(bend+ripple+fine+k*.38+high*Math.sin(x*24+phase)*.28))
        }
        ctx.globalAlpha=i===8 ? .36+mid*.38 : .065+low*.112
        ctx.lineWidth=i===8?1.8:1
        ctx.stroke()
      }
      if(jacket&&w<960){
        if(jacket.width!==640){jacket.width=640;jacket.height=300}
        const mini=jacket.getContext('2d')
        if(mini){
          mini.clearRect(0,0,640,300)
          mini.drawImage(canvas,0,h*.26,w,h*.58,0,0,640,300)
        }
      }
    }
    frameId=requestAnimationFrame(draw)
  }
  document.addEventListener('visibilitychange',rhythm)
  reduced.addEventListener?.('change',rhythm)
  for(const name of ['rfpage','rfhub','popstate'])window.addEventListener(name,rhythm)
  function applyNative(gesture){
    media.muted=!loudness
    if(!gain){
      try{media.volume=loudness/100}catch{}
      // One CORS-enabled media source handles volume and spectrum without double attenuation.
      const Context=window.AudioContext||window.webkitAudioContext
      if(gesture&&Context){
        try{
          audioBus=new Context()
          const node=audioBus.createGain()
          node.connect(audioBus.destination)
          analyser=audioBus.createAnalyser()
          analyser.fftSize=1024
          analyser.smoothingTimeConstant=.64
          spectrum=new Uint8Array(analyser.frequencyBinCount)
          analyser.connect(node)
          audioBus.createMediaElementSource(media).connect(analyser)
          try{media.volume=1}catch{}
          gain=node
        }catch{audioBus?.close().catch(()=>{});audioBus=null}
      }
    }
    if(gain){
      gain.gain.setTargetAtTime(loudness/100,audioBus.currentTime,.015)
      if(gesture&&audioBus.state!=='running')audioBus.resume().catch(()=>{})
    }
  }
  function applyYT(p){
    p.volumeAt=performance.now()
    cmd(p,'setVolume',loudness)
    cmd(p,loudness?'unMute':'mute')
  }
  function setLevel(value,fromYoutube=false){
    loudness=Math.max(0,Math.min(100,Math.round(value)))
    if(loudness)lastLoudness=loudness
    if(loudness&&separate&&lib){
      levels[lib.tracks[player?.id||current]?.mode||mode]=loudness
      keepSound()
    }
    if(player?.playing)rhythm()
    drawLevel()
    if(!fromYoutube){
      if(player&&!player.native){if(player.ready)applyYT(player)}
      else applyNative(!!player)
    }
    try{localStorage.setItem(levelKey,JSON.stringify({level:loudness,last:lastLoudness}))}catch{}
  }
  function album(id,t,small=false){
    const src=t?.audio?RfCover(id):'https://i.ytimg.com/vi/'+encodeURIComponent(id)+'/hqdefault.jpg'
    return `<img alt="" class="rfArt" referrerpolicy="no-referrer" ${small?'loading="lazy"':''} decoding="async" src="${src}" data-track="${escape(id)}">`
  }
  document.addEventListener('error',e=>{
    const img=e.target
    if(img.matches?.('.rfArt[data-track]')&&!img.src.startsWith('data:'))img.src=RfCover(img.dataset.track)
  },true)
  function sleeve(id,t){
    return `<div class="mJacket" aria-hidden="true"><div class="mJacketFog">${album(id,t)}</div><canvas class="jacketSignal"></canvas><i class="mPressing"></i><div class="mPrint">${album(id,t)}<i></i></div></div>`
  }


  const audioOrigin='https://khpet27.ru/drop/diary'
  let discovery=true, uploading=null, rotations={}, pendingRemove=''
  const yt = 'https://www.youtube.com'
  const isMusic=()=>location.pathname.endsWith('/music.html')||location.pathname.endsWith('/larp.html')&&/^#music(&|$)/.test(location.hash)
  const active = () => room.open && (guest || (account && account===getKey()))
  const group = () => lib.modes.find(x=>x.id===mode)
  const notice = text => { access.textContent=text; access.hidden=!text }
  function toast(text,action,label) {
    if (!active()) return
    const box=find('mToast')
    box.classList.toggle('mStageNote',!!stage&&(!action||action==='restoreTrack'))
    box.innerHTML=escape(text)+(action?`<button data-action="${action}">${label}</button>`:'')
    box.hidden=false
    clearTimeout(toastTimer)
    toastTimer=setTimeout(()=>{box.hidden=true},5200)
  }
  function leave() {
    closeStage(false)
    if(uploading)uploading.cancel=true
    generation++
    opening=null
    room.open=false;room.hidden=true;room.removeAttribute('open')
    stop()
    sheet.clear()
    try{sessionStorage.removeItem(snapshotKey())}catch{}
    journey=null
    account=lib=undo=current=null
    queue=[];ordered=[];pendingRemove='';rotations={};uploading=null
    room.replaceChildren()
    clearTimeout(toastTimer)
    notice('')
  }
  function lock() {
    leave()
    if(!isMusic())return
    location.replace('./music.html?public')
  }
  async function channel(action){
    const res=await fetch(audioOrigin,{method:'POST',headers:{'Content-Type':'application/json'},
      body:JSON.stringify({music:action}),credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(14000)})
    if(!res.ok)throw Error()
    return res.json()
  }
  function controls(){
    room.innerHTML=`<div id="mBackdrop" aria-hidden="true"></div><canvas id="mRhythm" aria-hidden="true"></canvas><div class="mShell">
      <div class="mTop"><a href="./projects.html">Проекты</a>
        <a href="./#menu" class="mLogo">REFLECTION<span>.</span></a><a href="./larp.html">Моё</a>
      </div>
      <div class="mHead"><h2>Музыка<span>.</span></h2>
      ${guest?(preview&&getKey()?'<a href="./music.html">Моя волна ↗</a>':'<span class="mFrequency">R/F &nbsp;·&nbsp; RADIO</span>'):`
        <button id="mUpload" data-action="upload">${icon('more')} Загрузить</button>
        <input id="mInput" type="file" accept=".mp3,.m4a,audio/mpeg,audio/mp4" multiple hidden>`}
      </div>
      ${guest?'<div id="mAir" aria-live="polite" hidden></div>':`<div class="mOwner">
        <button data-action="sharing" id="mShare" role="switch" aria-checked="${lib.sharing}"><i></i>Показывать, что слушаю</button>
        <a href="?public">Вид гостя ↗</a></div>
        <p class="mInfo">Пропускаешь в первые 5 секунд — меньше похожих. Дослушиваешь или ставишь ♥ — больше. Личные загрузки скрыты.</p>`}
      <div id="mTransfer" hidden aria-live="polite"></div>
      <button id="mResume" hidden data-action="resume"></button>
      <div id="mModes"></div>
      <div class="mBody">
        <section class="mDeck" id="mDeck" tabindex="-1" aria-label="Плеер">
          <div id="mVideo"></div>
          <div id="mSeek" hidden><time>0:00</time><input type="range" min="0" max="1" value="0" step="0.1" aria-label="Перемотка"><time>0:00</time></div>
          <div class="mCaption"><div id="mNow"></div>
            <button type="button" id="mExpand" data-action="stage" aria-label="На весь экран" title="На весь экран" aria-pressed="false">${icon('expand')}</button>
          </div>
          <div id="mTransport"></div>
          <div id="mHelp" hidden role="status"></div>
          <div id="mVolume"><button id="mMute" type="button"></button><input id="mLevel" type="range" min="0" max="100" step="1" aria-label="Громкость музыки"><output id="mPercent" for="mLevel"></output></div>
          <div id="mFeel"></div>
          <div id="mExtras">${sheet.buttons}</div>
          <details id="mSoundPrefs"><summary>Звук и фон</summary>
            <label>Движение фона<select id="mMotion"><option value="auto">Авто</option><option value="soft">Тихое</option><option value="off">Выключено</option></select></label>
            <label><input id="mSplit" type="checkbox">Своя громкость для каждой подборки</label>
          </details>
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
  function waveArt(id='f0a6') {
    const seed=parseInt(id.slice(-3),16)||40
    const bars=Array.from({length:42},(_,i)=>{
      const h=7+Math.round(79*Math.abs(Math.sin(i*.27+seed)*Math.sin(i*.11))+
                         12*Math.abs(Math.sin(i+seed)))
      return `<rect x="${i*6}" y="${(100-h)/2}" width="3.6" height="${h}" rx="1.8" style="--delay:${-(i%13)*.14}s"/>`
    }).join('')
    return `<svg aria-hidden="true" class="mWaves" viewBox="0 0 250 100">${bars}</svg>`
  }
  function unheard(p=group()) {
    const exclude=new Set([...lib.hidden,...lib.recent])
    const ids=[...new Set([...p.recommendations,...(p.unheard||[])])]
    return ids.filter(id=>!exclude.has(id)&&lib.tracks[id])
  }
  function rotate(array,n) {
    if(!array.length)return []
    const k=(n%array.length+array.length)%array.length
    return array.slice(k).concat(array.slice(0,k))
  }
  function freshOrder(p=group()){
    const ids=unheard(p)
    const n=rotations[p.id]||0
    const next=rotate(ids,n)
    // Keep the relative rank of the other tracks and never edit a hand-built queue.
    const artist=id=>(lib.tracks[id]?.artist||id).trim().toLowerCase().replaceAll('ё','е')
    const groups=new Map(),recent=[],result=[]
    next.forEach((id,i)=>{
      const key=artist(id)
      if(!groups.has(key))groups.set(key,{key,indices:[],head:0})
      groups.get(key).indices.push(i)
    })
    while(result.length<next.length){
      let best,priority=Infinity,rank=Infinity
      const left=next.length-result.length
      for(const row of groups.values()){
        const n=row.indices.length-row.head
        // A frequent artist needs enough slots left to fit two others between songs.
        const urgent=(n-1)*3>=left-3
        const cost=recent[0]===row.key?3:recent[1]===row.key?2:urgent?0:1
        const pos=row.indices[row.head]
        if(cost<priority||cost===priority&&pos<rank){best=row;rank=pos;priority=cost}
      }
      result.push(next[rank])
      recent.unshift(best.key)
      recent.length=Math.min(2,recent.length)
      if(++best.head===best.indices.length)groups.delete(best.key)
    }
    return result
  }
  // Guests may pick up the queue after a reload in this same tab. No device key,
  // playback URL or other account data is written to the queue snapshot.
  const snapshotKey=()=>guest?'rf.radio.guest.1':'rf.radio.owner.1'
  let journey=null,edited=false
  function readJourney(){
    try{
      const data=JSON.parse(sessionStorage.getItem(snapshotKey()))
      if(!data||typeof data.id!=='string'||!Object.hasOwn(lib.tracks,data.id))return null
      if(!guest&&data.id!==lib.recent[0])return null
      if(!Array.isArray(data.queue)||!Number.isFinite(data.sec)||data.sec<0)return null
      return data
    }catch{return null}
  }
  function remember(p=player,force=false){
    if(!p?.started||p!==player||!lib?.tracks[p.id]||(!guest&&account!==getKey()))return
    const sec=Math.floor(Math.max(0,p.seconds||0))
    if(!force&&journey?.id===p.id&&Math.abs(sec-journey.sec)<5)return
    journey={id:p.id,sec,queue:queue.slice(),edited,discovery}
    try{sessionStorage.setItem(snapshotKey(),JSON.stringify(journey))}catch{}
  }
  function resumeTrack(){
    const id=guest?journey?.id:lib.recent[0]
    return id&&Object.hasOwn(lib.tracks,id)?id:null
  }
  function resumeQueue(){
    const id=resumeTrack()
    if(!id)return
    mode=lib.tracks[id].mode
    if(!guest)sessionStorage.setItem('rfMusicMode',mode)
    showTab('radio')
    if(id===journey?.id){
      const ids=[...new Set(journey.queue.filter(x=>typeof x==='string'&&Object.hasOwn(lib.tracks,x)&&!lib.hidden.includes(x)))]
      if(ids.includes(id)){
        discovery=!!journey.discovery
        edited=!!journey.edited
        queue=ids
        if(guest)lib.positions[id]=journey.sec
        start(id)
        return
      }
    }
    discovery=true
    start(id,[id,...freshOrder().filter(x=>x!==id)])
  }
  function nextTracks(){
    const after=queue.slice(queue.indexOf(current)+1)
    if(!discovery||edited)return after
    const exclude=new Set([...lib.recent,...lib.hidden])
    return after.filter(id=>lib.tracks[id]&&!exclude.has(id))
  }
  function replaceNext(ids){
    settleSkip()
    const future=[...new Set(ids.filter(id=>Object.hasOwn(lib.tracks,id)&&id!==current))]
    const before=queue.slice(0,Math.max(0,queue.indexOf(current))).filter(id=>!future.includes(id))
    queue=[...before,current,...future]
    edited=true
    remember(player,true)
    dock.paint()
    sheet.draw()
  }
  function queueNext(id){
    if(!lib.tracks[id]||id===current)return
    if(!current||!queue.length){current=id;queue=[id];edited=true;modes();deck();list()}
    else replaceNext([id,...nextTracks()])
    toast('Дальше · '+lib.tracks[id].title.slice(0,48),'upcoming','Очередь')
  }


  function prep(){
    edited=false
    discovery=true
    queue=freshOrder()
    current=queue[0]||group().tracks[0]||null
  }
  function modes(){
    room.dataset.mode=mode
    const order=['focus','molly','files']
    const options=[...lib.modes].sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id))
    for(const p of options)if(!guest)p.title=({focus:'Для фокуса',molly:'Для ларпа',files:'Для чила'})[p.id]||p.title
    find('mModes').innerHTML=options.map(p=>{
      const local=p.id==='files',night=p.id==='focus',count=unheard(p).length
      const artWork=local?waveArt():art(night)
      const desc=guest?'R/F · АУДИО':local?'03 / CHILLHOP':night?'01 / LO-FI':'02 / ГИТАРЫ + СИНТ'
      return `<button class="mMode" data-action="mode" data-id="${p.id}" aria-pressed="${mode===p.id}" aria-label="Включить подборку ${escape(p.title)}">${artWork}
        <span class="mLabel">${desc}</span><strong>${escape(p.title)}</strong>
        <span class="mBits"><b>${icon('play',true)}</b>${count?'Новых · '+count:'Всё прослушано'}</span></button>`
    }).join('')
    const last=resumeTrack()
    const b=find('mResume')
    b.hidden=!last||!!player
    const saved=guest?Math.floor(journey?.sec||0):last?pos(last):0
    if(!b.hidden)b.innerHTML=icon('play',true)+'<span>Продолжить · '+escape(lib.tracks[last].title)+'</span>'+(saved?time(saved):'')
  }
  const savedBtn = id => {
    if(guest)return ""
    const on=lib.saved.includes(id)
    return button('save',on?'Убрать из сохранённых':'Сохранить в Моё',icon('save',on),on?'mLiked':'',`data-id="${id}" aria-pressed="${on}"`)
  }
  const sizeOf=t=>(t.bytes/1048576).toFixed(1).replace('.',',')
  const buffering=p=>p?.native&&!p.failed&&p.wantsPlay&&!p.playing&&!media.paused
  const canPause=p=>p?.playing||p?.waitingForNetwork||buffering(p)
  const transportStatus=p=>p?.waitingForNetwork?'Жду сеть':p?.failed?'Трек недоступен':buffering(p)?'Загрузка…':''
  // Music scores are kept on this device, separately from the synced movie journal.
  function rating(track,id){
    const previous=RfTaste.scores().find(r=>r.id===id)?.score||0
    const box=RfFeeling.group(previous,score=>{
      if(!RfTaste.rate(id,score,track.artist+' — '+track.title)){
        toast('Не удалось записать оценку. Проверь вход и свободное место.')
        return false
      }
    },'Оценить трек')
    const status=document.createElement('small')
    status.dataset.tasteState=''
    status.textContent=RfTaste.state
    return [box,status]
  }
  addEventListener('rf-taste',()=>{
    if(!guest&&active()&&find('mFeel')&&lib?.tracks[current]){
      const index=[...find('mFeel').querySelectorAll('button')].indexOf(document.activeElement)
      find('mFeel').replaceChildren(...rating(lib.tracks[current],current))
      if(index>=0)find('mFeel').querySelectorAll('button')[index]?.focus({preventScroll:true})
    }
  })
  function deck(){
    dock.paint()
    sheet.draw()
    find('mExtras').hidden=!lib.tracks[current]
    const t=lib.tracks[current]
    find('mExpand').hidden=!t
    stageTrack(t)
    find('mVolume').hidden=!t
    find('mFeel').hidden=guest||!t
    find('mSeek').hidden=!player?.native
    if(!t){
      find('mVideo').innerHTML=`<button data-action="upload" class="mSleeve">${waveArt()}Загрузить музыку</button>`
      for(const k of ['mNow','mTransport','mExternal'])find(k).replaceChildren()
      return
    }
    const playing=canPause(player)
    find('mDeck').classList.toggle('isPlaying',!!player?.playing)
    if(!player) {
      find('mVideo').innerHTML=`<button data-action="toggle" class="mSleeve ${t.audio?'mPreview':''}" style="--h:${parseInt(current.slice(1,5),16)%360}deg"  aria-label="Включить ${escape(t.title)}">
        ${sleeve(current,t)}<span>${icon('play',true)}</span><b>R<span>/</span>F</b></button>`
    }
    const p=lib.modes.find(m=>m.id===t.mode)
    find('mNow').innerHTML=`<div><span class="mKicker">${transportStatus(player)||(playing?'Сейчас играет':player?'Выбрано':escape(p.title))}</span>
       <strong>${escape(t.title)}</strong><span>${escape(t.artist)}${!player&&pos(current)?' · с '+time(pos(current)):''}</span></div>${savedBtn(current)}`
    if(!guest)find('mFeel').replaceChildren(...rating(t,current))
    find('mTransport').innerHTML=button('shuffle','Перемешать очередь',icon('shuffle'))+
      button('prev','Предыдущий трек',icon('prev'))+
      button('toggle',playing?'Пауза':'Включить',icon(playing?'pause':'play',true),'mMain')+
      button('next','Следующий трек',icon('next'))+
      button('again','С начала',icon('retry'))
    if(t.audio){
      if(guest){find('mExternal').innerHTML='<span>Аудио · '+sizeOf(t)+' МБ</span>';return}
      const size=sizeOf(t)
      const detail=`<span>Личная библиотека · ${size} МБ</span>`
      find('mExternal').innerHTML=detail+button('remove','Удалить файл из библиотеки','<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><path d="M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15M10 10v7m4-7v7"/></svg>','',`data-id="${current}"`)
      return
    }
    const link=yt+'/watch?v='+current+(pos(current)?'&t='+pos(current):'')
    const fullQueue = player?.failed && queue.length > 1 && queue.every(id=>lib.tracks[id]?.youtubeId)
      ? '<a href="'+yt+'/watch_videos?video_ids='+[...queue.slice(queue.indexOf(current)),...queue.slice(0,queue.indexOf(current))].slice(0,20).join(',')+'" target="_blank" rel="noopener noreferrer">Вся очередь '+icon('arrow')+'</a>' : ''
    find('mExternal').innerHTML=`<a href="${link}" target="_blank" rel="noopener noreferrer">Открыть на YouTube ${icon('arrow')}</a>`+fullQueue
  }
  function list(renew=false){
    if(renew) {
      ordered=freshOrder()
      batch=0
    }
    const ids=view==='queue'?group().tracks:view==='radio'?ordered.filter(x=>lib.tracks[x]&&!lib.recent.includes(x)&&!lib.hidden.includes(x)):lib[view]
    const pageSize=6
    if(batch>=ids.length)batch=0
    const rows=view==='radio'?ids.slice(batch,batch+pageSize):ids
    find('mTabs').innerHTML=Object.entries(tabs).filter(([v])=>!guest||v==="queue"||v==="radio").map(([v,name])=>`<button data-action="tab" data-id="${v}" aria-pressed="${view===v}">${name}${v==='saved'&&lib.saved.length?`<sup>${lib.saved.length}</sup>`:''}</button>`).join('')
    const hint=view==='radio'?`<div class="mWhy"><span>${mode==='files'?'Без повторов · '+ids.length:'Из «'+escape(group().title)+'»'}</span>${ids.length>pageSize?'<button data-action="rotate">'+icon('retry')+' Другие</button>':''}</div>`:''
    const html=rows.map((id,i)=>{
      const t=lib.tracks[id], on=current===id && player, tick=pos(id)
      const label=escape(t.artist)+' — '+escape(t.title)
      const detail=escape(t.artist)+(tick?' · с '+time(tick):'')
      return `<div class="mRow ${on?'mActive':''}" data-track="${id}">
        <button data-action="track" data-id="${id}" aria-label="${on&&player.playing?'Пауза':'Включить'} · ${label}">
          <span class="mNum">${on?icon(player.playing?'pause':'play',true):String(i+1+batch).padStart(2,'0')}</span>
          <span class="mThumb" data-cover="${t.mode}">${album(id,t,true)}</span>
          <span class="mText"><strong>${escape(t.title)}</strong><span>${detail}</span></span>
          <span class="mDuration">${t.durationSeconds?time(t.durationSeconds):''}</span>
        </button>
        ${current!==id?button('nextUp','Слушать следующим',icon('more'),'mQueueAdd','data-id="'+id+'"'):''}${!guest&&view==='radio'?button('hide','Меньше похожих',icon('hide'),'mHide','data-id="'+id+'"'):''}${savedBtn(id)}</div>`
    }).join('')
    const empty=view==='recent'?'Здесь появятся треки, которые ты слушал в плеере.':view==='saved'?'Нажми на сердечко у трека, чтобы сохранить его здесь.':view==='radio'?'Ты всё послушал. Новые треки появятся здесь после пополнения.':'Добавь свои MP3 или M4A кнопкой «Загрузить».'
    const hidden=lib.hidden.filter(x=>lib.tracks[x].mode===mode)
    find('mList').innerHTML=hint+(html||`<div class="mEmpty">${empty}<button data-action="tab" data-id="${view==='radio'?'queue':'radio'}">${view==='radio'?'Все треки':'К новому'}</button></div>`)+
      (view==='radio'&&hidden.length?`<details class="mHidden"><summary>Скрытые · ${hidden.length}</summary>${hidden.map(id=>`<div>${escape(lib.tracks[id].title)}${button('restore','Вернуть в подборку',icon('restore'),'','data-id="'+id+'"')}</div>`).join('')}</details>`:'')
  }
  function showTab(next) {
    view=next
    if(!guest)sessionStorage.setItem('rfMusicView',view)
    list(true)
  }
  function persistProgress(p=player) {
    remember(p,true)
    if(guest||!p?.session || !p.started || !lib?.tracks[p.id] || account!==getKey())return
    const position=Math.max(0,Math.floor(p.seconds||0))
    if(p.sent===position || position>(lib.tracks[p.id].durationSeconds||86400))return
    p.sent=position
    lib.positions[p.id]=position
    send({music:'progress',id:p.id,pos:position,session:p.session},true).catch(()=>{
      p.sent=-1
      if(p===player)toast('Не удалось сохранить позицию')
    })
  }
  function elapsed(p){
    return (p.heard||0)+(p.since==null?0:(performance.now()-p.since)/1000)
  }
  function pulse(p,event){
    if(guest||!p?.started||!p.ticket||account!==getKey())return
    const seq=p.seq=(p.seq||0)+1
    const data={music:'pulse',id:p.id,event,seq,heard:Math.ceil(elapsed(p)),
      duration:Math.round(p.duration||lib.tracks[p.id]?.durationSeconds||0)}
    // Count 5.01 seconds as a normal change. Seeking changes position, never elapsed listening.
    const key=account
    const write=session=>{
      if(session&&key===getKey())send({...data,session},true).then(result=>{
        if(result.changed&&active())refresh()
      }).catch(()=>{})
    }
    if(p.session)write(p.session)
    else p.ticket.then(write)
  }
  function reorder(){
    if(edited||!discovery||!player||player.keepOrder||lib.tracks[current]?.mode!==mode)return
    const before=queue.slice(0,queue.indexOf(current)+1)
    queue=[...before,...freshOrder().filter(x=>!before.includes(x))]
  }
  // Hold a manual skip briefly. Cancelling it must not penalise either song.
  let pendingSkip=null
  function settleSkip(cancel=false){
    if(!pendingSkip)return
    clearTimeout(pendingSkip.timer)
    const previous=pendingSkip
    pendingSkip=null
    const info=find('mToast')
    if(info?.querySelector('[data-action=restoreTrack]'))info.hidden=true
    if(!cancel)pulse(previous.player,'skip')
  }
  function restoreTrack(){
    const previous=pendingSkip
    if(!previous||dock.blocked()||!active()||!lib.tracks[previous.id]||lib.hidden.includes(previous.id))return
    settleSkip(true)
    const ids=previous.queue.filter(k=>lib.tracks[k]&&!lib.hidden.includes(k))
    discovery=previous.discovery
    edited=true
    queue=ids
    start(previous.id,undefined,{resume:previous.seconds,reveal:false,returning:true})
    toast('Вернулся к треку · '+time(Math.floor(previous.seconds)))
  }
  function stop(switched=false,canUndo=false){
    settleSkip()
    if(!player)return
    if(switched&&canUndo&&player.started&&!player.failed&&player.state!==0){
      player.heard=elapsed(player)
      player.since=null
      pulse(player,'pause')
      pendingSkip={id:player.id,player,seconds:player.seconds,queue:queue.slice(),discovery,
        timer:setTimeout(()=>settleSkip(),5200)}
    }else if(player.state!==0)pulse(player,switched&&!player.failed?'skip':'stop')
    persistProgress()
    clearInterval(player.handshake)
    clearTimeout(player.timeout)
    if(player.native){
      forgetRetry(player)
      media.pause()
      media.removeAttribute('src')
      media.load()
      if(navigator.mediaSession){
        navigator.mediaSession.metadata=null
        navigator.mediaSession.playbackState='none'
        for(const a of ['play','pause','nexttrack','previoustrack','seekto']){
          try{navigator.mediaSession.setActionHandler(a,null)}catch{}
        }
      }
    }else player.frame.remove()
    player=null;rhythm()
    if(!switched)dock.paint()
  }
  function help(text) {
    if(stage&&text)wakeStage()
    const el=find('mHelp')
    el.textContent=text
    el.hidden=!text
    el.classList.remove('mRecover')
  }
  function unavailable(p,message){
    if(player!==p||!active())return
    forgetRetry(p)
    p.failed=true;p.playing=false;p.wantsPlay=false;p.keepOrder=true
    const box=find('mHelp')
    help(message)
    box.classList.add('mRecover')
    const actions=document.createElement('div')
    for(const [action,label] of [['retryTrack','Повторить'],['next','Следующий']]){
      if(action==='next'&&!canStep(1))continue
      const b=document.createElement('button')
      b.type='button';b.dataset.action=action;b.textContent=label
      actions.append(b)
    }
    box.append(actions)
    deck()
  }
  function retryTrack(p){
    if(!p?.failed||player!==p||dock.blocked())return
    if(!p.native)return start(current,undefined,{reveal:false,resume:p.seconds})
    p.retried=false;p.failed=false
    help('')
    playNative(p,true)
    deck()
  }
  function checkpoint(p){
    if(p.restore==null&&media.readyState>=1&&!media.ended&&media.currentTime>0)p.seconds=media.currentTime
    p.keepOrder=true
    remember(p,true)
  }
  function post(p,event) {
    p.frame.contentWindow?.postMessage(JSON.stringify({...event,id:1,channel:'widget'}),yt)
  }
  function cmd(p,func,...args){post(p,{event:'command',func,args})}
  // A dropped request may outlive the next song, an episode or a timer. Only
  // retry the same audio element while the listener still wants it to play.
  function forgetRetry(p){
    clearTimeout(p.retryTimer)
    p.waitingForNetwork=false
  }
  function pauseNative(p){
    p.wantsPlay=false
    const pending=p.waitingForNetwork
    forgetRetry(p)
    media.pause()
    if(pending){
      p.failed=false
      help('')
      deck()
    }
  }
  function reconnect(p){
    if(!p?.waitingForNetwork||player!==p||!active())return
    if(!p.wantsPlay||dock.blocked()||sheet.blocked()){
      pauseNative(p)
      return
    }
    if(Date.now()>=p.retryUntil){
      pauseNative(p)
      return unavailable(p,'Ожидание остановлено. Позиция сохранена.')
    }
    if(!navigator.onLine)return
    forgetRetry(p)
    p.retried=true
    p.failed=false
    playNative(p,media.readyState<3)
    help('')
    deck()
  }
  function networkWait(p){
    if(!p.wantsPlay||p!==player||!active())return false
    if(p.waitingForNetwork)return true
    if(navigator.onLine&&(p.retried||media.error?.code!==2))return false
    checkpoint(p)
    p.waitingForNetwork=true
    p.retryUntil=Date.now()+180000
    p.retryTimer=setTimeout(()=>{
      if(!p.waitingForNetwork||p!==player)return
      if(navigator.onLine)return reconnect(p)
      pauseNative(p)
      unavailable(p,'Сети пока нет. Продолжи, когда появится связь.')
    },navigator.onLine?1600:180000)
    help((navigator.onLine?'Связь прервалась.':'Нет сети.')+' Продолжу с '+time(Math.floor(p.seconds))+' при подключении. Пауза отменит запуск.')
    deck()
    return true
  }

  function playNative(p,reload=false) {
    if(p!==player||dock.blocked()||sheet.blocked())return
    p.wantsPlay=true
    if(media.error||reload){
      p.restore=p.seconds
      media.load()
    }
    if(audioBus?.state==='suspended')audioBus.resume().catch(()=>{})
    media.play().catch(e=>{
      if(player===p&&!p.waitingForNetwork&&!media.error&&e.name!=='AbortError')help('Нажми ▶, чтобы продолжить воспроизведение.')
    })
  }
  function syncSeek(){
    if(!player?.native||!active()||player.restore!=null||media.error||!Number.isFinite(media.duration)||media.duration<=0)return
    const seek=find('mSeek'), slider=seek.querySelector('input')
    const sec=media.currentTime
    slider.max=media.duration
    slider.value=sec
    slider.style.setProperty('--pos',(sec/media.duration*100)+'%')
    seek.firstElementChild.textContent=time(Math.floor(sec))
    seek.lastElementChild.textContent=time(Math.floor(media.duration))
    player.seconds=sec;player.duration=media.duration;dock.time(sec,media.duration)
    sheet.check()
    remember()
    if(!guest&&player.playing && Math.abs(sec-(player.sent||0))>=10)persistProgress()
    if(navigator.mediaSession?.setPositionState){
      try{navigator.mediaSession.setPositionState({duration:media.duration,position:Math.min(sec,media.duration),playbackRate:media.playbackRate})}catch{}
    }
  }
  function startNative(track,seconds,reveal){
    const p=player={id:current,seconds,restore:seconds,native:true,ready:true,started:false,playing:false}
    find('mVideo').innerHTML=`<button data-action="toggle" class="mNativeArt" aria-label="Воспроизведение или пауза" style="--h:${parseInt(current.slice(1,5),16)%360}deg">
      <b>R<span>/</span>F</b>${sleeve(current,track)}<span class="mFileSource">${escape(track.credit||'МОЯ МУЗЫКА')}</span>
    </button>`
    help('')
    modes();deck();list()
    const seek=find('mSeek')
    seek.querySelector('input').value=0
    seek.firstElementChild.textContent=time(p.seconds)
    seek.lastElementChild.textContent=time(track.durationSeconds)
    const session=navigator.mediaSession
    if(session){
      if(window.MediaMetadata)session.metadata=new MediaMetadata({title:track.title,artist:track.artist,album:'Reflection · Моя волна'})
      const actions={play:()=>{sheet.manual();playNative(p)},pause:()=>pauseNative(p),nexttrack:()=>move(1),previoustrack:()=>move(-1),
        seekto:({seekTime})=>{if(Number.isFinite(seekTime))media.currentTime=seekTime}}
      for(const [name,fn] of Object.entries(actions))try{session.setActionHandler(name,fn)}catch{}
    }
    const here=()=>player===p&&active()
    media.onloadedmetadata=()=>{
      if(!here())return
      const restore=p.restore??p.seconds
      if(restore>0&&restore<media.duration)media.currentTime=restore
      p.restore=null
      syncSeek()
    }
    media.onplaying=()=>{
      if(!here())return
      if(!p.wantsPlay){media.pause();return}
      forgetRetry(p)
      p.retried=false
      state(p,1)
      if(session)session.playbackState='playing'
    }
    media.onwaiting=()=>{
      if(!here()||media.paused)return
      if(p.playing)state(p,3)
      if(!navigator.onLine)networkWait(p)
    }
    media.onpause=()=>{
      if(!here()||media.ended||!p.started||!media.paused)return
      if(!media.error&&!p.waitingForNetwork&&p.restore==null)p.wantsPlay=false
      syncSeek();state(p,2)
      if(session)session.playbackState='paused'
    }
    media.ontimeupdate=()=>{if(here())syncSeek()}
    media.onseeked=()=>{if(here()){syncSeek();persistProgress()}}
    media.onended=()=>{
      if(!here())return
      if(session)session.playbackState='paused'
      state(p,0)
    }
    media.onerror=()=>{
      if(!here())return
      checkpoint(p)
      if(p.playing)state(p,2)
      if(networkWait(p))return
      unavailable(p,'Не удалось загрузить этот трек.'+(p.seconds?' Продолжим с '+time(Math.floor(p.seconds))+'.':''))
    }
    applyNative(true)
    media.src=audioOrigin+track.audio
    playNative(p)
    if(!stage&&reveal&&isMusic()&&innerWidth<790)find('mDeck').scrollIntoView({block:'start'})
  }
  async function removeFile(id){
    if(!active()||!lib.tracks[id]?.audio)return
    const g=generation
    pendingRemove=''
    try{
      await send({music:'removeFile',id})
      if(!active()||g!==generation)return
      if(id===current){stop();current=null}
      await refresh()
      toast('Файл удалён')
    }catch(e){if(g===generation)failure(e)}
  }
  function encodeChunk(blob){
    return new Promise((resolve,reject)=>{
      const reader=new FileReader()
      reader.onload=()=>resolve(reader.result.split(',')[1])
      reader.onerror=()=>reject(reader.error)
      reader.readAsDataURL(blob)
    })
  }
  async function uploadFiles(files){
    if(!active()||uploading||!files.length)return
    const task=uploading={cancel:false},g=generation
    const box=find('mTransfer')
    const alive=()=>active()&&g===generation
    const ok=()=>alive()&&!task.cancel
    const outcomes=[]
    const errors={size:'Размер файла должен быть до 200 МБ',space:'В библиотеке закончилось место',format:'Нужен корректный MP3 или M4A (AAC)',busy:'Уже идёт несколько загрузок'}
    find('mUpload').disabled=true
    box.hidden=false
    box.innerHTML='<div><strong></strong><progress max="100"></progress></div><button data-action="cancelUpload">Отмена</button>'
    try{
      for(const [i,file] of files.entries()){
        if(!ok())break
        let key=''
        try{
          if(!/\.(mp3|m4a)$/i.test(file.name))throw {reason:'format'}
          if(file.size>200*1024*1024||file.size<256)throw {reason:'size'}
          box.querySelector('strong').textContent=`${i+1} / ${files.length} · ${file.name}`
          box.querySelector('progress').value=0
          const info=await send({music:'beginFile',name:file.name,size:file.size})
          key=info.id
          let offset=0
          while(offset<file.size&&ok()){
            const bytes=await encodeChunk(file.slice(offset,offset+info.chunk))
            if(!ok())break
            const res=await send({music:'filePart',id:key,bytes,offset})
            if(!(res.offset>offset))throw Error()
            offset=res.offset
            box.querySelector('progress').value=100*offset/file.size
          }
          if(!ok())break
          const result=await send({music:'finishFile',id:key})
          key=''
          outcomes.push(result.duplicate?'Уже есть':'Добавлено')
        }catch(e){
          if(e.status===403){lock();return}
          outcomes.push(errors[e.reason]||'Ошибка загрузки')
        }finally{
          if(key&&getKey()===account)send({music:'cancelFile',id:key},true).catch(()=>{})
        }
      }
      if(!alive())return
      if(outcomes.includes('Добавлено')||outcomes.includes('Уже есть')){
        await refresh()
        if(!alive())return
        mode='files';sessionStorage.setItem('rfMusicMode',mode)
        if(!player)prep()
        modes();deck();showTab('queue')
      }
      if(task.cancel)outcomes.push('Загрузка отменена')
      box.innerHTML='<span></span><button data-action="closeUpload">Закрыть</button>'
      box.querySelector('span').textContent=[...new Set(outcomes)].map(x=>x+' · '+outcomes.filter(y=>y===x).length).join(' / ')
    }finally{
      if(alive()){uploading=null;find('mUpload').disabled=false}
    }
  }
  function start(id, from, {zero=false,reveal=true,resume,canUndo=false,returning=false}={}) {
    if(!active() || !lib.tracks[id] || dock.blocked())return
    sheet.manual()
    stop(current!==id&&!returning,canUndo)
    if(pendingSkip)toast('Трек пропущен','restoreTrack','Вернуть')
    if(from&&from!==queue)edited=false
    current=id
    if(from?.includes(id))queue=[...from]
    if(!queue.includes(id))queue=[id]
    const track=lib.tracks[id]
    switchLevel(track.mode)
    const seconds=zero?0:resume??pos(id)
    if(track.audio)return startNative(track,seconds,reveal)
    const frame=document.createElement('iframe')
    frame.title='YouTube · '+lib.tracks[id].title
    frame.allow='autoplay; encrypted-media; fullscreen; picture-in-picture'
    frame.allowFullscreen=true
    frame.referrerPolicy='strict-origin-when-cross-origin'
    frame.src=yt+'/embed/'+id+'?'+new URLSearchParams({autoplay:1,playsinline:1,enablejsapi:1,origin:location.origin,start:Math.floor(seconds),rel:0})
    const p=player={id,frame,seconds,started:false,playing:false}
    find('mVideo').replaceChildren(frame)
    help('')
    modes();deck();list()
    // Keep YouTube code inside its cross-origin player, away from diary credentials.
    p.handshake=setInterval(()=>post(p,{event:'listening'}),280)
    p.timeout=setTimeout(()=>{
      clearInterval(p.handshake)
      if(!p.ready)return unavailable(p,'Плеер YouTube не ответил.')
      if(!p.started)help('Нажми ▶ в окне YouTube. Если ролик недоступен, открой его по ссылке ниже.')
    },12000)
    if(!stage&&isMusic()&&innerWidth<790)find('mDeck').scrollIntoView({block:'start'})
  }
  function nextFresh(){
    return nextTracks()[0]
  }
  function canStep(dir){
    return discovery||edited?(dir>0?!!nextFresh():queue.indexOf(current)>0):queue.length>1
  }
  function move(dir){
    if(!queue.length)return
    if(dir<0&&pendingSkip)return restoreTrack()
    const canUndo=dir>0&&isMusic()&&player?.state!==0
    const at=queue.indexOf(current)
    if((edited||discovery)&&dir>0){
      const id=nextFresh()
      if(id)return start(id,undefined,{reveal:false,canUndo})
      if(edited)return help('Очередь закончилась.')
      return help('Все новые треки в этой очереди закончились. Выбери другую подборку или открой «Все треки».')
    }
    if((edited||discovery)&&at===0&&dir<0)return toast('Это первый трек в очереди')
    if(discovery&&dir<0)edited=true
    start(queue[(at+dir+queue.length)%queue.length],undefined,{reveal:false,canUndo})
  }
  function toggle(){
    if(dock.blocked())return
    sheet.manual()
    if(!player&&discovery&&!queue.length){
      showTab('queue')
      return help('Ты всё послушал. Выбери трек из списка, чтобы повторить его.')
    }
    if(player?.waitingForNetwork){pauseNative(player);return}
    if(player?.failed)return retryTrack(player)
    if(!player)return start(current)
    if(player.native){
      if(media.paused)playNative(player)
      else pauseNative(player)
      return
    }
    if(!player.ready)return start(current)
    cmd(player,player.playing?'pauseVideo':'playVideo')
  }
  function state(p,n){
    if(n===1&&(dock.blocked()||sheet.blocked())){
      if(p.native)media.pause()
      else cmd(p,'pauseVideo')
      return
    }
    if(n===p.state)return
    if(p.playing){
      p.heard=elapsed(p);p.since=null
      if(n!==0)pulse(p,'pause')
    }
    p.state=n
    p.playing=n===1
    if(stage&&(!p.playing||!room.classList.contains('mQuiet')))wakeStage()
    rhythm()
    if(n===1) {
      p.since=performance.now()
      clearTimeout(p.timeout)
      help('')
      p.failed=false
      if(!p.started){
        p.started=true
        remember(p,true)
        change++
        lib.recent=[p.id,...lib.recent.filter(x=>x!==p.id)]
        modes()
        if(!guest)p.ticket=send({music:'play',id:p.id},true).then(result=>{
          p.session=result.session
          if(p===player)persistProgress(p)
          return result.session
        }).catch(e=>{if(p===player)failure(e)})
      }else pulse(p,'beat')
    } else if(n===2)persistProgress(p)
    else if(n===0 && p.started) {
      pulse(p,'finish')
      p.seconds=0
      persistProgress(p)
      if(sheet.check(true)||sheet.blocked()){deck();list();return}
      if(nextTracks().length)return move(1)
      help(discovery&&!edited?'Все новые треки в этой очереди закончились.':'Очередь закончилась.')
    }
    deck();list()
  }
  window.addEventListener('message',e=>{
    const p=player
    if(!p || p.native || e.origin!==yt || e.source!==p.frame.contentWindow || !active())return
    let m
    try{m=JSON.parse(e.data)}catch{return}
    if(!m)return
    if(m.event==='onReady'&&!p.ready){
      p.ready=true
      applyYT(p)
      clearInterval(p.handshake)
      for(const type of ['onStateChange','onError','onAutoplayBlocked'])cmd(p,'addEventListener',type)
    }
    if(m.event==='onAutoplayBlocked')help('Для запуска нажми ▶ в окне YouTube.')
    if(m.event==='onError'||m.info?.videoData?.errorCode){
      clearTimeout(p.timeout)
      if(!p.failed){
        if(p.playing)state(p,2)
        unavailable(p,'Трек недоступен во встроенном плеере YouTube.')
      }
      return
    }
    if(m.event==='onStateChange')state(p,m.info)
    if(m.event==='infoDelivery'||m.event==='initialDelivery'){
      if(p.ready&&Number.isFinite(m.info?.volume)&&performance.now()-p.volumeAt>800){
        const level=m.info.muted?0:Math.round(m.info.volume)
        if(level!==loudness)setLevel(level,true)
      }
      if(Number.isFinite(m.info?.currentTime) && p.state!==0) {
        if(Number.isFinite(m.info.duration))p.duration=m.info.duration
        p.seconds=m.info.currentTime;dock.time(p.seconds,p.duration)
        sheet.check()
        remember(p)
        if(!guest&&p.playing && Math.abs(p.seconds-(p.sent||0))>=15)persistProgress(p)
      }
      if(Number.isInteger(m.info?.playerState))state(p,m.info.playerState)
    }
  })
  function failure(e) {
    if(e.status===403)lock()
    else toast('Нет связи. Изменения не сохранены.','refresh','Обновить')
  }
  function update(action,id,heartView=null) {
    if(guest)return
    const g=generation
    const saved=action==='save'
    // Apply single-track mutations in click order. Never replace the entire server library.
    change++
    writes=writes.then(async()=>{
      if(g!==generation||!active())return
      if(heartView&&lib.saved.includes(id))return showHeart(heartView,id)
      try{
        const data=await send({music:action,id})
        if(g!==generation||!active())return
        if(heartView&&!data.saved?.includes(id))throw new Error('Track was not saved')
        lib=data
        change++
        if(!player&&current===id&&action==='hide')prep()
        if(action==='hide' && queue.includes(id) && current!==id) queue=queue.filter(k=>k!==id)
        reorder();modes();deck();list(true)
        if(heartView)showHeart(heartView,id)
        else if(saved)toast('Сохранено в «Моё»','saved','Открыть')
        else if(action==='restore') toast('Трек снова в рекомендациях')
        else {
          undo={id,action:action==='hide'?'restore':'save'}
          toast(action==='hide'?'Будет меньше похожих':'Убрано из сохранённых','undo','Вернуть')
        }
      }catch(e){
        if(g!==generation)return
        if(heartView&&stage===heartView&&e.status!==403)toast('Не удалось сохранить трек. Попробуй ещё раз')
        else failure(e)
      }
    })
  }
  async function refresh(fresh=false){
    const g=generation, version=change
    if(!active())return
    if(guest)return
    lastChecked=Date.now()
    try {
      const data=await send({music:fresh?'fresh':'state'})
      if(!active()||g!==generation||change!==version)return
      if(player?.started&&data.tracks[current]) {
        data.recent=[current,...data.recent.filter(x=>x!==current)]
        data.positions[current]=Math.floor(player.seconds)
      }
      if(JSON.stringify(data)===JSON.stringify(lib))return
      lib=data
      if(current&&!lib.tracks[current]){stop();current=null}
      queue=queue.filter(x=>lib.tracks[x])
      if(!player&&(!edited||!current)){
        const target=new URLSearchParams(location.hash.slice(1)).get('track')
        prep()
        if(target&&Object.hasOwn(lib.tracks,target)&&lib.tracks[target].mode===mode){
          current=target;queue=[target,...queue.filter(x=>x!==target)]
        }
      }else reorder()
      find('mShare').setAttribute('aria-checked',String(lib.sharing))
      modes();deck();list(true)
    }catch(e){if(g===generation&&(!fresh||e.status===403))failure(e)}
  }
  // Some touch browsers suppress the synthetic click immediately following a swipe.
  room.addEventListener('pointerup',e=>{
    if(!stage||!e.isPrimary||e.pointerType!=='touch'||!pendingSkip)return
    const b=e.target.closest('button[data-action=restoreTrack]')
    if(!b||!b.contains(document.elementFromPoint(e.clientX,e.clientY)))return
    e.preventDefault()
    restoreTrack()
  })
  room.addEventListener('click',e=>{
    const b=e.target.closest('button[data-action]')
    if(!b||!active())return
    const {action,id}=b.dataset
    find('mToast').hidden=true
    switch(action) {
      case 'stage':if(stage)closeStage();else openStage();break
      case 'upcoming':sheet.show();break
      case 'sleep':sheet.show(true);break
      case 'nextUp':queueNext(id);break
      case 'sharing':{
        if(guest||b.disabled)return
        b.disabled=true
        change++
        send({music:'sharing',enabled:!lib.sharing}).then(data=>{
          if(!active()||guest)return
          change++
          lib.sharing=data.sharing
          b.setAttribute('aria-checked',String(lib.sharing))
          toast(lib.sharing?'Гостям виден текущий трек':'Эфир скрыт от гостей')
        }).catch(failure).finally(()=>{b.disabled=false})
        break
      }
      case 'listen':{
        if(!guest||!lib.tracks[id])break
        mode=lib.tracks[id].mode
        discovery=true
        showTab('radio');start(id,[id,...freshOrder().filter(k=>k!==id)])
        break
      }
      case 'closeUpload':find('mTransfer').hidden=true;break
      case 'upload':find('mInput').click();break
      case 'cancelUpload':if(uploading)uploading.cancel=true;break
      case 'remove':
        pendingRemove=id
        toast('Удалить «'+lib.tracks[id].title.slice(0,30)+'» с VPS?','confirmRemove','Удалить')
        break
      case 'confirmRemove':removeFile(pendingRemove);break
      case 'mode':{
        mode=id
        if(!guest)sessionStorage.setItem('rfMusicMode',mode)
        showTab('radio')
        const ids=freshOrder()
        if(ids.length>1&&player&&ids[0]===current)ids.push(ids.shift())
        if(!ids.length){
          stop();prep();switchLevel(mode);modes();deck();showTab('queue')
          help('Новые треки закончились. Здесь можно выбрать любой трек вручную.')
          break
        }
        discovery=true
        start(ids[0],ids)
        break
      }
      case 'resume':resumeQueue();break
      case 'track':{
        if(player?.id===id){toggle();break}
        const ids=view==='radio'?ordered.filter(x=>lib.tracks[x]&&!lib.recent.includes(x)&&!lib.hidden.includes(x)):view==='queue'?group().tracks:lib[view]
        discovery=view==='radio'
        start(id,discovery?rotate(ids,ids.indexOf(id)):ids)
        break
      }
      case 'tab':
        showTab(id)
        if(!player&&!edited&&id==='radio'){prep();deck()}
        break
      case 'saved':showTab('saved');find('mTabs').scrollIntoView({block:'nearest'});break
      case 'rotate':batch+=6;list();break
      case 'toggle':toggle();break
      case 'retryTrack':sheet.manual();retryTrack(player);break
      case 'restoreTrack':restoreTrack();break
      case 'again':start(current,queue,{zero:true});break
      case 'next':move(1);break
      case 'prev':move(-1);break
      case 'shuffle':{
        const ids=discovery?queue.filter(x=>!lib.recent.includes(x)&&!lib.hidden.includes(x)):[...queue]
        if(!ids.length){help('Здесь больше нет новых треков.');break}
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
  function ensureTrack(air){
    if(!air||!guest)return
    if(!lib.tracks[air.id]&&/^[\w-]{11}$/.test(air.id)&&['molly','focus'].includes(air.mode))
      lib.tracks[air.id]={...air,youtubeId:air.id,durationSeconds:0}
  }
  function broadcast(air){
    if(!active()||!guest)return
    ensureTrack(air)
    const el=find('mAir')
    el.hidden=!air||!lib.tracks[air.id]
    if(el.hidden){el.replaceChildren();return}
    if(el.dataset.song===air.id&&el.childElementCount)return
    el.dataset.song=air.id
    el.innerHTML=`<button data-action="listen" data-id="${air.id}"><i class="mSignal"><i></i><i></i><i></i><i></i><i></i></i><span>Reflection слушает<strong>${escape(air.artist)} — ${escape(air.title)}</strong></span>${icon('play',true)}</button>`
  }
  async function onAir(){
    if(!active()||!guest||document.hidden)return
    try{broadcast((await channel('air')).live)}catch{broadcast(null)}
  }
  async function open(request=null){
    if(room.open)return
    // Reuse a slow in-flight catalogue, but honour only the latest selection.
    if(opening){opening.request=request;return}
    guest=preview||!getKey()
    retry.hidden=true
    const g=++generation
    const key=getKey()
    opening={request}
    notice('Открываю музыку…')
    try{
      let data
      if(!guest){
        try{data=await send({music:'state'})}catch(e){if(e.status===403)guest=true;else throw e}
      }
      if(guest){
        if(!key&&request?.track)data=window.RfTV.publicSearchCatalog?.(request.track)
        if(!data)data=await channel('public')
      }
      if(g!==generation||key!==getKey())return
      if(!data.modes?.length)throw Error()
      lib=data
      if(!guest)await RfTaste.start()
      if(g!==generation||key!==getKey())return
      account=key
      journey=readJourney()
      ensureTrack(lib.live)
      notice('')
      const hash=new URLSearchParams(location.hash.slice(1))
      const target=hash.get('track')
      const chosen=target&&Object.hasOwn(lib.tracks,target)?target:null
      mode=lib.tracks[chosen]?.mode||hash.get('mix')||(!guest&&sessionStorage.getItem('rfMusicMode'))||'files'
      if(!group())mode=lib.modes[0].id
      for(const p of lib.modes){
        const key=(guest?'rfPublicTurn.':'rfWaveTurn.')+p.id
        const n=sessionStorage.getItem(key)===null?Math.floor(Math.random()*Math.min(5,unheard(p).length)):Number(sessionStorage.getItem(key))||0
        rotations[p.id]=guest?n:0
        sessionStorage.setItem(key,String((n+(unheard(p).length>6?6:1))%Math.max(1,unheard(p).length)))
      }
      const v=sessionStorage.getItem('rfMusicView')
      view=!guest&&(hash.has('saved')||(!chosen&&!hash.has('mix')&&v==='saved'))?'saved':'radio'
      prep()
      if(chosen){
        current=chosen
        queue=[current,...queue.filter(x=>x!==current)]
      }
      controls()
      drawLevel()
      find('mLevel').oninput=e=>setLevel(+e.target.value)
      soundSettings()
      switchLevel(mode)
      find('mMute').onclick=()=>setLevel(loudness?0:lastLoudness)
      if(!guest)find('mInput').onchange=e=>{const files=Array.from(e.target.files);e.target.value='';uploadFiles(files)}
      find('mSeek').querySelector('input').oninput=e=>{
        if(player?.native&&Number.isFinite(media.duration)){
          media.currentTime=Number(e.target.value)
          syncSeek()
        }
      }
      modes();deck();list(true)
      room.hidden=false;room.open=true;room.setAttribute('open','')
      dock.ready()
      document.getElementById('mLoading').hidden=true
      room.scrollTop=0
      broadcast(lib.live)
      const play=opening.request
      if(chosen&&play?.track===chosen&&play.current()&&!document.hidden){
        if(!guest&&hash.has('resume')&&chosen===resumeTrack())resumeQueue()
        else if(!startEvening(chosen,play.eveningQueue))start(chosen)
      }
      if(isMusic()&&(chosen||hash.has('mix')))find('mDeck').scrollIntoView({block:'start'})
      else if(isMusic()&&hash.has('saved')&&lib.saved.length)find('mTabs').scrollIntoView({block:'start'})
      refresh(true)
    }catch(e){
      if(g!==generation)return
      retry.hidden=false
      if(e.status===403)lock()
      else notice('Музыка временно недоступна. Проверь соединение и открой раздел ещё раз.')
    }finally{if(g===generation)opening=null}
  }
  function startEvening(id,ids){
    if(guest||!Array.isArray(ids)||ids[0]!==id)return false
    queue=ids.filter(k=>Object.hasOwn(lib.tracks,k))
    discovery=false
    edited=true
    start(id,undefined,{zero:true})
    return true
  }
  function pick(hash,playSong=false,eveningQueue){
    if(!active())return
    const params=new URLSearchParams(hash.slice(1))
    if(params.has('saved')&&!guest){
      showTab('saved')
      find('mTabs').scrollIntoView({block:'start'})
      return
    }
    const id=params.get('track'),mix=params.get('mix')
    if(id&&Object.hasOwn(lib.tracks,id)){
      mode=lib.tracks[id].mode
      if(eveningQueue){
        showTab('radio')
        startEvening(id,eveningQueue)
      }else if(!guest&&params.has('resume')&&!player&&id===resumeTrack()){
        resumeQueue()
      }else if(id!==current||!player){
        discovery=true
        showTab('radio')
        start(id,[id,...freshOrder().filter(x=>x!==id)])
      }else if(playSong&&!canPause(player))toggle()
    }else if(mix&&lib.modes.some(m=>m.id===mix)){
      mode=mix
      if(!player){prep();switchLevel(mode)}
      modes();deck();showTab('radio')
    }
    if(player||mix)find('mDeck').scrollIntoView({block:'start'})
  }
  const sheet=window.RfQueue({
    icon,escape,time,waveArt,toggle,media,canPause,transportStatus,
    remaining:id=>(lib.tracks[id]?.durationSeconds||NaN)-pos(id),
    available:id=>!lib.hidden.includes(id),
    read:()=>({id:current,track:lib?.tracks[current],player,next:nextTracks(),tracks:lib?.tracks}),
    jump:id=>{if(id&&nextTracks().includes(id))start(id)},
    replace:replaceNext,
    pauseForSleep:()=>{
      dock.cancelResume()
      if(!player)return
      if(player.native)pauseNative(player)
      else cmd(player,'pauseVideo')
      persistProgress()
    }
  })
  const dock=window.RfDock({
    room,media,icon,waveArt,album,time,open,pick,preview,active,isMusic,canPause,transportStatus,
    track:()=>lib?.tracks[current],id:()=>current,player:()=>player,
    upcoming:()=>sheet.show(),
    canStep,
    toggle,move,stop:()=>{sheet.clear();stop();modes();deck();list()},
    pause:p=>p.native?pauseNative(p):cmd(p,'pauseVideo'),
    resume:p=>{if(!sheet.blocked()){if(p.native)playNative(p);else cmd(p,'playVideo')}},
    seek:val=>{if(player?.native)media.currentTime=val;else if(player?.ready)cmd(player,'seekTo',val,true)}
  })
  addEventListener('hashchange',e=>{
    if(location.pathname.endsWith('/music.html')&&new URL(e.oldURL).pathname===location.pathname&&location.hash)pick(location.hash)
  })
  retry.onclick=()=>open()
  addEventListener('storage',e=>{if((e.key===ownerKey||!e.key)&&room.open){leave();location.reload()}})
  setInterval(()=>{if(player?.playing&&active())pulse(player,'beat')},11000)
  setInterval(onAir,12000)
  addEventListener('offline',()=>{
    const p=player
    if(!active()||!p?.native||!p.wantsPlay)return
    checkpoint(p)
    if(!media.paused&&media.readyState<3)networkWait(p)
  })
  addEventListener('online',()=>{
    reconnect(player)
    if(!active()&&isMusic()&&!opening)open()
    else refresh(true)
  })
  setInterval(()=>{if(active()&&!document.hidden)refresh(true)}, 4*60*60*1000)
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden)persistProgress()
    else if(room.open){
      reconnect(player)
      if(guest)onAir()
      else if(!active())lock()
      else if(Date.now()-lastChecked>4000)refresh()
    }
  })
  addEventListener('pagehide',()=>{if(room.open){sheet.clear();stop()}})
  addEventListener('pageshow',e=>{if(e.persisted&&room.open){modes();deck();list();dock.ready()}})
  if(isMusic())open()
})()
