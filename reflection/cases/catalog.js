(() => {
 'use strict'
 const $=s=>document.querySelector(s)
 const labels={sku:'Артикул',title:'Товар',price:'Цена, ₽',available:'Наличие',link:'Ссылка'}
 const base='https://literaly980.github.io/reflection/cases/catalog.html'
 const groups=[...document.querySelectorAll('#samples section')]
 const cards=groups.flatMap(page=>[...page.querySelectorAll('article')])
 const seen=new Map()
 const source=()=>{if(location.hash&&/^#[a-z]\d{3}$/.test(location.hash)&&$(location.hash)){
  $('#origin details').open=true;$(location.hash).scrollIntoView({block:'center'})
 }}
 window.addEventListener('hashchange',source)
 source()
 // Only the two sample pages in this document are parsed. Never request remote URLs.
 for(const article of cards){
  const sku=article.querySelector('code').textContent.trim(), raw=article.querySelector('data').value
  if(!sku||seen.has(sku))continue
  const price=raw!==''&&Number.isFinite(+raw)?+raw:null
  seen.set(sku,{sku,title:article.querySelector('b').textContent.trim(),price,available:article.querySelector('small').textContent.trim(),link:base+'#'+article.id})
 }
 const samples=[...seen.values()]
 const controls=Object.keys(labels).map(k=>{
  const label=document.createElement('label'),input=document.createElement('input')
  input.type='checkbox';input.value=k;input.checked=k!=='link'
  label.append(input,k==='price'?'Цена':labels[k]);$('#fields').append(label)
  return input
 })
 const flags=new Set()
 const tag=new URLSearchParams(location.search).get('from')
 const src=tag==='projects'?'projects':tag==='job'?'job':'direct'
 function log(stage){
  if(location.origin!=='https://literaly980.github.io'||navigator.doNotTrack==='1'||navigator.globalPrivacyControl||document.hidden||flags.has(stage)||new URLSearchParams(location.search).has('preview'))return
  flags.add(stage)
  fetch('https://khpet27.ru/job86/event',{method:'POST',credentials:'omit',cache:'no-store',keepalive:true,referrerPolicy:'no-referrer',body:'catalog53:'+src+':'+stage}).then(res=>{if(!res.ok)flags.delete(stage)}).catch(()=>flags.delete(stage))
 }
 const ready=()=>{if(!document.hidden)setTimeout(()=>log('open'),1200)}
 document.addEventListener('visibilitychange',ready);ready()
 function action(name){log('open');log(name)}
 const fmt=new Intl.NumberFormat('ru-RU')
 let fields,rows
 function render(){
  fields=controls.filter(el=>el.checked).map(el=>el.value)
  controls.forEach(el=>{el.disabled=fields.length===1&&el.checked})
  rows=samples.filter(r=>!$('#stock').checked||r.available==='В наличии')
  const table=document.createElement('table')
  table.setAttribute('aria-label','Прайс после обработки')
  const head=table.createTHead().insertRow()
  for (const k of fields){
   const th=document.createElement('th');th.textContent=labels[k];th.scope='col';th.dataset.k=k;head.append(th)
  }
  const body=table.createTBody()
  for(const item of rows){
   const row=body.insertRow()
   for (const k of fields){
    const val=item[k],cell=row.insertCell();cell.dataset.k=k
    if(k==='link'){
     const a=document.createElement('a');a.textContent='Карточка ↗';a.href='#'+val.split('#')[1]
     a.onclick=()=>{$('#origin details').open=true}
     cell.append(a)
    }else if(val===null){cell.textContent='По запросу';cell.className='empty'}
    else cell.textContent=k==='price'?fmt.format(val):val
   }
  }
  $('#preview').replaceChildren(table)
  $('#rows').textContent='Строк в файле · '+rows.length
  $('#note').textContent='Дубль D-176 удалён.'+(fields.includes('price')?' У F-062 цена по запросу, поэтому в файле ячейка останется пустой.':'')+(fields.length===1?' Выберите ещё одно поле, чтобы снять последнее.':'')
  $('#xlsx').disabled=$('#csv').disabled=!fields.length||!rows.length
  $('#status').textContent='';$('#copied').textContent='';$('textarea').hidden=true
 }
 function change(){render();action('edit')}
 $('#fields').onchange=change;$('#stock').onchange=change
 $('#reset').onclick=()=>{controls.forEach(c=>c.checked=c.value!=='link');$('#stock').checked=false;render()}
 render()
 function download(type){
  try{
   const matrix=[fields.map(k=>labels[k]),...rows.map(r=>fields.map(k=>r[k]))]
   const csv=()=>new Blob(['\ufeff'+matrix.map(row=>row.map(v=>typeof v==='number'?v:'"'+String(v??'').replaceAll('"','""')+'"').join(';')).join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'})
   const file=type==='xlsx'?window.makeCatalogBook(matrix,fields):csv()
   const url=URL.createObjectURL(file),a=document.createElement('a')
   a.href=url;a.download='Reflection-catalog.'+type
   document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),45000)
   $('#status').textContent=type.toUpperCase()+' · '+rows.length+' строк'
   action('file')
  }catch{ $('#status').textContent='Не удалось сформировать файл. Попробуйте другой формат.'}
 }
 $('#xlsx').onclick=()=>download('xlsx')
 $('#csv').onclick=()=>download('csv')
 $('#copy').onclick=async()=>{
  const text='Здравствуйте! Нужен парсер каталога. Раздел сайта — [ссылка]. Пример товара — [ссылка]. Поля для Excel — '+fields.map(k=>labels[k]).join(', ')+'. '+($('#stock').checked?'Только товары в наличии. ':'')+'Нужны все страницы раздела без дублей. Подскажите, укладывается ли задача в один заказ?'
  const field=$('textarea');field.value=text
  try{await navigator.clipboard.writeText(text);$('#copied').textContent='Задание скопировано. Подставьте ссылки перед отправкой.'}
  catch{field.hidden=false;field.focus();field.select();$('#copied').textContent='Скопируйте выделенный текст и подставьте ссылки.'}
 }
 document.querySelectorAll('a.order').forEach(el=>el.addEventListener('click',()=>action('kwork')))
})()
