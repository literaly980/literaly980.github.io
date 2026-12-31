// Keep the listener's ordering. A session finishes on a track boundary, never mid-song.
window.RfQueueLength=function(current,upcoming,seconds,duration){
  if(!(current>=0)||!Number.isFinite(current)||!Number.isFinite(seconds)||seconds<=0)return null
  let total=current,unknown=0
  const next=[]
  for(const id of upcoming){
    if(total>=seconds)break
    const n=duration(id)
    if(!Number.isFinite(n)||n<=0){unknown++;continue}
    if(Math.abs(total+n-seconds)>seconds-total)break
    next.push(id);total+=n
  }
  return {next,total,unknown}
}
// One list and one sleep timer, whether the transport is full size or docked.
window.RfQueue = function(api){
  const {icon,escape,time}=api
  const get=id=>document.getElementById(id)
  const sheet=document.createElement('dialog')
  sheet.id='rfQueue'
  sheet.setAttribute('aria-labelledby','rfQueueHeading')
  sheet.innerHTML=`<div class="qInside">
    <header><h2 id="rfQueueHeading">Очередь<span>.</span></h2>
      <button data-q="close" aria-label="Закрыть очередь" autofocus>${icon('close')}</button>
    </header>
    <button class="qNow" data-q="toggle"><span class="qCopy"><small></small><strong></strong><span></span></span>
      <span class="qSound" aria-hidden="true"></span><span class="qToggle"></span></button>
    <div class="qTools">
      <button data-q="mix">${icon('shuffle')} Перемешать</button>
      <button data-q="fit" aria-expanded="false" aria-controls="qWindow">На время</button>
      <button data-q="sleep" aria-expanded="false" aria-controls="rfSleep">${icon('moon')}<span>Таймер сна</span></button>
    </div>
    <div class="qSession" hidden>
      <div id="qWindow" hidden role="group" aria-label="Подобрать очередь по времени">
        ${[15,25,45].map(n=>`<button data-length="${n}">${n} мин</button>`).join('')}
      </div>
      <div class="qSessionInfo"><span></span><button hidden data-q="restore">Вернуть все</button></div>
    </div>
    <div id="rfSleep" hidden role="group" aria-label="Остановить музыку">
      ${[15,30,45,60].map(n=>`<button data-min="${n}">${n} мин</button>`).join('')}
      <button data-min="end">До конца трека</button><button data-min="0">Выключить таймер</button>
    </div>
    <div class="qCap">
      <b>Дальше</b><span></span>
      <input type="search" id="qFind" aria-label="Поиск по названию или исполнителю" placeholder="Трек или артист" aria-controls="qTracks" autocomplete="off" spellcheck="false" enterkeyhint="search" hidden>
      <output for="qFind" hidden></output>
      <button data-q="undo" hidden>Вернуть</button>
      <button data-q="search" title="Поиск в очереди (/)" aria-label="Поиск в очереди" aria-controls="qFind" aria-expanded="false">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.8"/><path d="m16 16 5 5"/></svg>
        ${icon('close')}
      </button>
    </div>
    <div id="qTracks" class="qList" role="list" aria-label="Следующие треки"></div>
    <span class="qAnnounce" role="status"></span>
  </div>`
  document.body.append(sheet)
  const el=sel=>sheet.querySelector(sel)
  const list=el('.qList'),opts=el('#rfSleep'),undo=el('[data-q=undo]')
  const now=el('.qNow')
  const field=el('#qFind'),search=el('[data-q=search]'),matches=el('.qCap output')
  const folded=text=>text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\p{N}]+/gu,' ').trim()
  function filter(){
    const words=folded(field.value).split(' ')
    let count=0
    // Keep original positions for jump, remove, undo and "play next".
    for(const row of list.querySelectorAll('.qRow')){
      row.hidden=!words.every(word=>row.dataset.words.includes(word))
      if(!row.hidden)count++
    }
    matches.textContent=count+'/'+rows.length
    const empty=list.querySelector('.qMiss')
    if(empty)empty.hidden=!!count
  }
  function fitKeyboard(){
    const v=window.visualViewport
    const gap=v&&v.scale===1?Math.max(0,innerHeight-v.height-v.offsetTop):0
    sheet.style.setProperty('--q-gap',gap+'px')
    sheet.classList.toggle('qCompact',!!v&&(v.height<280||v.height<485&&(v.width<660||innerHeight>520)))
  }
  function searching(open,focus=true){
    sheet.classList.toggle('qSearching',open)
    field.hidden=matches.hidden=!open
    search.disabled=!rows.length&&!open
    field.value=''
    search.setAttribute('aria-expanded',String(open))
    search.title=open?'Закрыть поиск':'Поиск в очереди (/)'
    search.setAttribute('aria-label',open?'Закрыть поиск':'Поиск в очереди')
    if(open){
      options(false)
      sessionOptions(false)
      fitKeyboard()
      window.visualViewport?.addEventListener('resize',fitKeyboard)
    }else{
      window.visualViewport?.removeEventListener('resize',fitKeyboard)
      sheet.style.removeProperty('--q-gap')
      sheet.classList.remove('qCompact')
    }
    if(!sheet.open)return
    paintSession()
    filter()
    list.scrollTop=0
    if(focus)(open?field:search.disabled?undo:search).focus({preventScroll:true})
  }
  field.addEventListener('input',()=>{filter();list.scrollTop=0})
  let rows=[],previous,deadline=0,alarm,ticker,pausedBySleep=false
  let baseVolume=null,fade
  let session=null,sessionClock
  const fit=el('[data-q=fit]'),windows=el('#qWindow'),sessionInfo=el('.qSessionInfo span')
  const remaining=({track,player})=>{
    const length=player?.duration||track?.durationSeconds
    return length>0?Math.max(0,Math.ceil(length-(player?.seconds||0))):NaN
  }
  const duration=id=>api.remaining(id)
  function resetSession(){
    session=null
    clearInterval(sessionClock)
    fit.textContent='На время'
  }
  function sessionOptions(open){
    windows.hidden=!open
    fit.setAttribute('aria-expanded',String(open))
    if(open){options(false);windows.querySelector('button').focus({preventScroll:true})}
    paintSession()
  }
  function paintSession(){
    if(!sheet.open&&!session)return
    const {id,track,player,next}=api.read()
    if(session){
      const i=session.chosen.indexOf(id)
      if(i<0||session.chosen.length-i-1!==next.length||next.some((k,j)=>k!==session.chosen[i+j+1]))resetSession()
    }
    el('.qSession').hidden=!sheet.open||!opts.hidden||(!session&&windows.hidden)||!field.hidden
    if(!sheet.open)return
    const current=remaining({track,player})
    for(const b of windows.children){
      b.disabled=!Number.isFinite(current)
      b.setAttribute('aria-pressed',String(session?.minutes===+b.dataset.length))
    }
    el('[data-q=restore]').hidden=!session
    if(!session){
      sessionInfo.textContent=Number.isFinite(current)?'Подберём целые треки с учётом текущего.':'Длительность трека неизвестна. Выбери другой.'
      return
    }
    const left=next.reduce((sum,k)=>sum+duration(k),current)
    const extra=session.unknown?' · Без длительности пропущено '+session.unknown:''
    sessionInfo.textContent=(Number.isFinite(left)?'Осталось ≈ '+time(Math.ceil(left)):'Длительность изменилась')+extra
    fit.textContent=session.minutes+' мин'
  }
  function fitSession(minutes){
    const state=api.read()
    const {id,tracks}=state
    const original=session?session.original.slice(session.original.indexOf(id)+1).filter(k=>tracks[k]&&api.available(k)):state.next
    const result=window.RfQueueLength(remaining(state),original,minutes*60,duration)
    if(!result)return
    resetSession()
    previous=null
    session={minutes,original:[id,...original],chosen:[id,...result.next],unknown:result.unknown}
    api.replace(result.next)
    sessionOptions(false)
    fit.focus({preventScroll:true})
    sessionClock=setInterval(()=>{if(sheet.open&&!document.hidden)paintSession()},1000)
    el('.qAnnounce').textContent='Подобрано на '+time(Math.round(result.total))
  }
  function restoreSession(){
    if(!session)return
    const {id,tracks}=api.read()
    const next=session.original.slice(session.original.indexOf(id)+1).filter(k=>tracks[k]&&api.available(k))
    resetSession()
    api.replace(next)
    sessionOptions(false)
    fit.focus({preventScroll:true})
    el('.qAnnounce').textContent='Очередь восстановлена'
  }
  const buttons=`<button data-action="upcoming">${icon('queue')}Очередь <span id="qTotal"></span></button>
    <button data-action="sleep">${icon('moon')}<span id="qTimer">Таймер сна</span></button>`
  function countDown(){
    if(!deadline)return 'Таймер сна'
    if(deadline==='end')return 'До конца трека'
    return time(Math.max(0,Math.ceil((deadline-Date.now())/1000)))
  }
  function showTimer(){
    const t=countDown()
    for(const node of [get('qTimer'),el('[data-q=sleep] span'),get('rfClock')]){
      if(!node)continue
      if(node.textContent!==t)node.textContent=t
      node.hidden=node.id==='rfClock'&&!deadline
      node.parentNode.classList.toggle('qTimed',!!deadline)
    }
    const mini=get('rfMini')?.querySelector('.rfUpcoming')
    if(mini){
      mini.classList.toggle('qTimed',!!deadline)
      mini.title=deadline?'Таймер сна · '+t:'Очередь и таймер сна'
    }
  }
  function resetVolume(){
    clearInterval(fade)
    if(baseVolume===null)return
    try{api.media.volume=baseVolume}catch{}
    baseVolume=null
  }
  function fadeOut(){
    if(!api.read().player?.native||api.media.paused){resetVolume();return}
    if(baseVolume!==null)return
    baseVolume=api.media.volume
    const adjust=()=>{
      const gain=Math.max(0,Math.min(1,(deadline-Date.now())/8000))
      try{api.media.volume=baseVolume*gain}catch{resetVolume()}
    }
    fade=setInterval(adjust,125)
    adjust()
  }
  function disarm(){
    clearTimeout(alarm);clearInterval(ticker)
    resetVolume()
    deadline=0
    showTimer()
  }
  // An absolute deadline survives timer throttling and the episode pause.
  function check(ended=false){
    if(!deadline)return false
    if(deadline==='end'){
      if(!ended)return false
    }else if(Date.now()<deadline){
      if(deadline-Date.now()<=8000)fadeOut()
      return false
    }
    pausedBySleep=true
    api.pauseForSleep()
    disarm()
    if(sheet.open)el('.qAnnounce').textContent='Таймер сна остановил музыку'
    return true
  }
  function choose(value){
    disarm()
    const minutes=Number(value)
    if(value==='end')deadline='end'
    else if(minutes>0){
      deadline=Date.now()+minutes*60000
      alarm=setTimeout(()=>check(),minutes*60000)
      ticker=setInterval(()=>{if(!check())showTimer()},1000)
    }
    showTimer()
    options(false)
    el('[data-q=sleep]').focus({preventScroll:true})
    el('.qAnnounce').textContent=deadline?'Таймер сна · '+countDown():'Таймер выключен'
  }
  function options(show){
    opts.hidden=!show
    if(show)sessionOptions(false)
    else paintSession()
    el('[data-q=sleep]').setAttribute('aria-expanded',String(show))
    el('[data-min="0"]').disabled=!deadline
    if(show)el('[data-min="15"]').focus({preventScroll:true})
  }
  function draw(){
    const {id,track,player,next,tracks}=api.read()
    const count=get('qTotal')
    if(count)count.textContent=next.length||''
    paintSession()
    if(!sheet.open)return
    if(!track){sheet.close();return}
    const playing=api.canPause(player)
    const action=playing?'Пауза':'Включить'
    now.setAttribute('aria-label',action+' · '+track.title)
    el('.qCopy small').textContent=api.transportStatus(player)||(playing?'Сейчас играет':player?'На паузе':'Первый трек')
    el('.qToggle').innerHTML=icon(playing?'pause':'play',true)
    if(now.dataset.id!==id){
      previous=null
      now.dataset.id=id
      now.style.setProperty('--tone',((parseInt(id.slice(1,5),16)||19)%360)+'deg')
      el('.qCopy strong').textContent=track.title
      el('.qCopy span').textContent=track.artist
      el('.qSound').innerHTML=api.waveArt(id)
      list.scrollTop=0
    }
    undo.hidden=!previous
    if(next.length===rows.length&&next.every((v,i)=>rows[i]===v)&&list.childElementCount)return
    rows=next
    search.disabled=!rows.length&&field.hidden
    el('[data-q=mix]').disabled=rows.length<2
    const duration=rows.reduce((n,k)=>n+(tracks[k].durationSeconds||0),0)
    const length=duration>0?' · '+Math.ceil(duration/60)+' мин':''
    el('.qCap span').textContent=rows.length?rows.length+length:''
    list.innerHTML=rows.map((k,i)=>{
      const t=tracks[k]
      const title=escape(t.title)
      return `<div class="qRow" role="listitem" data-i="${i}" data-words="${escape(folded(t.title+' '+t.artist))}">
        <button data-q="jump" aria-label="Включить · ${title}"><i>${String(i+1).padStart(2,'0')}</i>
          <span><strong dir="auto">${title}</strong><small>${escape(t.artist)}${t.durationSeconds?' · '+time(t.durationSeconds):''}</small></span></button>
        <button data-q="first" title="Слушать следующим" aria-label="Поставить следующим · ${title}" ${i?'':'disabled'}>${icon('up')}</button>
        <button data-q="drop" title="Убрать из очереди" aria-label="Убрать из очереди · ${title}">${icon('close')}</button>
      </div>`
    }).join('')||'<p class="qEmpty">Дальше пока тишина. Нажми «+» у трека в списке, чтобы он сыграл следующим.</p>'
    if(rows.length)list.insertAdjacentHTML('beforeend','<p class="qEmpty qMiss" hidden>В очереди нет совпадений. Попробуй другое название или имя исполнителя.</p>')
    filter()
  }
  function show(sleep=false){
    if(!api.read().track)return
    sheet.showModal()
    previous=null
    draw()
    showTimer()
    options(sleep)
  }
  sheet.addEventListener('keydown',e=>{
    if(e.isComposing)return
    if(e.key==='Escape'){
      e.stopPropagation()
      if(!field.hidden){e.preventDefault();searching(false)}
    }else if(e.key==='/'&&field.hidden&&!search.disabled&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
      e.preventDefault()
      searching(true)
    }else if(e.key==='Enter'&&e.target===field){
      e.preventDefault()
      list.querySelector('.qRow:not([hidden]) button')?.focus()
    }
  })
  const grip=el('header')
  let dragY
  grip.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button||e.target.closest('button'))return
    dragY=e.clientY
    grip.setPointerCapture(e.pointerId)
  })
  grip.addEventListener('pointermove',e=>{
    if(dragY==null||!grip.hasPointerCapture(e.pointerId))return
    sheet.style.translate='0 '+Math.max(0,e.clientY-dragY)+'px'
  })
  grip.addEventListener('pointerup',e=>{
    if(dragY!=null&&e.clientY-dragY>70)sheet.close()
  })
  grip.addEventListener('lostpointercapture',()=>{
    dragY=null
    sheet.style.removeProperty('translate')
  })
  sheet.addEventListener('click',e=>{
    if(e.target===sheet){sheet.close();return}
    const button=e.target.closest('button')
    if(!button||button.disabled)return
    const {q,min}=button.dataset
    if(button.dataset.length)return fitSession(+button.dataset.length)
    if(q==='fit')return sessionOptions(windows.hidden)
    if(q==='restore')return restoreSession()
    if(min!==undefined){choose(min);return}
    if(q==='close'){sheet.close();return}
    if(q==='search'){searching(field.hidden);return}
    if(q==='toggle'){api.toggle();return}
    if(q==='sleep'){options(opts.hidden);return}
    const i=Number(button.closest('[data-i]')?.dataset.i)
    if(q==='jump'){
      if(!field.hidden)searching(false,false)
      api.jump(rows[i])
      return
    }
    let updated=[...rows]
    if(q==='undo'){
      if(!previous)return
      updated=previous
      previous=null
    }else{
      previous=rows
      if(q==='drop')updated.splice(i,1)
      if(q==='first')updated.unshift(...updated.splice(i,1))
      if(q==='mix'){
        for(let j=updated.length-1;j>0;j--){
          const k=Math.floor(Math.random()*(j+1))
          ;[updated[j],updated[k]]=[updated[k],updated[j]]
        }
        if(updated[0]===rows[0])updated.push(updated.shift())
      }
    }
    api.replace(updated)
    if(q!=='drop')list.scrollTop=0
    const focus=q==='drop'?list.querySelector(`.qRow:not([hidden])[data-i="${Math.min(i,updated.length-1)}"] [data-q=drop]`):list.querySelector('.qRow:not([hidden]) button')
    if(q!=='mix')(focus||(!undo.hidden?undo:field.hidden?search:field)).focus({preventScroll:true})
    el('.qAnnounce').textContent=rows[0]?'Дальше · '+api.read().tracks[rows[0]].title:'Очередь пуста'
  })
  sheet.addEventListener('close',()=>{
    sessionOptions(false)
    searching(false,false)
    rows=[];previous=null
    list.replaceChildren()
    now.removeAttribute('data-id')
    el('.qAnnounce').textContent=''
  })
  document.addEventListener('visibilitychange',()=>check())
  window.addEventListener('pageshow',()=>check())
  return {buttons,show,draw,check,
    blocked:()=>check()||pausedBySleep,
    manual:()=>{pausedBySleep=false},
    clear:()=>{resetSession();disarm();pausedBySleep=false;sheet.close()}
  }
}
