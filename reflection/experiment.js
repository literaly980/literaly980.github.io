// Private, versioned experiment. The only automatic events are marked receipts at the sender.
// Client marks and payments remain in the encrypted notebook and never go into the guest graph.
globalThis.RfExperiment=(()=>{
  const day=ts=>Math.floor((ts+36000)/86400)
  const dayOf=iso=>Date.parse(iso+'T00:00:00Z')/86400000
  const label={A:'Сначала результат',B:'Сначала вопрос'}
  const source=id=>id.split('-')[0]
  const valid=k=>/^(kw|fl|fr|fj|lz)-[0-9]{1,16}$/.test(k)
  const fmtDay=ts=>new Date(day(ts)*86400000).toISOString().slice(0,10).split('-').reverse().join('.')
  const bucket=()=>({sent:0,replied:0,ordered:0,paid:0,net:0,mature:0})
  function compare(ctx,manual,venue,closed,now=Math.floor(Date.now()/1000)){
    const {diary,data,manager}=ctx
    const auto=manager.test25?.sent||{}
    const pool=manual?diary.pitches||{}:auto
    const a={A:bucket(),B:bucket()}
    const units=new Map()
    const today=day(now)
    for(const [id,r] of Object.entries(pool)){
      if(!valid(id)||!['A','B'].includes(r.arm)||!Number.isSafeInteger(r.at)||r.at<=0||r.at>now||
        manual&&(auto[id]||source(id)==='kw')||!manual&&source(id)!=='kw'||venue&&venue!==source(id))continue
      const start=day(r.at),end=start+14
      const mature=today>=end
      const b=a[r.arm]
      if(mature)b.mature++
      if(closed&&!mature)continue
      const inside=ts=>Number.isSafeInteger(ts)&&ts>=r.at&&ts<=now&&(!closed||day(ts)<end)
      const unit={id,arm:r.arm,at:r.at,start,end,mature,reply:inside(r.reply),work:inside(r.work),paid:false,net:0}
      units.set(id,unit)
    }
    const records=new Set()
    let unmatched=0
    for(const [key,base,stage,iso,net] of data.records){
      if(records.has(key)||base==='job')continue
      records.add(key)
      const mark=diary.marks[key]||{}
      const u=units.get(mark.project)
      const d=dayOf(iso)
      const paid=['paid','receipt'].includes(stage)
      if(!Number.isInteger(d)||d>today)continue
      if(!u||source(u.id)!==(mark.src||base)){
        if(paid&&!mark.project&&(!venue||venue===(mark.src||base)))unmatched++
        continue
      }
      if(d<u.start||closed&&d>=u.end)continue
      if(paid&&Number.isSafeInteger(net)){u.paid=true;u.net+=net}
      if(stage==='work'||u.paid)u.work=true
      if(stage==='talk'||u.work)u.reply=true
    }
    for(const u of units.values()){
      const b=a[u.arm]
      b.sent++;b.replied+=Number(u.reply||u.work);b.ordered+=Number(u.work)
      b.paid+=Number(u.paid);b.net+=u.net
    }
    return {a,units:[...units.values()].sort((x,y)=>y.at-x.at),unmatched}
  }
  // Check a whole order, including all its installments. Use the same cohort for both rates.
  function sensitive(a,units){
    if(a.A.sent<2||a.B.sent<2)return false
    const gap=a.A.net/a.A.sent-a.B.net/a.B.sent
    if(!gap)return false
    return units.some(u=>{
      if(!u.paid)return false
      const m=a[u.arm],other=u.arm==='A'?a.B:a.A
      const without=(m.net-u.net)/(m.sent-1)-other.net/other.sent
      return Math.sign(without)!==Math.sign(u.arm==='A'?gap:-gap)
    })
  }
  function manualMark(p,ctx,edit,note){
    const {el,button,diary,save}=ctx
    const b=button('Отметить отправку','lifeBack',()=>{
      if(edit.value.trim()!==p.pitch.text.trim()){
        note.textContent='Текст изменён. Для чистоты сравнения этот вариант в опыт не входит.'
        return
      }
      if(p.expires<=Date.now()/1000){note.textContent='Срок объявления истёк. Проверь статус на площадке.';return}
      const confirm=el('div','abConfirm')
      const msg=el('p','','Подтверди, что уже отправил этот текст бесплатно на площадке. Кнопка только сохранит отметку.')
      const yes=button('Да, отправил','lifeBack',()=>{
        if(edit.value.trim()!==p.pitch.text.trim()||!confirm.isConnected)return
        const mark={arm:p.pitch.arm,at:Math.floor(Date.now()/1000)}
        save({...diary,pitches:{...diary.pitches,[p.id]:mark}})
      })
      const cancel=button('Отмена','lifeBack',()=>{confirm.replaceWith(b);edit.readOnly=false})
      edit.readOnly=true
      confirm.append(msg,yes,cancel);b.replaceWith(confirm);cancel.focus()
    })
    return b
  }
  function panel(ctx,src,names,money){
    const {el,button,ui,diary,save}=ctx
    const wrap=el('div','abPanel')
    const draw=()=>{
      wrap.replaceChildren()
      const manual=!!ui.abManual,closed=!!ui.abClosed
      const {a,units,unmatched}=compare(ctx,manual,src,closed)
      const tools=el('div','abTools')
      const option=(flag,options)=>{
        const select=el('select')
        select.setAttribute('aria-label',flag==='abManual'?'Способ отправки':'Срок наблюдения')
        options.forEach((s,i)=>select.add(new Option(s,String(i))))
        select.value=ui[flag]?'1':'0'
        select.onchange=()=>{ui[flag]=select.value==='1';draw();wrap.querySelectorAll('select')[flag==='abManual'?0:1].focus({preventScroll:true})}
        return select
      }
      tools.append(option('abManual',['Авто · Kwork','Ручные отметки']),option('abClosed',['С начала теста','Первые 14 дней']))
      const desc=el('p','mgrHint',manual?'Только отправки, которые ты сам отметил. Это отдельное сравнение.':'Только новые отклики с подтверждением Kwork. Для каждого заказа стиль выбирается один раз.')
      wrap.append(tools,desc)
      if(src)wrap.append(el('p','mgrHint','Фильтр площадки · '+names[src]))
      const grid=el('div','abGrid')
      for(const arm of ['A','B']){
        const m=a[arm],card=el('section','abStyle')
        card.dataset.arm=arm
        const title=el('h4')
        title.append(el('b','',arm),el('span','',label[arm]))
        const quote=arm==='A'?'«Две цены изменились, хотя итог совпал…»':'«По какому столбцу сопоставлять позиции?»'
        card.append(title,el('p','abExample',quote))
        const moneyLine=el('strong','abNet',m.sent?money(m.net):'—')
        card.append(moneyLine,el('small','','После расходов'))
        for(const [name,value] of [['Отклики',m.sent],['Ответы',m.replied],['Заказы',m.ordered],['Из них оплачено',m.paid],['В оплату',m.sent?(100*m.paid/m.sent).toLocaleString('ru-RU',{maximumFractionDigits:1})+'%':'—'],['На отклик',m.sent?money(Math.round(m.net/m.sent)):'—']]){
          const row=el('div','abMetric')
          row.append(el('span','',name),el('b','',String(value)));card.append(row)
        }
        grid.append(card)
      }
      wrap.append(grid)
      const progress=el('div','abProgress')
      const enough=a.A.mature>=10&&a.B.mature>=10
      const next=!units.length&&!closed?'Сравнение начнётся после первой отправки.':
        !enough?'Для первого сравнения нужно по 10 откликов каждого стиля с полными 14 днями наблюдения.':
        !closed?'Выбери «Первые 14 дней», чтобы сравнить одинаковые сроки.':
        'Вариант с большей суммой на отклик пока лидирует по доходности. Это предварительное наблюдение.'
      let status=next
      if(enough&&closed){
        const diff=a.A.net/a.A.sent-a.B.net/a.B.sent
        const deals=a.A.ordered/a.A.sent-a.B.ordered/a.B.sent
        const credit=d=>d>0?'A':d<0?'B':'поровну'
        status=a.A.ordered+a.B.ordered?'По доле заказов · '+credit(deals)+'.':'Заказов пока нет.'
        status+=a.A.paid+a.B.paid?' По деньгам на отклик · '+credit(diff)+
          (Math.abs(diff)>=1?' (разница '+money(Math.round(Math.abs(diff)))+')':'')+'.':' Подтверждённых оплат пока нет.'
        if(sensitive(a,units))status+=' Результат зависит от одной сделки. Если убрать её из сравнения, преимущество по деньгам исчезнет.'
        if(manual&&!src&&new Set(units.map(u=>source(u.id))).size>1)status+=' Здесь несколько площадок. Сравни стили внутри каждой по отдельности.'
        status+=' Это предварительное сравнение. Оба стиля остаются в работе.'
      }
      progress.append(el('b','','Полные 14 дней · A '+a.A.mature+' / B '+a.B.mature),el('p','mgrHint',status))
      wrap.append(progress)
      if(unmatched)wrap.append(el('p','mgrHint','Платежей без номера заказа в журнале · '+unmatched+'. Они не влияют на тест.'))
      const help=el('details','abHelp')
      help.append(el('summary','','Как считаются результаты'),
        el('p','mgrHint','Вариант закреплён за номером объявления. Цена и объём одинаковы. Подготовка текста и копирование не считаются отправкой. Ручные отметки можно убрать.'),
        el('p','mgrHint','В разделе «Сравнить площадки и проверить записи» выбери платёж и свяжи его с номером. Одна заявка с двумя частями оплаты даёт один оплаченный заказ. Учитываются расходы. Работа или оплата также подтверждает ответ.'),
        el('p','mgrHint','У теста свой период. В режиме «Первые 14 дней» учитываются день отправки и ещё 13 календарных дней. В расчёт входят только полностью завершённые периоды. Даты по местному времени профиля.'))
      wrap.append(help)
      for(const u of units){
        const row=el('div','abReceipt')
        const line=el('div')
        line.append(el('b','',u.arm+' · '+names[source(u.id)]+' №'+u.id.split('-')[1]),
          el('p','mgrHint',fmtDay(u.at)+' · '+(u.paid?'Оплачено · '+money(u.net):u.work?'В работе':u.reply?'Есть ответ':'Отправлено')))
        row.append(line)
        if(manual){
          const undo=button('Убрать отметку','mgrPin',()=>{
            const revised={...diary.pitches}
            delete revised[u.id]
            const yes=button('Убрать из теста','mgrPin',()=>save({...diary,pitches:revised}))
            undo.replaceWith(yes);yes.focus()
          })
          row.append(undo)
        }
        wrap.append(row)
      }
    }
    draw();return wrap
  }
  return {compare,panel,manualMark,label,sensitive}
})()
