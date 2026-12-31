// All amounts inside the goal calculation are in kopecks. The caller supplies
// the local ISO day, so the browser's timezone never shifts a payment.
globalThis.RfTrajectory=(()=>{
  const dayMs=86400000
  const span=(from,to)=>Math.round((Date.parse(to)-Date.parse(from))/dayMs)
  const shift=(d,n)=>new Date(Date.parse(d)+n*dayMs).toISOString().slice(0,10)
  // Count selected days inclusively. For legacy goals keep the original deadline convention.
  function workdays(start,end,week){
    const days=span(start,end)+1
    if(days<=0||!Number.isFinite(days))return 0
    if(!Array.isArray(week))return days
    const first=(new Date(start+'T00:00Z').getUTCDay()+6)%7
    const selected=new Set(week.filter(x=>Number.isInteger(x)&&x>=0&&x<7))
    let remaining=Math.floor(days/7)*selected.size
    for(let i=0;i<days%7;i++)if(selected.has((first+i)%7))remaining++
    return remaining
  }
  const cash=n=>Math.round(n*100)
  const money=n=>(n/100).toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽'
  const label=(d,today)=>new Date(d+'T12:00Z').toLocaleDateString('ru-RU',{
    day:'numeric',month:'short',year:d.slice(0,4)===today.slice(0,4)?undefined:'numeric',timeZone:'UTC'
  }).replace(/ г\.$/,'')
  const orders=n=>n+' '+(n%100>=11&&n%100<=14?'заказов':n%10===1?'заказ':n%10>=2&&n%10<=4?'заказа':'заказов')
  function measure(g,rows,today){
    if(g?.kind!==0||!g.target||!Array.isArray(rows)||!(g.start<=today))return null
    const target=cash(g.target)
    const count=Math.min(28,span(g.start,today)+1)
    const start=shift(today,1-count)
    const days=new Map()
    let balance=0
    for(const [date,source,value] of rows){
      if(date<g.start||date>today||g.source&&g.source!==source+1||!Number.isFinite(value))continue
      const net=cash(value)
      if(date<start)balance+=net
      else days.set(date,(days.get(date)||0)+net)
    }
    const history=[balance]
    let positive=0
    for(let i=0;i<count;i++){
      const amount=days.get(shift(start,i))||0
      if(amount>0)positive++
      balance+=amount
      history.push(balance)
    }
    const net=balance-history[0]
    const left=Math.max(0,target-balance)
    const due=g.due?span(today,g.due):null
    const planned=Array.isArray(g.week)&&due!==null&&due>=0?workdays(today,g.due,g.week):null
    const need=due!==null&&due>=0&&left&&planned!==0?Math.ceil(left/(planned??Math.max(1,due))):null
    const reason=!left?'done':positive<2?'payments':count<7?'history':net<=0?'negative':''
    const daysLeft=reason?null:Math.ceil(left*count/net)
    const eta=daysLeft&&daysLeft<=365?shift(today,daysLeft):null
    return {start,today,target,balance,history,left,positive,count,net,due,need,planned,reason,daysLeft,eta,
      shortfall:!reason&&due>0?Math.max(0,left-Math.floor(net*due/count)):null}
  }
  function simulate(model,amount,period){
    const value=String(amount).trim().replace(',','.')
    if(!/^\d{1,9}(\.\d{1,2})?$/.test(value)||!Number.isInteger(period)||period<1||period>365)return null
    const payment=cash(+value)
    if(!payment||!model.left)return null
    const jobs=Math.ceil(model.left/payment)
    const daysLeft=jobs*period
    return {payment,period,jobs,daysLeft,eta:daysLeft<=365?shift(model.today,daysLeft):null,
      shortfall:model.due>=0&&model.due!==null?Math.max(0,model.left-Math.floor(model.due/period)*payment):null}
  }
  // Keep the existing selection. Prefer reaching the goal with fewer tasks,
  // then the smaller excess, then the order in the ranked feed.
  function shortlist(rows,remaining,estimate,now){
    if(!(remaining>0))return []
    const seen=new Set()
    const choices=[]
    for(const r of rows){
      const amount=estimate(r)
      if(seen.has(r.id)||r.restricted||!Number.isSafeInteger(amount)||amount<=0||!r.cap)continue
      if(!r.direct&&!(r.expires>now))continue
      seen.add(r.id)
      choices.push({id:r.id,amount})
    }
    let best=[],gap=remaining
    function consider(ids,sum){
      const diff=remaining-sum
      if(diff>0?diff<gap:gap>0||ids.length<best.length||ids.length===best.length&&diff>gap){
        best=ids;gap=diff
      }
    }
    // Enumerate singles and pairs. For each pair the closest third price
    // at or above the remainder, or the largest available, is sufficient.
    const prices=choices.slice().sort((a,b)=>a.amount-b.amount)
    for(const [i,a] of choices.entries()){
      consider([a.id],a.amount)
      if(gap<=0&&best.length===1)continue
      for(let j=i+1;j<choices.length;j++){
        const b=choices[j],sum=a.amount+b.amount
        consider([a.id,b.id],sum)
        if(sum>=remaining||gap<=0&&best.length<=2)continue
        let l=0,h=prices.length
        while(l<h){
          const mid=(l+h)>>1
          if(prices[mid].amount+sum<remaining)l=mid+1
          else h=mid
        }
        while(l<prices.length&&(prices[l]===a||prices[l]===b))l++
        if(l===prices.length){
          l--
          while(l>=0&&(prices[l]===a||prices[l]===b))l--
        }
        if(l>=0)consider([a.id,b.id,prices[l].id],sum+prices[l].amount)
      }
    }
    return best
  }
  const node=(tag,cls,text)=>{
    const n=document.createElement(tag)
    if(cls)n.className=cls
    if(text!=null)n.textContent=text
    return n
  }
  function button(text,action){
    const b=node('button','',text)
    b.type='button';b.onclick=action
    return b
  }
  function shape(tag,attrs){
    const n=document.createElementNS('http://www.w3.org/2000/svg',tag)
    for(const [key,value] of Object.entries(attrs))n.setAttribute(key,value)
    return n
  }
  function graph(m,trial){
    const el=node('div','goalPlot')
    const line=shape('svg',{viewBox:'0 0 100 100',preserveAspectRatio:'none','aria-hidden':true})
    const low=Math.min(0,...m.history), high=Math.max(m.target,...m.history)
    const y=n=>95-87*(n-low)/(high-low)
    const pace=trial||m
    const future=pace.daysLeft?Math.min(90,pace.daysLeft):0
    const length=m.count+future
    const end=100*m.count/length
    const projected=n=>Math.min(m.target,m.balance+(trial?Math.floor(n/trial.period)*trial.payment:Math.round(n*m.net/m.count)))
    function path(d,cls){
      line.append(shape('path',{d,class:cls,'vector-effect':'non-scaling-stroke'}))
    }
    const d=m.history.map((v,i)=>(i?'L':'M')+(end*i/m.count)+' '+y(v)).join(' ')
    path('M0 '+y(0)+'H100','zero')
    path(d+'V'+y(0)+'H0Z','under')
    path('M0 '+y(m.target)+'H100','limit')
    path('M'+end+' 0V100','today')
    path(d,'earned')
    if(future){
      let trail='M'+end+' '+y(m.balance)
      const x=t=>end+(100-end)*t/future
      if(trial){
        for(let i=trial.period;i<=future;i+=trial.period)
          trail+='H'+x(i)+'V'+y(Math.min(m.target,m.balance+i/trial.period*trial.payment))
        trail+='H100'
      }else trail+='L100 '+y(projected(future))
      path(trail,'projected')
    }
    const dot=node('span','goalPoint')
    dot.style.left=end+'%';dot.style.top=y(m.balance)+'%'
    const target=node('span','goalLineLabel','Цель · '+money(m.target))
    target.style.top=y(m.target)+'%'
    const axis=node('div','goalAxis')
    axis.append(node('span','',label(shift(m.start,-1),m.today)),node('span','','Сегодня'))
    if(future)axis.append(node('span','',label(shift(m.today,future),m.today)))
    axis.children[1].style.left=end+'%'
    if(future&&end<28)axis.firstChild.hidden=true
    if(future&&end>70)axis.children[1].hidden=true
    if(future&&end<15)axis.children[1].style.transform='none'
    if(m.due>0&&m.due<=future){
      const deadline=node('span','goalDeadline')
      deadline.style.left=100*(m.count+m.due)/length+'%'
      deadline.style.top=y(projected(m.due))+'%'
      deadline.setAttribute('aria-hidden','true')
      el.append(deadline)
    }
    const input=node('input','goalSlider'), probe=node('span','goalProbe'), tip=node('span','goalTip')
    input.type='range';input.min=0;input.max=length;input.step=1;input.value=m.count
    input.setAttribute('aria-label','Заработок по дням с начала цели. Цель '+money(m.target)+
      (future?'. Пунктир показывает '+(trial?'свой сценарий':'прогноз')+' до '+label(shift(m.today,future),m.today):''))
    probe.setAttribute('aria-hidden','true')
    tip.setAttribute('aria-hidden','true')
    function inspect(i,visible=true){
      const offset=i-m.count
      const amount=offset<=0?m.history[i]:projected(offset)
      const text=label(shift(m.today,offset),m.today)+(offset===m.due?' · срок':'')+' · '+
        (offset<=0?'факт':trial?'сценарий':'прогноз')+' '+money(amount)
      input.value=i
      input.setAttribute('aria-valuetext',text)
      probe.style.left=i*100/length+'%';probe.style.top=y(amount)+'%'
      tip.textContent=text
      tip.hidden=probe.hidden=!visible
    }
    input.oninput=()=>inspect(input.valueAsNumber)
    input.onfocus=()=>inspect(input.valueAsNumber)
    input.onblur=()=>inspect(m.count,false)
    input.onpointermove=e=>{
      if(e.pointerType!=='mouse'||e.buttons)return
      const box=input.getBoundingClientRect()
      inspect(Math.min(length,Math.max(0,Math.round((e.clientX-box.left)*length/box.width))))
    }
    input.onpointerleave=e=>{
      if(e.pointerType==='mouse'&&document.activeElement!==input)inspect(m.count,false)
    }
    inspect(m.count,false)
    el.append(line,dot,target,axis,probe,tip,input)
    return el
  }
  function panel(g,m,state,edit){
    const section=node('section','goalTrend')
    section.setAttribute('aria-label','Прогресс и прогноз цели')
    const tabs=node('div','goalModes')
    const current=button('Мой темп',()=>switchMode(false))
    const custom=button('Свой расчёт',()=>switchMode(true))
    tabs.append(current,custom)
    const status=node('div','goalStatus')
    status.setAttribute('role','status')
    const plot=node('div')
    const form=node('div','goalInputs')
    const amount=node('input')
    amount.type='text';amount.inputMode='decimal';amount.maxLength=12;amount.placeholder='Например, 500'
    amount.value=state.price??''
    const interval=node('select')
    for(const [i,t] of [[1,'Каждый день'],[2,'Раз в 2 дня'],[3,'Раз в 3 дня'],[7,'Раз в неделю'],[14,'Раз в 2 недели'],[30,'Раз в 30 дней']])
      interval.add(new Option(t,i))
    interval.value=state.interval||7
    const control=(name,element)=>{
      const l=node('label','',name)
      l.append(element);return l
    }
    form.append(control('На руки за заказ, ₽',amount),control('Получать оплату',interval))
    amount.oninput=()=>{state.price=amount.value;paint()}
    interval.onchange=()=>{state.interval=+interval.value;paint()}
    const actions=node('div','goalActions')
    const jump=button('К заказам ↓',()=>{
      const block=document.querySelector('#lifeGoals .matches')
      if(!block)return
      block.tabIndex=-1;block.focus({preventScroll:true})
      block.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
    })
    const clear=button('Сбросить',()=>{
      amount.value='';interval.value=7;state.price='';state.interval=7
      paint();amount.focus()
    })
    const details=node('details','goalMath')
    details.open=!!state.math
    details.ontoggle=()=>{if(details.isConnected)state.math=details.open}
    details.append(node('summary','','Как считаю'),node('p','',
      'Сплошная линия показывает заработанное с начала цели. На графике видны последние '+m.count+
      ' дн. За этот период после расходов получилось '+money(m.net)+'. Делю сумму на все дни, включая дни без оплат. '+
      'Для прогноза нужны минимум 7 дней истории и два дня с положительным итогом за последние 28 дней. '+
      'Пунктир показывает оценку максимум на 90 дней вперёд. Ромб отмечает срок, если он попал в этот период. '+
      'Даты дальше года не показываю. Заказы из подбора в доход не входят.'))
    const due=button(g.due?'Изменить срок':'Задать срок',edit)
    const note=node('div','goalOutcome')
    const tryRates=node('div','goalExamples')
    tryRates.append(node('span','','За заказ'))
    for(const n of [500,1000,1500]){
      const b=button(money(n*100),()=>{
        state.price=amount.value=String(n)
        switchMode(true)
        amount.select()
      })
      b.setAttribute('aria-label','Примерить '+n+' рублей за заказ')
      tryRates.append(b)
    }
    section.append(tabs,form,status,tryRates,plot,note,actions)
    function switchMode(mode){
      state.manual=mode
      paint()
      if(mode)amount.focus({preventScroll:true})
    }
    function paint(){
      const manual=state.manual&&!!m.left
      const trial=manual?simulate(m,amount.value,+interval.value):null
      tryRates.hidden=!!manual||!m.left||!m.reason
      form.hidden=!manual;tabs.hidden=!m.left
      current.setAttribute('aria-pressed',String(!manual))
      custom.setAttribute('aria-pressed',String(!!manual))
      amount.setAttribute('aria-invalid',String(!!(manual&&amount.value&&!trial)))
      const result=manual?trial:m
      const fmt=d=>label(d,m.today)
      let headline,explanation
      if(manual){
        if(!trial){
          headline=amount.value?'Проверь сумму':'Сколько принесёт заказ?'
          explanation=amount.value?'Введи сумму от 0,01 до 999 999 999 ₽.':'Укажи сумму после расходов. Платежи и цель останутся без изменений.'
        }else{
          headline=orders(trial.jobs)+(trial.eta?' · к '+fmt(trial.eta):' · больше года')
          explanation='Если первая оплата '+fmt(shift(m.today,trial.period))+' и дальше без пропусков. Это только пример.'
        }
      }else if(!m.left){
        headline='Цель достигнута'
        explanation=m.balance>m.target?'Сверх цели '+money(m.balance-m.target):'Остаток закрыт полностью.'
      }else if(m.reason==='payments'){
        headline=m.positive?'Нужен ещё день с оплатой':'Жду первые оплаты'
        explanation='Выбери сумму на руки, чтобы прикинуть срок.'
      }else if(m.reason==='history'){
        headline='Собираю историю'
        explanation='Первый прогноз возможен с '+fmt(shift(m.start,6))+'.'
      }else if(m.reason==='negative'){
        headline='Пока без прогноза'
        explanation='За последние '+m.count+' дн. расходы не меньше поступлений.'
      }else{
        headline=m.eta?'Ориентир · '+fmt(m.eta):'Больше года до цели'
        explanation=money(Math.round(m.net/m.count))+' в день в среднем за '+m.count+' дн. · после расходов'
      }
      status.replaceChildren(node('strong','',headline),node('p','',explanation))
      plot.replaceChildren(graph(m,trial))
      note.replaceChildren()
      if(m.left&&m.due!==null){
        const deficit=result?.shortfall
        let line
        if(m.due<0)line='Срок прошёл '+fmt(g.due)+'. Можно выбрать новую дату.'
        else if(m.planned===0)line='До срока нет рабочих дней. Измени дни или дату цели.'
        else if(m.planned!==null)line='До '+fmt(g.due)+' · рабочих дней '+m.planned+' · по '+money(m.need)+' за рабочий день, включая сегодня, если он выбран.'
        else if(!m.due)line='Срок сегодня. Осталось '+money(m.left)+'.'
        else if(deficit===0)line='К '+fmt(g.due)+' можно успеть при таком темпе.'
        else if(deficit>0)line='К '+fmt(g.due)+' может не хватить '+money(deficit)+'. Нужно по '+money(m.need)+' в день.'
        else line='Чтобы успеть к '+fmt(g.due)+', нужно по '+money(m.need)+' в день.'
        note.append(node('p','',line))
        note.dataset.tone=m.due<=0||m.planned===0||deficit>0?'late':deficit===0?'ok':''
      }
      actions.replaceChildren()
      if(m.left)actions.append(jump)
      if(manual)actions.append(clear)
      else if(m.left)actions.append(due)
      actions.append(details)
    }
    paint()
    return section
  }
  return {measure,simulate,shortlist,panel,workdays}
})()
