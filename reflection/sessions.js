// Manual calendar and lesson calculations live only inside the encrypted owner notebook.
// A vacancy, a planned amount and an owner-entered fee never enter the payment ledger.
globalThis.RfSessions=(()=>{
  const topics={python:'Python',math:'Математика',web:'Веб-разработка',qa:'Тестирование',support:'Поддержка',data:'Таблицы и автоматизация',other:'Другая тема'}
  const stages={work:'Работаю',meeting:'Собеседование',offer:'Предложение',sent:'Отклик отправлен',viewed:'Просмотрено'}
  const label={lesson:'Урок',interview:'Собеседование'}
  const state={planned:'В плане',done:'Проведено',cancelled:'Отмена'}
  const money=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽'
  const stamp=at=>new Date(at*1000).toLocaleString('ru-RU',{timeZone:'Asia/Vladivostok',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})
  const start=r=>Date.parse(r.day+'T'+r.time+':00+10:00')/1000
  const ends=r=>start(r)+r.minutes*60
  const begins=r=>start(r)-r.prep*60
  const lessonTitle=t=>/(?:разов[а-яё]*|один|одно|пробн[а-яё]*)\s+(?:урок|заняти)|частный\s+урок/iu.test(t)&&!/(?:в штат|на ставку|полный день|полную ставку|ваканси|постоянн)/iu.test(t)
  const teaching=t=>/преподав|репетитор|педагог|учител|наставник|информатик|урок|заняти[ея]/iu.test(t)
  function groupOf(row){
    if(lessonTitle(row.name))return 'once'
    return teaching(row.name)?'school':'hire'
  }
  function evidence(text){
    const examples=[]
    if(/python|питон|пайтон/i.test(text))examples.push(['Мини-урок Python','./cases/python.html'])
    if(/прайс|сверк[аиу]|csv|excel|эксель/i.test(text))examples.push(['Сверка прайсов','./price/#demo'])
    if(/каталог|парсинг/i.test(text))examples.push(['Выгрузка каталога в Excel','./cases/catalog.html'])
    if(/адаптив|навигац|мобильн[а-яё]* (?:экран|вёрстк|верстк)|frontend|front-end|в[её]рстк/i.test(text))examples.push(['Страницы и навигация ХПЭТа','./cases/college.html'])
    const gap=/стаж|образовани|опыт|лет|год[а-яё]* работы|сертификат|диплом/i.test(text)
    const schedule=/мск|график|смен|полный день|удал[её]нк|доступност/i.test(text)
    const pay=/ставк|оплат|зарплат/i.test(text)
    const note=gap?'Стаж или квалификация не подтверждены.':schedule?'Проверь по своему графику и формату работы.':pay?'Сверь сумму, период и условия выплаты.':
      examples.length?'':'Подтверждённого примера по этому условию нет.'
    return {examples,note}
  }
  function skills({el,button},row){
    const root=el('details','wsSkills')
    root.append(el('summary','','Что показать на собеседовании'))
    const list=el('div','wsEvidence')
    const extra=el('textarea')
    extra.rows=2;extra.maxLength=1200;extra.autocomplete='off'
    extra.placeholder='Например, сверка прайсов в Excel'
    const caption=el('label','','Другие требования · по одному в строке')
    caption.append(extra)
    function check(){
      const inputs=[row.title,...(row.flags||[]),...extra.value.split('\n')].map(t=>t.trim()).filter(Boolean)
      list.replaceChildren()
      for(const value of new Set(inputs)){
        const {examples,note}=evidence(value)
        const box=el('div','wsProof')
        box.append(el('b','',value))
        if(note)box.append(el('span','',note))
        for(const [text,href] of examples){
          const a=el('a','',text+' ↗')
          a.href=href;a.target='_blank';a.rel='noopener noreferrer'
          box.append(a)
        }
        list.append(box)
      }
    }
    check()
    extra.addEventListener('change',check)
    root.append(el('small','','В подборке есть название и пометки hh.ru. Добавь остальные требования, чтобы найти примеры по теме. Текст не сохраняется.'),caption,button('Сверить','wsButton',check),list)
    return root
  }
  function subject(text){
    if(/python|питон|пайтон/i.test(text))return 'python'
    if(/математ|алгебр|геометр/i.test(text))return 'math'
    if(/тестиров|тестирова|(?:^|\W)qa(?:$|\W)/i.test(text))return 'qa'
    if(/поддержк|support/i.test(text))return 'support'
    if(/автоматизац|excel|таблиц/i.test(text))return 'data'
    if(/frontend|front-end|верстк|вёрстк|интерфейс|javascript|html/i.test(text))return 'web'
    if(teaching(text))return 'python'
    return 'other'
  }
  function rate(r){
    const minutes=r.prep+(r.status==='cancelled'?0:r.minutes)
    const net=r.fee-r.cost
    return {minutes,net,hour:minutes?net*60/minutes:null}
  }
  function collisions(item,rows,meetings){
    if(item.status==='cancelled'||!Number.isFinite(start(item)))return []
    const a=begins(item),b=ends(item),found=[]
    for(const r of rows){
      if(r.id===item.id||r.status==='cancelled')continue
      if(a<ends(r)&&begins(r)<b)found.push(label[r.type]+' · '+stamp(start(r))+(r.prep?' · подготовка '+r.prep+' мин':''))
    }
    for(const m of meetings){
      if(!Number.isSafeInteger(m.slot)||m.slot<=0)continue
      const end=m.slot+(Number.isInteger(m.minutes)&&m.minutes>0?m.minutes*60:1)
      if(a<end&&m.slot<b)found.push('Встреча из входящих · '+stamp(m.slot))
    }
    return found
  }
  const drills={
    python:{name:'Python · Условия и циклы',intro:'Покажи, как пройти по списку и прибавить балл только за число не меньше 5.',input:'[2, 5, 6, 8] → 3',task:'Сколько чисел не меньше 5 в списке [5, 3, 5, 0, 7, 9]?',answer:4,hint:'Учти обе пятёрки. Они тоже проходят условие.',proof:'Попроси объяснить, почему 5 входит в ответ, а 3 нет.'},
    math:{name:'Проценты · Две скидки',intro:'Покажи, почему вторую скидку считают от новой цены.',input:'1 000 ₽ − 10% − 10% → 810 ₽',task:'К 500 ₽ применили скидку 20%, затем 10%. Сколько рублей осталось?',answer:360,hint:'Сначала останется 400 ₽. Теперь вычти десятую часть.',proof:'Попроси показать два отдельных действия и назвать базу второго процента.'},
    qa:{name:'QA · Границы поля',intro:'Поле принимает только целые числа от 1 до 10 включительно. Отдели корректные значения от отказов.',input:'[0, 1, 10, 11] → 2 отказа',task:'Сколько отказов будет на входе [−1, 0, 1, 4.5, 10, 12]?',answer:4,hint:'Проверь обе границы и дробное значение.',proof:'Опиши шаг, ожидаемый результат и фактическую ошибку для каждого отказа.'},
    web:{name:'Вёрстка · Сетка карточек',intro:'Раздели доступную ширину поровну между двумя колонками. Учитывай оба внешних отступа и один промежуток.',input:'Ширина 360 px, края по 16 px, промежуток 12 px → 158 px',task:'Экран 390 px, края по 16 px, промежуток 10 px. Сколько пикселей в одной колонке?',answer:174,hint:'Сначала вычти 32 и 10 из ширины экрана.',proof:'Проверь итог сложением двух колонок и всех отступов.'},
    data:{name:'Таблицы · Поиск изменений',intro:'Сопоставь цены по артикулу. Порядок строк не важен.',input:'А 100, Б 200 → Б 200, А 120. Изменилась 1 цена.',task:'Было А 120, Б 250, В 100. Стало В 125, А 120, Б 225. Сколько цен изменилось?',answer:2,hint:'Общий итог тот же. Сравни каждую пару отдельно.',proof:'Назови артикулы и разницу со знаком по каждой строке.'},
    support:{name:'Поддержка · Очередь обращений',intro:'Повтор с тем же номером дополняет старую заявку. Закрытая заявка не требует ответа.',input:'№1, №1, №2 закрыта → 1 открытая',task:'Пришли №4, №5, №4, №6 и №7. Заявки №5 и №7 закрыты. Сколько осталось открытых?',answer:2,hint:'Два сообщения №4 относятся к одному вопросу.',proof:'Объясни, какие номера требуют ответа и как не написать человеку дважды.'},
    other:{name:'Планирование · Срок задачи',intro:'Посчитай время работы после перерыва и финальной проверки.',input:'60 мин − 5 мин − 10 мин → 45 мин',task:'Встреча длится 90 минут. На обсуждение уйдёт 15 минут, на проверку 20. Сколько минут остаётся?',answer:55,hint:'Вычти оба промежутка из 90.',proof:'Разбей оставшееся время на два действия с проверяемым результатом.'}
  }
  function exercise({el,button},topic,lesson=false){
    const d=drills[topic]||drills.other
    const node=el('details','wsExercise')
    node.append(el('summary','',lesson?'Первый урок · 45 мин':'Потренироваться · 10 мин'),el('strong','',d.name))
    if(lesson)node.append(el('span','wsMethod','5 мин на знакомство · 10 на разбор · 20 на практику · 10 на проверку'))
    node.append(el('p','',d.intro),el('code','',d.input))
    const label=el('label','',d.task),answer=el('input')
    answer.type='text';answer.inputMode='decimal';answer.autocomplete='off';answer.placeholder='Число'
    answer.maxLength=8
    const note=el('p','wsVerdict')
    note.setAttribute('role','status')
    function grade(){
      const raw=answer.value.trim()
      const valid=/^\d+$/.test(raw)
      const right=valid&&Number(raw)===d.answer
      note.textContent=!valid?'Введи целое число.':right?'Верно · '+d.answer+'. '+d.proof:d.hint
      note.classList.toggle('wsRight',right)
    }
    answer.oninput=()=>{note.textContent=''}
    answer.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();grade()}}
    const controls=el('div','wsCheck')
    label.append(answer);controls.append(label,button('Проверить','wsButton',grade))
    node.append(controls,note,el('small','','Ответ остаётся на экране. Ничего не отправляется.'))
    return node
  }
  function editor(ctx,initial,rows,meetings,persist){
    const {today,form,el,button,warn}=ctx
    const lesson=initial.type==='lesson'
    const {field,fields,show}=form(initial.id?'Изменить запись':lesson?'Новый урок':'Собеседование')
    fields.classList.add('wsEditor')
    function select(name,title,values,current){
      const x=field(name,title,'select')
      for(const [key,text] of Object.entries(values))x.add(new Option(text,key))
      x.value=current;return x
    }
    function num(k,text,value,max,min=0){
      const x=field(k,text,'number',value)
      x.required=true;x.min=min;x.max=max;return x
    }
    function pair(...inputs){
      const row=el('div','lifePair')
      row.append(...inputs.map(x=>x.parentNode));fields.append(row)
    }
    const topic=select('topic','Тема без имён и контактов',topics,initial.topic||'python')
    const status=select('status','Статус',state,initial.status||'planned')
    const date=field('date','Дата','date',initial.day||today)
    const time=field('startTime','Начало · Хабаровск','time',initial.time||'')
    date.required=time.required=true
    pair(date,time)
    const prep=num('prep','Подготовка, мин',initial.prep??15,720)
    const minutes=num('duration','Длительность, мин',initial.minutes||45,720,1)
    pair(prep,minutes)
    const conflict=el('p','wsAlert')
    conflict.setAttribute('role','status')
    fields.append(conflict)
    let fee,cost,feedback,question,checkDay
    if(lesson){
      fee=num('fee','Оплата, ₽',initial.fee??'',9999999)
      cost=num('cost','Расходы, ₽',initial.cost||0,9999999)
      pair(fee,cost)
    }else{
      feedback=field('feedback','Что стоит улучшить','textarea',initial.feedback||'','Например, не хватило примера с тестами')
      feedback.maxLength=220;feedback.rows=2
      question=field('question','Что повторить','text',initial.question||'','Как проверяю граничные значения?')
      question.maxLength=130
      checkDay=field('checkDay','Когда проверить себя','date',initial.checkDay||'')
    }
    const rateBox=el('div','wsRate')
    const tip=el('p','lifeMeta')
    fields.append(rateBox,tip)
    const read=()=>{
      const r={type:initial.type,id:initial.id,day:date.value,time:time.value,topic:topic.value,status:status.value,prep:+prep.value,minutes:+minutes.value}
      if(lesson){r.fee=+fee.value;r.cost=+cost.value}
      else if(status.value==='done'){
        r.feedback=feedback.value.trim();r.question=question.value.trim();r.checkDay=checkDay.value
        r.reviewed=!!initial.reviewed&&r.question===initial.question&&r.checkDay===initial.checkDay&&r.feedback===initial.feedback
      }
      return r
    }
    function preview(){
      const r=read(),cancel=r.status==='cancelled',done=r.status==='done'
      const clashes=collisions(r,rows,meetings)
      const now=Date.now()/1000
      const invalid=done&&ends(r)>now?'Встреча ещё не закончилась. Выбери «В плане» или уточни время.':
        r.status==='planned'&&ends(r)<=now?'Это время уже прошло. Уточни дату или статус.':
        clashes.length?'Пересечение с учётом подготовки. '+clashes.join(' • '):''
      conflict.textContent=invalid
      minutes.disabled=cancel
      prep.parentNode.firstChild.data=cancel?'Потрачено, мин':'Подготовка, мин'
      if(lesson){
        fee.parentNode.firstChild.data=cancel?'За отмену, ₽':done?'Получено, ₽':'Ожидается, ₽'
        const amount=rate(r)
        rateBox.replaceChildren(el('strong','',fee.value===''?'Укажи оплату':amount.hour===null?'Время не указано':money(amount.hour)+' / ч'),
          el('span','',amount.minutes+' мин с подготовкой'+(fee.value!==''?' · '+money(amount.net)+' после расходов':'')))
        tip.textContent=(r.status==='planned'?'Расчёт до урока. ':cancel?'Учитывается только потраченное время. ':'По твоей отметке. ')+'Сумма останется в расписании. В доходах учитываются только подтверждённые оплаты.'
      }else{
        rateBox.hidden=true
        for(const x of [feedback,question,checkDay])x.disabled=x.parentNode.hidden=!done
        checkDay.min=r.day||'2000-01-01'
        question.required=checkDay.required=done&&!!(r.feedback||r.question||r.checkDay)
        tip.textContent=done?'Укажи вопрос и дату, чтобы добавить повторение в расписание.':'Личная запись. Приглашения участникам не отправляются.'
      }
      if(!invalid&&!cancel&&r.time&&r.day){
        const missing=meetings.some(m=>!m.slot||!m.minutes&&stamp(m.slot).split(',')[0]===stamp(start(r)).split(',')[0])
        if(missing)conflict.textContent='У части встреч нет точного времени или длительности. Сверь приглашение перед сохранением.'
      }
      const submit=fields.querySelector('[type=submit]')
      if(submit)submit.disabled=!!invalid
      return !invalid
    }
    if(initial.id){
      const remove=button('Удалить запись','lifeDel',()=>{
        const group=el('div','lifePair')
        group.append(button('Отмена','lifeEdit',()=>group.replaceWith(remove)),button('Да, удалить','lifeDel',()=>persist(rows.filter(x=>x.id!==initial.id))))
        remove.replaceWith(group)
      })
      fields.append(remove)
    }
    status.addEventListener('change',()=>{
      if(lesson){
        fee.value=status.value===initial.status?initial.fee??'':status.value==='cancelled'?'0':''
        if(status.value==='cancelled'&&status.value!==initial.status){prep.value='0';cost.value='0'}
        else if(status.value===initial.status){prep.value=initial.prep;cost.value=initial.cost}
      }
      preview()
    })
    fields.addEventListener('input',preview)
    show(()=>{
      if(!preview())return
      const r=read()
      if(!lesson&&r.feedback&&!r.question){warn('Добавь вопрос для повторения.');return}
      if(!lesson&&r.checkDay&&!r.question){warn('Напиши, что повторить.');return}
      const next=initial.id?rows.map(old=>old.id===r.id?r:old):[...rows,{...r,id:crypto.randomUUID()}]
      persist(next)
    })
    preview()
  }
  function render(ctx){
    const {board,diary,ui,save,el,button,link,today}=ctx
    const rows=Array.isArray(diary.sessions)?diary.sessions:[]
    const now=Math.floor(Date.now()/1000)
    const meetings=RfWorkdesk.agenda(board,now).active.filter(x=>x.stage==='meeting')
    const upcoming=rows.filter(x=>x.status==='planned'&&ends(x)>now).sort((a,b)=>begins(a)-begins(b))
    const pending=rows.filter(x=>x.status==='done'&&x.question&&x.checkDay&&!x.reviewed).sort((a,b)=>a.checkDay.localeCompare(b.checkDay))
    const overdue=rows.filter(x=>x.status==='planned'&&ends(x)<=now)
    const history=rows.filter(x=>x.status!=='planned').sort((a,b)=>start(b)-start(a))
    const panel=el('details','wsBoard')
    panel.open=!!ui.sessionOpen
    panel.ontoggle=()=>{if(panel.isConnected)ui.sessionOpen=panel.open}
    const heading=el('summary','')
    heading.append(el('strong','','Занятия и работа'),el('span','',upcoming.length?'В плане · '+upcoming.length:'Расписание и отклики'))
    panel.append(heading)
    const persist=next=>{ui.sessionOpen=true;return save({...diary,sessions:next})}
    const edit=r=>editor(ctx,r,rows,meetings,persist)
    const add=(type,topic)=>edit({type,topic})
    const bar=el('div','wsBar')
    bar.append(button('＋ Урок','wsButton wsAdd',()=>add('lesson','python')),button('＋ Собеседование','wsButton wsMeet',()=>add('interview','other')))
    panel.append(bar)
    const jump=()=>{
      panel.open=true;ui.sessionOpen=true
      heading.focus({preventScroll:true})
      panel.scrollIntoView({block:'start'})
    }
    const next=upcoming[0]
    const reminder=button(next?label[next.type]+' · '+stamp(start(next))+' ↓':'Моё расписание ↓','wsJump',jump)
    const due=pending.filter(x=>x.checkDay<=today).length
    if(due||overdue.length)reminder.textContent='Проверить · '+(due+overdue.length)+' ↓'
    const main=el('div','wsGrid')
    panel.append(main)
    const daily=el('section','wsCell'),jobs=el('section','wsCell')
    main.append(daily,jobs)
    daily.append(el('h3','','Личное расписание'),el('small','','Время Хабаровска · только твои записи'))
    function line(row,done=false){
      const box=el('div','wsLine'),info=el('div','wsInfo')
      const course=row.type==='lesson'
      info.append(el('strong','',label[row.type]+' · '+topics[row.topic]))
      info.append(el('span','',stamp(start(row))+(row.status==='cancelled'?' · Отмена':' · '+row.minutes+' мин')))
      if(row.status!=='cancelled'&&row.prep)info.append(el('span','','Подготовка с '+stamp(begins(row))))
      if(!done&&ends(row)<=now)info.append(el('b','wsFlag','Время прошло · уточни итог'))
      if(!done&&collisions(row,rows,meetings).length)info.append(el('b','wsFlag','Проверь пересечение со встречей'))
      if(course){
        const {net,hour}=rate(row)
        const caption=row.status==='planned'?'Расчёт':'По моей отметке'
        info.append(el('span','wsFee',caption+' · '+money(net)+(hour==null?'':' · '+money(hour)+'/ч')))
      }else if(row.feedback)info.append(el('span','',row.feedback))
      const change=button('Изменить','wsText wsEdit',()=>edit(row))
      change.setAttribute('aria-label','Изменить · '+label[row.type]+' · '+stamp(start(row)))
      box.append(info,change)
      if(course&&row.status!=='cancelled')box.append(exercise(ctx,row.topic,true))
      return box
    }
    for(const r of pending){
      const task=el('div','wsLine wsRepeat')
      const copy=el('div','wsInfo')
      copy.append(el('small','',r.checkDay===today?'Повторить сегодня':'Повторить · '+r.checkDay.split('-').reverse().join('.')),el('strong','',r.question))
      if(r.feedback)copy.append(el('span','',r.feedback))
      task.append(copy,button('Готово','wsText',()=>persist(rows.map(x=>x.id===r.id?{...x,reviewed:true}:x))))
      daily.append(task)
    }
    for(const r of [...overdue,...upcoming])daily.append(line(r))
    if(!overdue.length&&!upcoming.length&&!pending.length)daily.append(el('p','','Нет запланированных занятий и собеседований. Добавь время и проверь, хватит ли его на подготовку.'))
    const month=history.filter(r=>r.type==='lesson'&&r.day.slice(0,7)===today.slice(0,7)&&r.day<=today)
    if(month.length){
      const total=month.reduce((t,r)=>{const a=rate(r);t.net+=a.net;t.minutes+=a.minutes;return t},{net:0,minutes:0})
      const box=el('div','wsRate')
      box.append(el('small','','Уроки за месяц · по моим отметкам'),el('strong','',money(total.net)),el('span','',total.minutes+' мин с подготовкой'+(total.minutes?' · '+money(total.net*60/total.minutes)+'/ч':'')),el('small','','После расходов и отмен. Эти отметки не меняют подтверждённый доход.'))
      daily.append(box)
    }
    if(history.length){
      const archive=el('details','wsHistory')
      archive.open=!!ui.lessonHistory
      archive.ontoggle=()=>{if(archive.isConnected)ui.lessonHistory=archive.open}
      archive.append(el('summary','','Прошедшие и отменённые · '+history.length))
      for(const row of history)archive.append(line(row,true))
      daily.append(archive)
    }
    jobs.append(el('h3','','Отклики и предложения'),el('small','','Ставки из вакансий не входят в доход'))
    const list=(board?.sent||[]).filter(r=>['HH','Хабр Карьера'].includes(r.source))
    if(!board)jobs.append(el('p','','Нет свежей сводки. Проверь отклики на площадке.'))
    else for(const [key,name] of [['school','Вакансии преподавателя'],['hire','Другие вакансии'],['once','Разовые занятия']]){
      const matches=list.filter(r=>groupOf(r)===key)
      const group=el('details','wsList')
      group.open=!!ui['employment'+key]
      group.ontoggle=()=>{if(group.isConnected)ui['employment'+key]=group.open}
      group.append(el('summary','',name+' · '+matches.length))
      if(!matches.length)group.append(el('p','','В последней сводке нет таких откликов.'))
      for(const r of matches){
        const entry=el('div','wsInfo')
        entry.append(el('strong','',r.name),el('span','',r.source+' · '+(stages[r.stage]||'Проверить статус')))
        if(key!=='hire')entry.append(exercise(ctx,subject(r.name),true))
        group.append(entry)
      }
      jobs.append(group)
    }
    const links=el('div','wsLinks')
    links.append(link('Все вакансии','vacancies'),link('Отклики','sent'))
    jobs.append(links)
    return {panel,reminder,skills:row=>skills(ctx,row),exercise:(row,lesson)=>exercise(ctx,subject([row.title||row.name,row.role].join(' ')),lesson),teach:row=>teaching([row.title||row.name,row.role].join(' '))}
  }
  return {render,collisions,rate,subject,groupOf,start,drills,evidence}
})()
