// All planning metadata stays in the owner's encrypted notebook.
// Dates are calendar dates in Khabarovsk. No planned work is a payment.
globalThis.RfDayplan=(()=>{
  const weekday=day=>(new Date(day+'T00:00Z').getUTCDay()+6)%7
  const tomorrow=day=>new Date(Date.parse(day)+86400000).toISOString().slice(0,10)
  const date=d=>d.split('-').reverse().join('.')
  const cash=n=>n.toLocaleString('ru-RU')+' ₽'
  const duration=n=>Number.isInteger(n)&&n>=1&&n<=1440?n:20
  const minutes=t=>duration(t.minutes)+' мин'
  const meta=t=>[minutes(t),t.price?'план '+cash(t.price):'',t.accept||''].filter(Boolean).join(' · ')
  function weekInput(week,el,button){
    const row=el('div','dpWeek')
    row.setAttribute('role','group');row.setAttribute('aria-label','Рабочие дни')
    const days=['Пн','Вт','Ср','Чт','Пт','Сб','Вс'].map((name,i)=>{
      const b=button(name,'',()=>b.setAttribute('aria-pressed',String(b.getAttribute('aria-pressed')!=='true')))
      b.setAttribute('aria-pressed',String(!Array.isArray(week)||week.includes(i)))
      row.append(b);return b
    })
    return {row,value:()=>days.flatMap((b,i)=>b.getAttribute('aria-pressed')==='true'?[i]:[])}
  }
  function stepsFor(previous,labels){
    // A reordered step keeps its own result. Only a single unambiguous in-place rename inherits metadata.
    return labels.map((text,i)=>{
      let found=previous.find(t=>t.text===text)
      if(!found&&previous.length===labels.length&&previous.filter(t=>!labels.includes(t.text)).length===1
          &&!labels.includes(previous[i].text))found=previous[i]
      return found?{...found,text}:{text,done:false}
    })
  }
  function activeJobs(income,diary){
    const byId=new Map()
    const add=(id,source)=>{
      const mark=diary.marks[id]||{}
      const info=mark.delivery||{}
      byId.set(id,{id,source:mark.src||source,project:mark.project,number:id.slice(1),due:info.due||'',text:info.text||'',minutes:duration(info.minutes),checked:info.checked})
    }
    for(const job of Array.isArray(income?.pipeline)?income.pipeline:[]){
      if(job?.state==='work'&&/^rf-\d+$/.test(job.id))add('n'+job.id.slice(3),'rf')
    }
    for(const r of Array.isArray(income?.clients?.records)?income.clients.records:[]){
      if(!Array.isArray(r)||typeof r[0]!=='string')continue
      if(r[2]==='work')add(r[0],r[1])
      else byId.delete(r[0])
    }
    return [...byId.values()].sort((a,b)=>(a.due||'9999').localeCompare(b.due||'9999'))
  }
  function schedule(goals,selected,diary,jobs,today){
    const settings=diary.dayPlan?.day===today?diary.dayPlan:{}
    const free=Number.isInteger(settings.free)?settings.free:60
    const reserved=Number.isInteger(settings.reserved)?settings.reserved:0
    const list=[],later=[],waiting=[]
    const practiced=settings.practice===true
    let spent=practiced?20:0
    for(const job of jobs){
      if(job.checked===today)spent+=job.minutes
      else list.push({job,minutes:job.minutes})
    }
    const ordered=goals.slice().sort((a,b)=>Number(b===selected)-Number(a===selected)||(a.due||'9999').localeCompare(b.due||'9999'))
    for(const goal of ordered)goal.steps.forEach((task,i)=>{
      const entry={goal,task,i,minutes:duration(task.minutes)}
      if(task.done){
        if(task.finished===today)spent+=duration(task.spent||task.minutes)
      }else if(task.after>today||goal.start>today||Array.isArray(goal.week)&&!goal.week.includes(weekday(today)))later.push(entry)
      else list.push(entry)
    })
    const room=Math.max(0,free-reserved-spent)
    const planned=[]
    let used=0
    for(const item of list){
      if(item.minutes>room-used)waiting.push(item)
      else {planned.push(item);used+=item.minutes}
    }
    const restDay=goals.length>0&&goals.every(g=>Array.isArray(g.week)&&!g.week.includes(weekday(today)))
    if(!practiced&&!list.length&&!jobs.length&&!restDay&&room>=20){
      planned.push({practice:true,minutes:20});used+=20
    }
    return {today,free,reserved,spent,room,used,planned,later,waiting,practiced,restDay}
  }
  function exercise({el,button,done,items,ui}){
    const block=el('div','dpPractice')
    const bot=items.some(x=>/бот|автоматизац|публикац/i.test(x.title))
    const title=bot?'Проверить повторную отправку':'Сверить два прайса'
    const hint=bot?'Запиши тест с событиями A12, B04, A12 и C07. Затем повтори его с той же очередью. Канал должен получить каждое уникальное событие один раз. Сколько сообщений будет в канале после двух запусков?':
      'Собери две строки в таблице и сравни их по артикулу. Цена A12 выросла с 980 до 1 120 ₽. Цена B04 упала с 570 до 430 ₽. Поменяй строки местами во втором прайсе. На сколько рублей изменился общий итог?'
    const answer=bot?3:0
    const detail=bot?'Повтор A12 пропускаем. Остаются A12, B04 и C07.':'Изменения +140 и −140 ₽ компенсируют друг друга. Проверяй цены по строкам.'
    const open=el('details','dpExercise')
    open.open=!!ui.exercise
    open.ontoggle=()=>{if(open.isConnected)ui.exercise=open.open}
    open.append(el('summary','',title+' · 20 мин'),el('p','','Практика. '+hint))
    const tryIt=el('form','dpAnswer')
    const input=el('input');input.type='number';input.inputMode='numeric';input.placeholder='Ответ';input.required=true
    input.setAttribute('aria-label','Ответ на упражнение')
    const submit=el('button','','Проверить');submit.type='submit'
    const result=el('p','dpResult');result.setAttribute('role','status')
    tryIt.append(input,submit)
    tryIt.onsubmit=e=>{
      e.preventDefault()
      if(input.valueAsNumber!==answer){result.textContent=bot?'Попробуй выписать каждый код один раз.':'Сложи отдельно две старые цены и две новые.';return}
      result.textContent='Верно. '+detail
      tryIt.replaceWith(button('Отметить выполненным','dpFinish',done))
    }
    open.append(tryIt,result);block.append(open)
    return block
  }
  function render(ctx){
    const {today,goals,selected,diary,income,ui,el,button,link,form,warn,update,edit,save,names}=ctx
    const jobs=activeJobs(income,diary)
    const plan=schedule(goals,selected,diary,jobs,today)
    const wrap=el('div','dpWrap')
    const saveDay=values=>save({...diary,dayPlan:{day:today,free:plan.free,reserved:plan.reserved,practice:plan.practiced,...values}})
    function budget(){
      const {field,fields,show}=form('Время на сегодня')
      const free=field('free','Сколько минут есть сегодня','number',plan.free)
      const events=field('reserved','Из них на встречи и занятия','number',plan.reserved)
      for(const field of [free,events]){field.min=0;field.max=1440;field.required=true}
      fields.append(el('p','lifeMeta','План учитывает и уже выполненные сегодня шаги. Завтра лимит снова будет 60 минут.'))
      show(()=>{
        if(+events.value>+free.value)return warn('На встречи отведено больше времени, чем есть в плане.')
        saveDay({free:+free.value,reserved:+events.value})
      })
    }
    const mark=(j,delivery)=>save({...diary,marks:{...diary.marks,[j.id]:{...diary.marks[j.id],delivery}}})
    function delivery(j){
      const {field,fields,show}=form('Заказ №'+j.number)
      const due=field('deadline','Согласованный срок','date',j.due)
      const text=field('action','Следующее действие','text',j.text,'Например, проверить форму на телефоне')
      text.maxLength=120
      const time=field('minutes','На этот шаг, мин','number',j.minutes)
      time.max=1440;time.required=true
      fields.append(el('p','lifeMeta','Срок виден только тебе. Сверь дату с заказчиком перед сохранением.'))
      show(()=>mark(j,{due:due.value,text:text.value.trim(),minutes:+time.value,checked:j.checked}))
    }
    if(jobs.length){
      const live=el('section','dpJobs')
      live.append(el('h3','','В работе · '+jobs.length))
      for(const j of jobs){
        const line=el('div','dpJob'),body=el('div')
        const deadline=!j.due?'Срок не указан':j.due===today?'Сдать сегодня':(j.due<today?'Срок прошёл · ':'Сдать до ')+date(j.due)
        body.append(el('small','',deadline),el('strong','',(names[j.source]||'Заказ')+' · №'+j.number))
        if(j.text)body.append(el('p','',j.text))
        line.append(body,button(j.due?'Изменить срок':'Указать срок','dpEditDeadline',()=>delivery(j)))
        live.append(line)
      }
      live.append(link('Открыть учёт заказов','income'));wrap.append(live)
    }
    const box=el('details','dpDay')
    box.open=!!ui.planOpen
    box.ontoggle=()=>{if(box.isConnected)ui.planOpen=box.open}
    const top=el('summary','dpTitle')
    const first=plan.planned[0]
    const next=first?.job?first.job.text||'Заказ №'+first.job.number:first?.task?.text||
      (first?.practice?'Короткая практика':plan.waiting.length?'Измени лимит или разбей шаг':'Нет дел на сегодня')
    top.append(el('strong','','Сегодня'),el('span','',next),el('b','',plan.used+' из '+plan.room+' мин'))
    box.append(top)
    const toolbar=el('div','dpBar')
    const labels=['Всего '+plan.free+' мин']
    if(plan.reserved)labels.push('встречи '+plan.reserved+' мин')
    if(plan.spent)labels.push('выполнено по плану '+plan.spent+' мин')
    toolbar.append(el('span','',labels.join(' · ')),button('Изменить время','dpBudget',budget))
    const meter=el('progress')
    meter.max=plan.free||1;meter.value=Math.min(plan.free,plan.spent+plan.reserved+plan.used)
    meter.setAttribute('aria-label','Распределено минут за день')
    box.append(toolbar,meter)
    function taskLine(item,inPlan){
      const {job,task,goal,i}=item
      const line=el('div','dpLine')
      const body=el('div')
      body.append(el('small','',job?'Заказ №'+job.number:goal.name),el('strong','',job?job.text||'Уточнить критерий сдачи':task.text))
      body.append(el('span','',job?minutes(job):meta(task)))
      const actions=el('div','dpButtons')
      if(inPlan){
        actions.append(button('Готово','dpDone',()=>job?mark(job,{text:job.text,due:job.due,minutes:job.minutes,checked:today}):
          update(goal,i,{done:true,finished:today,spent:item.minutes,after:''})))
        if(task)actions.append(button('На завтра','dpMove',()=>update(goal,i,{after:tomorrow(today)})))
      }
      actions.append(button('Изменить','dpEdit',()=>job?delivery(job):edit(goal,i)))
      line.append(body,actions)
      return line
    }
    for(const item of plan.planned){
      if(!item.practice)box.append(taskLine(item,true))
      else box.append(exercise({el,button,ui,items:(income?.feed?.items||[]).filter(r=>r.expires>Date.now()/1000),done:()=>saveDay({practice:true})}))
    }
    if(plan.practiced)box.append(el('p','dpSuccess','✓ Упражнение выполнено'))
    if(!plan.planned.length&&!plan.waiting.length&&!plan.practiced)
      box.append(el('p','dpHint',plan.restDay?'Сегодня выходной по твоему графику.':plan.room<20?'На практику нужно 20 свободных минут.':'На сегодня всё. Добавь следующий шаг в цель.'))
    if(plan.waiting.length||plan.later.length){
      const more=el('details','dpLater')
      more.append(el('summary','','Вне плана · '+(plan.waiting.length+plan.later.length)))
      if(plan.waiting.length)more.append(el('p','dpHint','Не поместились в оставшееся время.'))
      for(const item of plan.waiting)more.append(taskLine(item,false))
      for(const item of plan.later){
        more.append(el('p','dpHint',item.task.after>today?'С '+date(item.task.after):'В ближайший рабочий день цели'),taskLine(item,false))
      }
      box.append(more)
    }
    box.append(el('p','dpHint','Открытые шаги перейдут на следующий день. Отметка «Готово» меняет только план. Доход появится после оплаты.'))
    wrap.append(box)
    return {wrap,urgent:jobs.length>0}
  }
  return {render,weekInput,stepsFor,meta,minutes,schedule,activeJobs,tomorrow}
})()
