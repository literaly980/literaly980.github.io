(()=>{
 const endpoint='https://khpet27.ru/portfolio86/request'
 const pub='MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAvYxh+Tpz1UR8A09iAFk+jl4MNaR7BTNsUJzY6Su+l9OoA8QhtoiQpefAbRhpH7MvsN4ujYHw6z5yzWSVW5haX95qteLWumIalxbBtpn0mB2ZgT5LO4qsmgUaTHHaCAqxIctFzx5MoqyOU2G6k+0ozELdPDdLPSbfxrfPslkFJtvg+r5FFaPhsuoGKJ5RoMSAcD4QxsGoQmR8GPrG46JBWmoNHMFJourAngi7OyTrGpvA8xUOG1N3cxnyTMll4LD3KGLvIKO+NqR1O5RaweBaiPn/4H3kxfavVn0BNx3OIcqqxWmSljBr6c9lMnpMIPMIXPAwXMGvJoOcxwf8tajOxMqNV5DV0pJiEh5vjjYZgZ6UBuk1wKzkc0Sm7VakbOcJcKDQM8b5Btqef4p3f6cQYyUrARHuLg3JZC8SqZNT7WeEnupVYm2DYnm4wcb0/cKeeM0Dae7npuI93fE7i2jJMVuOXqg+YJihXK21ETGII6flnltr3HOFpZmj6cBUxPH3AgMBAAE='
 const box=document.querySelector('#request-box'),form=box.querySelector('form'),fields=form.elements
 const err=box.querySelector('#request-error'),done=box.querySelector('#receipt86'),send=form.querySelector('button[type=submit]')
 const base=b=>btoa(String.fromCharCode(...new Uint8Array(b)))
 const enc=s=>new TextEncoder().encode(s)
 let last='',packet=null,busy=false
 async function seal(kind,plain){
   const rsa=await crypto.subtle.importKey('spki',Uint8Array.from(atob(pub),c=>c.charCodeAt(0)),{name:'RSA-OAEP',hash:'SHA-256'},false,['encrypt'])
   const aes=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt'])
   const rid=crypto.randomUUID().replaceAll('-',''),iv=crypto.getRandomValues(new Uint8Array(12))
   const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc(kind+':'+rid)},aes,enc(plain))
   const key=await crypto.subtle.encrypt({name:'RSA-OAEP'},rsa,await crypto.subtle.exportKey('raw',aes))
   return {rid,kind,iv:base(iv),key:base(key),data:base(data)}
 }
 box.querySelector('#dismiss').onclick=done.querySelector('button').onclick=()=>box.close()
 document.querySelectorAll('[data-service]').forEach(b=>b.onclick=()=>{
   if(!busy){fields.kind.value=b.dataset.service;form.hidden=false;done.hidden=true;err.textContent=''}
   box.showModal()
   fields.brief.focus()
 })
 form.onsubmit=async e=>{
   e.preventDefault()
   if(busy||fields.website.value||!fields.consent.checked)return
   const kind=fields.kind.value,contact=fields.contact.value.trim(),brief=fields.brief.value.trim()
   if(brief.length<10){err.textContent='Добавьте описание задачи от 10 символов.';return}
   if(!/^(?:@[a-zA-Z0-9_]{5,32}|[^@\s<>]{1,63}@[^@\s<>]{1,75}\.[A-Za-z]{2,18})$/.test(contact)){err.textContent='Проверьте адрес почты или имя Telegram с @.';return}
   const plain=JSON.stringify({contact,brief,consent:true})
   busy=true;err.textContent='';send.textContent='Сохраняю…'
   Array.from(fields).forEach(f=>f.disabled=true)
   const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),16000)
   try{
     if(!packet||last!==plain||packet.kind!==kind){packet=await seal(kind,plain);last=plain}
     const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(packet),credentials:'omit',referrerPolicy:'no-referrer',signal:ctrl.signal})
     if(r.status===429){err.textContent='Слишком много заявок. Попробуйте позже.';return}
     if(!r.ok)throw Error()
     const result=await r.json()
     if(!/^[A-F0-9]{12}$/.test(result.id)||!result.reply)throw Error()
     done.querySelector('h3').textContent='Заявка №'+result.id
     done.querySelector('p').textContent=result.reply
     form.hidden=true;done.hidden=false;form.reset();last='';packet=null
     if(!box.open)box.showModal()
     done.querySelector('button').focus()
   }catch{err.textContent='Сохранение не подтверждено. Повторите отправку в этой форме, чтобы не создать дубль.'}
   finally{clearTimeout(timer);busy=false;send.textContent='Отправить заявку →';Array.from(fields).forEach(f=>f.disabled=false)}
 }
 send.disabled=false
 const request=new URLSearchParams(location.search).get('request')
 if(['data','qa','bot'].includes(request)&&location.hash==='#services'){
  const trigger=document.querySelector('[data-service="'+request+'"]')
  if(trigger&&!box.open)trigger.click()
 }
})()
document.querySelector('#request-form').addEventListener('input',()=>document.querySelector('#request-error').textContent='')
