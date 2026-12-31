// The public example is deterministic and has no access to the owner's ledger.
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
  function example(){
    const payments=[0,2300,4200,0,1600,7900,0,2500,0,0,3800,8600,2000,0,5300,0,
      5500,0,0,10200,1800,3900,0,6700,0,0,5700,5000,0,0,8320]
    const card=chart(payments.map(value=>value*100),'2026-12',{},true)
    // These example jobs share the exact dates and totals of the guest chart.
    const jobs=[
      ['Kwork','Сверка прайсов',2],['FL.ru','Исправления на сайте',4],['Kwork','Очистка таблицы',1.5],
      ['Напрямую','Страница для мастерской',8],['Freelance.ru','Форма обратной связи',2],
      ['FL.ru','Проверка каталога',3],['Напрямую','Запись на занятия',7],['Kwork','Перенос контактов',2],
      ['Freelance.ru','Настройка отчёта',4],['Напрямую','Импорт товаров',5],['FL.ru','Личный кабинет',10],
      ['Kwork','Проверка вёрстки',2],['Freelance.ru','Шаблон накладной',3],
      ['Напрямую','Обновление каталога',6],['FL.ru','Мобильная версия',6],
      ['Freelance.ru','Фильтры товаров',5],['Напрямую','Автоматизация отчётов',8]
    ]
    const details=node('details','sampleJobs')
    details.append(node('summary','',jobs.length+' заказов · вымышленный пример'))
    const controls=node('div','sampleFilters')
    const rows=node('div','sampleList')
    const hint=node('p','sampleRate')
    const entries=payments.flatMap((amount,i)=>amount?[{amount,day:i+1}]:[])
      .map((r,i)=>({...r,site:jobs[i][0],name:jobs[i][1],hours:jobs[i][2]}))
    function show(key){
      for(const b of controls.children)b.setAttribute('aria-pressed',String(b.value===key))
      const selected=entries.filter(j=>!key||j.site===key)
      const total=selected.reduce((sum,j)=>sum+j.amount*100,0)
      const hours=selected.reduce((sum,j)=>sum+j.hours,0)
      hint.textContent='После расходов · '+rub(total)+' за '+money.format(hours)+' ч'
      hint.append(node('strong','',rub(Math.round(total/hours))+' / ч'))
      rows.replaceChildren()
      for(const j of selected.slice().reverse()){
        const row=node('button','sampleJob')
        row.type='button'
        const title=node('span','',j.name)
        title.append(node('small','',j.day+' дек. · '+j.site+' · '+money.format(j.hours)+' ч'))
        row.append(title,node('b','',rub(j.amount*100)+' ↑'))
        row.onclick=()=>{
          card.querySelector('.earnModes button:last-child').click()
          const slider=card.querySelector('.earnSlider')
          slider.value=j.day
          slider.dispatchEvent(new Event('input'))
          slider.focus({preventScroll:true})
          card.querySelector('.earnTools').scrollIntoView({block:'start'})
        }
        rows.append(row)
      }
    }
    for(const key of ['',...new Set(entries.map(j=>j.site))]){
      const b=node('button','',key||'Все')
      b.type='button';b.value=key;b.onclick=()=>show(key);controls.append(b)
    }
    details.append(controls,hint,rows)
    details.addEventListener('toggle',()=>{if(details.open&&!rows.childElementCount)show('')})
    card.append(details)
    return card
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
      const card=chart(values,ym,state,false,mark)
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
  function chart(values,ym,state,demo,mark){
    const at=i=>new Date(ym+'-'+String(i+1).padStart(2,'0')+'T12:00Z')
    let total=0
    const sums=values.map(v=>total+=v)
    const card=node('div','earnChart')
    const hero=node('div','earnScene')
    const label=node('p','earnLabel',demo?'Алексей · вымышленный профиль':['Личные данные','Заказы','Биржи'][state.source||0]+' · после расходов')
    const period=month.format(at(0)).replace(/\s*г\.$/,'')
    const title=node('h2','earnTotal',rub(total))
    hero.append(label,title,node('p','earnPeriod','Заработок за '+period))
    card.append(hero)
    if(!demo&&values.every(v=>v===0)){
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
  return {example,personal}
})()
