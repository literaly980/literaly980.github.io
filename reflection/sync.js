const endpoint='https://khpet27.ru/drop/diary',ownerKey='rfOwner2',revKey='rfRevision2',dirtyKey='rfPending2'
let isSynced=false,syncBusy=false,auth='',cipher,ver=0,localChanged=false
const notice=$('cloud')
function bytes64(b){return Uint8Array.from(atob(b),x=>x.charCodeAt(0))}
async function connect(){
 let secret=location.hash.match(/^#join=([a-f0-9]{64})$/)?.[1]
 if(secret){history.replaceState(null,'',location.pathname);localStorage.setItem(ownerKey,secret)}
 secret=localStorage.getItem(ownerKey)
 if(!secret)return
 const bytes=Uint8Array.from(secret.match(/../g),v=>parseInt(v,16))
 cipher=await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['encrypt','decrypt'])
 auth='Bearer '+Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('')
 $('disconnect').hidden=false
 await sync()
}
async function request(data){
 const res=await fetch(endpoint,{method:'POST',headers:{Authorization:auth,'Content-Type':'application/json'},body:JSON.stringify(data),signal:AbortSignal.timeout(15000)})
 if(!res.ok)throw Error()
 return res.json()
}
async function sync(){
 if(!cipher||!auth||syncBusy||locked||dialog.open||$('restoreCheck')?.open||document.hidden)return
 syncBusy=true
 try{
 const remote=await request({})
 if(dialog.open||$('restoreCheck')?.open)return
 const prev=Number(localStorage.getItem(revKey)||0),pending=localStorage.getItem(dirtyKey)
 if(remote.rev&&remote.rev!==prev){
  const baseline=JSON.stringify(list),buf=bytes64(remote.payload)
  const rows=JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:buf.slice(0,12)},cipher,buf.slice(12))))
  if(!valid(rows))throw Error();if(dialog.open||$('restoreCheck')?.open||baseline!==JSON.stringify(list))return
  if((pending||!prev)&&localStorage.getItem(key)&&JSON.stringify(rows)!==JSON.stringify(list)){
   notice.textContent='Есть две версии. Выбери, как сохранить записи.'
   $('merge').hidden=false
   $('merge').onclick=()=>{
    localStorage.setItem('rfPrevious',JSON.stringify(list))
    const same=(a,b)=>a.kind===b.kind&&a.name.trim().toLowerCase()===b.name.trim().toLowerCase()
    for(const remoteRow of rows){
     const x=list.find(item=>same(item,remoteRow))
     if(!x){list.push(remoteRow);continue}
     if(x.review&&remoteRow.review&&x.review!==remoteRow.review||x.score&&remoteRow.score&&x.score!==remoteRow.score){list.push(remoteRow);continue}
     Object.assign(x,{...remoteRow,...x,poster:x.poster||remoteRow.poster,score:x.score||remoteRow.score,review:x.review||remoteRow.review,played:!!x.played})
    }
    localStorage.setItem(key,JSON.stringify(list));localStorage.setItem(revKey,remote.rev);localStorage.setItem(dirtyKey,1);$('merge').hidden=true;draw();sync()
   };return
  }
  if(localStorage.getItem(key))localStorage.setItem("rfPrevious",baseline)
  localStorage.setItem(key,JSON.stringify(rows));localStorage.setItem(revKey,remote.rev);localStorage.removeItem(dirtyKey);list=rows;draw()
 }else if(!remote.rev||pending){
  const plain=JSON.stringify(list);localStorage.setItem(key,plain);const iv=crypto.getRandomValues(new Uint8Array(12))
  const encrypted=new Uint8Array(await crypto.subtle.encrypt({name:'AES-GCM',iv},cipher,new TextEncoder().encode(plain)))
  const payload=btoa(Array.from(new Uint8Array([...iv,...encrypted]),x=>String.fromCharCode(x)).join(''))
  const r=await request({rev:remote.rev,payload})
  localStorage.setItem(revKey,r.rev)
  if(plain===localStorage.getItem(key))localStorage.removeItem(dirtyKey)
 }
 const wasReady=isSynced
 isSynced=!localStorage.getItem(dirtyKey)
 if(!wasReady&&isSynced)window.dispatchEvent(new Event('rf-ready'))
 notice.textContent=localStorage.getItem(dirtyKey)?'Ожидает отправки':'Синхронизировано · '+new Date().toLocaleTimeString('ru')
 if(location.hash.startsWith('#rate=')&&!localStorage.getItem(dirtyKey))await openCinemaReview()
 }catch{notice.textContent='Локальная копия · повтор через 15 секунд'}finally{syncBusy=false}
}
$('disconnect').onclick=()=>{if(confirm('Убрать доступ и локальную копию с этого устройства? Сначала сохрани JSON, если есть неотправленные изменения.')){for(const k of [ownerKey,key,revKey,dirtyKey,'rfTaste12','rfTrackScores1','rfPrevious','rfTvDraft.sop','rfTvDraft.dead'])localStorage.removeItem(k);location.reload()}}
setInterval(sync,15000);document.addEventListener('visibilitychange',sync);window.addEventListener('online',sync)
connect().catch(()=>notice.textContent='Не удалось подключить устройство')
let seq=0,selected='',timer
function img(src,fallback=''){
 const im=new Image();im.referrerPolicy='no-referrer';im.alt='';im.loading='lazy'
 im.onerror=()=>{if(fallback&&/^https:\/\//.test(fallback)){im.src=fallback;fallback=''}else im.remove()}
 if(/^https:\/\//.test(src))im.src=src
 return im
}
function searchPoster(){
 const id=++seq,q=$('name').value.trim(),kind=$('kind').selectedIndex
 selected='';clearTimeout(timer);$('choices').replaceChildren()
 if(q.length<2)return
 $('choices').textContent='Ищу обложку…'
 timer=setTimeout(async()=>{
 try{
 const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({query:q,kind}),referrerPolicy:'no-referrer',signal:AbortSignal.timeout(10000)})
 if(id!==seq)return
 const rows=await r.json()
 if(!rows.length)throw Error()
 rows.sort((a,b)=>Number(b[0].split(' · ')[0].toLowerCase()===q.toLowerCase())-Number(a[0].split(' · ')[0].toLowerCase()===q.toLowerCase()))
 selected=rows[0].slice(1);$('choices').replaceChildren()
 for(const [label,url,alt] of [...rows,['Без фото','','']]){
 const b=document.createElement('button');b.type='button';b.textContent=label;b.title=label
 if(url)b.prepend(img(url,alt))
 b.onclick=()=>{selected=url?[url,alt]:['',''];for(const el of $('choices').children)el.classList.toggle('picked',el===b)}
 $('choices').append(b)
 }
 $('choices').firstChild.classList.add('picked')
 }catch{if(id===seq)$('choices').textContent='Без обложки · можно сохранить'}
 },450)
}
$('name').oninput=searchPoster
$('kind').addEventListener('change',searchPoster)
async function fillPoster(r){
 if(r.poster||!list.includes(r))return
 try{
 const response=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({kind:r.kind,query:r.name}),referrerPolicy:'no-referrer'})
 const rows=await response.json()
 const found=rows.find(x=>x[0].split(' · ')[0].toLowerCase()===r.name.toLowerCase())||rows[0]
 if(!found||!list.includes(r))return
 r.poster=found.slice(1);localStorage.setItem(key,JSON.stringify(list));draw()
 if(cipher){localStorage.setItem(dirtyKey,1);sync()}
 }catch{}
}

