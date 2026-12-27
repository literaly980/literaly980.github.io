const el=id=>document.getElementById(id)
const entries=[]
const iso=d=>d.split('.').reverse().join('-')
const field=id=>el(id).value.trim()
const msg=text=>el('msg').textContent=text
const kind=()=>field('kind')
const number=id=>Number(field(id))
function mode(){
 el('move').hidden=kind()!=='Перенос'
 for(const id of ['subject','room','teacher'])el(id+'Label').hidden=el(id).disabled=kind()==='Отмена'
}
el('kind').onchange=mode
function render(){
 el('date').disabled=entries.length>0
 el('output').hidden=!entries.length
 el('items').replaceChildren()
 const date=field('date').split('-').reverse().join('.')
 el('title').value='Замены занятий на '+date
 el('brief').value='Изменения в расписании на '+date+' для групп: '+[...new Set(entries.map(r=>r.group))].join(', ')+'.'
 el('body').value=entries.map((r,i)=>{
  const div=document.createElement('div'),b=document.createElement('button')
  b.textContent='Убрать';b.onclick=()=>{entries.splice(i,1);render();msg('')}
  div.append(r.text,b);el('items').append(div)
  return '<p>'+r.text.replaceAll('&','&amp;')+'</p>'
 }).join('\n')
}
el('edit').onsubmit=e=>{
 e.preventDefault()
 const group=field('group'),slot=number('slot'),to=kind()==='Перенос'?number('to'):slot
 if(kind()==='Перенос'&&slot===to)return msg('Выберите другой номер пары для переноса.')
 if(entries.some(r=>r.group===group&&[slot,to].some(n=>r.slots.includes(n))))return msg('Эта пара уже есть в листе. Уберите прежнюю строку перед заменой.')
 const details=kind()==='Отмена'?[]:['subject','room','teacher'].map(field)
 if(details.some(s=>!s||/[<>|]/.test(s)))return msg('Заполните поля без символов < > |.')
 const text=[group,slot+' пара',kind()+(slot!==to?' на '+to+' пару':''),...details].join(' | ')
 entries.push({group,slots:[slot,to],text})
 render();msg('Добавлено. Проверьте лист ниже.')
 for(const id of ['subject','room','teacher'])el(id).value=''
}
for(const btn of document.querySelectorAll('[data-field]'))btn.onclick=async()=>{
 const input=el(btn.dataset.field)
 try{await navigator.clipboard.writeText(input.value);const label=btn.textContent;btn.textContent='Скопировано';setTimeout(()=>btn.textContent=label,1400)}
 catch{input.focus();input.select()}
}
fetch('data.json').then(r=>r.json()).then(db=>{
 const date=el('date')
 date.min=iso(db.term[0]);date.max=iso(db.term[1])
 const now=new Date(Date.now()+36000000).toISOString().slice(0,10)
 if(now>=date.min&&now<=date.max)date.value=now
 for(const g of Object.keys(db.groups))el('group').add(new Option(g,g))
 for(const [i,t] of db.bells.entries())for(const id of ['slot','to'])el(id).add(new Option((i+1)+' · '+t.join('–'),i+1))
 el('add').disabled=false
 msg('Один лист на одну дату. Переносите только на свободную пару.')
}).catch(()=>msg('Не удалось загрузить список групп. Обновите страницу.'))
