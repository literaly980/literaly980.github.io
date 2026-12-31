// Rendered only inside the reconciled owner view. No public portfolio or messaging API.
globalThis.RfCasebook=(()=>{
  const parts=[['task','Задача','Что мешало до начала работы?'],['solution','Решение','Что именно ты изменил?'],['check','Проверка','Как проверили результат и что получилось?']]
  const request='Спасибо за совместную работу! Если удобно, оставьте короткий отзыв о результате. Что стало проще и что ещё можно улучшить?'
  const scope=(r,m)=>m?.project?.startsWith(r.src+'-')?m.project:r.src+':'+r.id
  function state(r,marks){
    const m=marks[r.id],key=scope(r,m)
    const draft=m?.caseDraft||{}
    const exact=draft.key===key
    return {key,task:draft.task||'',solution:draft.solution||'',check:draft.check||'',
      accepted:exact&&draft.accepted,allowed:exact&&draft.allowed,
      text:exact&&draft.text||'',asked:draft.asked||'',review:!!m?.review}
  }
  function list(records,visible,marks){
    // Use all periods to honour requests on an earlier instalment of the same linked project.
    const groups=new Map(),ids=new Set(visible.map(r=>r.id))
    for(const r of records){
      if(!['paid','receipt'].includes(r.stage))continue
      const s=state(r,marks)
      let group=groups.get(s.key)
      if(!group)groups.set(s.key,group={rows:[],asked:'',review:false})
      if(ids.has(r.id))group.rows.push({...r,...s})
      group.asked=group.asked||s.asked
      group.review=group.review||s.review
    }
    const items=[],pending=[]
    for(const group of groups.values()){
      const rows=group.rows.sort((a,b)=>b.day.localeCompare(a.day))
      const first=rows.find(r=>r.accepted)
      for(const row of rows){
        row.sent=group.asked
        row.received=group.review
        row.requestable=!group.review&&!group.asked&&first===row
        items.push(row)
        if(row.requestable)pending.push(row)
      }
    }
    return {items:items.sort((a,b)=>b.day.localeCompare(a.day)),pending}
  }
  function reason(item){
    if(!item.accepted)return 'Сначала отметь приёмку результата.'
    if(parts.some(([name])=>!item[name]?.trim()))return 'Заполни задачу, решение и проверку.'
    const content=parts.map(([name])=>item[name]).join('\n')
    if(/@|(?:https?:|www\.|t\.me\/)|[\p{L}\d-]+\.(?:ru|com|net|org|io|рф)\b|(?:\+?\d[\s().-]*){7}/iu.test(content))return 'Убери контакты, ссылки и длинные номера.'
    return item.allowed?'':'Нужно разрешение клиента именно на этот текст.'
  }
  function material(item){
    if(reason(item))return null
    return parts.map(([name,label])=>label+'\n'+item[name].trim()).join('\n\n')
  }
  function editor(ctx,r,fmt){
    const {el,form,diary,today,save,warn}=ctx
    const {fields,field,show}=form('Личный кейс')
    fields.classList.add('cbForm')
    fields.append(el('p','clientHint',fmt.names[r.src]+' · '+fmt.date(r.day)+(r.minutes?' · '+fmt.duration(r.minutes*60):'')+' · Только у тебя'))
    const select=(name,title,options,value)=>{
      const x=field(name,title,'select')
      options.forEach(([id,label])=>x.add(new Option(label,id)))
      x.value=value
      return x
    }
    const accepted=select('accepted','Результат принят клиентом?',[['0','Пока не подтверждено'],['1','Да, клиент принял работу']],r.accepted?'1':'0')
    const feedback=el('div','cbFeedback')
    fields.append(feedback)
    const response=field('response','Текст для клиента','textarea',r.text||request)
    response.rows=3;response.maxLength=420
    const status=select('feedback','Отметить вручную',[[r.sent?'sent':'new',r.sent?'Запрошен '+fmt.date(r.sent):'Ещё не просил'],...r.sent?[]:[['sent','Я уже попросил отзыв']],['done','Отзыв получен']],r.received?'done':r.sent?'sent':'new')
    const hint=el('p','clientHint','Здесь только черновик. Отправки нет.')
    feedback.append(response.parentNode,hint,status.parentNode)
    function toggle(){
      feedback.hidden=accepted.value!=='1'||r.received
      response.parentNode.hidden=hint.hidden=!!r.sent||status.value!=='new'
    }
    status.onchange=toggle
    toggle()
    if(r.received)fields.append(el('p','clientHint','Отзыв получен. Больше не напоминаю.'))
    fields.append(el('h3','','Для портфолио'),el('p','clientHint','Без имён, названий компаний, ссылок, контактов и данных клиента.'))
    const controls={}
    for(const [name,label,placeholder] of parts){
      const x=field(name,label,'textarea',r[name],placeholder)
      x.rows=2;x.maxLength=320
      controls[name]=x
      const step=diary.marks[r.id]?.delivery?.text
      if(name==='task'&&step&&!r.task){
        const use=ctx.button('Взять задачу из плана','cbFill',()=>{
          if(!x.value.trim()){x.value=step.slice(0,320);access(true)}
          use.remove();x.focus()
        })
        fields.append(use)
      }
    }
    const consent=select('allowed','Права на этот текст',[['0','Только личный черновик'],['1','Клиент разрешил публикацию этого текста']],r.allowed?'1':'0')
    const info=el('p','clientHint')
    fields.append(info)
    function current(){
      const entry={key:r.key,accepted:accepted.value==='1'?(r.accepted||today):'',allowed:'',
        asked:r.asked||(!r.sent&&status.value==='sent'&&accepted.value==='1'?today:''),text:response.value.trim()}
      for(const [key,x] of Object.entries(controls))entry[key]=x.value.trim()
      if(entry.accepted&&consent.value==='1')entry.allowed=r.allowed&&parts.every(([key])=>entry[key]===r[key])?r.allowed:today
      return entry
    }
    function access(reset){
      if(reset)consent.value='0'
      const block=reason({...current(),allowed:true})
      consent.disabled=!!block
      if(block)consent.value='0'
      info.textContent=(block||reason(current())||'После сохранения можно скачать текст.')+' На сайте ничего не публикуется.'
    }
    for(const x of Object.values(controls))x.oninput=()=>access(true)
    accepted.onchange=()=>{toggle();access(true)}
    consent.onchange=()=>access(false)
    access(false)
    show(()=>{
      const entry=current()
      if(entry.allowed&&reason(entry))return warn(reason(entry))
      const mark={...diary.marks[r.id],caseDraft:entry,review:r.review||!!entry.accepted&&status.value==='done'&&!r.received}
      save({...diary,marks:{...diary.marks,[r.id]:mark}})
    })
  }
  function section(ctx,items,fmt){
    const {el,button}=ctx
    const panel=fold(ctx,'casesOpen','Кейсы и отзывы · '+items.length,'cbCases')
    panel.append(el('p','cpCaption','Привяжи платежи к одному заказу в учёте, чтобы просить отзыв один раз. Для каждого текста права сохраняются отдельно.'))
    for(const r of items){
      const row=el('div','cbRow')
      const title=el('div')
      title.append(el('b','',fmt.names[r.src]+' · '+fmt.date(r.day)+' · '+fmt.money(r.net)),
        el('p','cpCaption',r.received?'Отзыв получен':r.sent?'Отзыв запрошен '+fmt.date(r.sent):r.accepted?'Работа принята':'Приёмка не отмечена'))
      if(r.task)title.append(el('p','cbTask',r.task))
      const actions=el('div','cbActions')
      actions.append(button(r.task||r.accepted?'Изменить':'Создать кейс','cpAction cbEdit',()=>editor(ctx,r,fmt)))
      if(material(r)){
        actions.append(button('Скачать текст','cpAction cbExport',()=>{
          const body=material(r)
          if(!body||!row.isConnected)return
          const a=el('a')
          a.href=URL.createObjectURL(new Blob([body],{type:'text/plain;charset=utf-8'}))
          a.download='case.txt';a.click()
          setTimeout(()=>URL.revokeObjectURL(a.href),30000)
        }))
      }
      row.append(title,actions)
      panel.append(row)
    }
    return panel
  }
  function fold({el,ui},key,title,css){
    const panel=el('details','cpDetails '+css)
    panel.open=!!ui[key]
    panel.ontoggle=()=>{if(panel.isConnected)ui[key]=panel.open}
    panel.append(el('summary','',title))
    return panel
  }
  function analyse(month,kinds){
    const time={work:month.all.jobTime,...Object.fromEntries(Object.keys(kinds).map(k=>[k,0]))}
    for(const x of month.logs)if(Object.hasOwn(kinds,x.kind))time[x.kind]+=x.seconds
    const max=Math.max(0,...Object.values(time))
    const longest=Object.keys(time).filter(k=>max>0&&time[k]===max)
    const known=month.order.filter(k=>k!=='other')
    const top=Math.max(0,...known.map(k=>month.rows[k].net))
    const leaders=known.filter(k=>top>0&&month.rows[k].net===top)
    const actions={
      search:'На следующем поиске засеки 15 минут и посчитай подходящие задачи за это время.',
      work:'На следующем заказе сравни минуты по плану с фактическим временем выполнения.',
      talk:'В следующем диалоге уточни формат и критерий приёмки одним сообщением. Замерь время до согласования.',
      prep:'Собери следующий пример за 15 минут и отметь, ответил ли клиент.'}
    const next=month.all.missing?'Запиши время по оплатам без длительности и сравни ставку за час.':actions[longest[0]]||'Запусти таймер на один поиск и отметь, сколько задач подошло.'
    return {time,max,longest,top,leaders,next}
  }
  function report(ctx,month,fmt){
    const {el,today}=ctx
    const {names,kinds,duration,money}=fmt
    const title=new Date(today).toLocaleDateString('ru-RU',{year:'numeric',month:'long',timeZone:'UTC'})
    const panel=fold(ctx,'monthOpen','Итоги · '+title,'cbMonth')
    const {time,max,top,leaders,next}=analyse(month,kinds)
    const grid=el('div','cbGrid'),summary=el('div'),bars=el('div')
    summary.append(el('small','','Все площадки · после расходов'),el('strong','cbTotal',money(month.all.net)))
    summary.append(el('p','cpCaption',top?(leaders.length>1?'Поровну у лидеров · ':'Больше всего · ')+leaders.map(k=>names[k]).join(', ')+' · '+money(top):'Среди известных источников пока нет прибыли.'))
    if(month.rows.other?.net)summary.append(el('p','cpCaption','Уточни источник платежей из «Другое» в учёте.'))
    bars.append(el('small','','Куда ушло время'))
    for(const [k,n] of Object.entries({work:'Выполнение',...kinds}).sort(([a],[b])=>time[b]-time[a])){
      if(!time[k])continue
      const bar=el('div','cbBar')
      bar.append(el('span','',n),el('b','',duration(time[k])))
      const track=el('span','cbTrack'),fill=el('i')
      fill.style.width=(100*time[k]/max)+'%'
      track.append(fill);bar.append(track);bars.append(bar)
    }
    if(!max)bars.append(el('p','cpCaption','В этом месяце время ещё не записано.'))
    if(month.all.missing)bars.append(el('p','cpCaption','Платежи без учёта времени · '+month.all.missing))
    grid.append(summary,bars)
    const action=el('p','cbTry')
    action.append(el('b','','Что попробовать'),el('span','',next))
    panel.append(grid,action)
    return panel
  }
  return {list,editor,section,material,analyse,report}
})()
