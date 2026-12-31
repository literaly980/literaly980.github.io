// Live artwork for Моё. All sources already belong to this page or its player.
window.RfPortals=(()=>{
  function element(tag,cls,text){
    const node=document.createElement(tag)
    node.className=cls
    if(text)node.textContent=text
    return node
  }
  const steamBase='https://shared.fastly.steamstatic.com/store_item_assets/steam/apps/'
  const badge=()=>{
    const label=element('span','onNow')
    const pulse=element('span','beats')
    pulse.setAttribute('aria-hidden','true')
    for(let i=0;i<4;i++)pulse.append(document.createElement('i'))
    label.append(pulse,element('span','stateText'))
    return label
  }
  function mount(root,tiles){
    const scene=root.querySelectorAll('.tileScene i')
    const data=new Map()
    const primary={}
    let radio,frame,lastLocal,mutedEcho=''
    for(const [index,tile] of tiles.entries()){
      primary[tile.dataset.go]=tile
      const title=tile.querySelector('.tileName')
      const meta=element('span','tileInfo'),label=badge()
      const info=element('span','tileCopy')
      info.append(title,meta)
      tile.append(label,info)
      data.set(tile,{meta,label,image:tile.querySelector('.tileArt'),bg:scene[index]})
      tile.style.setProperty('--delay',index*46+'ms')
      tile.addEventListener('pointermove',ev=>{
        if(ev.pointerType!=='mouse'||root.dataset.view==='work')return
        const rect=tile.getBoundingClientRect()
        tile.style.setProperty('--mx',((ev.clientX-rect.x)/rect.width-.5)*-10+'px')
        tile.style.setProperty('--my',((ev.clientY-rect.y)/rect.height-.5)*-8+'px')
      })
      tile.addEventListener('pointerleave',()=>{
        tile.style.removeProperty('--mx');tile.style.removeProperty('--my')
      })
    }
    function clearImages(item){
      for(const img of item.image.querySelectorAll('img'))img.remove()
      item.bg.replaceChildren()
    }
    async function paintArt(item,id,photos){
      if(!photos.length){clearImages(item);return}
      for(const url of photos){
        if(!url||(!url.startsWith('data:image/svg+xml;charset=utf-8,')&&!/^https:\/\/|^\.\/[a-z0-9-]+\.jpg$/i.test(url)))continue
        const img=new Image()
        img.alt='';img.referrerPolicy='no-referrer';img.decoding='async'
        img.className='coverPhoto';img.src=url
        try{await img.decode()}catch{if(id!==item.photo)return;continue}
        if(id!==item.photo)return
        if(img.naturalWidth<=120)continue
        const bg=img.cloneNode()
        const previous=[...item.image.querySelectorAll('img'),...item.bg.children]
        item.image.append(img);item.bg.append(bg)
        setTimeout(()=>previous.forEach(node=>node.remove()),620)
        return
      }
      if(item.photo===id)clearImages(item)
    }
    function update(key,title='',sub='',state='',photos=[],variant=''){
      const tile=primary[key],item=data.get(tile)
      const content=JSON.stringify([title,sub,state,variant])
      if(item.content!==content){
        item.content=content
        const shown=!!(title||sub)
        item.meta.replaceChildren()
        if(title)item.meta.append(element('strong','',title))
        if(sub)item.meta.append(element('small','',sub))
        tile.classList.toggle('hasInfo',shown)
        tile.classList.toggle('onStream',!!state)
        tile.dataset.variant=variant
        item.label.querySelector('.stateText').textContent=state
        tile.title=[title,sub].filter(Boolean).join(' · ')
      }
      const photo=photos.join('|')
      if(item.photo!==photo){
        item.photo=photo
        paintArt(item,photo,photos)
      }
    }
    function render(){
      frame=0
      const {show,game}=window.RfTV?.activity?.()||{}
      const current=show?.live
      const head=document.querySelector('#rfNow .tvHead h2')
      const heading=document.getElementById('rfNow').classList.contains('hasResume')?'Продолжить':current?'Сейчас смотрю':document.body.classList.contains('author')?'Продолжить просмотр':'Сериалы'
      if(head.textContent!==heading)head.textContent=heading
      if(root.dataset.view==='work')return
      const tv={sop:'194/486526',dead:'4/12055'}[show?.id]
      const tvArt=tv?['https://static.tvmaze.com/uploads/images/original_untouched/'+tv+'.jpg']:[]
      if(/^tt\d+$/.test(show?.art))tvArt.push('https://images.metahub.space/poster/small/'+show.art+'/img')
      if(show)update('watch',show.title,show.season+' сезон · '+show.episode+' серия'+(show.hidden?' · Скрыто':''),current?'Смотрю':'',tvArt,show.id)
      else update('watch')
      const film=list.find(x=>x.kind===0&&x.stage===1)||list.filter(x=>x.kind===0&&x.stage===2)
        .sort((a,b)=>b.date.localeCompare(a.date))[0]
      if(film){
        const src=Array.isArray(film.poster)?film.poster.filter(Boolean):[]
        const detail=film.stage===1?'В процессе':film.score?RfFeeling.label(film.score):'Посмотрел'
        update('movies',film.name,detail,'',film.name==='Духless'?[]:src)
      }else update('movies')
      const local=window.rfSoundbar?.nowPlaying?.()
      const owner=document.body.classList.contains('author')
      if(owner&&lastLocal&&!local)mutedEcho=lastLocal
      lastLocal=local?.id
      const song=local||(radio?.id!==mutedEcho?radio:null)
      if(song){
        const yt=/^[\w-]{11}$/.test(song.id)
        const hue=Array.from(song.id).reduce((n,c)=>(n*31+c.charCodeAt(0))%360,0)
        primary.music.style.setProperty('--hue',hue+'deg')
        const photo=yt?['https://i.ytimg.com/vi/'+song.id+'/hqdefault.jpg','https://i.ytimg.com/vi/'+song.id+'/mqdefault.jpg',RfCover(song.id)]:[RfCover(song.id)]
        update('music',song.title,(local&&!local.playing?'Пауза · ':'')+(song.artist||''),local&&!local.playing?'':local&&!owner?'Плеер':'Слушаю',photo,'song')
      }else update('music','Три подборки','Фокус, ларп и чил')
      const shared=guestTitles.find(x=>x.poster?.[0])
      const finished=list.find(x=>x.kind===2&&x.stage===2&&!x.played&&x.poster?.[0])||shared
      if(game){
        const url=steamBase+game.id+'/'
        update('games',game.title,'Steam','Играю',[url+'library_600x900.jpg',url+'library_hero.jpg',url+'header.jpg'],'steam')
      }else if(finished)update('games',finished.name,'Пройдено','',finished.poster,finished.name.includes('Beyond')?'beyond':'shelf')
      else update('games','Мои игры','Steam')

    }
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(render)}
    for(const type of ['rf-activity','rf-track','rf-draw','pageshow','online'])addEventListener(type,schedule)
    document.addEventListener('visibilitychange',schedule)

    schedule()
    return {radio:track=>{
      if(!track||track.id!==mutedEcho)mutedEcho=''
      radio=track;schedule()
    }}
  }

  // This markup is created after owner verification and removed on sign-out.
  const cards={
    vacancies:['Вакансии','В центре работы','M3 7h18v13H3z M8 7V4h8v3 M3 11q9 5 18 0 M12 11v4'],
    sent:['Отклики','Мои заявки','M3 10 21 3l-6 18-4-7zM11 14 21 3'],
    inbox:['Переписка','Ответы заказчиков','M4 4h16v13H10l-6 4z M8 9h8 M8 13h5'],
    income:['Доход','Заработок и выплаты','M3 19V5 M3 19h18 M6 14l5-6 4 3 6-7 M15 4h6v6'],
    find:['На сегодня','План работы','M4 5h16v16H4z M4 10h16 M8 3v4 M16 3v4 M9 15l2 2 4-4'],
    internships:['Стажировки','Начало карьеры','M2 9l10-5 10 5-10 5z M6 12v5q6 5 12 0v-5 M22 9v8'],
    resumes:['Резюме','Опыт и навыки','M5 3h10l4 4v14H5z M14 3v5h5 M9 12h6 M9 16h4'],
    kwork:['Kwork','Заказы на бирже','M5 4v16 M19 4 5 15 M11 10l8 10'],
    lolz:['Lolz','Заказы на бирже','M6 4v15h13 M12 4h7v7 M19 4l-8 8'],
    chat:['Работа и заработок','Открыть чат в Codex','M3 6h18v12H3z M7 10l2 2-2 2 M12 14h4']
  }
  function work(panel,rows,link){
    const head=element('div','jobHero')
    const heading=element('h2','','Поиск работы')
    const form=element('form','jobSearch')
    form.action='https://hh.ru/search/vacancy'
    form.target='_blank';form.rel='noopener noreferrer'
    const input=element('input','')
    input.name='text';input.type='search';input.maxLength=120
    input.setAttribute('aria-label','Профессия или навык для поиска на hh.ru')
    input.placeholder='Профессия или навык'
    const button=element('button','','Найти на hh.ru ↗')
    button.type='submit'
    form.append(input,button)
    const grid=element('div','jobGrid')
    head.append(heading,form)
    const byName=new Map(rows.map(row=>[row.url.startsWith('codex:')?'chat':row.url.split('#')[1],row]))
    for(const [id,[title,description,path]] of Object.entries(cards)){
      const row=byName.get(id)
      if(!row)continue
      const a=link('',row.url,id!=='chat')
      a.dataset.job=id
      a.className=id==='vacancies'?'vacancy':''
      a.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="'+path+'"/></svg>'
      a.append(element('strong','',title),element('small','',description))
      if(id==='chat')head.append(a)
      else grid.append(a)
    }
    const tools=element('details','workTools')
    tools.append(element('summary','','Поиск, отклики и другие инструменты'),head,grid)
    panel.append(tools)
  }
  function workKeys(panel,e){
    const item=e.target.closest('.jobGrid a')
    if(!item||!['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key))return
    const links=[...panel.querySelectorAll('.jobGrid a')]
    const cols=links.filter(a=>a.offsetTop===links[0].offsetTop).length
    const offset={ArrowUp:-cols,ArrowDown:cols,ArrowLeft:-1,ArrowRight:1}[e.key]
    e.preventDefault()
    links[(links.indexOf(item)+offset+links.length)%links.length].focus()
  }
  return {mount,work,workKeys}
})()
