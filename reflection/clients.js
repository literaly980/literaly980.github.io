// Private client path. Only settled rows enter revenue. A listing is never an invoice.
globalThis.RfClients=(()=>{
  const names={kw:'Kwork',fl:'FL.ru',fr:'Freelance.ru',lz:'Lolz',fj:'FreelanceJob',rf:'Reflection',direct:'Напрямую',other:'Другое',job:'По найму'}
  const kinds={search:'Поиск и отклики',talk:'Переписка',prep:'Подготовка примера'}
  const money=n=>(n/100).toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽'
  const duration=s=>s<60?s+' с':[s>=3600?Math.floor(s/3600)+' ч':'',Math.floor(s%3600/60)?Math.floor(s%3600/60)+' мин':''].filter(Boolean).join(' ')
  const stamp=ms=>new Date(ms+36000000).toISOString().slice(0,10)
  const date=d=>d.split('-').reverse().join('.')
  const book=()=>({logs:[],marks:{},timer:null})
  const shifted=(iso,n)=>new Date(Date.parse(iso)+n*86400000).toISOString().slice(0,10)
  function splitTimer(start,seconds){
    const first=stamp(start)
    const midnight=Date.parse(shifted(first,1))-36000000
    const before=Math.min(seconds,Math.ceil((midnight-start)/1000))
    const parts=[{day:first,seconds:before}]
    if(seconds>before)parts.push({day:shifted(first,1),seconds:seconds-before})
    return parts
  }
  function comparePlan(entries,diary,src){
    const actual=new Map()
    for(const r of entries){
      const id=diary.marks[r.id]?.project
      if(!id||!id.startsWith(r.src+'-')||src&&src!==r.src||!paid(r))continue
      const rec=actual.get(id)||{net:0,mins:0}
      rec.net+=r.net;rec.mins+=r.minutes
      actual.set(id,rec)
    }
    return Object.entries(diary.estimates||{}).filter(([id])=>!src||id.startsWith(src+'-')).map(([id,e])=>{
      const rec=actual.get(id)
      return {id,...e,delta:rec?rec.net-e.net:null,time:rec?.mins?rec.mins-e.minutes:null}
    })
  }
  const srcOk=s=>Object.hasOwn(names,s)&&s!=='job'
  const paid=r=>r.stage==='paid'||r.stage==='receipt'
  const slot=()=>({sent:0,waiting:0,reply:0,open:0,work:0,paid:0,receipt:0,net:0,jobTime:0,extra:0,missing:0,reviews:0,offers:[]})
  function summarise(data,diary,today,span,offers,includeSalary=false){
    const from=span?new Date(Date.parse(today)-(span-1)*86400000).toISOString().slice(0,10):'0000-01-01'
    const inside=d=>d>=from&&d<=today
    const rows={},entries=[]
    const row=s=>rows[s]??=slot()
    for(const [src,k,d,n] of data.events){
      if(srcOk(src)&&['sent','reply','waiting'].includes(k)&&inside(d))row(src)[k]+=n
    }
    const seen=new Set()
    for(const [id,base,stage,day,net,mins] of data.records){
      if(seen.has(id))continue
      seen.add(id)
      if((base==='job'&&!includeSalary)||day>today)continue
      const mark=diary.marks[id]||{}
      const src=base==='job'?'job':srcOk(mark.src)?mark.src:srcOk(base)?base:'other'
      const minutes=mins||mark.minutes||0
      const r={id,src,base,stage,day,net,mins,minutes,review:!!mark.review}
      const ongoing=['work','talk','new'].includes(stage)
      if(!inside(day)&&!ongoing)continue
      entries.push(r)
      const a=row(src)
      if(ongoing)a[stage==='work'?'work':'open']++
      if(!inside(day))continue
      a.jobTime+=minutes*60
      if(paid(r)){
        a[stage]++
        a.net+=net
        if(!minutes)a.missing++
        if(r.review)a.reviews++
      }
    }
    const logs=diary.logs.filter(l=>srcOk(l.src)&&inside(l.day))
    for(const l of logs)row(l.src).extra+=l.seconds
    for(const o of offers)if(srcOk(o.channel)&&o.delivery!=='history'&&!o.restricted&&o.cap>0)row(o.channel).offers.push(o)
    const all=slot()
    for(const a of Object.values(rows)){
      for(const k of Object.keys(all))if(k!=='offers')all[k]+=a[k]
      all.offers.push(...a.offers)
    }
    for(const a of [...Object.values(rows),all]){
      a.time=a.extra+a.jobTime
      a.rate=a.missing||!a.time?null:Math.round(a.net*3600/a.time)
      a.executionRate=a.missing||!a.jobTime?null:Math.round(a.net*3600/a.jobTime)
    }
    const order=Object.keys(rows).sort((a,b)=>rows[b].net-rows[a].net||
      rows[b].work-rows[a].work||rows[b].offers.length-rows[a].offers.length||
      rows[b].sent-rows[a].sent||rows[b].time-rows[a].time)
    return {rows,all,order,logs,entries}
  }
  function priority(j){
    // Multi-system builds at micro-task rates are rarely a good first sample.
    if(j.cap<=1000&&/автопост|магазин|mini app|под ключ|интеграц|нейросет/i.test(j.title))return -1
    return (j.starter?120:0)+(j.score||0)+(j.offers!=null&&j.offers<=8?18:0)
  }
  function render(ctx){
    const {el,button,link,data,diary,ui,offers,today,form,save,warn,draftFor}=ctx
    const box=el('section','clientPath')
    box.id='clientPath'
    box.setAttribute('aria-label','Путь к первому клиенту')
    if(!data||data.v!==1){
      box.append(el('h3','','Путь к первому клиенту'),el('p','','Сводка временно недоступна. Данные обновятся при следующей проверке.'))
      return box
    }
    const source=ctx.verify?{...data,records:data.records.filter(r=>!['paid','receipt'].includes(r[2]))}:data
    const model=summarise(source,diary,today,ui.span||0,offers)
    const {rows,all,order}=model
    const src=ui.src||''
    const a=src?rows[src]||slot():all
    const fmt={money,names,date,duration,kinds}
    const history=ui.span?summarise(source,diary,today,0,[]):model
    const cases=RfCasebook.list(history.entries,model.entries.filter(r=>!src||r.src===src),diary.marks)
    const change=(patch,focus)=>{
      Object.assign(ui,patch)
      const next=render(ctx)
      box.replaceWith(next)
      next.querySelector(focus)?.focus({preventScroll:true})
    }
    function select(label,values,value){
      const s=el('select')
      s.setAttribute('aria-label',label)
      for(const [key,name] of Object.entries(values))s.add(new Option(name,key))
      s.value=value
      return s
    }
    function sourceField(field,value){
      const s=field('venue','Площадка','select')
      for(const [k,v] of Object.entries(names))if(srcOk(k))s.add(new Option(v,k))
      s.value=value||a.offers[0]?.channel||order[0]||'kw'
      return s
    }
    function editTime(item,mode){
      const starting=mode==='start',stopping=mode==='stop'
      const {fields,field,show}=form(starting?'Начать отсчёт':stopping?'Завершить отсчёт':item?'Изменить время':'Записать время')
      const s=sourceField(field,item?.src||src)
      const k=field('activity','На что ушло время','select')
      for(const [key,text] of Object.entries(kinds))k.add(new Option(text,key))
      k.value=item?.kind||'search'
      let day,mins,secs,elapsed
      if(!starting){
        elapsed=stopping?Math.max(1,Math.floor((Date.now()-item.start)/1000)):item?.seconds??900
        if(stopping&&elapsed>4*3600){
          fields.append(el('p','clientHint','Таймер шёл '+duration(elapsed)+'. Проверь длительность и введи фактическое время.'))
        }
        day=field('logDay','Дата','date',item?.day||stamp(Date.now()))
        day.max=stamp(Date.now());day.required=true
        mins=field('minutes','Минуты','number',Math.floor(elapsed/60))
        mins.min=0;mins.max=1440;mins.required=true
        secs=field('seconds','Секунды','number',elapsed%60)
        secs.min=0;secs.max=59;secs.required=true
        if(stopping&&elapsed>4*3600){mins.value='';secs.value='0'}
        if(stopping)fields.append(el('p','clientHint','Если оставить дату и длительность без изменений, время разделится по полуночи.'))
      }
      fields.append(el('p','clientHint','Время выполнения берётся из карточки заказа. Здесь учитывай только дополнительные затраты времени.'))
      if(item){
        const del=button(stopping?'Отменить отсчёт':'Удалить запись','lifeDel',()=>{
          del.replaceWith(button('Подтвердить удаление','lifeDel',()=>save(stopping?{...diary,timer:null}:{...diary,logs:diary.logs.filter(x=>x.id!==item.id)})))
        })
        fields.append(del)
      }
      show(()=>{
        const entry={src:s.value,kind:k.value}
        if(starting)return save({...diary,timer:{...entry,start:Date.now()}})
        const seconds=Number(mins.value)*60+Number(secs.value)
        if(!seconds||seconds>86400)return warn('Укажи время от секунды до 24 часов.')
        const id=item?.id||crypto.randomUUID()
        if(stopping&&seconds===elapsed&&day.value===stamp(item.start)){
          const parts=splitTimer(item.start,seconds).map(p=>({...entry,...p,id:crypto.randomUUID()}))
          return save({...diary,timer:null,logs:[...parts,...diary.logs]})
        }
        const log={...entry,id,seconds,day:day.value}
        save({...diary,timer:stopping?null:diary.timer,logs:item?.id?diary.logs.map(x=>x.id===id?log:x):[log,...diary.logs]})
      })
      fields.querySelector('[type=submit]').textContent=starting?'Запустить таймер':'Сохранить'
    }
    function editMark(r){
      const {field,fields,show}=form('Учёт заказа')
      const s=sourceField(field,r.src)
      const project=RfManager.binding(ctx,r,s,field)
      let mins,review
      fields.append(el('p','clientHint',date(r.day)+(paid(r)?' · '+money(r.net):'')+' · '+names[r.base]))
      if(r.mins)fields.append(el('p','clientHint','В карточке уже учтено '+duration(r.mins*60)+'.'))
      else{
        mins=field('minutes','Выполнение, минут','number',r.minutes||'','Укажи, если известно')
        mins.max=100000
      }
      if(paid(r)){
        const similar=model.entries.filter(x=>x.id!==r.id&&paid(x)&&x.day===r.day&&x.net===r.net&&x.src===r.src)
        if(similar.length)fields.append(el('p','clientHint','Есть ещё поступление на ту же сумму за этот день. Сверь исходные записи перед привязкой к заказу.'))
        review=field('review','Отзыв клиента','select')
        review.add(new Option('Пока нет','0'));review.add(new Option('Получен','1'))
        review.value=r.review?'1':'0'
      }
      fields.append(el('p','clientHint','Эти отметки видны только тебе. Сумма и статус заказа остаются в исходном учёте.'))
      show(()=>{
        const next={...diary.marks[r.id],src:s.value,project:project?.value||'',minutes:Number(mins?.value||0),review:review?.value==='1'}
        if(next.caseDraft&&(next.src!==r.src||next.project!==(diary.marks[r.id]?.project||''))){
          next.caseDraft={...next.caseDraft,accepted:'',allowed:'',text:''}
        }
        if(next.project&&paid(r)&&model.entries.some(x=>x.id!==r.id&&paid(x)&&x.day===r.day&&x.net===r.net&&diary.marks[x.id]?.project===next.project)){
          if(!fields.querySelector('[name=distinct]')){
            const confirm=field('distinct','Два разных поступления одной суммы?','select')
            confirm.add(new Option('Сначала сверить',''));confirm.add(new Option('Да, подтверждаю обе оплаты','yes'))
            fields.append(fields.querySelector('[type=submit]'))
          }
          if(fields.querySelector('[name=distinct]').value!=='yes')return warn('Проверь, что платёж не внесён дважды.')
        }
        save({...diary,marks:{...diary.marks,[r.id]:next}},next.src)
      })
    }

    const head=el('div','cpHead')
    const title=el('h3','','Путь к первому клиенту')
    const filters=el('div','cpFilters')
    const choices={'':'Все площадки'}
    for(const code of [...order,...Object.keys(names)])if(srcOk(code))choices[code]=names[code]
    const venue=select('Источник заказов',choices,src)
    const period=select('Период работы',{'0':'Всё время','7':'7 дней','30':'30 дней'},String(ui.span||0))
    venue.onchange=()=>change({src:venue.value},'.cpFilters select')
    period.onchange=()=>change({span:Number(period.value)},'.cpFilters select:last-child')
    filters.append(venue,period);head.append(title,filters);box.append(head)

    const layout=el('div','cpLayout')
    const left=el('div','cpReport')
    const path=el('ol','cpPath')
    const steps=[['Отклики',a.sent],['Ответы',a.reply],['В работе',a.work],['Оплаты',a.paid+a.receipt]]
    const current=steps.reduce((n,[,v],i)=>v?i:n,-1)
    steps.forEach(([label,n],i)=>{
      const step=el('li',i===current?'cpHere':'')
      step.append(el('b','',String(n)),el('span','',label))
      path.append(step)
    })
    left.append(path)
    const perf=el('div','cpPerf')
    const rate=v=>v.rate===null?'—':money(v.rate)+' / ч'
    for(const [label,n] of [['После расходов',money(a.net)],['Учтено времени',duration(a.time)],['За час',rate(a)]]){
      const part=el('div')
      part.append(el('span','',label),el('strong','',n))
      perf.append(part)
    }
    left.append(perf)
    const info=el('p','cpCaption',[a.waiting?'Жду ответа · '+a.waiting:'',a.open?'Новые заявки и обсуждения · '+a.open:'',a.reviews?'Отзывов · '+a.reviews:'',a.missing?'Без времени · '+a.missing:!a.time?'Запиши время для расчёта ставки':''].filter(Boolean).join('   /   '))
    if(info.textContent)left.append(info)

    const tools=el('div','cpTools')
    const timer=diary.timer
    const clock=button(timer?'Завершить':'Начать отсчёт','cpStart',()=>editTime(timer,timer?'stop':'start'))
    if(timer){
      const time=el('span','cpClock')
      time.dataset.since=String(timer.start)
      tick(time)
      clock.append(' · '+names[timer.src]+' ',time)
    }
    tools.append(clock,button('＋ Время','cpAdd',()=>editTime()))
    if(timer){
      const focus=el('a','cpAction','Музыка для фокуса')
      focus.href='./music.html#mix=focus'
      tools.append(focus)
    }
    left.append(tools)
    const right=el('div','cpNext')
    const offer=a.offers.slice().sort((x,y)=>priority(y)-priority(x)||y.posted-x.posted)[0]
    const check=offers.filter(o=>(!src||o.channel===src)&&(o.restricted||!o.cap)&&o.delivery!=='history'&&!ctx.manager?.recent?.[o.id]&&!diary.pitches?.[o.id])
    const manage=()=>{
      const goto=el('a','cpAction','Мои заказы в Telegram ↗')
      goto.href='https://t.me/searchjob1q_bot?start=orders';goto.target='_blank';goto.rel='noopener noreferrer'
      return goto
    }
    const details=el('details','cpDetails')
    const inspect=()=>{
      details.open=true
      details.querySelector('summary').focus()
      details.scrollIntoView({block:'start'})
    }
    const action=(what,why,node)=>{
      right.append(el('strong','',what),el('p','',why),node)
    }
    right.append(el('small','','Следующий шаг'))
    if(a.work||a.open){
      action(a.work?'Заверши текущий заказ':'Согласуй результат',a.work?'Сверь требования с результатом. После оплаты укажи затраты и время.':'Уточни у клиента задачу, формат сдачи и бюджет.',manage())
    }else if(a.missing){
      action('Уточни время выполнения','Не у всех оплат есть длительность. Укажи её, чтобы сравнить ставку за час.',button('К оплатам','cpAction',inspect))
    }else if(cases.pending.length){
      const item=cases.pending[0]
      action('Попроси отзыв',names[item.src]+' · '+date(item.day)+'. Работа принята. Проверь текст и отметь запрос после отправки.',button('Открыть черновик','cpAction',()=>RfCasebook.editor(ctx,item,fmt)))
    }else if(offer){
      const caution=priority(offer)<0
      action(offer.title,names[offer.channel]+' · бюджет до '+money(Math.round(offer.cap*100))+'. '+(caution?'Объём большой. Согласуй один оплачиваемый этап.':offer.starter?'Небольшой заказ. Покажи один похожий результат.':'Уточни объём и условия перед откликом.'),draftFor(offer))
      const go=el('a','cpAction','Условия заказа ↗')
      go.href=offer.url;go.target='_blank';go.rel='noopener noreferrer'
      right.insertBefore(go,right.querySelector('details'))
      if(Number.isFinite(offer.net)&&offer.net>0){
        const bid=el('div','cpBid','Если уйдёт ')
        const plan=diary.estimates?.[offer.id]
        const duration=select('Оценка времени на заказ',{'1':'1 ч','2':'2 ч','4':'4 ч','8':'8 ч','16':'16 ч','24':'24 ч','40':'40 ч'},ui.bid?.id===offer.id?ui.bid.hours:plan?String(plan.minutes/60):'4')
        const note=el('output')
        const estimate=()=>{
          const hours=duration.value
          ui.bid={id:offer.id,hours}
          note.textContent='до '+money(Math.round(100*offer.net/Number(hours)))+' / ч'
        }
        duration.onchange=estimate
        estimate()
        bid.append(duration,note,el('small','','Расчёт с запасом 20% на расходы. В доход не входит.'))
        const record=button(plan?'План сохранён':'Запомнить план','cpAction',()=>{
          const saved={net:Math.round(offer.net*100),minutes:Number(duration.value)*60}
          save({...diary,estimates:{...diary.estimates,[offer.id]:saved}})
        })
        record.disabled=!!plan
        bid.append(record)
        right.insertBefore(bid,go)
      }
    }else if(check.length){
      const item=check.find(r=>r.review)||check[0]
      const open=el('a','cpAction','Проверить условия ↗')
      open.href=item.url;open.target='_blank';open.rel='noopener noreferrer'
      action(item.title,[names[item.channel],item.review||'Сначала уточни бюджет, объём и условия доступа.'].join(' · '),open)
    }else if(a.waiting||a.reply){
      const queue=ctx.board?.queue||[]
      const follow=queue.find(r=>['prepare','exam','form','meeting','offer'].includes(r.next||r.state))
      const hint=follow?[follow.name,follow.when].filter(Boolean).join(' · '):'Проверь, кто уже ответил. Не дублируй отправленные сообщения.'
      action(follow?'Сверь ближайший этап':'Ответы по откликам · '+a.reply,hint,link('Входящие','inbox'))
    }else{
      action('Начни с поиска',src?'В этом разделе пока нет подходящих заказов.':'Поищи по одному навыку, например QA или Python.',button('К поиску','cpAction',()=>document.querySelector('.wdForm input')?.focus()))
    }
    if(a.offers.length)right.append(el('p','cpAvailable','Открытых предложений с ценой · '+a.offers.length))
    if(check.length&&!ctx.manager){
      const list=el('details','cpReview')
      list.open=ui.checkOpen??(!a.offers.length&&!a.work&&!a.open)
      list.ontoggle=()=>{if(list.isConnected)ui.checkOpen=list.open}
      list.append(el('summary','','Нужно проверить условия · '+check.length))
      for(const o of check){
        const row=el('div')
        const go=el('a','',o.title+' ↗')
        go.href=o.url;go.target='_blank';go.rel='noopener noreferrer'
        const amount=o.cap?'до '+money(Math.round(100*o.cap)):'без цены'
        const reason=o.review||(o.restricted?'Проверь доступ к отклику.':'Сначала уточни бюджет.')
        row.append(go,el('p','',names[o.channel]+' · '+amount+' · '+reason))
        list.append(row)
      }
      right.append(list)
    }
    layout.append(left,right)
    if(ctx.verify){
      box.append(button('Сверить похожие оплаты ↑','cpAction',()=>document.getElementById('paymentReview')?.focus()),tools)
    }else box.append(layout)
    if(ctx.manager)box.append(RfManager.render(ctx,src,model,names,money))

    details.open=!!ui.details
    details.ontoggle=()=>{if(details.isConnected)ui.details=details.open}
    details.append(el('summary','','Сравнить площадки и проверить записи'))
    const report=el('div','cpCompare')
    if(a.jobTime&&a.executionRate!=null){
      report.append(el('p','cpCaption','За выполнение · '+money(a.executionRate)+' / ч. С поиском и перепиской · '+rate(a)+'.'))
    }
    if(ui.span){
      const prior=summarise(data,diary,shifted(today,-ui.span),ui.span,[])
      const prev=src?prior.rows[src]||slot():prior.all
      const delta=a.net-prev.net
      report.append(el('p','cpPeriod','Предыдущие '+ui.span+' дней · '+money(prev.net)+'   /   Изменение '+(delta>0?'+':'')+money(delta)))
    }
    const checks=comparePlan(history.entries,diary,src)
    for(const item of checks){
      const delta=x=>(x>0?'+':'')+money(x)
      const tm=item.time==null?'время не указано':(item.time>0?'+':'')+(item.time/60).toLocaleString('ru-RU',{maximumFractionDigits:2})+' ч'
      const row=el('div','cpPlan')
      row.append(el('b','',item.id+' · план '+duration(item.minutes*60)+' / '+money(item.net)),
        el('p','cpCaption',item.delta===null?'Оплата пока не привязана.':'Отклонение за всё время · '+tm+' / '+delta(item.delta)))
      if(item.delta===null)row.append(button('Убрать план','cpAction',()=>{
        const estimates={...diary.estimates};delete estimates[item.id]
        save({...diary,estimates})
      }))
      report.append(row)
    }
    const best=order.filter(k=>rows[k].net>0&&rows[k].rate!==null).sort((x,y)=>rows[y].rate-rows[x].rate)[0]
    const top=order.find(k=>rows[k].net>0)
    report.append(el('p','cpCompareLead',[
      top?'По чистому доходу впереди '+names[top]+' · '+money(rows[top].net):'Пока нет положительного дохода за период.',
      best?'Лучшая учтённая ставка у '+names[best]+' · '+rate(rows[best]):''
    ].filter(Boolean).join('   /   ')))
    const peak=Math.max(1,...order.map(k=>top?rows[k].net:rows[k].sent))
    for(const k of order){
      const x=rows[k]
      const b=button('','cpRow',()=>change({src:k,details:true},'.cpRow[aria-pressed=true]'))
      b.setAttribute('aria-pressed',String(k===src))
      const info=el('span','cpName')
      const bar=el('span','cpMeter')
      bar.style.setProperty('--share',Math.max(0,top?x.net:x.sent)*100/peak+'%')
      info.append(el('strong','',names[k]),el('span','','Предложения '+x.offers.length+' · Отклики '+x.sent+' · Ответы '+x.reply+' · В работе '+x.work),bar)
      const m=el('span','cpCash')
      m.append(el('strong','',money(x.net)),el('span','','Оплаты '+(x.paid+x.receipt)+' · Отзывы '+x.reviews))
      const t=el('span','cpHours')
      t.append(el('strong','',rate(x)),el('span','',duration(x.time)))
      b.append(info,m,t)
      report.append(b)
    }
    report.append(el('p','cpCaption','Полоски сравнивают '+(top?'чистый доход':'число откликов')+'. Выбери площадку, чтобы увидеть её записи. Предложения и открытые заказы показаны на сегодня. Ответы учитываются по статусу диалога.'))
    details.append(report)
    const records=el('div','cpRecords')
    const stages={new:'Заявка',talk:'Обсуждение',work:'В работе',paid:'Оплата',receipt:'Перевод',lost:'Без сделки'}
    records.append(el('h4','',src?names[src]:'Все записи'),el('p','cpCaption','Выполнение · '+duration(a.jobTime)+'   /   Поиск и общение · '+duration(a.extra)))
    const items=[]
    for(const r of model.entries.filter(r=>!src||r.src===src)){
      const text=[stages[r.stage],r.id.startsWith('n')?'№'+r.id.slice(1):'',paid(r)?money(r.net):'',r.review?'Отзыв получен':''].filter(Boolean).join(' · ')
      items.push([r.day,r.src,text,r.minutes?duration(r.minutes*60):'Указать время',()=>editMark(r)])
    }
    for(const l of model.logs.filter(l=>!src||l.src===src))items.push([l.day,l.src,kinds[l.kind],duration(l.seconds),()=>editTime(l)])
    items.sort((x,y)=>y[0].localeCompare(x[0]))
    const expand=button('Показать ещё','cpAction',more)
    let pos=0
    function more(){
      expand.remove()
      for(const [day,k,title,value,fn] of items.slice(pos,pos+8)){
        const b=button('','cpEntry',fn)
        const word=el('span','',title)
        word.append(el('small','',names[k]+' · '+date(day)))
        b.append(word,el('b','',value+'  ›'))
        records.append(b)
      }
      pos+=8
      if(pos<items.length)records.append(expand)
    }
    more()
    if(!items.length)records.append(el('p','cpCaption','Записей за период пока нет.'))
    records.append(el('p','cpCaption','Ставка равна чистому доходу за период, делённому на всё учтённое время. Время из карточки относится ко дню оплаты или последнего изменения. Переводы учитываются как отдельные поступления. Не вноси одну оплату дважды.'),manage())
    details.append(records)
    if(!ctx.verify){
      box.append(details)
      if(cases.items.length)box.append(RfCasebook.section(ctx,cases.items,fmt))
      const month=summarise(data,diary,today,Number(today.slice(8)),[],true)
      box.append(RfCasebook.report(ctx,month,fmt))
    }
    return box
  }
  function tick(node){
    const delta=Math.max(0,Math.floor((Date.now()-Number(node.dataset.since))/1000))
    node.textContent=[Math.floor(delta/3600),Math.floor(delta/60)%60,delta%60].map(n=>String(n).padStart(2,'0')).join(':')
  }
  if(typeof document!=='undefined')setInterval(()=>{
    if(!document.hidden){const node=document.querySelector('#clientPath .cpClock');if(node)tick(node)}
  },1000)
  return {book,summarise,render,splitTimer,comparePlan,names}
})()
