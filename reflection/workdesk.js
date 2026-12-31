// Owner-only search across the last server scan. Queries stay in this tab.
globalThis.RfWorkdesk=(()=>{
  const rub=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2})
  const zone='Asia/Vladivostok'
  const stamp=(at,full=false)=>new Date(at*1000).toLocaleString('ru-RU',{
    timeZone:zone,hour:'2-digit',minute:'2-digit',...(full?{day:'numeric',month:'short'}:{})})
  const fresh=(at,now)=>Number.isFinite(at)&&now>=at&&now-at<=5400
  const channel={kw:'Kwork',hh:'hh.ru',email:'Почта',tg:'Telegram'}
  const names={exam:'Выполнить задание',prepare:'Подготовиться к этапу',meeting:'Собеседование',form:'Заполнить анкету',offer:'Рассмотреть предложение',suggested:'Уточнить условия',waiting:'Ждём ответ',submitted:'Анкета отправлена',defer:'Вернуться позже',work:'В работе'}
  const instructions={
    exam:'Проверь срок, формат сдачи и критерии приёмки в письме.',
    prepare:'Открой приглашение, проверь материалы и срок. Подготовь один пример своей работы.',
    meeting:'Проверь время и ссылку в приглашении. Подготовь вопросы об оплате и графике.',
    form:'Проверь обязательные поля и контакты. Перед отправкой перечитай ответы.',
    offer:'Сверь оплату, обязанности и график в предложении.',
    suggested:'Сравни требования с опытом и уточни график до ответа.'
  }
  const fold=s=>String(s||'').trim().toLowerCase().replaceAll('ё','е')
  const iconPath={
    search:'M18 18l4 4 M20 11a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
    cal:'M6 4h12q3 0 3 3v12q0 2-3 2H6q-3 0-3-2V7q0-3 3-3M7 2v5m10-5v5M3 10h18m-14 5h3m4 0h3m-10 3h3',
    arrow:'M4 12h16m-7-7 7 7-7 7',
    close:'M5 5l14 14m0-14L5 19',
  }
  function icon(key){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
    const line=document.createElementNS(svg.namespaceURI,'path')
    svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true')
    line.setAttribute('d',iconPath[key]);svg.append(line)
    return svg
  }
  function listFor(income,now){
    const hh=income.board?.discovery
    const checked=income.feed?.checks?.kw
    const seen=new Set(),rows=[]
    for(const src of ['kw','hh']){
      const at=src==='hh'?hh?.at:checked
      if(!fresh(at,now))continue
      const pool=src==='hh'?hh.items:income.feed?.items
      for(const row of pool||[]){
        if(!row||typeof row.title!=='string'||!row.title.trim()||seen.has(row.id))continue
        if(!/^(kw|hh)-[0-9]{1,16}$/.test(row.id)||!row.id.startsWith(src+'-'))continue
        if(src==='kw'&&(!(row.expires>now)||['history','closed'].includes(row.delivery)||income.manager?.recent?.[row.id]))continue
        const url=(src==='hh'?'https://hh.ru/vacancy/':'https://kwork.ru/projects/')+row.id.slice(3)
        seen.add(row.id)
        rows.push({...row,src,url})
      }
    }
    return rows
  }
  function agenda(board,now){
    const time=r=>Number.isSafeInteger(r.slot)&&r.slot>0?r.slot:0
    const rows=(board?.queue||[]).map(r=>{
      const stage=r.state==='meeting'?'meeting':r.next||r.state
      return {...r,stage,slot:stage==='meeting'?time(r):0}
    })
    for(const job of board?.sent||[]){
      if(!['meeting','offer'].includes(job.stage)||rows.some(r=>fold(r.name)===fold(job.name)))continue
      rows.push({name:job.name,stage:job.stage,src:job.source})
    }
    const priority=['meeting','offer','exam','prepare','form','suggested']
    const index=r=>priority.indexOf(r.stage)
    const active=rows.filter(r=>index(r)>=0&&(!r.slot||r.slot>=now))
      .sort((a,b)=>index(a)-index(b)||(a.slot||Infinity)-(b.slot||Infinity))
    return {active,other:rows.filter(r=>!active.includes(r))}
  }
  function render({el,button,link,ui,income,sync,practice,sessions}){
    const now=Math.floor(Date.now()/1000)
    const board=income.board||{}, feed=income.feed
    const rows=listFor(income,now)
    const state=ui.desk??={text:'',query:'',scope:'',limit:5}
    const root=el('section','wd')
    root.setAttribute('aria-label','Поиск и ближайшие дела')
    const finder=el('div','wdFinder')
    const form=el('form','wdForm'),input=el('input')
    input.type='search';input.placeholder='Навык, должность или проект';input.maxLength=100
    input.setAttribute('aria-label','Поиск по заказам и вакансиям')
    input.autocomplete='off'
    input.value=state.text
    input.oninput=()=>{state.text=input.value}
    const search=el('button','wdSubmit','Найти')
    search.type='submit'
    form.append(icon('search'),input,search)
    const head=el('div','wdHead')
    head.append(el('h3','','Поиск работы'))
    const info=el('details','wdHow')
    info.open=!!state.help
    info.ontoggle=()=>{if(info.isConnected)state.help=info.open}
    info.append(el('summary','','Как работает поиск'),el('p','','«Найти» загружает последнюю подборку сервера и ищет в названиях и навыках. Нажми Kwork или hh.ru, чтобы искать на одной площадке. Без запроса увидишь всю подборку.'),el('p','','Время на карточках показано по Хабаровску. Скрываем обработанные объявления и подборки старше 90 минут. Поиск не отправляет отклики и не расходует коннекты.'))
    head.append(info)
    finder.append(head,form)
    const sources=el('div','wdSources')
    const result=el('section','wdMatches')
    result.hidden=true
    const outside=(text,href)=>{
      const a=el('a','wdLink',text+' ↗')
      a.href=href;a.target='_blank';a.rel='noopener noreferrer'
      return a
    }
    const when=src=>src==='kw'?feed?.checks?.kw:board.discovery?.at
    const valid=src=>fresh(when(src),Math.floor(Date.now()/1000))&&(src==='kw'?Array.isArray(feed?.items):Array.isArray(board.discovery?.items))
    const status=src=>{
      const at=when(src)
      if(!valid(src))return at?'Проверка устарела · '+stamp(at,true):'Нет свежей сводки'
      const n=rows.filter(r=>r.src===src).length
      return 'В подборке '+n+' · '+stamp(at)
    }
    const gate=income.manager?.gates||{}
    const blockers={captcha:'Пройди CAPTCHA на сайте, чтобы возобновить отклики.',login:'Войди на площадку для откликов.',hold:'Нужна ручная проверка отклика.',paused:'Автоотклики на паузе.',reserve:'Последний коннект оставлен в резерве.',stale:'Баланс ещё не подтверждён.'}
    const buttons={}
    for(const src of ['kw','hh']){
      const card=button('','wdSource '+src,()=>run(src))
      card.setAttribute('aria-controls','wdMatches')
      const line=el('span','wdBrand')
      line.append(el('b','',src==='kw'?'K':'hh'),el('strong','',channel[src]),icon('arrow'))
      const task=src==='kw'?'Найти заказы':'Найти вакансии'
      card.setAttribute('aria-label',task+' · '+channel[src])
      card.append(line,el('span','wdTask',task),el('span','wdTime',status(src)))
      const note=blockers[gate[src]]
      if(note)card.append(el('span','wdWarning',note))
      buttons[src]=card
      sources.append(card)
    }
    finder.append(sources)
    const otherSites=el('div','wdExtra')
    otherSites.append(outside('Биржа Kwork','https://kwork.ru/projects'),outside('Войти на hh.ru','https://hh.ru/account/login'),link('Все площадки','vacancies'))
    finder.append(otherSites)
    const {active,other}=agenda(board,now)
    const cal=el('section','wdCalendar')
    const top=el('div','wdHead')
    top.append(icon('cal'),el('h3','','Ближайшие дела'))
    cal.append(top)
    function taskLine(r){
      const item=el('div','wdEvent')
      const date=r.slot?stamp(r.slot,true)+' · Хабаровск':r.when
      const title=r.slot&&r.slot<now?'Встреча прошла':names[r.stage]||'Проверить статус'
      item.append(el('small','',[channel[r.src]||r.src,title].filter(Boolean).join(' · ')),el('strong','',r.name))
      if(date)item.append(el('span','wdDate',date))
      if(sessions?.teach(r))item.append(sessions.exercise(r,true))
      return item
    }
    const first=active[0]
    if(first){
      const item=taskLine(first)
      item.append(el('p','',instructions[first.stage]))
      cal.append(item)
    }else{
      const item=el('div','wdEvent')
      item.append(el('small','','Расписание'),el('strong','',income.board?'Нет ближайших встреч и заданий':'Расписание пока недоступно'))
      item.append(el('p','',income.board?'Новые приглашения и задания появятся здесь после проверки почты и откликов.':'Открой входящие в центре работы, чтобы проверить приглашения.'))
      cal.append(item)
    }
    const actions=el('div','wdActions')
    const inbox=link(first?'Открыть приглашение во входящих':'Входящие','inbox')
    actions.append(inbox)
    if(sessions)actions.append(sessions.reminder)
    cal.append(actions)
    const all=el('details','wdTimeline')
    const meetings=active.filter(r=>r.stage==='meeting').length
    const waiting=other.filter(r=>['waiting','submitted'].includes(r.stage)).length
    all.open=!!state.expanded
    all.ontoggle=()=>{if(all.isConnected)state.expanded=all.open}
    all.append(el('summary','',income.board?'Встречи · '+meetings+'　Жду ответа · '+waiting:'Ответы и встречи'))
    if(!meetings)all.append(el('p','',income.board?'Встреч с подтверждённым статусом пока нет.':'Нет данных о встречах.'))
    for(const r of [...active.slice(1),...other])all.append(taskLine(r))
    all.append(link('История откликов','sent'))
    cal.append(all)
    result.id='wdMatches'
    result.setAttribute('aria-label','Результаты поиска')
    root.append(finder,cal,result)
    function results(){
      for(const src of ['kw','hh'])buttons[src].setAttribute('aria-pressed',String(state.scope===src))
      result.replaceChildren()
      result.hidden=!state.scope
      if(result.hidden)return
      const all=state.scope==='all'
      const terms=fold(state.query).split(/\s+/).filter(Boolean)
      const filtered=rows.filter(r=>(all||r.src===state.scope)&&valid(r.src)&&
        (r.src!=='kw'||r.expires>Date.now()/1000)&&terms.every(t=>fold([r.title,r.role,channel[r.src]].join(' ')).includes(t)))
      const title=el('div','wdHead')
      const heading=el('h3','',(all?'Результаты':channel[state.scope])+' · '+filtered.length)
      heading.tabIndex=-1
      const close=button('','wdClose',()=>{state.scope='';results();input.focus()})
      close.setAttribute('aria-label','Закрыть результаты');close.append(icon('close'))
      title.append(heading,close)
      result.append(title)
      const hint=el('p','wdQuery',(state.query?'По запросу «'+state.query+'» · ':'')+'Из последней подборки сервера')
      hint.setAttribute('role','status')
      result.append(hint)
      for(const src of ['kw','hh'])if((all||state.scope===src)&&!valid(src))result.append(el('p','wdQuery',channel[src]+' · '+status(src)+'. Проверь площадку напрямую.'))
      if(!filtered.length)result.append(el('p','wdNone',terms.length?'Совпадений нет. Попробуй более короткий запрос или открой площадку.':'Свежих карточек с такими условиями пока нет.'))
      for(const row of filtered.slice(0,state.limit)){
        const url=outside(row.title,row.url)
        const line=el('article','wdHit')
        const note=row.src==='hh'?row.flags?.join(' · '):row.review||(row.restricted?'Проверь условия доступа':'')
        const budget=row.src==='kw'?(row.cap?'до '+rub.format(row.cap)+' ₽':'Бюджет не указан'):''
        line.append(el('small','',[channel[row.src],row.role,budget].filter(Boolean).join(' · ')),url)
        if(note)line.append(el('p','',note))
        if(row.src==='kw'&&row.restricted&&practice){
          const [exercise,,href]=practice(row)
          const learn=el('details','wdStudy')
          learn.append(el('summary','','Что потренировать'),el('p','',exercise),outside('Открыть упражнение',href))
          line.append(learn)
        }
        if(row.src==='hh'&&sessions)line.append(sessions.exercise(row,sessions.teach(row)),sessions.skills(row))
        result.append(line)
      }
      if(filtered.length>state.limit)result.append(button('Ещё '+Math.min(filtered.length-state.limit,5),'wdMore',()=>{
        const n=state.limit;state.limit+=5;results();result.querySelectorAll('.wdHit > a')[n]?.focus()
      }))
      const routes=el('div','wdExtra')
      if(all||state.scope==='kw')routes.append(outside('Открыть биржу Kwork','https://kwork.ru/projects'))
      if(all||state.scope==='hh'){
        const query=new URLSearchParams({text:state.query,order_by:'publication_time',area:'113',work_format:'REMOTE'})
        routes.append(outside('Искать удалённо на hh.ru','https://hh.ru/search/vacancy?'+query))
        query.delete('work_format');query.set('area','102')
        routes.append(outside('Искать в Хабаровске','https://hh.ru/search/vacancy?'+query))
      }
      result.append(routes)
    }
    async function run(scope){
      if(state.running)return
      state.scope=scope;state.query=input.value.trim();state.limit=5
      results()
      state.running=true
      search.textContent='Ищу…';root.setAttribute('aria-busy','true')
      const ok=await sync()
      state.running=false
      if(!root.isConnected)return
      root.removeAttribute('aria-busy');search.textContent='Найти'
      if(!ok&&state.scope)result.querySelector('.wdQuery').textContent='Не удалось обновить подборку. Показаны последние доступные данные.'
      if(state.scope)reveal()
    }
    function reveal(){
      result.querySelector('h3')?.focus({preventScroll:true})
      result.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
    }
    form.onsubmit=e=>{e.preventDefault();run('all')}
    results()
    if(state.running&&state.scope)requestAnimationFrame(()=>{if(root.isConnected)reveal()})
    return root
  }
  return {render,agenda,listFor}
})()
