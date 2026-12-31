// The guest card has no access to the private ledger.
window.RfEarnings=(()=>{
  const money=new Intl.NumberFormat('ru-RU',{maximumFractionDigits:2})
  const rub=c=>money.format(c/100)+' ₽'
  const dates=new Intl.DateTimeFormat('ru-RU',{day:'numeric',month:'long',timeZone:'UTC'})
  const month=new Intl.DateTimeFormat('ru-RU',{month:'long',year:'numeric',timeZone:'UTC'})
  const node=(name,cls,value)=>{
    const n=document.createElement(name)
    if(cls)n.className=cls
    if(value!=null)n.textContent=value
    return n
  }
  const svg=(tag,attrs)=>{
    const n=document.createElementNS('http://www.w3.org/2000/svg',tag)
    for(const [key,value] of Object.entries(attrs))n.setAttribute(key,value)
    return n
  }
  const point=(element,x,y)=>{
    element.style.left=x+'%'
    element.style.top=y+'%'
    return element
  }
  function locked(owner,open){
    const card=node('div','earnChart guestLocked')
    const scene=node('div','earnScene')
    scene.append(node('p','earnLabel','План на месяц'),node('h2','earnTotal',rub(8532000)))
    const row=node('div','guestDoor'),icon=node('span','guestLock')
    icon.setAttribute('aria-hidden','true')
    const info=node('div')
    info.append(node('strong','','Статистика закрыта'),node('p','',owner?'Вы смотрите страницу как гость.':'Войдите как владелец, чтобы посмотреть статистику.'))
    const enter=node('button','guestEnter',owner?'Моя статистика':'Войти')
    enter.type='button'
    if(!owner)enter.setAttribute('aria-haspopup','dialog')
    enter.onclick=open
    row.append(icon,info,enter)
    card.append(scene,row)
    return card
  }
  // Compare net cents by date AND payment type. Matching monthly totals can mask
  // offsetting mistakes, and a real second instalment can have the same amount.
  function reconcile(income,today,diary){
    const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
    const days=new Map(),groups=new Map(),known=new Set()
    const row=(date,kind)=>{
      const key=date+'|'+kind
      if(!days.has(key))days.set(key,{date,kind,chart:0,net:0,entries:0})
      return days.get(key)
    }
    let invalid=!Array.isArray(income.days)
    if(!invalid)for(const d of income.days){
      if(!Array.isArray(d)||!validDate(d[0])||![0,1].includes(d[1])||
        !Number.isFinite(d[2])||!Number.isSafeInteger(Math.round(d[2]*100))||
        (d.length>3&&(!Number.isSafeInteger(d[3])||d[3]<0))){invalid=true;continue}
      if(d[0]>today)continue
      const a=row(d[0],d[1])
      if(a.hasChart)invalid=true
      a.hasChart=true;a.chart=Math.round(d[2]*100);a.count=d[3]
    }
    const c=income.clients
    const available=c?.v===1&&Array.isArray(c.records)&&Array.isArray(c.events)
    let badRecords=false
    if(available)for(const r of c.records){
      if(!Array.isArray(r)||r.length<6||typeof r[0]!=='string'||!r[0]||known.has(r[0])||
         !validDate(r[3])||typeof r[1]!=='string'||typeof r[2]!=='string'||!Number.isSafeInteger(r[4])){
        badRecords=true;continue
      }
      const [id,base,stage,date,net]=r
      known.add(id)
      if(date>today||!['paid','receipt'].includes(stage))continue
      const a=row(date,stage==='paid'?0:1)
      a.entries++;a.net+=net
      const src=diary.marks[id]?.src||base
      const key=JSON.stringify([date,src,net])
      if(!groups.has(key))groups.set(key,{date,src,net,items:[]})
      groups.get(key).items.push({id,stage})
    }
    const differences=available&&!badRecords?[...days.values()].filter(a=>
      !a.hasChart||a.chart!==a.net||(a.count!==undefined&&a.count!==a.entries)||!a.entries
    ).sort((a,b)=>b.date.localeCompare(a.date)):[]
    const pairs=[...groups.values()].filter(g=>g.items.length>1).map(g=>{
      g.items.sort((a,b)=>a.id.localeCompare(b.id))
      const key=JSON.stringify([g.date,g.src,g.net,g.items])
      return {...g,key,accepted:Array.isArray(diary.distinct)&&diary.distinct.includes(key)}
    })
    const pending=pairs.filter(g=>!g.accepted)
    const blocked=invalid||badRecords||!!differences.length||!!pending.length
    return {invalid,badRecords,available,blocked,differences,pairs,pending}
  }
  function review(check,{link,save,names}){
    const box=node('section','earnReview')
    box.id='paymentReview';box.tabIndex=-1
    box.setAttribute('aria-label','Сверка поступлений')
    const date=d=>d.split('-').reverse().join('.')
    const income=link('Открыть учёт','income')
    if(check.blocked){
      const heading=check.pending.length?'Проверь похожие оплаты':'Итоги требуют сверки'
      box.append(node('h3','',heading),node('p','','Итог за месяц и прогноз по цели скрыты до сверки. Все записи в учёте сохранены.'))
    }
    if(check.invalid||check.badRecords)box.append(node('p','','Выгрузка неполная или содержит повреждённые строки. Проверь исходные записи и обнови страницу.'))
    if(!check.available)box.append(node('p','','Нет детализации платежей. Сверить график с учётом пока нельзя.'))
    if(check.differences.length){
      const list=node('details','earnMismatch');list.open=true
      list.append(node('summary','', 'Расхождения по дням · '+check.differences.length))
      for(const d of check.differences){
        const row=node('div','earnDiff')
        row.append(node('strong','',date(d.date)+' · '+(d.kind?'Биржи':'Заказы')))
        const amount=(sum,n)=>rub(sum)+(n==null?'':' · записей '+n)
        row.append(node('span','','В учёте — '+(d.entries?amount(d.net,d.entries):'нет записи')),
          node('span','','На графике — '+(d.hasChart?amount(d.chart,d.count):'нет записи')))
        list.append(row)
      }
      box.append(list)
    }
    for(const g of check.pairs){
      const pair=node('details','earnPair')
      pair.open=!g.accepted
      const label=(names[g.src]||'Другое')+' · '+date(g.date)+' · '+g.items.length+' × '+rub(g.net)
      pair.append(node('summary','',(g.accepted?'Проверено · ':'')+label))
      for(const item of g.items){
        const ref=item.stage==='paid'?'Заказ №'+item.id.slice(1):'Перевод · '+item.id.slice(-8)
        const row=node('div','earnReceipt')
        row.append(node('span','',ref),node('strong','',rub(g.net)))
        pair.append(row)
      }
      pair.append(node('p','',g.accepted?'Платежи учтены отдельно. Можно вернуть их на сверку.':'Суммы после расходов. Если это разные платежи, например два аванса, подтверди их. Повторную запись исправь в учёте. Отменить подтверждение можно в графике за месяц.'))
      const confirm=node('button','earnConfirm',g.accepted?'Проверить заново':'Это разные оплаты')
      confirm.type='button'
      confirm.onclick=()=>save(check.pairs.filter(p=>p===g?!g.accepted:p.accepted).map(p=>p.key))
      pair.append(confirm)
      box.append(pair)
    }
    box.append(income)
    return box
  }
  function personal(days,until,state,goal){
    const now=until.slice(0,7)
    const ledger=days.filter(([date,,amount])=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&date<=until&&Number.isFinite(amount))
    const periods=[...new Set([now,...ledger.map(([date])=>date.slice(0,7))])].sort().reverse()
    if(!periods.includes(state.period))state.period=now
    const box=node('div','earnLedger')
    const controls=node('div','earnFilters')
    const draw=()=>{
      const ym=state.period
      const [year,m]=ym.split('-').map(Number)
      const count=ym===now?Number(until.slice(8)):new Date(Date.UTC(year,m,0)).getUTCDate()
      const values=Array(count).fill(0)
      for(const [date,source,amount] of ledger){
        if(date.slice(0,7)!==ym||state.source&&state.source!==source+1)continue
        values[Number(date.slice(8))-1]+=Math.round(amount*100)
      }
      if(state.month!==ym){state.month=ym;state.selected=null}
      // Translate the lifetime target to this month's scale. Payments
      // before a mid-month start still contribute to the monthly total.
      let mark
      if(goal?.kind===0&&goal.source===(state.source||0)&&goal.start.slice(0,7)<=ym){
        const first=ym+'-01'
        let level=Math.round(goal.target*100)
        for(const [date,source,value] of ledger){
          if(goal.source&&goal.source!==source+1)continue
          if(date>=goal.start&&date<first)level-=Math.round(value*100)
          if(date>=first&&date<goal.start)level+=Math.round(value*100)
        }
        if(level>0)mark={level,name:goal.name,adjusted:level!==Math.round(goal.target*100)}
      }
      const card=chart(values,ym,state,mark)
      if(controls.childElementCount)card.querySelector('.earnScene').after(controls)
      box.replaceChildren(card)
    }
    function filter(label,choices,selected,change){
      const select=node('select')
      select.setAttribute('aria-label',label)
      for(const [id,title] of choices)select.add(new Option(title,id))
      select.value=selected
      select.addEventListener('change',()=>{
        change(select.value)
        draw()
        select.focus({preventScroll:true})
      })
      controls.append(select)
    }
    if(periods.length>1)filter('Месяц с операциями',periods.map(ym=>[ym,month.format(new Date(ym+'-01T12:00Z'))]),state.period,v=>state.period=v)
    if(ledger.length)filter('Источник дохода',[[0,'Все оплаты'],[1,'Заказы'],[2,'Биржи']],state.source||0,v=>state.source=Number(v))
    draw()
    return box
  }
  function chart(values,ym,state,mark){
    const at=i=>new Date(ym+'-'+String(i+1).padStart(2,'0')+'T12:00Z')
    let total=0
    const sums=values.map(v=>total+=v)
    const card=node('div','earnChart')
    const hero=node('div','earnScene')
    const label=node('p','earnLabel',['Личные данные','Заказы','Биржи'][state.source||0]+' · после расходов')
    const period=month.format(at(0)).replace(/\s*г\.$/,'')
    const title=node('h2','earnTotal',rub(total))
    hero.append(label,title,node('p','earnPeriod','Заработок за '+period))
    card.append(hero)
    if(values.every(v=>v===0)){
      card.append(node('p','earnEmpty',state.source?'Нет дохода по этому источнику за выбранный месяц.':'График появится, когда изменится сумма за день.'))
      return card
    }
    const row=node('div','earnTools'), modes=node('div','earnModes')
    modes.setAttribute('role','group')
    modes.setAttribute('aria-label','Вид графика')
    const readout=node('div','earnReadout'), date=node('span'), value=node('strong')
    readout.append(date,value)
    const plot=node('div','earnPlot'), canvas=node('div','earnCanvas')
    const key=mark?node('p','earnMarkKey','Уровень цели «'+mark.name+'» на графике месяца · '+rub(mark.level)+
      (mark.adjusted?' с учётом даты старта и предыдущих оплат':'')):null
    canvas.setAttribute('aria-hidden','true')
    const cursor=node('span','earnCursor'), dot=node('span','earnDot')
    const slider=node('input','earnSlider')
    slider.type='range'
    slider.min=1;slider.max=values.length;slider.step=1
    const last=values.length-1
    const pos=i=>last?100*i/last:50
    let heights=[]
    function highlight(index){
      const i=Math.max(0,Math.min(index,last))
      state.selected=i===last?null:i
      date.textContent=dates.format(at(i))
      value.textContent=rub((state.daily?values:sums)[i])
      slider.value=i+1
      const description=date.textContent+', '+value.textContent
      slider.setAttribute('aria-valuetext',description)
      point(dot,pos(i),heights[i])
      point(cursor,pos(i),0)
      for(const b of canvas.querySelectorAll('.earnBar'))b.classList.toggle('isCurrent',Number(b.dataset.index)===i)
    }
    function draw(){
      const daily=!!state.daily
      const series=daily?values:sums
      for(const button of modes.children)button.setAttribute('aria-pressed',String((button===modes.lastChild)===daily))
      slider.setAttribute('aria-label',(daily?'Заработок за день':'Заработок с начала месяца')+'. Выбери день')
      if(key)key.hidden=daily
      const lo=Math.min(0,...series), hi=Math.max(0,...series,daily?0:mark?.level||0)
      const rough=Math.max(1,(hi-lo)/4)
      const scale=10**Math.floor(Math.log10(rough))
      const step=Math.ceil([1,1.5,2,2.5,3,4,5,6,8,10].find(n=>n*scale>=rough)*scale)
      const floor=Math.floor(lo/step)*step
      const ceiling=Math.max(floor+step,Math.ceil(hi/step)*step)
      const y=v=>100*(ceiling-v)/(ceiling-floor)
      heights=series.map(y)
      canvas.replaceChildren()
      for(let tick=floor;tick<=ceiling;tick+=step){
        const grid=node('div','earnGrid')
        grid.style.top=y(tick)+'%'
        if(tick===0)grid.classList.add('zeroLine')
        const axis=Math.abs(tick)>=100000000?money.format(tick/100000000)+' млн':Math.abs(tick)>=100000?money.format(tick/100000)+' тыс.':money.format(tick/100)
        grid.append(node('span','',axis))
        canvas.append(grid)
      }
      const count=Math.min(last,5)
      for(let t=0;t<=count;t++){
        const i=count?Math.round(t*last/count):0
        canvas.append(point(node('span','earnDay',i+1),pos(i),100))
      }
      if(daily){
        heights.forEach((h,i)=>{
          if(!series[i])return
          const bar=point(node('span','earnBar'),pos(i),Math.min(y(0),h))
          bar.style.height=Math.abs(h-y(0))+'%'
          bar.style.width=Math.min(8,64/(last||1))+'%'
          bar.classList.toggle('negative',series[i]<0)
          bar.dataset.index=i
          canvas.append(bar)
        })
      }else if(last){
        const layer=svg('svg',{viewBox:'0 0 100 100',preserveAspectRatio:'none'})
        const d=heights.map((h,i)=>(i?'L':'M')+pos(i)+' '+h).join(' ')
        layer.append(svg('path',{d:d+' L100 '+y(0)+' L0 '+y(0)+' Z',class:'earnFill'}),
          svg('path',{d,fill:'none',class:'earnStroke','vector-effect':'non-scaling-stroke'}))
        canvas.append(layer)
      }
      if(mark&&!daily)canvas.append(point(node('span','earnTargetLine'),0,y(mark.level)))
      canvas.append(cursor,dot)
      highlight(state.selected??last)
    }
    for(const [daily,text] of [[false,'Итог'],[true,'По дням']]){
      const b=node('button','',text)
      b.type='button'
      b.addEventListener('click',()=>{state.daily=daily;draw()})
      modes.append(b)
    }
    slider.addEventListener('input',()=>highlight(slider.valueAsNumber-1))
    slider.addEventListener('pointermove',e=>{
      if(e.pointerType!=='mouse'||e.buttons)return
      const r=slider.getBoundingClientRect()
      highlight(Math.round(last*(e.clientX-r.left)/r.width))
    })
    slider.addEventListener('pointerleave',e=>{
      if(e.pointerType==='mouse'&&document.activeElement!==slider)highlight(last)
    })
    row.append(modes,readout)
    plot.append(canvas,slider)
    card.append(row,plot)
    if(key)card.append(key)
    draw()
    return card
  }
  return {locked,personal,reconcile,review}
})()