draw()

// Offer a review only after a successful owner sync. Opening the form never saves it.
async function openCinemaReview(){
 const id=location.hash.match(/^#rate=(sop|dead)$/)?.[1]
 if(!id||dialog.open||locked||!$('merge').hidden)return
 const data=await request({watch:'load'})
 const row=data.items.find(x=>x.id===id)
 if(!row||dialog.open||locked||!localStorage.getItem(ownerKey)||location.hash!=='#rate='+id)return
 const names=id==='sop'?['клан сопрано','сопрано','the sopranos']:['ходячие мертвецы','the walking dead']
 const existing=list.findIndex(v=>v.kind===1&&(names.includes(v.name.toLowerCase().trim())||v.poster?.[0]?.includes('/'+row.art+'/')))
 history.replaceState(null,'',location.pathname+location.search)
 openEntry(existing)
 if(existing<0){
   $('name').value=row.title
   $('kind').selectedIndex=1
   const season=row.counts.length,episode=row.counts[season-1]
   const end=row.bookmarks[season+'.'+episode]
   stages(end?.duration&&end.seconds>=end.duration-1?2:1)
 }
 if(!selected)selected=['https://images.metahub.space/poster/small/'+row.art+'/img','']
 if(selected[0]){
   const cover=img(...selected)
   cover.alt=row.title;cover.width=61;cover.height=88
   $('choices').append(cover)
 }
 $('caption').textContent=existing<0?'Оценить сериал':'Моя рецензия'
 $('feelEntry').querySelector('button').focus()
}
