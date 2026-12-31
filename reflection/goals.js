// Owner notebook. Store only a versioned encrypted document, never a local copy of work totals.
;(() => {
  const area=$('lifeGoals'), dialog=$('lifeDialog'), encoder=new TextEncoder()
  const types=['Заработать','Накопить','Сделать']
  const sources=['Все оплаты','Только заказы','Только биржи']
  const rub=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽'
  const day=()=>new Date(Date.now()+36000000).toISOString().slice(0,10)
  const first=()=>day().slice(0,8)+'01'
  let chartState={}
  const paceStates=new Map()
  let clientBook=RfClients.book(),clientUI={},jumpToClients=false
  let discreet=false
  const dateLabel=d=>new Date(d+'T12:00Z').toLocaleDateString('ru-RU',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'})
  const el=(tag,cls='',text='')=>{
    const x=document.createElement(tag)
    x.className=cls;x.textContent=text;return x
  }
  function button(text,cls,fn){
    const b=el('button',cls,text);b.type='button';b.onclick=fn
    return b
  }
  function link(text,route){
    const a=el('a','lifeRoute',text+' ↗')
    a.href=office+'#'+route;a.target='_blank';a.rel='noopener noreferrer'
    return a
  }
  let office='',key,epoch=0,rev=0,goals=[],income=null,selectedId='',ready=false,reading=false,saving=false,error='',editRev
  let alertGoal='',market='',openJobs=false,showLimited=false
  const marketHosts={kw:'kwork.ru',fr:'freelance.ru',fl:'www.fl.ru',fj:'www.freelancejob.ru',lz:'lolz.team'}
  function offer(job,now){
    if(!/^(kw|fr|fl|fj|lz)-\d+$/.test(job.id)||!Number.isFinite(job.cap)||job.cap<0||!Number.isFinite(job.expires)||job.expires<=now)return
    const channel=job.id.split('-')[0]
    const url=job.url||(channel==='kw'?'https://kwork.ru/projects/'+job.id.slice(3):'')
    try{if(new URL(url).origin!=='https://'+marketHosts[channel])return}catch{return}
    return {...job,channel,url}
  }
  function pitchFor(p){
    if(/лендинг|посадочн.{0,4} страниц/i.test(p.title)){
      const school=/школ|курс|урок/i.test(p.title)
      return ['Проверь первый экран и запись с телефона.',
        'Здравствуйте! По задаче «'+p.title+'» предложил бы начать с одного экрана для телефона. '+
        (school?'На нём можно показать, для кого занятия, как они проходят и как записаться на знакомство. ':'На нём можно показать предложение и одно понятное действие для посетителя. ')+
        'Какие тексты и фото уже есть? Подскажите, куда должна приходить заявка и входит ли подключение формы в объём работ?',
        './cases/college.html']
    }
    if(/excel|таблиц|прайс/i.test(p.title)&&/провер|сравн|свер|бот/i.test(p.title))return [
      'Сверь две книги с одинаковым итогом и разными ценами.',
      'Здравствуйте! Сначала проверю, нет ли пустых и повторяющихся ключей. Сопоставлю строки по артикулу, даже если их переставили. Например, при общем итоге 4 150 ₽ одна цена может вырасти на 140 ₽, а другая снизиться на столько же. В отчёте отмечу лист, адреса ячеек, разницу и влияние на итог. Подозрительные формулы отделю от подтверждённых ошибок. Проверку проведу на копиях. Какие форматы книг нужно поддержать?',
      './price/#balance']
    if(p.role==='Таблицы')return ['Проверь, как выгружать каталог без дублей.','Здравствуйте! Какие поля и формат результата нужны? Могу начать с небольшого образца, проверить дубли и пропуски перед обработкой всего объёма. Для оценки достаточно пары обезличенных строк.','./cases/catalog.html']
    if(p.role==='Тестирование')return ['Проверь один сценарий на телефоне и ПК.','Здравствуйте! Какой сценарий важнее проверить первым и на каких устройствах? Для каждой проблемы укажу шаги, ожидаемый и фактический результат, приложу снимок без личных данных. Есть ли тестовый доступ?','./price/#order/qa']
    if(p.role==='Вёрстка')return ['Посмотри, как меняется страница на узком экране.','Здравствуйте! Уточните, пожалуйста, какую страницу нужно поправить и как должен выглядеть результат на телефоне. Можно начать с одного блока и проверить на узком и широком экране. Есть ли тестовая копия сайта?','./cases/college.html']
    if(p.role==='Репетиторство')return ['Разбери пример занятия по Python.','Здравствуйте! Какой сейчас уровень ученика и что он хотел бы научиться делать? Предлагаю начать с небольшой задачи и вместе разобрать ход решения.','./cases/python.html']
    return ['Разбери автоматизацию одного повторяющегося действия.','Здравствуйте! Какие данные поступают на вход и что должно получиться в конце? Для оценки пригодится один обезличенный пример. Предлагаю начать с основного сценария и проверить поведение при ошибках.','./cases/catalog.html']
  }
  const drafts=new Map()
  function draftFor(p){
    const box=el('details','pitchDraft')
    if(clientBook.pitches?.[p.id])return el('p','mgrHint','Отклик отмечен вручную · '+clientBook.pitches[p.id].arm)
    if(p.delivery==='history')return el('p','mgrHint','В истории · повторная отправка исключена')
    if(p.pitch&&p.channel==='kw')return el('p','mgrHint','Автопроверка Kwork · '+p.pitch.arm+' · '+RfExperiment.label[p.pitch.arm])
    const title=el('summary','','Подготовить отклик')
    if(p.pitch?.text)title.textContent=p.pitch.arm+' · '+RfExperiment.label[p.pitch.arm]
    const edit=el('textarea')
    edit.setAttribute('aria-label','Черновик для '+p.title)
    edit.value=drafts.get(p.id)??p.pitch?.text??(p.sample?'Здравствуйте! По задаче «'+p.title+'» подготовил пример на тестовых данных. '+p.sample.line+' '+p.sample.question:pitchFor(p)[1]);edit.rows=6;edit.maxLength=1800
    edit.dataset.pitch=p.id
    edit.oninput=()=>{
      drafts.set(p.id,edit.value)
      for(const field of area.querySelectorAll('textarea[data-pitch]')){
        if(field!==edit&&field.dataset.pitch===p.id)field.value=edit.value
      }
    }
    const note=el('p','','Проверь требования и стоимость отклика. Отправка вручную на площадке.')
    const copy=button('Копировать текст','lifeBack',async()=>{
      if(!edit.value.trim()){note.textContent='Сначала напиши отклик.';return}
      try{await navigator.clipboard.writeText(edit.value.trim());note.textContent='Текст скопирован. Отклик ещё не отправлен.'}
      catch{edit.focus();edit.select();note.textContent='Скопируй выделенный текст.'}
    })
    const go=el('a','lifeRoute','К заказу ↗')
    go.href=p.url;go.target='_blank';go.rel='noopener noreferrer'
    box.ontoggle=()=>{if(!box.open&&box.isConnected)refresh()}
    box.append(title,edit,copy,go,note)
    if(p.pitch?.text)box.append(RfExperiment.manualMark(p,{el,button,diary:clientBook,save:next=>commit(goals,selectedId,next)},edit,note))
    return box
  }
  function rule(g){
    if(!g?.target)return null
    return {goal:g.id,target:cents(g.target),saved:g.kind===0?0:cents(g.saved||0),
      start:g.kind===0?g.start:null,source:g.kind===0?g.source:0}
  }
  async function subscribe(g){
    if(!office||!ready||saving)return
    const id=epoch
    saving=true;warn('Обновляю уведомления…')
    try{
      const alert=alertGoal===g.id?null:rule(g)
      const data=await RfTV.send({life:'alert',rev,alert})
      if(id!==epoch)return
      if((data.alert?.goal||'')!==(alert?.goal||''))throw Error()
      alertGoal=data.alert?.goal||''
      render()
    }catch(e){
      if(id===epoch){warn('Не удалось подтвердить подписку. Обнови страницу.');if(e.status===409)setTimeout(refresh,0)}
    }finally{if(id===epoch)saving=false}
  }
  function chooseGoal(id){
    selectedId=id||''
    try{
      if(selectedId)localStorage.setItem('rfGoalChoice',selectedId)
      else localStorage.removeItem('rfGoalChoice')
    }catch{}
  }
  const active=()=>office&&!area.hidden&&!$('rfArchive').hidden&&!document.hidden
  const cryptoParams=iv=>({name:'AES-GCM',iv,additionalData:encoder.encode('reflection/goals/1')})
  async function pack(rows,clients){
    const iv=crypto.getRandomValues(new Uint8Array(12))
    // Keep legacy notebooks untouched until time or attribution has actually been recorded.
    const doc=clients.dayPlan||clients.distinct?.length||Object.keys(clients.estimates||{}).length||Object.keys(clients.pitches||{}).length||clients.saved?.length||clients.timer||clients.logs.length||Object.keys(clients.marks).length?{v:2,rows,clients}:rows
    const body=await crypto.subtle.encrypt(cryptoParams(iv),await key,encoder.encode(JSON.stringify(doc)))
    let binary=''
    for(const v of iv)binary+=String.fromCharCode(v)
    for(const v of new Uint8Array(body))binary+=String.fromCharCode(v)
    return btoa(binary)
  }
  async function unpack(payload){
    const bytes=Uint8Array.from(atob(payload),c=>c.charCodeAt(0))
    const plain=await crypto.subtle.decrypt(cryptoParams(bytes.slice(0,12)),await key,bytes.slice(12))
    const doc=JSON.parse(new TextDecoder().decode(plain))
    const {rows,clients}=Array.isArray(doc)?{rows:doc,clients:RfClients.book()}:doc
    if(!Array.isArray(doc)&&doc.v!==2||!Array.isArray(clients?.logs)||!clients.marks)throw Error()
    if(!Array.isArray(rows)||!rows.every(g=>g&&types[g.kind]&&typeof g.name==='string'&&Array.isArray(g.steps)))throw Error()
    return {rows,clients}
  }
  async function refresh(options){
    if(!active()||reading||saving||(!options?.desk&&area.querySelector('.wdForm input:focus'))||area.querySelector('.pitchDraft[open],.mgrDemo[open],.goalInputs:focus-within,.dpAnswer:focus-within'))return
    const id=epoch,oldRev=rev
    reading=true
    try{
      const data=await RfTV.send({life:'sync',rev})
      if(id!==epoch||rev!==oldRev||saving)return
      if(!Number.isSafeInteger(data.rev)||data.rev<rev)throw Error()
      const next=data.rev===rev?{rows:goals,clients:clientBook}:await unpack(data.payload)
      if(id!==epoch||rev!==oldRev||saving)return
      const changed=alertGoal!==(data.alert?.goal||'')||!ready||!!error||rev!==data.rev||income?.at!==data.income?.at
      alertGoal=data.alert?.goal||'';goals=next.rows;clientBook=next.clients;rev=data.rev;income=data.income;ready=true;error=''
      if(changed)render()
      return true
    }catch{
      if(id!==epoch||saving||rev!==oldRev)return
      income=null;error='Нет связи с целями. Проверь подключение и повтори.';render()
    }finally{if(id===epoch)reading=false}
  }
  function warn(text){
    const msg=dialog.open?$('lifeWarn'):$('lifeStatus')
    if(msg)msg.textContent=text
  }
  function compareEdit(edit){
    if(!dialog.open||!office||!ready)return
    const current=goals.find(g=>g.id===edit.base.id),version=rev
    RfNotebook.showChanges(dialog,edit.base,edit.draft,current,row=>saveEdit(current,row,version))
  }
  function saveEdit(base,draft,version=editRev){
    if(!dialog.open||saving||!ready||!base)return
    const edit={base,draft,version}
    if(version!==rev||!goals.includes(base))return compareEdit(edit)
    return commit(goals.map(g=>g===base?draft:g),base.id,clientBook,undefined,edit)
  }
  async function reloadEdit(id,edit){
    const oldRev=rev
    const data=await RfTV.send({life:'sync',rev:oldRev})
    if(id!==epoch||!dialog.open)return
    if(!Number.isSafeInteger(data.rev)||data.rev<=oldRev)throw Error()
    const next=await unpack(data.payload)
    if(id!==epoch||!dialog.open||rev!==oldRev)return
    goals=next.rows;clientBook=next.clients;rev=data.rev;income=data.income
    alertGoal=data.alert?.goal||'';error=''
    render()
    compareEdit(edit)
  }
  async function commit(rows,nextId,clients=clientBook,venue,edit){
    if(!office||!ready||saving)return
    if(dialog.open&&(edit?.version??editRev)!==rev){
      warn('Данные изменились на другом устройстве. Открой форму заново.');return
    }
    const id=epoch
    saving=true;warn('Сохраняю…')
    dialog.setAttribute('aria-busy','true')
    for(const f of dialog.querySelectorAll('fieldset'))f.disabled=true
    try{
      const payload=await pack(rows,clients)
      if(id!==epoch)return
      const data=await RfTV.send({life:'sync',rev,payload,alert:rule(rows.find(g=>g.id===alertGoal))})
      if(id!==epoch)return
      if(data.rev!==rev+1)throw Error()
      if(nextId&&!goals.some(g=>g.id===nextId))clientUI.goalOpen=true
      alertGoal=data.alert?.goal||'';goals=rows;rev=data.rev;income=data.income;chooseGoal(nextId);error=''
      clientBook=clients
      if(venue)clientUI.src=venue
      dialog.close();render()
    }catch(e){
      if(id!==epoch)return
      const conflict=e.status===409
      if(conflict&&edit&&dialog.open){
        try{await reloadEdit(id,edit)}
        catch{if(id===epoch)warn('Не удалось получить изменения. Твоя правка здесь. Повтори сохранение после подключения.')}
        return
      }
      if(conflict)editRev=-1
      warn(conflict?'Есть изменения с другого устройства. Открой форму заново.':'Сохранение не подтверждено. Проверь связь и попробуй ещё раз.')
      if(conflict)setTimeout(refresh,0)
    }finally{
      if(id===epoch){
        saving=false;dialog.removeAttribute('aria-busy')
        for(const f of dialog.querySelectorAll('fieldset'))f.disabled=false
      }
    }
  }
  let review
  function total(start,source){
    if(!income||review?.blocked)return null
    return income.days.reduce((n,[d,i,sum])=>n+(d>=start&&d<=day()&&(!source||source===i+1)?cents(sum):0),0)/100
  }
  function privateProgress(goal){
    if(!ready||!goal)return
    const target=goal.kind===2?goal.steps.length:goal.target
    const value=goal.kind===0?total(goal.start,goal.source):goal.kind===1?goal.saved:goal.steps.filter(s=>s.done).length
    if(!Number.isFinite(value)||!(target>0))return
    // Expose only a whole percentage, including in accessibility attributes.
    const percent=Math.max(0,Math.min(100,Math.floor(cents(value)*100/cents(target))))
    const pane=el('div','cbPrivate')
    const meter=el('progress')
    meter.max=100;meter.value=percent
    meter.setAttribute('aria-label','Прогресс цели')
    pane.append(el('span','','Прогресс цели'),el('strong','',percent+'%'),meter)
    area.append(pane)
  }
  function render(){
    area.replaceChildren()
    if(!office)return
    area.classList.toggle('workDiscreet',discreet)
    const goal=goals.find(g=>g.id===selectedId)||goals[0]
    if(chartState.goal!==goal?.id||chartState.goalSource!==goal?.source){
      chartState={open:chartState.open,goal:goal?.id,goalSource:goal?.source,source:goal?.kind===0?goal.source:0}
    }
    const head=el('div','lifeHead')
    head.append(el('h2','','Работа'))
    function privacy(){
      discreet=!discreet
      if(discreet){
        chartState.open=false
        clientUI.monthOpen=clientUI.casesOpen=clientUI.details=false
      }
      try{
        if(discreet)sessionStorage.setItem('rfWorkHidden','1')
        else sessionStorage.removeItem('rfWorkHidden')
      }catch{}
      render()
      area.querySelector('.mgrCurtain')?.focus({preventScroll:true})
    }
    if(income&&(!Number.isFinite(income.at)||Date.now()/1000-income.at>360))income=null
    review=ready&&income?RfEarnings.reconcile(income,day(),clientBook):null
    if(discreet){
      head.append(button('Показать данные','mgrCurtain',privacy))
      area.append(head,el('p','lifeMeta','Суммы и личные данные скрыты в этой вкладке.'))
      privateProgress(goal)
      return
    }
    const usable=ready&&income&&!review?.blocked
    const audit=review&&(review.blocked||review.pairs.length||!review.available&&income.days?.length)
      ?RfEarnings.review(review,{link,names:RfClients.names,save:distinct=>commit(goals,selectedId,{...clientBook,distinct})}):null
    if(review?.blocked)area.append(audit)
    let graph
    if(usable){
      graph=el('div','monthGraph')
      graph.id='monthGraph'
      graph.hidden=!chartState.open
      const toggle=button(goal?'За месяц · '+rub(total(first(),0)):'График за месяц','monthNet',()=>{
        chartState.open=graph.hidden
        graph.hidden=!chartState.open
        toggle.setAttribute('aria-expanded',String(chartState.open))
        if(chartState.open&&!graph.childElementCount)openGraph()
      })
      const openGraph=()=>{
        const preview=el('a','guestView','Как видят гости ↗')
        preview.href='#earnings'
        graph.append(RfEarnings.personal(income.days,day(),chartState,goal),preview)
        if(audit)graph.prepend(audit)
      }
      if(chartState.open)openGraph()
      toggle.setAttribute('aria-controls',graph.id)
      toggle.setAttribute('aria-expanded',String(!!chartState.open))
      head.append(toggle)
    }else if(ready&&goal)head.append(el('div','monthNet',review?.blocked?'За месяц · Сверка':'За месяц · Нет данных'))
    if(ready&&goals.length)head.append(button('＋ Цель','lifeNew',()=>editor()))
    area.append(head)
    if(ready){
      const tools=el('div','mgrShortcuts')
      if(income?.manager){
        const quick=el('a','','Менеджер заказов ↓')
        quick.href='#work&manager'
        quick.onclick=e=>{
          if(location.hash!=='#work&manager')return
          e.preventDefault()
          $('orderManager')?.scrollIntoView({block:'start'})
        }
        tools.append(quick)
      }
      tools.append(button('Скрыть данные','mgrCurtain',privacy))
      area.append(tools)
    }
    if(graph)area.append(graph)
    const msg=el('div','lifeStatus',error||(!ready?'Загружаю цели…':''))
    msg.id='lifeStatus';msg.setAttribute('role','status')
    if(error)msg.append(button('Повторить','lifeBack',refresh))
    area.append(msg)
    if(!ready)return
    const plan=RfDayplan.render({today:day(),goals,selected:goal,diary:clientBook,income,ui:clientUI,el,button,link,form,warn,
      update:updateStep,edit:editStep,save:next=>commit(goals,selectedId,next),names:RfClients.names})
    const desk=RfWorkdesk.render({el,button,link,income:income||{},ui:clientUI,practice:pitchFor,sync:()=>refresh({desk:true})})
    if(plan.urgent)area.append(plan.wrap,desk)
    else area.append(desk,plan.wrap)
    if(goals.length>1){
      const nav=el('div','lifeTabs')
      for(const g of goals){
        const b=button(g.name,'',()=>{chooseGoal(g.id);render()})
        b.setAttribute('aria-pressed',String(g===goal));nav.append(b)
      }
      area.append(nav)
      const b=nav.querySelector('[aria-pressed=true]')
      nav.scrollLeft=Math.max(0,b.offsetLeft-nav.offsetLeft-8)
    }
    const wrap=el('div','lifeWrap'),hero=el('div','lifeHero'),side=el('div','lifeSteps')
    const trend=RfTrajectory.measure(goal,usable?income.days:undefined,day())
    for(const id of paceStates.keys())if(!goals.some(g=>g.id===id))paceStates.delete(id)
    let summary
    if(!goal){
      hero.append(el('small','','Заработано за месяц'),el('strong','lifeValue',usable?rub(total(first(),0)):review?.blocked?'Сверка':'Нет данных'),
        el('p','lifeMeta',usable?'С '+dateLabel(first())+' · после расходов':review?.blocked?'Проверь поступления в начале раздела':'Поступления временно недоступны'))
      const routes=el('div','lifeRoutes')
      routes.append(link('К доходам','income'),link('Вакансии','vacancies'))
      hero.append(routes)
      types.forEach((name,i)=>{
        const b=button('','lifeChoice',()=>editor(null,i))
        b.append(el('strong','',name),el('span','',['По оплаченным заказам и биржам','Отмечать, сколько отложил','Разбить мечту на шаги'][i]),el('i','','＋'))
        side.append(b)
      })
    }else{
      const g=goal,done=g.steps.filter(t=>t.done).length
      const amount=g.kind===0?total(g.start,g.source):g.kind===1?g.saved:done
      const target=g.kind===2?g.steps.length:g.target
      const fmt=g.kind===2?String:rub
      const left=amount===null?null:Math.max(0,cents(target)-cents(amount))/100
      const ratio=left===null?0:Math.min(1,Math.max(0,amount/target))
      summary=el('summary','wdGoalTitle')
      const detail=left===null?'Нет данных':left===0?'Цель достигнута':g.kind===2?'Шаги · '+done+' / '+target:'Осталось '+rub(left)
      summary.append(el('strong','',g.name),el('span','',detail))
      const info=el('div','lifeInfo')
      info.append(el('small','',types[g.kind]),button('Изменить','lifeEdit',()=>editor(g)))
      hero.append(info,el('h3','',g.name))
      const current=el('strong','lifeValue',amount===null?'Нет данных':fmt(amount))
      current.append(el('span','',' из '+fmt(target)))
      hero.append(current)
      if(left!==null){
        const meter=el('progress')
        meter.max=1;meter.value=ratio;meter.setAttribute('aria-label',g.name)
        hero.append(meter)
      }
      const lines=[]
      const missing=g.kind===2&&g.target?Math.max(0,cents(g.target)-cents(g.saved))/100:0
      if(left===0)lines.push(missing?'Все шаги выполнены':'Цель достигнута')
      else if(left!==null)lines.push(g.kind===2?'Осталось шагов — '+left:'Осталось '+fmt(left))
      if(missing)lines.push('Нужно ещё '+rub(missing))
      if(g.due){
        const days=RfTrajectory.workdays(day(),g.due,g.week)
        const past=g.due<day()
        lines.push((past&&(left||missing)?'Срок прошёл · ':'до ')+dateLabel(g.due))
        const balance=g.kind===2?missing:left
        if(balance&&!past&&!trend)lines.push(days?'по '+rub(Math.ceil(cents(balance)/days)/100)+(g.week?' за рабочий день':' в день'):'Нет рабочих дней до срока')
      }
      if(lines.length)hero.append(el('p','lifePace',lines.join(' · ')))
      const routes=el('div','lifeRoutes')
      if(g.kind===1||g.kind===2&&g.target)routes.append(button('＋ Отложить','lifeNew',()=>deposit(g)))
      if(g.kind!==2)routes.append(link('К доходам','income'),link('Вакансии','vacancies'))
      if(g.kind===0)hero.append(el('p','lifeMeta',usable?sources[g.source]+' с '+dateLabel(g.start)+' · после расходов':review?.blocked?'Проверь поступления в начале раздела':'Поступления временно недоступны'))
      if(g.kind===1)hero.append(el('p','lifeMeta','Отложено вручную'))
      if(g.kind===2&&g.target)hero.append(el('p','lifeMeta','Отложено '+rub(g.saved)+' из '+rub(g.target)))
      if(g.target){
        const on=g.id===alertGoal
        const b=button(on?'✓ Telegram включён':'Включить Telegram','lifeNew goalBell',()=>subscribe(g))
        b.setAttribute('aria-pressed',String(on))
        b.title='Личное сообщение, когда один заказ покрывает весь остаток'
        routes.append(b)
      }
      if(routes.childElementCount)hero.append(routes)
      if(g.id===alertGoal)hero.append(el('p','lifeMeta','Сообщу лично, если одного заказа хватит на остаток.'))
      side.append(el('h3','','Мой план'))
      for(const [i,task] of g.steps.entries()){
        const b=button('','lifeStep',()=>{
          if(saving)return
          updateStep(g,i,{done:!task.done,finished:task.done?'':day(),spent:task.done?0:task.minutes||20,after:''})
        })
        b.setAttribute('aria-pressed',String(task.done))
        b.append(el('i','',task.done?'✓':''),el('span','',task.text))
        const row=el('div','dpStep')
        const setup=button('Этап','dpSetup',()=>editStep(g,i))
        setup.setAttribute('aria-label','Настроить этап «'+task.text+'»')
        row.append(b,setup,el('small','',RfDayplan.meta(task)))
        side.append(row)
      }
      if(!g.steps.length)side.append(el('p','lifeMeta','Запиши первое действие, которое приблизит тебя к цели.'))
      side.append(button('＋ Добавить шаг','lifeBack',()=>editor(g,g.kind,true)))
    }
    let group=area
    if(summary){
      group=el('details','wdGoal')
      group.open=!!clientUI.goalOpen
      group.ontoggle=()=>{if(group.isConnected)clientUI.goalOpen=group.open}
      group.append(summary)
      area.append(group)
    }
    if(trend){
      if(!paceStates.has(goal.id))paceStates.set(goal.id,{})
      const state=paceStates.get(goal.id)
      wrap.classList.add('hasTrend')
      wrap.append(hero,RfTrajectory.panel(goal,trend,state,()=>{
        editor(goal)
        dialog.querySelector('[name=due]')?.focus()
      }))
      const tasks=el('details','targetTasks')
      const next=goal.steps.find(t=>!t.done)
      const count=goal.steps.length
      const heading=el('summary','','Мой план'+(count?' · '+goal.steps.filter(t=>t.done).length+'/'+count:''))
      heading.append(el('span','',next?.text||(count?'Все шаги выполнены':'Добавить первый шаг')))
      tasks.append(heading,side)
      tasks.open=!!state.steps
      tasks.ontoggle=()=>{if(tasks.isConnected)state.steps=tasks.open}
      group.append(wrap,tasks)
    }else{
      wrap.append(hero,side);group.append(wrap)
    }
    const sync=el('p','lifeSync',income?'Работа · '+new Date(income.at*1000).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Vladivostok'})+' · обновление каждые 2 мин':'Сверка оплат недоступна')
    const board=income?.board
    if(income){
      const offers=(income.feed?.items||[]).map(p=>offer(p,Date.now()/1000)).filter(Boolean)
      const panel=RfClients.render({el,button,link,board,data:review.available&&!review.badRecords?income.clients:null,verify:review.pending.length>0,manager:income.manager,checks:income.feed?.checks,diary:clientBook,ui:clientUI,
        offers,today:day(),draftFor,form,warn,save:(next,venue)=>commit(goals,selectedId,next,venue)})
      area.append(panel)
      if(jumpToClients&&['#work&clients','#work&manager','#work&experiment'].includes(location.hash)){
        jumpToClients=false
        const destination=location.hash!=='#work&clients'&&panel.querySelector('#orderManager')||panel
        requestAnimationFrame(()=>{
          if(panel.isConnected&&!area.hidden)destination.scrollIntoView({block:'start',behavior:'instant'})
        })
      }
    }
    area.append(suggestions(goal,trend))
    if(board){
      const jobs=el('details','regularJobs')
      jobs.open=openJobs;jobs.ontoggle=()=>{if(jobs.isConnected)openJobs=jobs.open}
      jobs.append(el('summary','','Постоянная работа и занятия'))
      const active=(board.sent||[]).filter(r=>['work','offer','meeting'].includes(r.stage))
      if(!active.length)jobs.append(el('p','lifeMeta','Подтверждённой занятости пока нет.'))
      const names={work:'Работаю',meeting:'Собеседование',offer:'Предложение',sent:'Отклик отправлен',viewed:'Просмотрено'}
      const teach=t=>/преподав|репетитор|педагог|учитель|наставник|информатик/i.test(t)
      for(const group of [true,false]){
        const match=(board.sent||[]).filter(r=>['HH','Хабр Карьера'].includes(r.source)&&teach(r.name)===group)
        jobs.append(el('strong','',group?'Репетиторство':'Программирование и другие вакансии'))
        for(const r of match.slice(0,4))jobs.append(el('p','lifeMeta',r.name+' · '+names[r.stage]+' · '+r.source))
        if(!match.length)jobs.append(el('p','lifeMeta','Пока нет активных откликов.'))
      }
      jobs.append(link('Все вакансии','vacancies'),link('Отклики','sent'))
      area.append(jobs)
    }
    area.append(sync)
  }


  // Estimates are isolated from the encrypted notebook and from actual payments.
  const scenarios=new Map()
  const cents=n=>Math.round(n*100)
  function suggestions(goal,trend){
    const block=el('section','matches')
    const id=goal?.id||'_'
    if(!scenarios.has(id))scenarios.set(id,{ids:[],custom:new Map(),more:false})
    const plan=scenarios.get(id)
    const source=goal?.kind===0?goal.source:0
    const actual=!goal?null:goal.kind===0?total(goal.start,source):goal.saved
    const remaining=actual==null||!goal.target?null:Math.max(0,cents(goal.target)-cents(actual))
    const heading=el('div','matchHeading')
    heading.append(el('h3','',goal&&goal.target?'Заказы для цели':'Подходящие заказы'))
    const list=el('div','matchList'),summary=el('div','matchPreview')
    summary.setAttribute('aria-live','polite')
    const sub=el('p','lifeMeta')
    const redraw=()=>{
      const next=suggestions(goal,trend)
      block.replaceWith(next)
      return next
    }
    block.append(heading,sub,summary,list)
    if(remaining===0){
      sub.textContent='Сумма собрана. Можно выбрать следующую цель.'
      return block
    }
    if(!income){
      sub.textContent='Для подбора нужны свежие данные. Проверю ещё раз, когда появится связь.'
      return block
    }
    const feed=income?.feed
    const now=Date.now()/1000
    const listings=source===1?[]:(feed?.items||[]).map(job=>offer(job,now)).filter(p=>p&&p.delivery!=='history')
    if(source!==1&&feed?.channels){
      const filters=el('div','channels17')
      for(const [code,name] of Object.entries({'':'Все',...feed.channels})){
        const n=listings.filter(x=>!code||x.channel===code).length
        const b=button(name+(n?' · '+n:''),'',()=>{market=code;plan.more=false;showLimited=false;redraw()})
        b.setAttribute('aria-label',name)
        b.setAttribute('aria-pressed',String(code===market))
        filters.append(b)
      }
      block.insertBefore(filters,sub)
    }
    const filtered=source!==1&&feed?.channels&&market
    const pool=[],unknown=[],limited=[]
    if(source!==2)for(const job of income?.pipeline||[]){
      if(!/^rf-\d+$/.test(job.id)||!Number.isFinite(job.cap)||job.cap<=0)continue
      const state={new:'Новый',talk:'Обсуждение',work:'В работе'}[job.state]
      if(!state)continue
      pool.push({...job,title:'Заказ №'+job.id.slice(3),role:state,direct:true,score:job.state==='work'?105:75})
    }
    for(const item of listings){
      const {channel}=item
      if(item.restricted&&(!filtered||filtered===channel)){
        limited.push(item)
        if(!showLimited&&!plan.ids.includes(item.id))continue
      }
      if(item.cap)pool.push(item)
      else if(!filtered||filtered===channel)unknown.push(item)
    }
    const baseEstimate=j=>cents(j.net??j.cap)
    const estimate=j=>Math.min(plan.custom.get(j.id)??baseEstimate(j),cents(j.cap))
    if(limited.length){
      const limit=button((showLimited?'Скрыть':'Показать')+' с ограничениями · '+limited.length,'lifeBack reviewAccess',()=>{showLimited=!showLimited;plan.more=showLimited;redraw()})
      limit.setAttribute('aria-expanded',String(showLimited))
      block.append(limit)
    }
    if(unknown.length){
      const section=el('details','regularJobs')
      section.open=!!filtered&&!pool.some(p=>p.channel===market)
      section.append(el('summary','','Бюджет нужно уточнить · '+unknown.length))
      for(const p of unknown){
        const a=el('a','lifeRoute',feed.channels[p.channel]+' · '+p.title+' ↗')
        a.target='_blank';a.rel='noopener noreferrer';a.href=p.url;section.append(a)
        if(p.restricted)section.append(el('p','',p.review||'Проверь доступ к отклику'))
        else section.append(draftFor(p))
      }
      block.append(section)
    }
    const weight=j=>{
      const amount=estimate(j)
      const coverage=remaining?Math.min(amount/remaining,1):0
      const fit=remaining?Math.min(amount/remaining,remaining/amount):0
      const competition=j.offers==null?0:j.offers<10?10:j.offers>50?-12:0
      const recent=j.posted>0&&j.posted<=now?Math.max(0,12-(now-j.posted)/3600):0
      return j.score+coverage*35+fit*20+competition+recent+(j.starter?23:0)-(j.restricted?250:0)
    }
    pool.sort((a,b)=>weight(b)-weight(a)||b.cap-a.cap||a.id.localeCompare(b.id))
    const available=pool.filter(j=>!filtered||j.channel===market)
    const byId=new Map(pool.map(p=>[p.id,p]))
    plan.ids=plan.ids.filter(k=>byId.has(k))
    const order=plan.ids.map(k=>byId.get(k))
    if(!available.length&&!order.length){
      if(limited.length&&!showLimited&&!unknown.length){
        sub.textContent='У оставшихся заказов нужно проверить доступ, график или требования.'
        return block
      }
      if(filtered||unknown.length){
        sub.textContent=unknown.length?'Эти заказы не входят в расчёт до согласования цены.':feed.checks?.[market]?'Подходящих заказов пока нет.':'Свежих данных с биржи пока нет.'
        if(['kw','lz'].includes(market))heading.append(link('Открыть',market==='kw'?'kwork':'lolz'))
        return block
      }
      sub.textContent=!income||source!==1&&!feed?.at?'Нет свежих данных. Повторю проверку автоматически.':
        source===1?'Пока нет открытых заказов с ценой. В настройках цели можно подключить биржи.':'Сейчас нет подходящих открытых заказов с ценой.'
      heading.append(link(source===1?'Доход':'Поиск',source===1?'income':'kwork'))
      return block
    }
    if(!available.length){
      sub.textContent='На этой бирже сейчас нет предложений с ценой. Выбранные заказы остались в расчёте.'
    }else if(remaining===null){
      if(goal&&!goal.target){
        const cta=button('Указать сумму','lifeBack',()=>editor(goal))
        heading.append(cta)
      }
      sub.textContent=goal?.target?'Для расчёта нужна свежая сводка оплат.':'Укажи сумму цели, чтобы увидеть остаток после каждого заказа.'
    }else{
      sub.textContent=source===1?'Расчёт по указанной цене за вычетом расходов.':'На биржах оставляю запас 20% на расходы. Нажми на сумму, чтобы уточнить расчёт.'
    }
    const rest=available.filter(p=>!plan.ids.includes(p.id))
    const all=order.filter(j=>!filtered||j.channel===market).concat(rest)
    let sum=0
    const rows=[]
    function update(){
      const progress=new Map()
      sum=0
      for(const p of order){sum+=estimate(p);progress.set(p.id,sum)}
      for(const {p,after,price,selected} of rows){
        const value=estimate(p)
        const left=remaining===null?null:Math.max(0,remaining-(selected?progress.get(p.id):sum+value))
        price.textContent=(plan.custom.has(p.id)?'На руки ':p.direct?'После расходов ':'До ')+rub(value/100)
        if(left!==null){
          after.textContent=left===0?'Хватит на цель':(p.direct||plan.custom.has(p.id)?'Останется ':'Останется от ')+rub(left/100)
          after.classList.toggle('enough',left===0)
        }
      }
      summary.replaceChildren()
      if(order.length&&remaining!==null){
        const value=Math.max(0,remaining-sum)
        summary.append(el('strong','',order.length+' в расчёте · '+(value?'останется от '+rub(value/100):'хватит на цель')),
          button('Сбросить','lifeBack',()=>{plan.ids=[];redraw()}))
      }
    }
    const visible=all.filter((p,i)=>plan.more||i<Math.max(3,order.length+1)||plan.custom.has(p.id))
    for(const p of visible){
      const selected=plan.ids.includes(p.id)
      const row=el('div','matchRow')
      const text=el('div','matchInfo')
      const title=p.direct?el('strong','',p.title):el('a','',p.title+' ↗')
      if(!p.direct){
        title.href=p.url;title.target='_blank';title.rel='noopener noreferrer'
      }
      const tags=p.direct?['Reflection',p.role]:[feed?.channels?.[p.channel]||'Kwork',p.role]
      if(p.starter)tags.push('Для старта')
      if(p.net!=null)tags.push('Бюджет до '+rub(p.cap))
      if(Number.isInteger(p.offers))tags.push('Откликов '+p.offers)
      if(p.posted>0&&p.posted<=now&&p.channel!=='kw'&&p.channel!=='lz'){
        const age=Math.floor((now-p.posted)/60)
        tags.push(age<1?'только что':age<60?age+' мин назад':Math.floor(age/60)+' ч назад')
      }
      if(p.restricted)tags.push(p.review||'Проверь доступ')
      text.append(title,el('span','',tags.join(' · ')))
      if(!p.direct&&!p.restricted)text.append(draftFor(p))
      const cash=el('div','matchCash')
      const price=button('','matchPrice',()=>{
        if(saving)return
        const {fields,field,show}=form('Моя сумма')
        fields.append(el('p','lifeMeta',p.title+' · до '+rub(p.cap)))
        const amount=field('expected','Сколько пойдёт на цель, ₽','number',estimate(p)/100)
        amount.step='0.01';amount.min='0.01';amount.max=p.cap;amount.required=true;amount.inputMode='decimal'
        fields.append(el('p','lifeMeta','Это прогноз. На баланс не влияет.'))
        const helper=el('details'),open=el('summary','lifeBack','Сколько останется за час?')
        helper.append(open);fields.append(helper)
        const inputs=[]
        function addEstimate(name,label,value,max){
          const x=field(name,label,'number',value)
          x.min=0;x.max=max;x.step='0.01';x.inputMode='decimal'
          helper.append(x.parentNode);inputs.push(x);return x
        }
        const gross=addEstimate('gross','Цена до удержаний, ₽',p.cap,p.cap)
        const pct=addEstimate('cut','Удержания от цены, %',p.net==null?0:20,100)
        const spend=addEstimate('expenses','Другие расходы, ₽',0,999999999)
        const work=addEstimate('work','Часы работы','','9999')
        const extra=addEstimate('edits','Переписка и правки, ч',0,9999)
        const desired=addEstimate('desired','Желаемая ставка, ₽/ч',0,999999)
        const floor=el('p','lifeMeta')
        const output=el('p','lifeMeta');output.setAttribute('role','status')
        const use=button(remaining==null?'Использовать расчёт':'Взять остаток для цели','lifeBack',()=>{
          if(use.disabled)return
          amount.value=String(net/100);helper.open=false;amount.focus()
        })
        let net=0
        const recalc=()=>{
          const time=+work.value + +extra.value
          const keep=100-Number(pct.value)
          const low=keep>0?Math.ceil((+desired.value*time+Number(spend.value))*10000/keep-1e-7)/100:Infinity
          floor.textContent=!(+desired.value>0&&+work.value>0)?'':!Number.isFinite(low)?'При удержании 100% ставка недостижима.':'Минимальная цена · '+rub(low)+(low>p.cap?' · выше бюджета':'')
          net=Math.round(+gross.value*(100-Number(pct.value)))-cents(+spend.value)
          const valid=inputs.every(x=>x.value!==''&&x.validity.valid)&&+work.value>0&&+gross.value>0
          use.disabled=!valid||net<=0||net>cents(p.cap)
          output.textContent=!valid?'Укажи цену и часы работы. Включи комиссии в удержания.':
            'Останется '+rub(net/100)+' · '+rub(net/100/time)+' за час'+(net<=0?' · заказ не покрывает расходы':'')
        }
        for(const x of inputs)x.oninput=recalc
        helper.append(floor,output,use);recalc()
        helper.ontoggle=()=>{for(const x of inputs)x.disabled=!helper.open;if(helper.open)recalc()}
        const full=el('a','lifeRoute','Расчёт на четыре недели ↗')
        full.href='./price/#profit';full.target='_blank';full.rel='noopener noreferrer'
        fields.append(full)
        show(()=>{
          if(cents(+amount.value)===baseEstimate(p))plan.custom.delete(p.id)
          else plan.custom.set(p.id,cents(+amount.value))
          dialog.close();render()
        })
        amount.focus();amount.select()
      })
      price.title='Изменить ожидаемую сумму'
      const after=el('span','matchAfter')
      cash.append(price,after)
      row.append(text,cash)
      if(remaining!==null){
        const b=button(selected?String(plan.ids.indexOf(p.id)+1):'＋','matchAdd',()=>{
          if(selected)plan.ids=plan.ids.filter(k=>k!==p.id)
          else plan.ids.push(p.id)
          redraw()
        })
        b.setAttribute('aria-pressed',String(selected))
        b.setAttribute('aria-label',(selected?'Убрать из расчёта · ':'Добавить в расчёт · ')+p.title)
        row.append(b)
      }
      list.append(row);rows.push({p,price,after,selected})
    }
    update()
    if(remaining>0){
      const tools=el('div','bundleTools')
      const note=el('p','bundleNote')
      note.setAttribute('role','status')
      const gap=remaining-sum
      if(gap>0&&rest.some(r=>!r.restricted&&estimate(r)>0)){
        const fill=button(order.length?'Дополнить подбор':'Подобрать до трёх заказов','fillPlan',()=>{
          const chosen=RfTrajectory.shortlist(rest,gap,estimate,Date.now()/1000)
          if(!chosen.length){note.textContent='Предложения устарели. Обновляю список.';refresh();return}
          plan.ids.push(...chosen)
          const result=redraw().querySelector('.bundleNote')
          if(result){result.tabIndex=-1;result.focus({preventScroll:true})}
        })
        tools.append(fill)
      }
      if(order.length){
        const projected=Math.max(0,gap)
        const days=trend?.due>0?RfTrajectory.workdays(RfDayplan.tomorrow(day()),goal.due,goal.week):0
        const effect=days&&projected?' Тогда с завтрашнего дня потребуется '+rub(Math.ceil(projected/days)/100)+(goal.week?' за рабочий день.':' в день.'):''
        note.textContent='Если оплатят выбранные заказы, на цель пойдёт до '+rub(sum/100)+'.'+effect+' Это только расчёт.'
        const meter=el('div','bundleMeter')
        const full=Math.max(remaining,cents(goal.target))
        let room=remaining
        const segment=(value,cls)=>{
          const part=el('span',cls)
          part.style.width=(100*value/full)+'%'
          meter.append(part)
        }
        segment(full-remaining,'paid')
        for(const job of order){
          const chunk=Math.min(room,estimate(job))
          segment(chunk,'possible')
          room-=chunk
        }
        meter.setAttribute('aria-hidden','true')
        summary.after(meter)
        if(filtered&&order.some(job=>job.channel!==filtered))
          tools.append(button('Все выбранные · '+order.length,'lifeBack',()=>{market='';redraw()}))
      }else if(tools.childElementCount)note.textContent='Подбор только для расчёта. Заявки не отправляются.'
      if(tools.childElementCount||order.length)list.before(tools,note)
    }
    if(plan.more||all.length>visible.length)block.append(button(plan.more?'Свернуть':'Все заказы · '+all.length,'lifeBack',()=>{plan.more=!plan.more;redraw()}))
    if(remaining!==null)block.append(el('p','matchFoot','＋ складывает заказы по очереди. Отклики не отправляются.'))
    return block
  }

  function form(title){
    editRev=rev
    dialog.setAttribute('aria-labelledby','lifeTitle')
    const f=el('form'),fields=el('fieldset'),h=el('h2','',title),note=el('p','lifeStatus')
    h.id='lifeTitle';note.id='lifeWarn';note.setAttribute('role','status')
    const close=button('Закрыть','lifeClose',()=>{if(!saving)dialog.close()})
    const save=el('button','lifeNew','Сохранить')
    save.type='submit'
    fields.append(close,h);f.append(fields);dialog.replaceChildren(f)
    function field(name,label,type,value='',placeholder=''){
      const l=el('label','',label),x=el(type==='select'||type==='textarea'?type:'input')
      if(x.tagName==='INPUT')x.type=type
      if(type==='number'){x.inputMode='numeric';x.min=1;x.max=999999999;x.step=1}
      if(type==='date'){x.min='2000-01-01';x.max='2199-12-31'}
      x.name=name;x.placeholder=placeholder;x.value=value;l.append(x);fields.append(l);return x
    }
    function show(fn){
      fields.append(note,save)
      f.onsubmit=e=>{e.preventDefault();fn()}
      dialog.showModal()
    }
    return {fields,field,show}
  }
  function updateStep(goal,index,patch){
    if(saving||!dialog.open&&!goals.includes(goal))return
    const steps=goal.steps.map((step,i)=>index===i?{...step,...patch}:step)
    if(dialog.open)return saveEdit(goal,{...goal,steps})
    return commit(goals.map(g=>g===goal?{...goal,steps}:g),selectedId||goals[0]?.id)
  }
  function editStep(g,i){
    if(saving)return
    const t=g.steps[i]
    const {fields,field,show}=form('Настроить этап')
    fields.append(el('p','lifeMeta',t.text))
    const time=field('minutes','Сколько минут нужно','number',t.minutes||20)
    time.max=1440;time.required=true
    const price=field('price','Плановая сумма, ₽','number',t.price||'','Необязательно')
    price.min=0
    const accept=field('accept','Как проверить результат','textarea',t.accept||'','Например, заявка с телефона пришла один раз')
    accept.maxLength=260;accept.rows=3
    const after=field('after','Включить в план с даты','date',t.after||'')
    fields.append(el('p','lifeMeta','Сумма нужна для планирования. Завершение этапа не добавит доход.'))
    show(()=>updateStep(g,i,{minutes:+time.value,price:+price.value,accept:accept.value.trim(),after:after.value}))
  }
  function editor(g=null,kind=g?.kind??0,focusSteps=false){
    if(!ready||saving)return
    const {fields,field,show}=form(g?'Изменить цель':'Новая цель')
    const names=field('kind','Хочу','select')
    types.forEach((n,i)=>names.add(new Option(n,i)))
    names.selectedIndex=kind;names.disabled=!!g
    const name=field('name','Название','text',g?.name||'')
    name.maxLength=75;name.required=true
    const money=el('div','lifePair')
    const target=field('target','Цель, ₽','number',g?.target||'','50 000')
    const saved=field('saved','Уже отложил, ₽','number',g?.saved??0)
    saved.min=0
    const source=field('source','Учитывать','select')
    sources.forEach((n,i)=>source.add(new Option(n,i)))
    source.selectedIndex=g?.source||0
    const start=field('start','Считать с','date',g?.start||first());start.max=day()
    const due=field('due','Срок, если есть','date',g?.due||'')
    const tip=el('p','lifeMeta')
    fields.append(money,tip)
    const week=RfDayplan.weekInput(g?.week,el,button)
    fields.append(el('p','lifeMeta','Рабочие дни для плана и расчёта до срока'),week.row)
    const steps=field('steps','Шаги · по одному в строке','textarea',g?.steps.map(t=>t.text).join('\n')||'')
    steps.maxLength=2500;steps.rows=3
    function update(){
      const k=names.selectedIndex
      name.placeholder=['Первые заказы на сайты','Поездка','Выпустить свой проект'][k]
      steps.placeholder=['Обновить портфолио\nОткликнуться на 3 вакансии','Выбрать даты\nСравнить билеты','Собрать прототип\nПоказать друзьям'][k]
      steps.required=k===2
      for(const [x,visible] of [[target,true],[saved,k===1||k===2&&!!target.value],[source,k===0],[start,k===0]]){
        x.disabled=x.parentNode.hidden=!visible;x.required=visible
      }
      target.required=k!==2
      target.parentNode.firstChild.data=k===2?'Бюджет, ₽ (если нужен)':'Цель, ₽'
      money.append(target.parentNode,k!==0?saved.parentNode:source.parentNode)
      money.append(start.parentNode,due.parentNode)
      due.min=k===0&&start.value?start.value:'2000-01-01'
      tip.textContent=['Из оплат вычитаются расходы. Если заказ учтён дважды, выбери один источник.','Вноси только то, что сам отложил. Деньги не списываются.','Прогресс считается по выполненным шагам.'][k]
    }
    names.onchange=start.onchange=update
    target.oninput=()=>{if(names.selectedIndex===2)saved.disabled=saved.parentNode.hidden=!target.value}
    update()
    if(g){
      const del=button('Удалить цель','lifeDel',()=>{
        const group=el('div','lifePair')
        group.append(button('Отмена','lifeEdit',()=>group.replaceWith(del)),button('Да, удалить','lifeDel',()=>commit(goals.filter(t=>t!==g),'')))
        del.replaceWith(group)
      })
      fields.append(del)
    }
    show(()=>{
      const k=names.selectedIndex
      const labels=steps.value.split('\n').map(t=>t.trim()).filter(Boolean)
      if(!name.value.trim()){warn('Введи название');return}
      if(k===2&&!labels.length){warn('Запиши хотя бы один шаг');return}
      if(new Set(labels).size!==labels.length){warn('Есть одинаковые шаги. Уточни их.');return}
      const item={id:g?.id||crypto.randomUUID(),kind:k,name:name.value.trim(),due:due.value,
        steps:RfDayplan.stepsFor(g?.steps||[],labels)}
      if(!g||g.week||week.value().length<7)item.week=week.value()
      if(target.value)item.target=+target.value
      if(k===0){item.start=start.value;item.source=source.selectedIndex}
      if(k!==0&&item.target)item.saved=+saved.value
      if(g)return saveEdit(g,item)
      commit([item,...goals],item.id)
    })
    if(focusSteps){if(steps.value)steps.value+='\n';steps.focus();steps.setSelectionRange(steps.value.length,steps.value.length)}
    else name.focus()
  }
  function deposit(g){
    if(saving)return
    const {fields,field,show}=form('Отложить')
    fields.append(el('p','lifeMeta',g.name+' · уже '+rub(g.saved)))
    const n=field('deposit','Добавить, ₽','number')
    n.required=true;n.max=999999999-g.saved
    fields.append(el('p','lifeMeta','Только запись. Уменьшить сумму можно в «Изменить».'))
    show(()=>commit(goals.map(t=>t===g?{...t,saved:t.saved+Number(n.value)}:t),g.id))
    n.focus()
  }
  dialog.oncancel=e=>{if(saving)e.preventDefault()}
  dialog.onclose=()=>{if(!dialog.open)dialog.replaceChildren()}
  function reset(){
    review=null
    area.classList.remove('workDiscreet')
    chartState={}
    clientBook=RfClients.book();clientUI={};jumpToClients=false;discreet=false
    paceStates.clear()
    drafts.clear()
    alertGoal=market='';openJobs=showLimited=false;scenarios.clear();epoch++;rev=0;income=null;key=null;ready=reading=saving=false
    office=error=selectedId='';goals=[]
    area.replaceChildren();dialog.close();dialog.replaceChildren();dialog.removeAttribute('aria-busy')
  }
  function enter(){
    if(!active())return
    jumpToClients=['#work&clients','#work&manager','#work&experiment'].includes(location.hash)
    if(location.hash==='#work&experiment')clientUI.managerTab='experiment'
    render();refresh()
  }
  addEventListener('rf-office',e=>{
    const url=e.detail?.office
    if(url&&office===url)return
    reset()
    const secret=localStorage.getItem('rfOwner2')||''
    if(!url||!/^[a-f0-9]{64}$/i.test(secret)){if(!secret)chooseGoal('');return}
    office=url
    try{discreet=sessionStorage.getItem('rfWorkHidden')==='1'}catch{}
    try{selectedId=localStorage.getItem('rfGoalChoice')||''}catch{}
    key=crypto.subtle.importKey('raw',Uint8Array.from(secret.match(/../g),v=>parseInt(v,16)),'AES-GCM',false,['encrypt','decrypt'])
    enter()
  })
  addEventListener('pagehide',reset)
  addEventListener('storage',e=>{if(!e.key||e.key==='rfOwner2')reset()})
  for(const name of ['rfhub','popstate','rfpage','hashchange'])addEventListener(name,enter)
  addEventListener('online',refresh)
  document.addEventListener('visibilitychange',refresh)
  setInterval(refresh,30000)
})()
