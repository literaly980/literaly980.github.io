// Shortcuts are built only from the current device and verified service responses.
;(() => {
  const box=$('hubResults'), field=$('find'), work=$('workTabs'), ratings=$('hubRates')
  const goWork=$('goWork'), login=$('hubLogin')
  const sample=$('guestEarnings')
  let verifying=!!localStorage.getItem(ownerKey)
  const narrow=matchMedia('(max-width: 470px)')
  function searchHint(){
    field.placeholder=narrow.matches?'Сериал, игра, трек…':office?'Фильм, сериал, игра, трек или работа':'Фильм, сериал, игра, трек или раздел'
  }
  narrow.addEventListener('change',searchHint)
  const root=$('rfArchive'), bar=$('hubBar'), clip=$('clipDialog'), movie=clip.querySelector('video')
  const views={library:'Разделы',watch:'Сериалы',movies:'Фильмы',games:'Игры',video:'Видео',ratings:'Оценки',work:'Работа',music:'Музыка'}
  let rateKind='all'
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
    verifying=!!e.detail?.pending
    const next=e.detail?.office||''
    if(office===next&&next)return
    office=next
    searchHint()
    profile++;catalog=null;fetching=false;failed=false;workRows=[]
    login.hidden=!!office
    goWork.hidden=!office
    document.querySelector('[data-rate="3"]').hidden=!office
    if(!office&&rateKind==='3')rateKind='all'
    renderRatings()
    work.hidden=true
    work.replaceChildren()
    if(office){
      if($('hubConnect').open)$('hubConnect').close()
      const items=[
        ['Поиск вакансий','vacancies','hh hh.ru хх работа поиск работы вакансии вакансия'],
        ['План на сегодня','find','задачи главная работа'],
        ['Мои отклики','sent','отправленные откликнулся'],
        ['Переписка','inbox','письма сообщения чаты ответы'],
        ['Доход','income','деньги заработок'],
        ['Стажировки','internships','практика'],
        ['Резюме','resumes','портфолио cv'],
        ['Заказы на Kwork','kwork','кворк фриланс биржи'],
        ['Заказы на Lolz','lolz','лолз фриланс биржи']
      ]
      for(const [name,route,terms] of items)workRows.push({name,terms,url:office+'#'+route})
      if(/^[a-f0-9-]{36}$/.test(e.detail.workThread))
        workRows.push({name:'Чат «Работа и заработок»',terms:'codex сессия chatgpt чатжпт',url:'codex://threads/'+e.detail.workThread})
      RfPortals.work(work,workRows,link)
    }
    if(!box.hidden){suggest();loadCatalog()}
    if(['#work','#goals','#earnings'].includes(location.hash)||root.dataset.view==='work')showView()
  }
  window.addEventListener('rf-office',workState)
  function clearSearch(resetSort=true){
    field.value='';hideResults();field.blur()
    if(resetSort)$('sort').selectedIndex=0
  }
  const tiles=[...bar.querySelectorAll('.portal')]
  const covers=RfPortals.mount(root,tiles)
  const selectedTile=()=>tiles.find(tile=>tile.dataset.go===root.dataset.pick)||tiles[0]
  function pick(tile){
    if(!tile||tile.classList.contains('picked'))return
    root.dataset.pick=tile.dataset.go
    for(const entry of tiles)entry.classList.toggle('picked',entry===tile)
  }
  for(const tile of tiles){
    tile.addEventListener('focus',()=>pick(tile))
    tile.addEventListener('pointermove',e=>{if(e.pointerType==='mouse')pick(tile)})
  }
  pick(selectedTile())
  function bio(open){
    $('about').hidden=!open
    $('bioToggle').setAttribute('aria-expanded',String(open))
    if(open)$('about').scrollIntoView({block:'nearest'})
  }
  $('bioToggle').onclick=()=>bio($('about').hidden)
  function tileKeys(e){
    if(e.target!==document.body&&!bar.contains(e.target))return
    const active=bar.contains(e.target)?e.target:selectedTile()
    if((e.key==='Enter'&&e.target===document.body)||(e.key===' '&&active.tagName==='A')){
      e.preventDefault();active.click();return
    }
    if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.key))return
    const all=[...bar.children].filter(b=>b.offsetWidth)
    const index=all.indexOf(active)
    const rows=[]
    for(const b of all){
      if(!rows.length||b.offsetTop!==rows.at(-1)[0].offsetTop)rows.push([])
      rows.at(-1).push(b)
    }
    const row=rows.findIndex(r=>r.includes(active))
    if(row<0)return
    const vertical=delta=>{
      const next=rows[(row+delta+rows.length)%rows.length]
      return all.indexOf(next[Math.min(rows[row].indexOf(active),next.length-1)])
    }
    const dest={Home:0,End:all.length-1,ArrowLeft:index-1,ArrowRight:index+1,
      ArrowUp:vertical(-1),ArrowDown:vertical(1)}[e.key]
    e.preventDefault()
    all[(dest+all.length)%all.length].focus()
  }
  function showView(){
    const hash=location.hash.slice(1).split('&')[0]
    const gate=!hash&&!new URLSearchParams(location.search).has('show')
    root.toggleAttribute('data-gate',gate)
    const section=['goals','earnings'].includes(hash)?'work':Object.hasOwn(views,hash)?hash:'library'
    if(clip.open)clip.close()
    bio(false)
    pick(tiles.find(tile=>tile.dataset.go===section))
    root.dataset.view=section
    for(const btn of bar.querySelectorAll('[data-go]')){
      if(btn.dataset.go===section)btn.setAttribute('aria-current','page')
      else btn.removeAttribute('aria-current')
    }
    const workPage=section==='work', preview=hash==='earnings'
    work.hidden=!workPage||!office||preview
    $('lifeGoals').hidden=work.hidden
    goWork.hidden=!office&&!workPage
    goWork.textContent=preview&&office?'Моя работа':'Работа'
    goWork.setAttribute('aria-pressed',String(workPage&&!(office&&preview)))
    $('toMedia').setAttribute('aria-pressed',String(!workPage))

    sample.hidden=!workPage||!work.hidden
    const mode=sample.hidden?'':verifying&&!preview?'pending':office?'preview':'locked'
    if(sample.dataset.mode!==mode){
      sample.dataset.mode=mode
      sample.replaceChildren()
      if(mode==='pending'){
        const status=document.createElement('p')
        status.setAttribute('role','status')
        status.textContent='Открываю работу…'
        sample.append(status)
      }else if(mode)sample.append(RfEarnings.locked(!!office,()=>office?go('work'):connect()))
    }

    ratings.hidden=section!=='ratings'
    $('hubVideo').hidden=section!=='video'
    $('libraryShelf').hidden=!['watch','movies','games'].includes(section)
    filter=({watch:1,movies:0,games:2})[section]??-1
    stageFilter=-1
    $('sort').options[2].hidden=filter===0||filter===1
    if($('sort').options[2].hidden&&$('sort').selectedIndex===2)$('sort').selectedIndex=0
    $('libraryTop').querySelector('h2').textContent=section==='watch'?'В дневнике':views[section]
    if(!root.hidden)document.title=(section==='library'?'Моё':views[section]+' · Моё')+' — Reflection'
    draw()
  }
  function go(where){
    clearSearch(false)
    if(where==='ratings')rateKind='all'
    const url=new URL('./larp.html',location.href)
    if(where!=='home')url.hash=where
    if(url.href!==location.href)history.pushState({rfView:where},'',url)
    showView()
    window.dispatchEvent(new Event('rfhub'))
    if($('directions').getBoundingClientRect().top<0)$('directions').scrollIntoView({block:'start'})
  }
  bar.querySelectorAll('button[data-go]').forEach(b=>b.onclick=()=>go(b.dataset.go))
  $('chooseMedia').onclick=()=>go('library')
  $('chooseWork').onclick=()=>go('work')
  goWork.onclick=()=>go('work')
  $('toMedia').onclick=()=>go('library')
  const homeTab=root.querySelector('nav [data-section=archive]')
  homeTab.addEventListener('click',e=>{
    if(e.ctrlKey||e.shiftKey||e.metaKey||e.altKey||e.button)return
    e.preventDefault();go('home');window.scrollTo(0,0)
  })
  window.addEventListener('popstate',()=>{clearSearch(false);showView()})
  window.addEventListener('hashchange',()=>{if(!root.hidden)showView()})
  window.addEventListener('rfpage',()=>{
    if(!root.hidden&&(!location.hash||/^#music(&|$)/.test(location.hash)!==(root.dataset.view==='music')))showView()
  })
  window.addEventListener('rf-kind',e=>go(['movies','watch','games'][e.detail]))
  $('rateKinds').onclick=e=>{
    const button=e.target.closest('button[data-rate]')
    if(button){rateKind=button.dataset.rate;renderRatings()}
  }
  function playClip(tile){
    const src=innerWidth<700?tile.dataset.mobile:tile.dataset.clip
    $('clipTitle').textContent=tile.querySelector('span').textContent
    movie.poster=tile.querySelector('img').src
    movie.src='./'+src+'.mp4'
    clip.showModal()
    window.rfSoundbar?.clip(true)
    movie.play().catch(()=>{})
  }
  $('hubVideo').querySelectorAll('[data-clip]').forEach(tile=>tile.onclick=()=>playClip(tile))
  clip.querySelector('button').onclick=()=>clip.close()
  clip.onclose=()=>{
    movie.pause();movie.removeAttribute('src');movie.load()
    window.rfSoundbar?.clip(false)
  }
  const names={
    sop:['сопрано','клан сопрано','the sopranos'],
    dead:['ходячие мертвецы','the walking dead']
  }
  window.addEventListener('rf-taste',renderRatings)
  function renderRatings(){
    if(ratings.hidden)return
    const rows=$('rateRows')
    rows.replaceChildren()
    const used=new Set(), scores=[]
    const term=fold(field.value)
    for(const btn of $('rateKinds').children)btn.setAttribute('aria-pressed',btn.dataset.rate===rateKind)
    function addRow(name,rec,show){
      const kind=rec?.kind??1
      if(rateKind!=='all'&&Number(rateKind)!==kind)return
      if(term&&!fold(name+' '+(rec?.review||'')).includes(term))return
      const pane=document.createElement('div')
      const type=document.createElement('small')
      type.textContent=['Фильм','Сериал','Игра','Музыка'][kind]
      pane.append(type)
      if(rec?.score)scores.push(rec.score)
      const title=document.createElement('strong')
      title.textContent=name
      const mark=document.createElement('span')
      mark.textContent=RfFeeling.label(rec?.score||0)
      pane.append(title,mark)
      if(kind===3){
        const open=link('К треку ↗','./music.html#track='+encodeURIComponent(rec.id))
        pane.append(open)
      }
      if((office||document.body.classList.contains('editor'))&&(!rec||list.includes(rec))){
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
          $('caption').textContent=rec?'Моя оценка':'Оценить сериал'
          ;($('feelEntry').querySelector('[aria-pressed=true]')||$('feelEntry').querySelector('button')).focus()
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
    const scoresHere=office?window.RfTrackScores?.()||[]:[]
    for(const rec of [...list,...guestTitles,...scoresHere].filter(x=>!used.has(x)).sort((a,b)=>b.score-a.score))addRow(rec.name,rec)
    $('rateSummary').textContent=RfFeeling.summary(scores)
    if(!rows.childElementCount)rows.textContent=term?'Совпадений нет':rateKind==='3'?'Оцени трек в плеере. Оценка появится на всех подключённых устройствах.':'В этой категории пока нет записей.'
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
  const en="qwertyuiop[]asdfghjkl;'zxcvbnm,.",ru='йцукенгшщзхъфывапролджэячсмитьбю'
  function layout(s){
    const [from,to]=/[а-я]/.test(s)?[ru,en]:[en,ru]
    return [...s].map(c=>to[from.indexOf(c)]||c).join('')
  }
  function near(a,b){
    if(a.length<4||a.length>30||Math.abs(a.length-b.length)>1)return false
    if(a.length>b.length)[a,b]=[b,a]
    let i=0
    while(i<a.length&&a[i]===b[i])i++
    if(a.length!==b.length)return a.slice(i)===b.slice(i+1)
    return a.slice(i+1)===b.slice(i+1)||
      a[i]===b[i+1]&&a[i+1]===b[i]&&a.slice(i+2)===b.slice(i+2)
  }
  function suggest(){
    const q=fold(field.value)
    const result=[],fallback=[],termsQ=q.split(/\s+/),alternate=layout(q).split(/\s+/)
    const add=(name,sub,fn,terms='')=>{
      const text=fold([name,sub,terms].join(' '))
      if(!q||termsQ.every(w=>text.includes(w)))result.push({name,sub,fn})
      else if(q.length>=3&&!result.length&&fallback.length<9){
        const words=text.split(/[^а-яa-z0-9]+/)
        if(alternate.every(w=>text.includes(w))||termsQ.every(w=>text.includes(w)||words.some(x=>near(w,x))))
          fallback.push({name,sub,fn})
      }
    }
    if(office)add('Цели и мечты','Работа · Мои планы',()=>go('goals'),'заработок заработать накопить деньги цель шаги план доход')
    if(office)add('Подбери мне на вечер','Настроение и время',()=>{go('library');dispatchEvent(new Event('rf-picks'))},'вечер настроение досуг подборка что посмотреть')
    if(office)add('Для тебя','Рекомендации',()=>{go('library');dispatchEvent(new Event('rf-picks'))},'рекомендации подборка похожее что посмотреть')
    if(!q){
      add('Сейчас смотрю','Сериалы',()=>go('watch'))
      add('Оценки','Все рецензии',()=>go('ratings'))
      add('Музыка','Слушать', './music.html')


    }else{
      for(const a of shows())add(a.querySelector('strong').textContent,a.querySelector('div span').textContent,()=>{go('watch');a.click()},'сериал смотрю '+(names[a.dataset.series]||[]).join(' '))
      add('Оценки','Рецензии',()=>go('ratings'),'сериалов фильмов игр рейтинг оценить')
      for(const part of ['library','games','movies','video'])add(views[part],'Моё',()=>go(part))
      for(const tile of $('hubVideo').querySelectorAll('[data-clip]'))add(tile.querySelector('span').textContent,'Видео',()=>{go('video');playClip(tile)},'ролик эдит')
      add('Сейчас смотрю','Сериалы',()=>go('watch'),'продолжить кино')
      add('Пройденные игры','Steam',()=>{go('games');stageFilter=2;draw()},'прошел')
      add('Музыка','Подборки','./music.html','треки песни слушать волна')
      if(office)add('Сохранённая музыка','Избранное','./music.html#saved','плейлист')
      if(office){
        add('Менеджер заказов','Демо и отклики',()=>go('work&manager'),'демо черновики площадки заказы оплата')
        add('Стили откликов','Менеджер · A/B',()=>go('work&experiment'),'эксперимент тест прибыль результат вопрос')
        add('Работа и заработок','Панель',()=>go('work'),'поиск работы')
        add('Путь к первому клиенту','Биржи и время',()=>go('work&clients'),'заказы клиенты таймер учёт времени ставка за час оплата источник отзывы сравнить площадки')
      }
      else{
        add('Работа','Пример заработка',()=>go('work'),'график заработок зарплата за месяц доход выплаты')

      }
      for(const x of workRows)add(x.name,'Работа ↗',x.url,x.terms)
      for(const r of [...guestTitles,...list]){
        const type=['Фильм','Сериал','Игра'][r.kind]
        add(r.name,type+(r.score?' · '+RfFeeling.label(r.score):''),()=>{
          go(['movies','watch','games'][r.kind]);field.value=r.name;draw();jump($('libraryTop'))
        },r.review)
      }
      for(const m of catalog?.modes||[])add(m.title,'Подборка','./music.html#mix='+m.id)
      for(const [id,t] of Object.entries(catalog?.tracks||{}))
        add(t.title,t.artist+' · Музыка','./music.html#track='+encodeURIComponent(id))
    }
    if(!result.length)result.push(...fallback)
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
    if(root.hasAttribute('data-gate')){
      if(['ArrowRight','ArrowDown','End','ArrowLeft','ArrowUp','Home'].includes(e.key)){
        e.preventDefault()
        $(['ArrowRight','ArrowDown','End'].includes(e.key)?'chooseWork':'chooseMedia').focus()
      }else if(e.key==='/'){e.preventDefault();go('library');field.focus()}
      return
    }
    if(root.dataset.view==='library'||root.dataset.view!=='work'&&bar.contains(e.target))tileKeys(e)
    else if(root.dataset.view==='work'&&work.contains(e.target))RfPortals.workKeys(work,e)
    if(e.key==='Escape'&&root.dataset.view==='work'&&!e.defaultPrevented&&!e.target.closest('textarea,input:not([type=range]),select,[contenteditable]')){
      e.preventDefault()
      if(location.hash==='#earnings'&&office){go('work');goWork.focus()}
      else{go('home');$('chooseWork').focus({preventScroll:true});window.scrollTo(0,0)}
      return
    }
    if(e.key==='Escape'&&!e.target.closest('input,textarea,select,[contenteditable],#hubSearch')&&!e.defaultPrevented){
      if(root.dataset.view!=='library'){
        e.preventDefault();go('library');selectedTile().focus()
      }else if(!$('about').hidden){bio(false);$('bioToggle').focus()}
      return
    }
    if(e.key==='/'&&!e.target.closest('input,textarea,select,[contenteditable]')){e.preventDefault();if(root.dataset.view==='work')go('library');field.focus();return}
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
    covers.radio(air)
  }
  workState({detail:{pending:verifying}})
  showView()
  now();setInterval(now,10000)
  addEventListener('online',now)
  addEventListener('offline',()=>covers.radio(null))
  document.addEventListener('visibilitychange',now)
})()
