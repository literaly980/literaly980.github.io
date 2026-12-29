// Shortcuts are built only from the current device and verified service responses.
;(() => {
  const box=$('hubResults'), field=$('find'), work=$('workTabs'), ratings=$('hubRates')
  const goWork=$('goWork'), login=$('hubLogin')
  let office='', workRows=[], catalog, publicUntil=0, fetching=false, failed=false, profile=0, air, busy=false
  const fold=s=>String(s||'').trim().toLowerCase().replaceAll('ё','е')
  const shows=()=>Array.from(document.querySelectorAll('.tvShows a[data-series]'))
  const jump=el=>el.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion:reduce)').matches?'instant':'smooth'})
  const publicRadio=async music=>{
    const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({music}),credentials:'omit',cache:'no-store',signal:AbortSignal.timeout(10500)})
    if(!r.ok)throw Error()
    return r.json()
  }
  function link(label,url,external=false){
    const a=document.createElement('a')
    a.textContent=label
    a.href=url
    if(external){a.target='_blank';a.rel='noreferrer noopener'}
    return a
  }
  function connect(){
    $('loginText').textContent=localStorage.getItem(ownerKey)
      ?'Не удалось подтвердить вход. Проверь интернет или заново открой «Мой дневник» из личной панели.'
      :'На своём ПК открой личную панель и нажми «Мой дневник». Этот браузер запомнит вход.'
    $('hubConnect').showModal()
  }
  login.onclick=connect
  $('closeLogin').onclick=()=>$('hubConnect').close()
  function workState(e){
    const next=e.detail?.office||''
    if(office===next&&next)return
    office=next
    profile++;catalog=null;fetching=false;failed=false;workRows=[]
    login.hidden=!!office
    goWork.hidden=!office
    work.hidden=true
    goWork.setAttribute('aria-expanded','false')
    work.replaceChildren()
    if(office){
      if($('hubConnect').open)$('hubConnect').close()
      const items=[
        ['План на сегодня','find','задачи главная работа'],
        ['Поиск вакансий','vacancies','hh работа поиск работы'],
        ['Мои отклики','sent','отправленные'],
        ['Переписка','inbox','письма сообщения'],
        ['Доход','income','деньги заработок'],
        ['Стажировки','internships','практика'],
        ['Резюме','resumes','портфолио cv']
      ]
      for(const [name,route,terms] of items)workRows.push({name,terms,url:office+'#'+route})
      if(/^[a-f0-9-]{36}$/.test(e.detail.workThread))
        workRows.push({name:'Чат «Работа и заработок»',terms:'codex сессия chatgpt чатжпт',url:'codex://threads/'+e.detail.workThread})
      const heading=document.createElement('small')
      heading.textContent='Только тебе · рабочая панель'
      work.append(heading)
      for(const r of workRows)work.append(link(r.name+' ↗',r.url,r.url.startsWith('https:')))
    }
    if(!box.hidden){suggest();loadCatalog()}
    const mix=$('musicEntry')
    mix.href=office?'./music.html#saved':'./music.html#mix=files'
    mix.lastChild.textContent=office?'Любимое':'Волна'
    mix.title=office?'Сохранённая музыка':'Слушать волну Reflection'
    if(!ratings.hidden)renderRatings()
  }
  window.addEventListener('rf-office',workState)
  workState({detail:null})
  function clearSearch(resetSort=true){
    field.value='';hideResults();field.blur()
    if(resetSort)$('sort').selectedIndex=0
  }
  function select(index){
    filter=index
    draw()
  }
  function go(where){
    clearSearch()
    const openWork=where==='work'&&work.hidden&&!!office
    const openRatings=where==='ratings'&&ratings.hidden
    work.hidden=!openWork
    goWork.setAttribute('aria-expanded',String(openWork))
    ratings.hidden=!openRatings
    $('hubBar').querySelector('[data-go=ratings]').setAttribute('aria-expanded',String(openRatings))
    if(openWork){select(-1);return}
    if(openRatings){select(-1);renderRatings();return}
    if(where==='games'){select(2);jump($('libraryTop'));return}
    if(where==='watch'){select(1);jump($('rfNow').hidden?$('libraryTop'):$('rfNow'));return}
    select(-1)
  }
  document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go))
  const names={
    sop:['сопрано','клан сопрано','the sopranos'],
    dead:['ходячие мертвецы','the walking dead']
  }
  function renderRatings(){
    if(ratings.hidden)return
    const rows=$('rateRows')
    rows.replaceChildren()
    const used=new Set()
    function addRow(name,rec,show){
      const pane=document.createElement('div')
      const title=document.createElement('strong')
      title.textContent=name
      const mark=document.createElement('span')
      mark.textContent=rec?.score?'★ '+rec.score+'/10':'Без оценки'
      pane.append(title,mark)
      if(office||document.body.classList.contains('editor')){
        const action=document.createElement('button')
        action.textContent=rec?.score?'Изменить':'Оценить'
        action.onclick=()=>{
          if(locked)return
          openEntry(rec?list.indexOf(rec):-1)
          if(!rec){
            $('name').value=name
            $('kind').selectedIndex=1
            stages(1)
            const poster=show?.querySelector('img')?.src
            if(poster?.startsWith('https://'))selected=[poster,'']
          }
          $('caption').textContent=rec?'Моя рецензия':'Оценить сериал'
          $('score').focus()
        }
        pane.append(action)
      }
      if(rec?.review){
        const p=document.createElement('p');p.textContent=rec.review;pane.append(p)
      }
      rows.append(pane)
    }
    for(const a of shows()){
      const name=a.querySelector('strong').textContent
      const rec=list.find(x=>x.kind===1&&(fold(x.name)===fold(name)||names[a.dataset.series]?.includes(fold(x.name))))
      if(rec)used.add(rec)
      addRow(name,rec,a)
    }
    for(const rec of list.filter(x=>x.kind===1&&!used.has(x)).sort((a,b)=>b.score-a.score))addRow(rec.name,rec)
    if(!rows.childElementCount)rows.textContent='Сохранённых оценок пока нет.'
  }
  // Only the recent public response may be reused by the guest player.
  RfTV.publicSearchCatalog=id=>{
    if(office||!catalog?.tracks||performance.now()>=publicUntil||!Object.hasOwn(catalog.tracks,id))return
    return window.structuredClone?.(catalog)
  }
  async function loadCatalog(retry=false){
    if(catalog||fetching||failed&&!retry)return
    const version=profile
    fetching=true;failed=false
    try{
      const data=await (office?RfTV.send({music:'state'}):publicRadio('public'))
      if(profile!==version)return
      catalog=data
      publicUntil=office?0:performance.now()+30000
    }catch{
      if(profile===version)failed=true
    }finally{
      if(profile===version){
        fetching=false
        if(!box.hidden)suggest()
      }
    }
  }
  // Keep suggestions above both the mini-player and the phone keyboard.
  const viewport=window.visualViewport
  let fitFrame=0
  function fitResults(reveal=false){
    if(box.hidden)return
    const mini=$('rfMini')
    const top=viewport?.offsetTop||0
    const bottom=Math.min(top+(viewport?.height||innerHeight),
      mini&&!mini.hidden?mini.offsetTop:Infinity)
    const rect=field.getBoundingClientRect()
    let space=bottom-rect.bottom-18
    if(reveal&&space<145&&rect.top>top+12){
      window.scrollBy({top:rect.top-top-10,behavior:'instant'})
      space=bottom-field.getBoundingClientRect().bottom-18
    }
    box.style.setProperty('--hub-space',Math.max(68,Math.floor(space))+'px')
  }
  function resizeResults(){
    if(box.hidden||fitFrame)return
    fitFrame=requestAnimationFrame(()=>{fitFrame=0;fitResults(true)})
  }
  viewport?.addEventListener('resize',resizeResults)
  window.addEventListener('resize',resizeResults)
  window.addEventListener('scroll',()=>fitResults(),{passive:true})
  new MutationObserver(resizeResults).observe(document.documentElement,{attributeFilter:['class']})
  function markPlaying(){
    const mini=$('rfMini')
    const playing=mini&&!mini.hidden&&mini.classList.contains('playing')
    const hash=playing?'#track='+encodeURIComponent(mini.dataset.id):''
    for(const song of box.querySelectorAll('.hubSong')){
      if(song.hash===hash)song.setAttribute('aria-current','true')
      else song.removeAttribute('aria-current')
    }
  }
  const playback=new MutationObserver(markPlaying)
  let lastQuery=''
  function hideResults(){
    playback.disconnect()
    lastQuery=''
    box.hidden=true;field.setAttribute('aria-expanded','false');box.replaceChildren()
  }
  function suggest(){
    const q=fold(field.value)
    const result=[]
    const add=(name,sub,fn,terms='')=>{
      if(!q||q.split(/\s+/).every(w=>fold([name,sub,terms].join(' ')).includes(w)))
        result.push({name,sub,fn})
    }
    if(!q){
      add('Сейчас смотрю','Сериалы',()=>go('watch'))
      add('Оценки сериалов','Рецензии',()=>go('ratings'))
      add('Музыка','Слушать', './music.html')
      if(office)add('Работа и заработок','Панель',()=>go('work'))
      else add('Войти','Для владельца',connect)
    }else{
      for(const a of shows())add(a.querySelector('strong').textContent,a.querySelector('div span').textContent,()=>{clearSearch();select(-1);a.click()},'сериал смотрю '+(names[a.dataset.series]||[]).join(' '))
      add('Оценки сериалов','Рецензии',()=>go('ratings'),'рейтинг оценить')
      add('Сейчас смотрю','Сериалы',()=>go('watch'),'продолжить кино')
      add('Пройденные игры','Steam',()=>{clearSearch();select(3);jump($('libraryTop'))},'прошел')
      add('Музыка','Подборки','./music.html','треки песни слушать волна')
      if(office)add('Сохранённая музыка','Избранное','./music.html#saved','плейлист')
      if(office)add('Работа и заработок','Панель',()=>go('work'),'поиск работы')
      else add('Войти','Для владельца',connect,'подключить синхронизация работа заработок личный кабинет')
      for(const x of workRows)add(x.name,'Работа ↗',x.url,x.terms)
      for(const r of [...guestTitles,...list]){
        const type=['Фильм','Сериал','Игра'][r.kind]
        add(r.name,type+(r.score?' · ★ '+r.score+'/10':''),()=>{
          clearSearch();field.value=r.name;select(r.kind);jump($('libraryTop'))
        },r.review)
      }
      for(const m of catalog?.modes||[])add(m.title,'Подборка','./music.html#mix='+m.id)
      for(const [id,t] of Object.entries(catalog?.tracks||{}))
        add(t.title,t.artist+' · Музыка','./music.html#track='+encodeURIComponent(id))
    }
    // A delayed catalogue or episode update must not discard the keyboard selection.
    const focused=box.contains(document.activeElement)?document.activeElement:null
    const oldIndex=focused?Array.from(box.children).indexOf(focused):-1
    const show=box.hidden
    const scroll=show||q!==lastQuery?0:box.scrollTop
    lastQuery=q
    box.replaceChildren()
    for(const r of result.slice(0,9)){
      const b=typeof r.fn==='string'?link('',r.fn,r.fn.startsWith('https://')):document.createElement('button')
      const n=document.createElement('strong'), sub=document.createElement('span')
      n.textContent=r.name;sub.textContent=r.sub;b.append(n,sub)
      if(b.hash?.startsWith('#track=')){
        b.className='hubSong'
        sub.textContent=r.sub.replace(/ · Музыка$/,'')
        b.setAttribute('aria-label',r.name+' · '+r.sub)
      }
      b.onclick=()=>{
        hideResults()
        if(typeof r.fn==='function')r.fn()
        else if(r.fn.startsWith('./music.html')&&field.value){field.value='';draw()}
      }
      box.append(b)
    }
    if(!result.length){
      const info=document.createElement(failed?'button':'div')
      info.className='hubNotice'
      if(failed){
        info.textContent='Музыка недоступна · Повторить'
        info.onclick=()=>{
          if(document.activeElement!==field)field.focus()
          else{loadCatalog(true);suggest()}
        }
      }else{
        info.setAttribute('role','status')
        info.textContent=fetching?'Ищу в музыке…':'Совпадений нет'
      }
      box.append(info)
    }
    box.hidden=false;field.setAttribute('aria-expanded','true')
    fitResults(show)
    box.scrollTop=scroll
    const mini=$('rfMini')
    if(mini&&box.querySelector('.hubSong')){
      playback.observe(mini,{attributeFilter:['class','data-id','hidden']})
      markPlaying()
    }else playback.disconnect()
    if(focused){
      const candidates=[...box.querySelectorAll('button,a')]
      const same=candidates.find(b=>b.href===focused.href&&b.textContent===focused.textContent)
      const restore=same||candidates[oldIndex]||field
      restore.focus({preventScroll:true})
    }
  }
  field.addEventListener('focus',()=>{loadCatalog(true);suggest()})
  field.addEventListener('input',()=>{loadCatalog();suggest()})
  window.addEventListener('rfpage',hideResults)
  window.addEventListener('online',()=>{if(!box.hidden&&!catalog){loadCatalog(true);suggest()}})
  document.addEventListener('pointerdown',e=>{if(!e.target.closest('#hubSearch'))hideResults()})
  document.addEventListener('focusin',e=>{if(!e.target.closest('#hubSearch'))hideResults()})
  document.addEventListener('keydown',e=>{
    if(e.isComposing||e.ctrlKey||e.altKey||e.metaKey||document.querySelector('dialog[open]')||$('rfArchive')?.hidden)return
    if(e.key==='/'&&!e.target.closest('input,textarea,select,[contenteditable]')){e.preventDefault();field.focus();return}
    if(!e.target.closest('#hubSearch'))return
    if(e.key==='Escape'){e.preventDefault();clearSearch(false);draw();return}
    if(e.key==='Enter'&&e.target===field){e.preventDefault();if(!box.hidden)box.querySelector('button,a')?.click();else jump($('libraryTop'))}
    if(e.key==='ArrowDown'||e.key==='ArrowUp'){
      e.preventDefault()
      if(box.hidden)suggest()
      const all=[field,...box.querySelectorAll('button,a')],i=all.indexOf(document.activeElement)
      all[(i+all.length+(e.key==='ArrowUp'?-1:1))%all.length].focus()
    }
  })
  window.addEventListener('rf-draw',renderRatings)
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)catalog=null})
  window.addEventListener('pageshow',e=>{if(e.persisted){catalog=null;now()}})
  new MutationObserver(()=>{renderRatings();if(!box.hidden)suggest()}).observe(document.querySelector('.tvShows'),{childList:true})
  async function now(){
    if(document.hidden||busy)return
    busy=true
    try{air=(await publicRadio('air')).live}catch{air=null}finally{busy=false}
    const tune=$('tune')
    tune.hidden=!air;tune.replaceChildren()
    if(air)tune.append(link('Сейчас слушаю  ·  '+air.artist+' — '+air.title+'   ▶','./music.html#track='+encodeURIComponent(air.id)))
  }
  now();setInterval(now,15000)
  document.addEventListener('visibilitychange',now)
})()
