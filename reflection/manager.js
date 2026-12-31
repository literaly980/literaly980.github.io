// Only mounted after the owner API returned a work summary. No outbound transport.
globalThis.RfManager=(()=>{
  const valid=id=>/^(kw|fr|fl|fj|lz)-[0-9]{1,16}$/.test(id)
  const confirmed=new Set(['sent','viewed','reply','invite','meeting','offer','work','reject'])
  const stages={sent:'Отклик отправлен',viewed:'Просмотрен',reply:'Есть ответ',invite:'Приглашение',meeting:'Встреча',offer:'Предложение',work:'В работе',reject:'Отказ',working:'Идёт проверка',retry:'Ожидает повтора',skip:'Пропущен',balance:'Проверить баланс'}
  const gates={captcha:'нужна CAPTCHA',hold:'нужна ручная проверка',login:'проверить вход',reserve:'последний коннект в резерве',paused:'пауза',stale:'обновляется баланс',check:'проверка перед отправкой',manual:'отклик вручную',competition:'проверить конкуренцию',budget:'ниже порога автоотклика',review:'уточнить условия',closed:'приём закрыт'}
  function binding(ctx,r,source,field){
    const {manager,diary,offers}=ctx
    const saved=diary.marks[r.id]?.project
    const candidates=new Map([...diary.saved||[],...offers].map(o=>[o.id,o.title]))
    for(const id of Object.keys(manager?.recent||{}))if(!candidates.has(id))candidates.set(id,'')
    for(const id of [...Object.keys(manager?.test25?.sent||{}),...Object.keys(diary.pitches||{}),...Object.keys(diary.estimates||{})]){
      if(!candidates.has(id))candidates.set(id,'')
    }
    if(saved&&!candidates.has(saved))candidates.set(saved,'')
    if(!candidates.size)return
    const select=field('project','Связать с заказом','select')
    const fill=()=>{
      select.replaceChildren(new Option('Без связи',''))
      for(const [id,title] of candidates){
        if(!valid(id)||!id.startsWith(source.value+'-'))continue
        select.add(new Option('№'+id.split('-')[1]+(title?' · '+title.slice(0,55):''),id))
      }
      select.value=[...select.options].some(o=>o.value===saved)?saved:''
    }
    source.addEventListener('change',fill);fill()
    return select
  }
  // Also runs in the offline demo. Only test inputs and descriptive copy cross this boundary.
  function play(example){
    const {kind,code:n,label,line}=example
    const q=s=>document.querySelector(s)
    const inputs=q('form'),go=q('button'),out=q('output')
    q('h1').textContent=label
    q('p').textContent=line
    const add=(name,value)=>{
      const label=document.createElement('label')
      label.textContent=name
      const input=document.createElement('input')
      input.value=value
      label.append(input)
      inputs.insertBefore(label,go)
      return input
    }
    const step=50+n%8*10
    let run
    if(kind==='sheet'){
      const x=add('A-'+n+' · было 500 ₽',500+step),y=add('A-'+(n+1)+' · было 800 ₽',800-step)
      go.textContent='Сверить цены'
      run=()=>{
        if(![x,y].every(i=>/^\d{1,7}$/.test(i.value)))return 'Укажите две цены в целых рублях.'
        const a=x.value-500,b=y.value-800
        const delta=d=>d>0?'+'+d:d===0?'без изменений':String(d)
        return 'A-'+n+'   '+delta(a)+'   /   A-'+(n+1)+'   '+delta(b)+'\nИтого '+(a+b+1300)+' ₽  ·  изменено позиций '+[a,b].filter(Boolean).length
      }
    }else if(kind==='memory'){
      const text=add('Telegram · Работа','Запрос №'+n)
      const history=new Set()
      go.textContent='Открыть в браузере'
      run=()=>{
        if(!text.value.trim())return 'Введите сообщение.'
        history.add(text.value.trim())
        return 'Работа · '+history.size+'  /  Другой проект · 0\nПоследнее сообщение — '+text.value.trim()
      }
    }else if(kind==='post'){
      const channels=new Set(['Telegram'])
      out.textContent='Telegram · 1 публикация\nДзен · нет ответа'
      go.textContent='Повторить публикацию'
      run=()=>{
        const sent=channels.has('Дзен')?'Повтор исключён':'Дзен · доставлено'
        channels.add('Дзен')
        return sent+'\nTelegram · 1   /   Дзен · 1'
      }
    }else if(kind==='flow'){
      const states=['Принято','Исполнитель · Анна','Проверка','Доработка · Анна','Проверка','Готово']
      let i=0
      go.textContent='Следующий этап'
      out.textContent='№'+n+' · '+states[0]
      run=()=>{
        i=(i+1)%states.length
        go.textContent=i===states.length-1?'Сначала':'Следующий этап'
        return '№'+n+' · '+states.slice(0,i+1).join(' → ')
      }
    }else if(kind==='qa'||kind==='web'){
      const web=kind==='web'
      const records=new Set()
      let text
      go.textContent=web?(line.includes('Записаться')?'Записаться на занятие':'Оставить заявку'):'Отправить дважды'
      run=()=>{
        if(web&&!text){
          text=add('Тестовое имя','');text.focus();go.textContent='Проверить форму'
          return 'Используйте тестовое имя. Данные останутся здесь.'
        }
        if(web&&!text.value.trim()){text.focus();text.setAttribute('aria-invalid','true');return 'Укажите имя.'}
        text?.removeAttribute('aria-invalid')
        const before=records.size
        records.add(n)
        if(!web)records.add(n)
        return '№'+n+'  ·  записей '+records.size+'\n'+(before||!web?'Повтор исключён':'Заявка принята в макете')
      }
    }else{
      const study=kind==='study'
      const values=add(study?'Числа':'Коды строк',study?[n,0,n+1].join(' '):[n,n+1,n].join(' '))
      go.textContent=study?'Сложить положительные':'Найти повторы'
      run=()=>{
        const nums=values.value.trim().split(/[,;\s]+/)
        if(!nums.every(v=>/^-?\d{1,8}$/.test(v)))return 'Введите целые числа через пробел.'
        if(study){
          const a=nums.map(Number).filter(x=>x>0)
          return (a.join(' + ')||'0')+' = '+a.reduce((s,v)=>s+v,0)
        }
        const unique=new Set(),dupes=[]
        nums.forEach((v,i)=>unique.has(v)?dupes.push(i+1):unique.add(v))
        return 'Уникальных строк · '+unique.size+'\nПовторные строки · '+(dupes.join(', ')||'нет')
      }
    }
    go.type='button'
    go.onclick=()=>{out.textContent=run()}
    inputs.onkeydown=e=>{
      if(e.key==='Enter'&&e.target!==go){e.preventDefault();go.click()}
    }
  }
  function html(o){
    const {kind,code,label,line}=o.sample
    const json=JSON.stringify({kind,code,label,line}).replaceAll('<','\\u003c')
    const title=o.title.replace(/https?:\/\/\S+|@\S+|\+?[\d ()-]{10,}/g,'…').slice(0,104)
      .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
    return '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'+
      '<meta http-equiv="Content-Security-Policy" content="default-src \'none\';style-src \'unsafe-inline\';script-src \'unsafe-inline\';form-action \'none\';base-uri \'none\'">'+
      '<title>Reflection · '+title+'</title><style>*{box-sizing:border-box}body{background:#12151c;color:#faf8f3;font:15px/1.45 system-ui;margin:0;padding:20px;overflow-wrap:anywhere}main{max-width:620px;margin:0 auto}small{color:#ff9472;font-weight:700;letter-spacing:.07em}h1{font-size:clamp(22px,6vw,32px);line-height:1.04;letter-spacing:-.04em;margin:15px 0 8px}p,label{color:#c5c6cf}form{display:flex;gap:12px;align-items:end;flex-wrap:wrap}label{flex:1 1 95px;font-size:12px}input,button{padding:10px 12px;min-height:44px;font:inherit;border:1px solid #444756;color:white;background:#20232b;border-radius:10px;width:100%;margin-top:5px;font-size:16px}button{background:#ff8262;color:#151211;border:0;cursor:pointer;font-weight:700}input[aria-invalid]{border-color:#ff5b37}output{display:block;color:#a6f1c6;white-space:pre-line;padding-top:14px;font-variant-numeric:tabular-nums}</style>'+
      '<main><small>R/F　·　ДЕМО НА ТЕСТОВЫХ ДАННЫХ</small><h1></h1><div>'+title+'</div><p></p><form><button>Проверить</button></form><output aria-live="polite"></output></main><script>('+play.toString()+')('+json+')</script></html>'
  }
  const stagesBySkill={
    sheet:['Сверка таблиц','Сверить два образца по одному ключу. Отдать таблицу из десяти позиций с прежней и новой ценой и проверить одну строку вручную.'],
    post:['Автоматизация публикаций','Подготовить одну запись из одного источника. Проверить предпросмотр и защиту от повторов без публикации.'],
    memory:['Работа с данными','Сохранить одну тестовую запись. Проверить доступ из двух интерфейсов и отсутствие записи в соседнем проекте.'],
    flow:['Сценарии бота','Собрать один путь от команды до результата. Проверить правильный ввод и одну ошибку на тестовых данных.'],
    web:['Вёрстка формы','Сверстать одну форму на телефоне. Проверить пустое поле и успешную отправку в тестовый приёмник.'],
    qa:['Проверка сайта','Пройти один сценарий на телефоне и ПК. Передать шаги и снимок с фактическим результатом на каждом экране.'],
    study:['Обучение','Разобрать одну задачу с учеником и проверить понимание на похожей задаче с другими данными.']
  }
  function render(ctx,src,model,names,money){
    const {manager,diary,ui,el,button,save,offers,draftFor,link}=ctx
    const box=el('section','mgr')
    box.id='orderManager'
    const {gates:gate,recent}=manager
    const matches=k=>valid(k)&&(!src||k.startsWith(src+'-'))
    const saved=diary.saved||[]
    const live=offers.filter(o=>matches(o.id)&&o.sample)
    const marked=new Set(saved.map(o=>o.id))
    const history=Object.entries(recent).filter(([id])=>matches(id))
    const settled=new Map()
    for(const record of model.entries){
      const id=diary.marks[record.id]?.project
      if(!matches(id)||!id.startsWith(record.src+'-'))continue
      const s=settled.get(id)||{net:0,paid:0,work:false}
      if(['paid','receipt'].includes(record.stage)){s.net+=record.net;s.paid++}
      if(record.stage==='work')s.work=true
      settled.set(id,s)
    }
    const header=el('div','mgrHead')
    const zoom=el('select','mgrZoom')
    zoom.setAttribute('aria-label','Размер текста в менеджере заказов')
    for(const n of [100,125,150,200])zoom.add(new Option('Аа · '+n+'%',String(n)))
    try{zoom.value=localStorage.getItem('rfManagerSize')||'100'}catch{}
    if(!zoom.value)zoom.value='100'
    function resize(){
      box.classList.toggle('mgrLarge',zoom.value!=='100')
      box.style.setProperty('--reading',String(Number(zoom.value)/100))
    }
    zoom.onchange=()=>{resize();try{localStorage.setItem('rfManagerSize',zoom.value)}catch{}}
    resize()
    header.append(el('h3','','Менеджер заказов'),zoom)
    box.append(header)
    const status=el('div','mgrStatus')
    status.append(el('strong','',live.length+' демо'))
    for(const [id,label] of [['kw','Kwork'],['hh','HH']]){
      if(!src||src===id)status.append(el('span',gate[id]==='check'?'ok':'',label+' · '+(gates[gate[id]]||'проверить доступ')))
    }
    box.append(status)
    const filters=el('div','mgrFilters'),list=el('div','mgrList')
    const modes=[['all','Все'],['saved','Отложено'],['sent','История'],['sources','Поиск']]
    if(manager.test25)modes.splice(1,0,['experiment','A/B'])
    const toggleSave=o=>{
      if(marked.has(o.id)){
        save({...diary,saved:saved.filter(r=>r.id!==o.id)})
      }else{
        if(saved.length>=50){ctx.warn('В отложенных уже 50 заказов. Убери ненужные, чтобы добавить новый.');return}
        save({...diary,saved:[{id:o.id,title:o.title.slice(0,140)},...saved]})
      }
    }
    const pin=o=>button(marked.has(o.id)?'Убрать':'Отложить','mgrPin',()=>toggleSave(o))
    const describe=id=>{
      const state=recent[id]?.[0]
      const stage=stages[state]||gates[state]
      const receipt=settled.get(id)
      return [stage,receipt&&(receipt.paid?'Оплачено · '+money(receipt.net):receipt.work?'В работе':'Диалог')].filter(Boolean).join(' → ')
    }
    function card(o){
      const row=el('div','mgrRow')
      const head=el('div','mgrLine')
      const ref=el('a','',o.title+' ↗')
      ref.href=o.url;ref.target='_blank';ref.rel='noopener noreferrer'
      head.append(ref,pin(o))
      const context=describe(o.id)||gates[o.delivery]||'проверка условий'
      const cap=o.cap?'до '+money(Math.round(o.cap*100)):'бюджет неизвестен'
      const [skill,step]=stagesBySkill[o.sample.kind]||[o.role||'Обработка данных','Обработать один небольшой пример. Сверить вход и результат с согласованным образцом и передать расхождения.']
      const plan=diary.estimates?.[o.id]
      row.append(head,el('p','mgrHint',names[o.channel]+' · №'+o.id.split('-')[1]+' · '+(plan?plan.minutes/60+' ч по плану':'объём не оценён')))
      const state=o.review&&o.delivery==='review'&&!describe(o.id)?o.review:context
      row.append(el('p','mgrHint mgrFit',skill+' · '+cap+' · '+state))
      const scope=el('details','mgrScope')
      scope.append(el('summary','','Первый платный этап'),el('p','mgrHint',step))
      if(!plan&&Number.isFinite(o.net)&&o.net>0){
        const time=el('select')
        time.setAttribute('aria-label','Часы на весь заказ №'+o.id.split('-')[1])
        for(const h of [1,2,4,8,16,24,40])time.add(new Option(h+' ч',String(h)))
        time.value='2'
        const note=el('output','mgrHint')
        time.onchange=()=>{note.textContent='До '+money(Math.round(100*o.net/Number(time.value)))+' за час с учётом резерва.'}
        time.onchange()
        const record=button('Запомнить план','mgrPin',()=>{
          const saved={net:Math.round(100*o.net),minutes:60*Number(time.value)}
          save({...diary,estimates:{...diary.estimates,[o.id]:saved}})
        })
        const line=el('div','mgrTime')
        line.append(time,record)
        scope.append(el('p','mgrHint','Твоя оценка на весь заказ'),line,note)
      }else if(!o.cap)scope.append(el('p','mgrHint','Сначала уточни бюджет с заказчиком.'))
      row.append(scope)
      const demo=el('details','mgrDemo')
      demo.append(el('summary','','Демо · '+o.sample.label))
      demo.ontoggle=()=>{
        if(!demo.open||demo.childElementCount>1)return
        const frame=el('iframe')
        frame.title=o.sample.label;frame.setAttribute('sandbox','allow-scripts')
        const page=html(o)
        frame.srcdoc=page
        const download=button('Скачать демо · HTML','mgrPin',()=>{
          const a=el('a')
          a.href=URL.createObjectURL(new Blob([page],{type:'text/html;charset=utf-8'}))
          a.download='Reflection-'+o.sample.kind+'-'+o.sample.code+'.html'
          a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
        })
        demo.append(frame,download,el('p','mgrHint',o.sample.question))
      }
      row.append(demo)
      if(diary.pitches?.[o.id])row.append(el('p','mgrHint','Отмечен вручную · '+diary.pitches[o.id].arm))
      else if(!recent[o.id]&&o.delivery!=='history'&&!o.restricted&&o.cap)row.append(draftFor(o))
      return row
    }
    const draw=mode=>{
      ui.managerTab=mode
      list.replaceChildren()
      for(const b of filters.children)b.setAttribute('aria-pressed',String(b.value===mode))
      if(ctx.verify&&(mode==='experiment'||mode==='sent')){
        list.append(button('Сначала сверь похожие оплаты ↑','mgrReport',()=>document.getElementById('paymentReview')?.focus()))
        return
      }
      if(mode==='experiment'&&manager.test25){
        list.append(RfExperiment.panel(ctx,src,names,money))
        return
      }
      if(mode==='sources'){
        for(const key of ['kw','lz','fr','fl','fj']){
          if(src&&key!==src)continue
          const age=Math.floor((Date.now()/1000-ctx.checks?.[key])/60)
          const when=!(age>=0)?'нет отметки проверки':age===0?'только что':age<60?age+' мин назад':Math.floor(age/60)+' ч назад'
          list.append(el('p','mgrRecord',names[key]+' · '+when+' · в ленте '+live.filter(o=>o.channel===key).length))
        }
        list.append(el('p','mgrHint','Автоотклик на Kwork проходит отдельную проверку цены, задания и остатка коннектов. На остальных биржах отклик отправляется вручную. Вакансии HH учитываются отдельно.'))
        return
      }
      if(mode==='sent'){
        const ids=new Set([...settled.keys(),...history.map(([id])=>id)])
        let total=0,converted=0,net=0
        for(const id of ids){
          if(!confirmed.has(recent[id]?.[0]))continue
          total++
          if(settled.get(id)?.paid){converted++;net+=settled.get(id).net}
        }
        list.append(el('b','mgrReport','Подтверждено · '+total+'   /   С оплатой · '+converted+'   /   '+money(net)))
        list.append(el('p','mgrHint','Последние 180 дней, до 150 отметок. Оплаты за выбранный период. Свяжи платёж с номером заказа в разделе «Проверить записи».'))
        for(const id of ids){
          const [k,n]=id.split('-')
          const day=recent[id]?.[1]
          list.append(el('p','mgrRecord',names[k]+' №'+n+' · '+(day?new Date(day*1000).toLocaleDateString('ru-RU')+' · ':'')+(describe(id)||'Проверить статус')))
        }
        list.append(link('Открыть отклики','sent'))
        const exportReport=button('Скачать отчёт · CSV','mgrPin',()=>{
          const lines=[['Источник','Отклики','Ответы','В работе','Оплаты','Переводы','Чистыми, ₽','Время, с','Ставка, ₽/ч']]
          for(const k of model.order){
            if(src&&src!==k)continue
            const r=model.rows[k]
            const amount=x=>x==null?'':(x/100).toFixed(2).replace('.',',')
            lines.push([names[k],r.sent,r.reply,r.work,r.paid,r.receipt,amount(r.net),r.time,amount(r.rate)])
          }
          const url=URL.createObjectURL(new Blob(['\ufeff'+lines.map(row=>row.join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}))
          const a=el('a')
          a.href=url;a.download='Reflection-'+ctx.today+'-'+(ui.span||'all')+'.csv';a.click()
          setTimeout(()=>URL.revokeObjectURL(url),30000)
        })
        list.append(el('p','mgrHint','Отчёт по всем записям выбранного периода. Без переписки, контактов и номеров заказов.'),exportReport)
        return
      }
      let count=0,unknown=0
      const limit=mode==='all'?ui.maxHours||0:0
      if(mode==='all'&&live.length){
        const line=el('label','mgrTime mgrLimit','Время на заказ')
        const time=el('select')
        for(const h of [0,1,2,4,8])time.add(new Option(h?'До '+h+' ч':'Любое',String(h)))
        time.value=String(limit)
        time.onchange=()=>{ui.maxHours=Number(time.value);draw(mode);list.querySelector('.mgrLimit select')?.focus({preventScroll:true})}
        line.append(time)
        list.append(line)
      }
      const unrated=el('details','mgrNoTime')
      for(const o of live){
        if(mode==='saved'&&!marked.has(o.id))continue
        if(limit){
          const minutes=diary.estimates?.[o.id]?.minutes
          if(!minutes){unrated.append(card(o));unknown++;continue}
          if(minutes>limit*60)continue
        }
        const row=card(o)
        if(++count>4)row.hidden=true
        list.append(row)
      }
      if(count>4)list.append(button('Ещё '+(count-4),'mgrPin',e=>{
        for(const row of list.querySelectorAll('.mgrRow'))row.hidden=false
        e.currentTarget.remove()
      }))
      if(limit&&!count&&live.length)list.append(el('p','mgrHint','Пока нет заказов с оценкой до '+limit+' ч.'))
      if(unknown){
        unrated.prepend(el('summary','','Объём не оценён · '+unknown))
        list.append(unrated)
      }
      if(mode==='saved')for(const o of saved){
        if(!matches(o.id)||live.some(j=>j.id===o.id))continue
        const row=el('div','mgrLine')
        row.append(el('p','mgrHint',o.title+' · Нет в свежей ленте'),pin(o))
        list.append(row)
      }
      if(!list.childElementCount)list.append(el('p','mgrHint',mode==='saved'?'Здесь останутся отложенные заказы.':'Свежих объявлений пока нет. Поиск продолжается.'))
    }
    for(const [mode,label] of modes){
      const b=button(label,'',()=>draw(mode))
      b.value=mode;filters.append(b)
    }
    draw(modes.some(([mode])=>mode===ui.managerTab)?ui.managerTab:'all')
    box.append(filters,list)
    return box
  }
  return {binding,render}
})()
