// Compare in memory only. Existing owner sync remains the only writer.
globalThis.RfNotebook=(()=>{
  function equal(a,b){
    if(a===b)return true
    if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false
    const keys=Object.keys(a)
    return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&equal(a[k],b[k]))
  }
  const names={
    name:'Название',target:'Цель',saved:'Отложено',start:'Начало',due:'Срок',source:'Учитывать',
    week:'Рабочие дни',steps:'Этапы',minutes:'Время',price:'План',accept:'Как проверить',after:'Включить с',
    done:'Выполнено',spent:'Потрачено',finished:'Завершено'
  }
  function display(k,v){
    if(v===undefined||v===null||v==='')return 'Не указано'
    if(k==='source')return ['Все оплаты','Только заказы','Только биржи'][v]
    if(k==='week')return v.map(d=>['Пн','Вт','Ср','Чт','Пт','Сб','Вс'][d]).join(', ')||'Нет рабочих дней'
    if(k==='steps')return v.map(t=>[t.done?'✓':'•',t.text,t.minutes&&display('minutes',t.minutes),t.after&&display('after',t.after),t.price&&display('price',t.price),t.accept].filter(Boolean).join(' ')).join('\n')||'Без этапов'
    if(k==='done')return v?'Да':'Нет'
    if(['start','due','after','finished'].includes(k))return v.split('-').reverse().join('.')
    if(k==='minutes'||k==='spent')return v+' мин'
    if(['target','saved','price'].includes(k))return v.toLocaleString('ru-RU')+' ₽'
    return String(v)
  }
  function compare(base,local,remote){
    if(!remote||remote.id!==base.id||base.kind!==remote.kind||local.id!==base.id)return null
    const fields=[]
    function field(k,b,l,r,index=-1){
      const defaults={price:0,after:'',accept:'',spent:0,finished:'',due:'',minutes:20}
      const changed=!equal(b??defaults[k],l??defaults[k]),other=!equal(b??defaults[k],r??defaults[k])
      if(!changed&&!other)return
      const conflict=changed&&other&&!equal(l,r)
      fields.push({k,index,l,r,changed,other,conflict,label:(index<0?'':remote.steps[index].text+' · ')+names[k]})
    }
    for(const k of ['name','target','saved','source','start','due','week'])field(k,base[k],local[k],remote[k])
    const aligned=[remote,local].every(g=>g.steps.length===base.steps.length&&g.steps.every((s,i)=>s.text===base.steps[i].text))
    // No stable step IDs in older notebooks. On a structural edit, keep each list intact.
    if(!aligned)field('steps',base.steps,local.steps,remote.steps)
    else base.steps.forEach((s,i)=>{
      for(const k of ['minutes','price','accept','after','done','spent','finished'])field(k,s[k],local.steps[i][k],remote.steps[i][k],i)
    })
    function resolve(choices={}){
      const row={...remote,steps:remote.steps.map(s=>({...s}))}
      for(const [i,t] of fields.entries()){
        if(t.conflict&&!['local','remote'].includes(choices[i]))return {error:'Выбери вариант для каждого спорного поля.'}
        if(!t.changed||t.conflict&&choices[i]==='remote')continue
        const part=t.index<0?row:row.steps[t.index]
        if(t.l===undefined)delete part[t.k]
        else part[t.k]=t.l
      }
      if(row.kind===0&&row.due&&row.due<row.start)return {error:'Срок раньше даты начала. Вернись к правке и уточни даты.'}
      if(row.kind===2&&!row.target&&row.saved)return {error:'Сумма отложена без бюджета. Вернись к правке и укажи бюджет.'}
      return {row}
    }
    return {fields,resolve}
  }
  function showChanges(dialog,base,local,remote,apply){
    const doc=dialog.ownerDocument
    function el(tag,cls='',text=''){
      const x=doc.createElement(tag)
      x.className=cls;x.textContent=text;return x
    }
    const panel=el('fieldset','nbPanel nbReview'),form=dialog.querySelector('form')
    dialog.querySelector('.nbReview')?.remove()
    form.hidden=true
    const data=compare(base,local,remote)
    const title=el('h2','',data?'Сверь изменения':'Цель удалена')
    title.id='nbTitle';title.tabIndex=-1
    panel.append(title)
    dialog.append(panel)
    dialog.setAttribute('aria-labelledby',title.id)
    const button=(cls,text,onclick)=>{
      const x=el('button',cls,text)
      x.type='button';x.onclick=onclick;return x
    }
    if(!data){
      panel.append(el('p','nbDeleted','На другом устройстве этой цели больше нет. Твои изменения не записаны.'),button('nbDismiss','Закрыть',()=>dialog.close()))
    }else{
      const picks={},confirm=button('nbApply','Сохранить итог',()=>{
        const result=data.resolve(picks)
        if(result.row)apply(result.row)
      })
      const note=el('p','lifeStatus')
      note.id='lifeWarn';note.setAttribute('role','status')
      form.querySelector('.lifeStatus').id='nbFormWarn'
      const update=()=>{
        const {error}=data.resolve(picks)
        confirm.disabled=!!error
        note.textContent=error||''
      }
      panel.append(el('p','nbIntro',data.fields.length?'На другом устройстве тоже были правки. Проверь, что сохранится.':'Изменилась другая запись. Правки на другом устройстве сохранятся.'))
      data.fields.forEach((t,i)=>{
        const row=el('div','nbValues')
        row.append(el('strong','',t.label))
        if(t.conflict){
          row.setAttribute('role','radiogroup');row.setAttribute('aria-label',t.label)
          for(const [key,caption,value] of [['local','Здесь',t.l],['remote','На другом устройстве',t.r]]){
            const option=el('label','nbPick'),radio=el('input')
            radio.type='radio';radio.name='choice'+i;radio.value=key
            radio.onchange=()=>{picks[i]=key;update()}
            const copy=el('span')
            copy.append(el('small','',caption),el('span','',display(t.k,value)))
            option.append(radio,copy);row.append(option)
          }
        }else{
          row.append(el('small','',t.changed&&t.other?'Совпадает':t.changed?'Здесь':'На другом устройстве'),el('span','',display(t.k,t.changed?t.l:t.r)))
        }
        panel.append(row)
      })
      const back=button('nbBack','К правке',()=>{
        panel.remove();form.hidden=false
        const msg=form.querySelector('#nbFormWarn')
        msg.id='lifeWarn';msg.textContent=''
        dialog.setAttribute('aria-labelledby','lifeTitle')
        form.querySelector('input:not(:disabled),textarea:not(:disabled)')?.focus()
      })
      const actions=el('div','nbActions')
      actions.append(back,confirm)
      panel.append(note,actions);update()
    }
    dialog.scrollTop=0;title.focus({preventScroll:true})
  }
  // Match titles only inside their own medium. Ambiguous copies stay out of automatic additions.
  function inventory(current,rows){
    const identity=r=>r.kind+'|'+r.name.trim().replace(/\s+/g,' ').toLocaleLowerCase('ru').normalize('NFC')
    function groups(items){
      const map=new Map()
      for(const row of items){
        const k=identity(row)
        if(!map.has(k))map.set(k,[])
        map.get(k).push(row)
      }
      return map
    }
    const old=groups(current),incoming=groups(rows),added=[],conflicts=[]
    let unchanged=0,omitted=0
    for(const [k,part] of old)if(!incoming.has(k))omitted+=part.length
    for(const [k,part] of incoming){
      const before=old.get(k)||[]
      if(equal(part,before))unchanged+=part.length
      else if(!before.length&&part.length===1)added.push(part[0])
      else{
        const duplicate=part.length>1||before.length>1
        let diff='несколько версий'
        if(!duplicate){
          const keys={score:'оценка',review:'заметка',date:'дата',stage:'статус',played:'прохождение',name:'название',poster:'обложка',minutes:'время'}
          diff=Object.keys(keys).filter(k=>!equal(part[0][k],before[0][k])).map(k=>keys[k]).join(', ')||'другие поля'
        }
        conflicts.push({name:part[0].name,kind:part[0].kind,diff})
      }
    }
    return {added,conflicts,omitted,unchanged,rated:rows.filter(r=>r.score>0).length}
  }
  function readable(rows){
    return Array.isArray(rows)&&rows.every(r=>{
      if(!r||r.date&&(!Number.isFinite(Date.parse(r.date))||new Date(r.date).toISOString().slice(0,10)!==r.date))return false
      if(r.played!=null&&typeof r.played!=='boolean'||r.pickTags!=null&&(!Array.isArray(r.pickTags)||r.pickTags.some(t=>typeof t!=='string')))return false
      if(r.poster)for(const url of r.poster)if(url){try{if(new URL(url).protocol!=='https:')return false}catch{return false}}
      if(r.steam&&!/^[0-9]{1,10}$/.test(String(r.steam)))return false
      return ['minutes','planMinutes'].every(k=>r[k]==null||Number.isFinite(r[k])&&r[k]>=0)
    })
  }
  function preview(current,rows,commit,reason=''){
    const el=(tag,cls='',text='')=>{
      const e=document.createElement(tag);e.className=cls;e.textContent=text;return e
    }
    const box=el('dialog'),panel=el('div','nbPanel')
    box.id='restoreCheck'
    box.setAttribute('aria-labelledby','nbCopyTitle')
    const close=()=>{box.close();box.remove()}
    const btn=(cls,text,fn)=>{
      const e=el('button',cls,text);e.type='button';e.onclick=fn;return e
    }
    const title=el('h2','',reason?'Проверь файл':'Сверка дневника')
    title.id='nbCopyTitle'
    const actions=el('div','nbActions'),cancel=btn('nbDismiss','Отмена',close)
    actions.append(cancel)
    const status=el('p','lifeStatus',reason)
    status.setAttribute('role','status')
    panel.append(title)
    if(!reason){
      const {added,conflicts,omitted,unchanged,rated}=inventory(current,rows)
      panel.append(el('p','nbIntro','Записей в копии · '+rows.length+'   /   С оценкой · '+rated+'   /   Сейчас в дневнике · '+current.length))
      const stats=el('div','nbCounts')
      for(const [n,t] of [[added.length,'Новые'],[unchanged,'Совпадают'],[conflicts.length,'Конфликты']]){
        const item=el('span','',t)
        item.prepend(el('b','',n));stats.append(item)
      }
      panel.append(stats)
      if(conflicts.length){
        const details=el('details'),items=el('ul')
        details.append(el('summary','','Что отличается'),items)
        for(const c of conflicts.slice(0,12)){
          items.append(el('li','',['Фильм','Сериал','Игра'][c.kind]+' · '+c.name+' — '+c.diff))
        }
        if(conflicts.length>12)items.append(el('li','','Ещё '+(conflicts.length-12)))
        panel.append(details)
      }
      if(omitted)panel.append(el('p','nbNotice','Только в текущем дневнике · '+omitted))
      const note=el('p','nbNotice','При добавлении новых записей все текущие версии сохранятся. Цели и музыка не изменятся.')
      panel.append(note)
      let busy=false
      function write(next){
        if(busy)return
        busy=true
        const error=commit(next)
        if(!error){close();return}
        status.textContent=error
        panel.querySelectorAll('button:not(.nbDismiss)').forEach(b=>b.disabled=true)
      }
      if(added.length)actions.append(btn('nbApply','Добавить новые · '+added.length,()=>write([...added,...current])))
      if(!rows.length)status.textContent='Копия пустая. Восстановление отключено.'
      else if(unchanged===rows.length&&unchanged===current.length)status.textContent='Все записи уже в дневнике.'
      else if(current.length||conflicts.length){
        const replace=btn('nbReplace','Заменить весь дневник',()=>{
          if(replace.getAttribute('aria-pressed')==='true'){write(rows);return}
          replace.setAttribute('aria-pressed','true')
          replace.textContent='Подтвердить замену'
          note.textContent='Останутся только записи из файла. Текущие версии с отличиями будут заменены. Изменения синхронизируются с другими устройствами.'
          actions.querySelector('.nbApply')?.remove()
        })
        panel.append(status,actions,replace)
      }
    }else cancel.textContent='Закрыть'
    if(!actions.parentNode)panel.append(status,actions)
    box.append(panel);document.body.append(box)
    box.oncancel=close
    box.showModal()
  }
  return {compare,showChanges,inventory,readable,preview,restoring:()=>!!document.getElementById('restoreCheck')?.open}
})()
