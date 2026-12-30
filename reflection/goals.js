// Owner notebook. Store only a versioned encrypted document, never a local copy of work totals.
;(() => {
  const area=$('lifeGoals'), dialog=$('lifeDialog'), encoder=new TextEncoder()
  const types=['Заработать','Накопить','Сделать']
  const sources=['Все оплаты','Только заказы','Только биржи']
  const rub=n=>n.toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽'
  const day=()=>new Date(Date.now()+36000000).toISOString().slice(0,10)
  const first=()=>day().slice(0,8)+'01'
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
  const active=()=>office&&!area.hidden&&!$('rfArchive').hidden&&!document.hidden
  const cryptoParams=iv=>({name:'AES-GCM',iv,additionalData:encoder.encode('reflection/goals/1')})
  async function pack(rows){
    const iv=crypto.getRandomValues(new Uint8Array(12))
    const body=await crypto.subtle.encrypt(cryptoParams(iv),await key,encoder.encode(JSON.stringify(rows)))
    let binary=''
    for(const v of iv)binary+=String.fromCharCode(v)
    for(const v of new Uint8Array(body))binary+=String.fromCharCode(v)
    return btoa(binary)
  }
  async function unpack(payload){
    const bytes=Uint8Array.from(atob(payload),c=>c.charCodeAt(0))
    const plain=await crypto.subtle.decrypt(cryptoParams(bytes.slice(0,12)),await key,bytes.slice(12))
    const rows=JSON.parse(new TextDecoder().decode(plain))
    if(!Array.isArray(rows)||!rows.every(g=>g&&types[g.kind]&&typeof g.name==='string'&&Array.isArray(g.steps)))throw Error()
    return rows
  }
  async function refresh(){
    if(!active()||reading||saving)return
    const id=epoch,oldRev=rev
    reading=true
    try{
      const data=await RfTV.send({life:'sync',rev})
      if(id!==epoch||rev!==oldRev||saving)return
      if(!Number.isSafeInteger(data.rev)||data.rev<rev)throw Error()
      const next=data.rev===rev?goals:await unpack(data.payload)
      if(id!==epoch||rev!==oldRev||saving)return
      const changed=!ready||!!error||rev!==data.rev||income?.at!==data.income?.at
      goals=next;rev=data.rev;income=data.income;ready=true;error=''
      if(changed)render()
    }catch{
      if(id!==epoch||saving||rev!==oldRev)return
      income=null;error='Нет связи с целями. Проверь подключение и повтори.';render()
    }finally{if(id===epoch)reading=false}
  }
  function warn(text){
    const msg=dialog.open?$('lifeWarn'):$('lifeStatus')
    if(msg)msg.textContent=text
  }
  async function commit(rows,nextId){
    if(!office||!ready||saving)return
    if(dialog.open&&editRev!==rev){
      warn('Цели изменились на другом устройстве. Открой форму заново.');return
    }
    const id=epoch
    saving=true;warn('Сохраняю…')
    dialog.setAttribute('aria-busy','true')
    for(const f of dialog.querySelectorAll('fieldset'))f.disabled=true
    try{
      const payload=await pack(rows)
      if(id!==epoch)return
      const data=await RfTV.send({life:'sync',rev,payload})
      if(id!==epoch)return
      if(data.rev!==rev+1)throw Error()
      goals=rows;rev=data.rev;income=data.income;selectedId=nextId;error=''
      dialog.close();render()
    }catch(e){
      if(id!==epoch)return
      const conflict=e.status===409
      if(conflict)editRev=-1
      warn(conflict?'Есть изменения с другого устройства. Открой цель заново.':'Сохранение не подтверждено. Проверь связь и попробуй ещё раз.')
      if(conflict)setTimeout(refresh,0)
    }finally{
      if(id===epoch){
        saving=false;dialog.removeAttribute('aria-busy')
        for(const f of dialog.querySelectorAll('fieldset'))f.disabled=false
      }
    }
  }
  function total(start,source){
    if(!income)return null
    return income.days.reduce((n,[d,i,sum])=>n+(d>=start&&d<=day()&&(!source||source===i+1)?sum:0),0)
  }
  function render(){
    area.replaceChildren()
    if(!office)return
    const goal=goals.find(g=>g.id===selectedId)||goals[0]
    if(location.hash!=='#goals'){
      const compact=button('','lifeCompact',()=>$('openLife').click())
      let brief=goal?.name||'Мои планы'
      if(goal){
        const value=goal.kind===0?total(goal.start,goal.source):goal.kind===1?goal.saved:null
        if(value!==null)brief=value>=goal.target?'Цель достигнута':'Осталось '+rub(goal.target-value)
        if(goal.kind===2)brief=goal.steps.find(t=>!t.done)?.text||'Цель достигнута'
      }
      compact.append(el('strong','','Цели и мечты'),el('span','',brief),el('i','','↗'))
      area.append(compact);return
    }
    const head=el('div','lifeHead')
    head.append(button('← Работа','lifeBack',()=>$('goWork').click()),el('h2','','Цели и мечты'))
    if(ready&&goals.length)head.append(button('＋ Цель','lifeNew',()=>editor()))
    area.append(head)
    const msg=el('div','lifeStatus',error||(!ready?'Загружаю цели…':''))
    msg.id='lifeStatus';msg.setAttribute('role','status')
    if(error)msg.append(button('Повторить','lifeBack',refresh))
    area.append(msg)
    if(!ready)return
    if(goals.length>1){
      const nav=el('div','lifeTabs')
      for(const g of goals){
        const b=button(g.name,'',()=>{selectedId=g.id;render()})
        b.setAttribute('aria-pressed',String(g===goal));nav.append(b)
      }
      area.append(nav)
      const b=nav.querySelector('[aria-pressed=true]')
      nav.scrollLeft=Math.max(0,b.offsetLeft-nav.offsetLeft-8)
    }
    const wrap=el('div','lifeWrap'),hero=el('div','lifeHero'),side=el('div','lifeSteps')
    if(!goal){
      hero.append(el('small','','Заработано за месяц'),el('strong','lifeValue',income?rub(total(first(),0)):'Нет данных'),
        el('p','lifeMeta',income?'С '+dateLabel(first())+' · после расходов':'Поступления временно недоступны'))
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
      const left=amount===null?null:Math.max(0,target-amount)
      const ratio=left===null?0:Math.min(1,Math.max(0,amount/target))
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
      if(left===0)lines.push('Цель достигнута')
      else if(left!==null)lines.push(g.kind===2?'Осталось шагов — '+left:'Осталось '+fmt(left))
      if(g.due){
        const days=1+(Date.parse(g.due)-Date.parse(day()))/86400000
        lines.push((days<=0&&left?'Срок прошёл · ':'до ')+dateLabel(g.due))
        if(left&&days>0&&g.kind!==2)lines.push('по '+rub(Math.ceil(left/days))+' в день')
      }
      if(lines.length)hero.append(el('p','lifePace',lines.join(' · ')))
      const routes=el('div','lifeRoutes')
      if(g.kind===1)routes.append(button('＋ Отложить','lifeNew',()=>deposit(g)))
      if(g.kind!==2)routes.append(link('К доходам','income'),link('Вакансии','vacancies'))
      if(g.kind===0)hero.append(el('p','lifeMeta',income?sources[g.source]+' с '+dateLabel(g.start)+' · после расходов':'Поступления временно недоступны'))
      if(g.kind===1)hero.append(el('p','lifeMeta','Отложено вручную'+(income?' · за месяц заработано '+rub(total(first(),0)):'')))
      if(routes.childElementCount)hero.append(routes)
      side.append(el('h3','','Мои шаги'))
      for(const [i,task] of g.steps.entries()){
        const b=button('','lifeStep',()=>{
          if(saving)return
          const steps=g.steps.map((t,n)=>n===i?{...t,done:!t.done}:t)
          commit(goals.map(r=>r===g?{...g,steps}:r),g.id)
        })
        b.setAttribute('aria-pressed',String(task.done))
        b.append(el('i','',task.done?'✓':''),el('span','',task.text))
        side.append(b)
      }
      if(!g.steps.length)side.append(el('p','lifeMeta','Запиши первое действие, которое приблизит тебя к цели.'))
      side.append(button('＋ Добавить шаг','lifeBack',()=>editor(g,g.kind,true)))
    }
    wrap.append(hero,side);area.append(wrap)
    const sync=el('p','lifeSync',income?'Работа · '+new Date(income.at*1000).toLocaleTimeString('ru-RU',{hour:'2-digit',minute:'2-digit',timeZone:'Asia/Vladivostok'})+' ХБР · обновление каждые 2 мин':'Сверка оплат недоступна')
    area.append(sync)
  }


  function form(title){
    editRev=rev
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
    const steps=field('steps','Шаги · по одному в строке','textarea',g?.steps.map(t=>t.text).join('\n')||'')
    steps.maxLength=2500;steps.rows=3
    function update(){
      const k=names.selectedIndex
      name.placeholder=['Первые заказы на сайты','Поездка','Выпустить свой проект'][k]
      steps.placeholder=['Обновить портфолио\nОткликнуться на 3 вакансии','Выбрать даты\nСравнить билеты','Собрать прототип\nПоказать друзьям'][k]
      steps.required=k===2
      for(const [x,visible] of [[target,k!==2],[saved,k===1],[source,k===0],[start,k===0]]){
        x.disabled=x.parentNode.hidden=!visible;x.required=visible
      }
      if(k!==2)money.append(target.parentNode,k===1?saved.parentNode:source.parentNode)
      money.append(start.parentNode,due.parentNode)
      due.min=k===0&&start.value?start.value:'2000-01-01'
      tip.textContent=['Из оплат вычитаются расходы. Даты по Хабаровску. Если заказ учтён дважды, выбери один источник.','Вноси только то, что сам отложил. Деньги не списываются.','Прогресс считается по выполненным шагам.'][k]
    }
    names.onchange=start.onchange=update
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
        steps:labels.map(text=>({text,done:g?.steps.find(t=>t.text===text)?.done||false}))}
      if(k!==2)item.target=+target.value
      if(k===0){item.start=start.value;item.source=source.selectedIndex}
      if(k===1)item.saved=+saved.value
      commit(g?goals.map(t=>t===g?item:t):[item,...goals],item.id)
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
    epoch++;rev=0;income=null;key=null;ready=reading=saving=false
    office=error=selectedId='';goals=[]
    area.replaceChildren();dialog.close();dialog.replaceChildren();dialog.removeAttribute('aria-busy')
  }
  function enter(){
    if(!active())return
    render();refresh()
  }
  addEventListener('rf-office',e=>{
    const url=e.detail?.office
    if(url&&office===url)return
    reset()
    const secret=localStorage.getItem('rfOwner2')||''
    if(!url||!/^[a-f0-9]{64}$/i.test(secret))return
    office=url
    key=crypto.subtle.importKey('raw',Uint8Array.from(secret.match(/../g),v=>parseInt(v,16)),'AES-GCM',false,['encrypt','decrypt'])
    enter()
  })
  addEventListener('pagehide',reset)
  addEventListener('storage',e=>{if(!e.key||e.key==='rfOwner2')reset()})
  for(const name of ['rfhub','popstate','rfpage'])addEventListener(name,enter)
  addEventListener('online',refresh)
  document.addEventListener('visibilitychange',refresh)
  setInterval(refresh,30000)
})()
