// Personal shelf, attached only after the owner check. Guest navigation stays unchanged.
;(() => {
  const panel=$('for-you'), grid=$('pickGrid'), more=$('newPicks'), prompt=$('pickHint')
  const box=$('pickDetail'),bar=$('pickFilters'),note=$('pickStatus'), shortcut=$('toPicks')
  const kinds=['Фильм','Сериал','Игра','Трек']
  const visible=()=>!!owner&&RfTaste.ready&&$('rfArchive').dataset.view==='library'
  const el=(tag,cls='',text='')=>{
    const node=document.createElement(tag);node.className=cls;node.textContent=text;return node
  }
  const glyph=(path)=>{
    const icon=document.createElementNS('http://www.w3.org/2000/svg','svg')
    icon.setAttribute('viewBox','0 0 24 24')
    icon.setAttribute('aria-hidden','true')
    const line=document.createElementNS(icon.namespaceURI,'path')
    line.setAttribute('d',path);icon.append(line);return icon
  }
  let owner=false,epoch=0,category=-1,library,inventory=[],loading=false,loaded=0,last='',undo=null,clock
  const isShelf=()=>['#for-you','#evening'].includes(location.hash)
  let used=new Set(),shown=[],buckets=[],renderedDay='',seeking=isShelf()
  const applied=new Set()
  // Keep the original episode links and use the same verified catalogue as the personal shelf.
  const strip=$('rfNow'),rail=strip.querySelector('.tvShows')
  let lastSong=null,stamp=''
  function resumeMedia(){
    const show=visible()&&!$('rfArchive').hasAttribute('data-gate')&&!$('rfArchive').hidden
    const live=show&&window.rfSoundbar?.nowPlaying?.()
    const recent=show&&library?.recent?.[0]
    const track=recent&&library.tracks?.[recent]
    const seconds=Number(library?.positions?.[recent])||0
    const paused=track&&seconds>=5&&(!track.durationSeconds||seconds<track.durationSeconds-8)&&!library.hidden?.includes(recent)
    const song=show&&(live||lastSong||(paused&&{id:recent,title:track.title,seconds}))
    const game=show&&list.find(x=>x.kind===2&&x.stage===1&&!x.played)
    const steam=game&&/^[1-9]\d{0,9}$/.test(game.steam)&&!matchMedia('(pointer:coarse)').matches
    const key=JSON.stringify([song?.id,song?.title,song?.playing||false,song?.playing?0:song?.seconds,game?.name,game?.steam,steam])
    const count=Number(!!song)+Number(!!game)
    if(stamp===key&&rail.querySelectorAll('.resumeCard').length===count)return
    stamp=key
    rail.querySelectorAll('.resumeCard').forEach(x=>x.remove())
    function card(kind,title,sub,cover,href,label){
      const a=el('a','resumeCard '+kind)
      a.href=href
      a.setAttribute('aria-label',label+' · '+title+' · '+sub)
      const copy=el('div'),action=el('b','',kind==='resumeGame'?'↗':'▶')
      action.setAttribute('aria-hidden','true')
      copy.append(el('strong','',title),el('span','',sub))
      if(cover){
        const img=el('img')
        img.alt='';img.referrerPolicy='no-referrer';img.decoding='async'
        img.onerror=()=>img.remove()
        img.src=cover;a.append(img)
      }
      a.append(copy,action);rail.append(a)
      return a
    }
    if(song){
      const sec=Math.floor(song.seconds||0)
      const sub=song.playing?'Сейчас играет':'Музыка · '+Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')
      card('resumeSong',song.title,sub,RfCover(song.id),'./music.html#track='+encodeURIComponent(song.id)+'&resume=1','К треку')
    }
    if(game){
      const cover=/^[1-9]\d{0,9}$/.test(game.steam)?'https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/'+game.steam+'/header.jpg':''
      const a=card('resumeGame',game.name,steam?'Открыть в Steam':'Игра · Моя запись',cover,steam?'steam://rungameid/'+game.steam:'#games','Продолжить')
      if(!steam)a.onclick=e=>{
        e.preventDefault()
        const i=list.findIndex(x=>x.kind===2&&x.stage===1&&!x.played&&x.name===game.name&&x.steam===game.steam)
        if(i>=0&&visible())openEntry(i)
      }
    }
    strip.classList.toggle('hasResume',!!count)
    strip.hidden=!rail.childElementCount
    strip.setAttribute('aria-label',count?'Продолжить':'Сериалы')
    if(count)strip.querySelector('h2').textContent='Продолжить'
    else if(strip.querySelector('h2').textContent==='Продолжить')strip.querySelector('h2').textContent=owner?'Продолжить просмотр':'Сериалы'
  }
  const delays=()=>matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'
  function jump(){
    if(!visible()||!loaded){seeking=true;return}
    seeking=false
    panel.scrollIntoView({block:'start',behavior:delays()})
    panel.focus({preventScroll:true})
  }
  shortcut.onclick=jump
  addEventListener('rf-picks',jump)
  addEventListener('hashchange',()=>{if(isShelf())jump()})
  function message(text,recover){
    clearTimeout(clock)
    note.replaceChildren(document.createTextNode(text))
    if(recover){
      const b=el('button','','Вернуть')
      b.type='button';b.onclick=recover;note.append(b)
    }
    clock=setTimeout(()=>note.replaceChildren(),recover?6200:2300)
  }
  function addresses(c){
    if(c.record?.poster?.[0]&&Array.isArray(c.record.poster))return c.record.poster.slice()
    if(!c.id)return []
    if(c.kind===3)return c.audio?[RfCover(c.id)]:['https://i.ytimg.com/vi/'+c.id+'/hqdefault.jpg',RfCover(c.id)]
    if(c.kind===2)return ['https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/'+c.id+'/library_600x900.jpg','https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/'+c.id+'/header.jpg']
    return ['https://images.metahub.space/poster/small/'+c.id+'/img','https://images.metahub.space/poster/medium/'+c.id+'/img']
  }
  function artwork(c,eager=false){
    const area=el('span','pickCover'),im=new Image(),sources=addresses(c)
    const fallback=el('span','pickMono',c.name.slice(0,1))
    fallback.setAttribute('aria-hidden','true');area.append(fallback)
    if(!sources.length)return area
    im.alt='';im.loading=eager?'eager':'lazy';im.decoding='async';im.referrerPolicy='no-referrer'
    im.onload=()=>{
      if(im.naturalWidth<=120&&sources.length){im.src=sources.shift();return}
      if(eager)area.style.setProperty('--art','url('+JSON.stringify(im.currentSrc||im.src)+')')
      im.classList.add('present')
    }
    im.onerror=()=>{if(sources.length)im.src=sources.shift();else im.remove()}
    im.src=sources.shift();area.append(im)
    return area
  }
  function music(c){
    const link=el('a','pickPlay','Слушать')
    link.href='./music.html#track='+encodeURIComponent(c.id)
    link.prepend(glyph('M7 4v16l13-8Z'))
    link.onclick=()=>{box.close()}
    return link
  }
  function pass(c){
    if(!RfTaste.pass(c.key,true)){message('Не удалось скрыть рекомендацию');return}
    box.close()
    undo=c.key
    message('Скрыто · '+c.name,()=>{
      if(undo!==c.key||!RfTaste.pass(c.key,false))return
      used.delete(c.key);draw(true);message('Вернул в подборку')
    })
  }
  function plan(c){
    if(!owner||!RfTaste.ready||!isSynced||locked||!$('merge').hidden||syncBusy&&localStorage.getItem(dirtyKey)){
      message('Дождись синхронизации дневника и попробуй ещё раз')
      box.close();return
    }
    if(!buckets[c.kind]?.some(x=>x.key===c.key)){box.close();draw(true);return}
    const record={name:c.name,kind:c.kind,stage:0,review:'',date:today(),poster:addresses(c),score:0,pickTags:c.tags,pickId:c.id,planMinutes:c.minutes||null}
    try{
      save([record,...list])
      box.close()
      draw(true)
      message('В планах · '+c.name)
    }catch{box.close();message('Не удалось сохранить запись')}
  }
  let plansOnly=false,planned=[]
  const plansBox=$('planDialog')
  function chooseSource(value){
    plansOnly=value
    $('eveNew').setAttribute('aria-pressed',String(!value))
    $('evePlans').setAttribute('aria-pressed',String(value))
    $('planTools').hidden=$('planAny').hidden=!value
    evening.clear()
    draw()
  }
  $('eveNew').onclick=()=>chooseSource(false)
  $('evePlans').onclick=()=>chooseSource(true)
  function readyFor(c){
    if(owner&&isSynced&&!locked&&$('merge').hidden&&(!c||list.includes(c.record)))return true
    message('Дождись синхронизации дневника и попробуй ещё раз.')
    return false
  }
  function editPlan(c){
    plansBox.close();box.close()
    if(!readyFor(c))return
    openEntry(c?list.indexOf(c.record):-1)
    stages(0);planFields()
    if(c?.minutes)$('planMinutes').value=c.minutes
    $('caption').textContent=c?'Из моих планов':'Добавить в планы'
  }
  $('addPlan').onclick=()=>editPlan()
  $('viewPlans').onclick=()=>{
    if(!owner)return
    const exit=el('button','lifeClose','Закрыть')
    exit.onclick=()=>plansBox.close()
    plansBox.replaceChildren(exit,el('h2','','Мои планы'))
    for(const c of planned.flat()){
      const row=el('button','planRow')
      row.append(el('strong','',c.name),el('small','',kinds[c.kind]+(c.kind===2?'':c.minutes?' · '+c.minutes+' мин':' · Указать время')))
      row.onclick=()=>editPlan(c)
      plansBox.append(row)
    }
    plansBox.showModal()
  }
  const evening=RfEvening.mount({
    block:$('evening'),visible,getData:()=>({
      buckets:plansOnly?planned:buckets,library:plansOnly?null:library,loading,plansOnly,
      noMatch:()=>message('Совпадений нет. Смени настрой или уточни время в «Все планы».')
    }),notify:message,
    show:(result,mood,another)=>inspect(result.c,{...result,mood,another})
  })
  function inspect(c,night=null){
    box.classList.toggle('tonight',!!night)
    const cover=artwork(c,true),copy=el('div','pickDetailCopy')
    const close=el('button','pickExit')
    close.type='button';close.setAttribute('aria-label','Закрыть');close.append(glyph('M6 6l12 12M6 18 18 6'))
    close.onclick=()=>box.close()
    const title=el('h2','',c.name);title.id='pickTitle';title.dir='auto'
    const why=el('p','pickWhy')
    const basis=c.common||c.alt
    if(c.source)why.textContent='По твоей оценке «'+c.source+'»'+(basis?' · '+basis:'')
    else why.textContent=c.kind===3?'Ещё не звучало · '+c.reason:'Для знакомства с новым жанром'
    if(night){
      copy.append(el('small','eveKicker',night.mood+'  /  '+(night.queue?.length>1?'Плейлист':kinds[c.kind])))
      copy.append(el('div','eveLength',night.detail))
      if(night.queue?.length>1){
        title.textContent=library.modes.find(m=>m.id===library.tracks[c.id].mode)?.title||'Вечерний микс'
      }
      why.textContent=c.source?c.reason:(c.kind===3?'Собрано из новых треков':c.alias&&c.alias!==c.name?c.alias:'')
    }else copy.append(el('small','',kinds[c.kind]+(c.year?' · '+c.year:'')))
    if(c.record)why.textContent='Из моих планов'+(c.source?' · '+c.reason:'')
    copy.append(title)
    if(night?.queue?.length>1)copy.append(el('p','eveFirst','Сначала · '+c.name))
    if(c.alt)copy.append(el('p','pickGenres',c.alt))
    if(why.textContent)copy.append(why)
    const actions=el('div','pickActions')
    if(c.record){
      const start=el('button','pickPlan',c.kind===2?'Уже играю':'Уже смотрю')
      start.onclick=()=>{
        box.close()
        if(!readyFor(c))return
        try{
          save(list.map(r=>r===c.record?{...r,stage:1,date:today()}:r))
          draw(true);message('Сейчас · '+c.name)
        }catch{message('Не удалось изменить статус')}
      }
      const edit=el('button','','Изменить')
      edit.onclick=()=>editPlan(c)
      actions.append(start,edit)
    }else if(c.kind===3){
      const link=music(c)
      if(night)link.eveningQueue=night.queue
      actions.append(link)
    }
    else{
      const later=el('button','pickPlan','＋ В планы')
      later.onclick=()=>plan(c)
      const rate=el('button','','Оценить')
      rate.onclick=()=>{
        box.close()
        if(!isSynced||locked||!$('merge').hidden){message('Дождись синхронизации дневника');return}
        openEntry(-1)
        $('kind').selectedIndex=c.kind;stages(2)
        $('name').value=c.name;selected=addresses(c)
        const picture=img(...selected);picture.width=55;picture.height=78;$('choices').append(picture)
        $('caption').textContent='Моя оценка'
        $('feelEntry').querySelector('button').focus()
      }
      const site=el('a','pickOut',c.kind===2?'Steam ↗':'IMDb ↗')
      site.href=c.kind===2?'https://store.steampowered.com/app/'+c.id+'/':'https://www.imdb.com/title/'+c.id+'/'
      site.target='_blank';site.rel='noopener noreferrer'
      actions.append(later,rate,site)
    }
    const hide=el('button','pickPass','Не предлагать');hide.onclick=()=>pass(c)
    copy.append(actions)
    if(night){
      const nav=el('div','eveFooter')
      if(night.another){
        const next=el('button','eveAgain','Другой вариант')
        next.prepend(glyph('M20 5v6h-6 M20 11a8 8 0 1 0-1.6 6'))
        next.onclick=night.another
        nav.append(next)
      }
      if(!c.record)nav.append(hide)
      if(nav.childElementCount)copy.append(nav)
    }else copy.append(hide)
    box.replaceChildren(close,cover,copy)
    if(!box.open)box.showModal()
    else (copy.querySelector('.eveAgain')||close).focus({preventScroll:true})
    box.scrollTop=0
  }
  function card(c,i){
    const block=el('div','pickItem')
    block.dataset.kind=c.kind
    block.dataset.key=c.key
    block.style.setProperty('--wait',i*50+'ms')
    const main=el('button','pickMain')
    main.type='button';main.onclick=()=>inspect(c)
    const title=el('strong','',c.name);title.dir='auto'
    main.setAttribute('aria-label',kinds[c.kind]+' · '+c.name+' · '+c.reason)
    const pic=artwork(c)
    const kind=el('span','pickKind',kinds[c.kind]+(c.year?' · '+c.year:''))
    const why=el('span','pickReason',c.reason);why.title=c.reason
    main.append(pic,kind,title,el('span','pickSub',c.alt||c.alias||kinds[c.kind]),why)
    const action=c.kind===3?music(c):el('button','pickAdd')
    if(c.kind!==3){
      action.type='button'
      action.append(glyph('M5 12h14M12 5v14'))
      action.setAttribute('aria-label','В планы · '+c.name);action.title='В планы';action.onclick=()=>plan(c)
    }else action.setAttribute('aria-label','Слушать · '+c.name)
    const hide=el('button','pickDismiss')
    hide.append(glyph('M6 6l12 12M6 18 18 6'))
    hide.setAttribute('aria-label','Не предлагать · '+c.name);hide.title='Не предлагать'
    hide.onclick=()=>pass(c)
    block.append(main,action,hide);return block
  }
  function choose(){
    const available=buckets.map((bucket,i)=>category<0||category===i?bucket.filter(c=>!used.has(c.key)):[])
    const batch=[]
    if(loading&&!library&&category===-1){
      for(const rows of available.slice(0,3))if(rows.length)batch.push(rows[0])
      return batch
    }
    while(batch.length<4&&available.some(b=>b.length)){
      for(const rows of available){
        if(!rows.length||batch.length>=4)continue
        const i=rows.findIndex(c=>c.kind!==3||!batch.some(x=>x.alt===c.alt))
        batch.push(rows.splice(Math.max(i,0),1)[0])
      }
    }
    return batch
  }
  function draw(force=false){
    const show=visible()
    resumeMedia()
    panel.hidden=shortcut.hidden=!show
    if(!show){evening.clear();return}
    if(!loaded){
      if(!loading)load()
      return
    }
    const day=today()
    if(day!==renderedDay){used.clear();renderedDay=day}
    const ratings=RfTaste.scores()
    const shows=[...document.querySelectorAll('.tvShows a[data-series]')].map(a=>({kind:1,name:a.querySelector('strong')?.textContent||'',poster:[a.querySelector('img')?.src||'']}))
    const blocked=k=>applied.has(k)||RfTaste.ignored(k)
    buckets=RfPicks.rank({catalog:inventory,entries:list,shows,library,ratings,day,blocked})
    planned=plansOnly?RfPicks.rank({catalog:inventory,entries:list,shows:[],day,plansOnly:true}):[]
    const size=list.filter(r=>r.stage===0&&!r.played).length
    $('planCount').textContent=size||''
    $('viewPlans').hidden=!size
    $('evening').hidden=plansOnly&&!size
    const help=$('planHelp')
    help.hidden=!plansOnly||size>0&&!planned.flat().some(c=>c.kind<2&&!c.minutes)
    help.textContent=size?'Время неизвестно у части записей. Выбери «Без лимита» или добавь минуты в «Все планы».':'Пока пусто. Добавь свой вариант или нажми «＋» у рекомендации ниже.'
    const count=buckets.reduce((n,b,i)=>n+(category<0||i===category?b.length:0),0)
    shown=choose()
    if(!shown.length&&count){used.clear();shown=choose()}
    const next=count>shown.length
    more.hidden=!next
    more.querySelector('span').textContent=count>shown.length+used.size?'Другие':'Сначала'
    const key=shown.map(x=>x.key+x.reason).join('|')
    if(last!==key||force){
      grid.replaceChildren(...shown.map(card))
      last=key
    }
    const hasSignal=shown.some(c=>c.source)
    prompt.textContent=!shown.length&&loading?'Подбираю по твоим оценкам…':shown.length?(hasSignal?'':category===3?'Оцени пару треков, чтобы настроить подборку.':'Новые для тебя. Оцени понравившееся, чтобы уточнить рекомендации.'):
      (category===3?(library?'Ты уже слышал все доступные треки.':'Музыка временно недоступна.'):'Здесь пока нет новых вариантов.')
    prompt.hidden=!prompt.textContent
    $('retryPicks').hidden=loading||!!library&&inventory.length>0
    evening.update()
    if(seeking)requestAnimationFrame(jump)
  }
  async function load(){
    if(loading||!owner)return
    const id=epoch
    loading=true
    // Local seeds can render before slower optional clocks or catalog providers.
    const calls=[
      fetch('./starts12.json?v=night14',{signal:AbortSignal.timeout(8500)}).then(r=>r.json()),
      RfTV.send({music:'catalog'}),RfTV.send({music:'state'})
    ]
    if(!loaded){
      calls[0].then(seeds=>{
        if(id!==epoch||!owner||loaded||!Array.isArray(seeds))return
        inventory=seeds
        loaded=Date.now()
        draw()
      }).catch(()=>{})
    }
    const [seeds,daily,audio]=await Promise.allSettled(calls)
    if(id!==epoch||!owner)return
    loading=false
    if(seeds.value||daily.value?.items)inventory=[...(seeds.value||[]),...(daily.value?.items||[])]
    if(audio.value)library=audio.value
    loaded=Date.now()
    draw(true)
  }
  function update(){
    if(!owner)return
    if(visible()&&loaded&&Date.now()-loaded>1800000)load()
    draw()
  }
  bar.onclick=e=>{
    const button=e.target.closest('button')
    if(!button)return
    category=Number(button.dataset.kind)
    for(const b of bar.children)b.setAttribute('aria-pressed',String(b===button))
    used.clear();draw(true)
  }
  more.onclick=()=>{
    for(const item of shown)used.add(item.key)
    draw(true)
  }
  $('retryPicks').onclick=load
  window.addEventListener('rf-office',e=>{
    if(owner===!!e.detail?.office)return
    owner=!!e.detail?.office
    epoch++
    if(!owner){
      lastSong=null;resumeMedia()
      evening.clear()
      plansBox.close();plansBox.replaceChildren();planned=[];plansOnly=false
      $('eveNew').setAttribute('aria-pressed','true');$('evePlans').setAttribute('aria-pressed','false')
      $('planCount').textContent='';$('planTools').hidden=$('planAny').hidden=$('planHelp').hidden=true
      $('evening').hidden=false
      panel.hidden=shortcut.hidden=true
      loaded=0;loading=false;library=null;inventory=[];shown=[];buckets=[]
      used.clear();applied.clear();grid.replaceChildren();box.close();box.replaceChildren()
      note.replaceChildren();last=''
    }else update()
  })
  for(const name of ['rf-ready','rf-draw','rf-taste','rfhub','rfpage','pageshow'])addEventListener(name,update)
  addEventListener('rf-track',()=>{
    const now=window.rfSoundbar?.nowPlaying?.()
    if(owner&&now?.id)lastSong={...now,playing:false}
    resumeMedia()
    if(now?.id&&now.playing){applied.add('3-'+now.id);update()}
  })
  addEventListener('online',()=>{if(visible())load()})
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)update()})
  new MutationObserver(update).observe(document.querySelector('.tvShows'),{childList:true})
})()
