(()=>{
 const triggers=[...document.querySelectorAll('[data-brief]')]
 if(!triggers.length)return
 const d=document.createElement('dialog')
 d.id='rfBrief'
 d.setAttribute('aria-labelledby','rfHeading')
 const types=['Сайт','Интернет-магазин','Веб-сервис','Дизайн','Другое']
 const budgets=['До 30 000 ₽','30–80 тыс. ₽','От 80 000 ₽','Обсудим']
 const radio=(name,values,selected)=>values.map((v,i)=>`<label class="rfPick"><input type="radio" name="${name}" value="${v}" ${i===selected?'checked':''}><span>${v}</span></label>`).join('')
 d.innerHTML=`
 <div class="rfSheet">
  <button type="button" class="rfClose" aria-label="Закрыть форму">×</button>
  <div class="rfArt">
   <div class="rfEdition">R/F　 /　 REFLECTION</div>
   <h2 id="rfHeading">Обсудить <br>проект<span>.</span></h2>
   <div class="rfPulse" aria-hidden="true">${Array.from({length:18},(_,i)=>'<i style="--j:'+i+'"></i>').join('')}</div>
  </div>
  <form method="dialog" novalidate>
   <fieldset><legend><b>01</b> Что нужно?</legend><div class="rfPicks">${radio('topic',types,0)}</div></fieldset>
   <fieldset><legend><b>02</b> Бюджет</legend><div class="rfPicks">${radio('budget',budgets,3)}</div></fieldset>
   <label class="rfBlock"><span><b>03</b> О проекте <output>0 / 800</output></span>
    <textarea name="brief" rows="3" minlength="10" maxlength="800" required placeholder="Например, нужен сайт для студии с записью на съёмку к июню."></textarea>
   </label>
   <label class="rfBlock"><span><b>04</b> Куда ответить?</span>
    <input required type="text" name="contact" maxlength="158" placeholder="@telegram или email" autocomplete="off" autocapitalize="off" spellcheck="false">
   </label>
   <input type="text" name="website" autocomplete="off" tabindex="-1" hidden>
   <label class="rfAgree"><input type="checkbox" required name="consent"><span>Заявка попадёт в личный кабинет Богдана Медведева. Он получит уведомление в Telegram. Согласен на обработку контакта и описания для ответа. Зашифрованная копия на сервере хранится до 30 дней.</span></label>
   <div class="rfError" role="alert"></div>
   <button class="rfSend" type="submit"><span>Отправить заявку</span><span aria-hidden="true">↗</span></button>
  </form>
  <div class="rfDone" role="status" hidden>
   <small>REFLECTION　 /　 ЗАЯВКА ПРИНЯТА</small>
   <h3>На связи<span>.</span></h3>
   <div class="rfReceipt"></div><p></p>
   <button type="button" class="rfSend">Готово <span aria-hidden="true">✓</span></button>
  </div>
 </div>`
 document.body.append(d)
 const form=d.querySelector('form'),fields=form.elements,send=form.querySelector('button'),err=form.querySelector('.rfError'),done=d.querySelector('.rfDone')
 const pub='MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAvYxh+Tpz1UR8A09iAFk+jl4MNaR7BTNsUJzY6Su+l9OoA8QhtoiQpefAbRhpH7MvsN4ujYHw6z5yzWSVW5haX95qteLWumIalxbBtpn0mB2ZgT5LO4qsmgUaTHHaCAqxIctFzx5MoqyOU2G6k+0ozELdPDdLPSbfxrfPslkFJtvg+r5FFaPhsuoGKJ5RoMSAcD4QxsGoQmR8GPrG46JBWmoNHMFJourAngi7OyTrGpvA8xUOG1N3cxnyTMll4LD3KGLvIKO+NqR1O5RaweBaiPn/4H3kxfavVn0BNx3OIcqqxWmSljBr6c9lMnpMIPMIXPAwXMGvJoOcxwf8tajOxMqNV5DV0pJiEh5vjjYZgZ6UBuk1wKzkc0Sm7VakbOcJcKDQM8b5Btqef4p3f6cQYyUrARHuLg3JZC8SqZNT7WeEnupVYm2DYnm4wcb0/cKeeM0Dae7npuI93fE7i2jJMVuOXqg+YJihXK21ETGII6flnltr3HOFpZmj6cBUxPH3AgMBAAE='
 const endpoint='https://khpet27.ru/portfolio86/request'
 const enc=s=>new TextEncoder().encode(s)
 const base=b=>btoa(String.fromCharCode(...new Uint8Array(b)))
 async function seal(plain){
  const key=await crypto.subtle.importKey('spki',Uint8Array.from(atob(pub),c=>c.charCodeAt(0)),{name:'RSA-OAEP',hash:'SHA-256'},false,['encrypt'])
  const aes=await crypto.subtle.generateKey({name:'AES-GCM',length:256},true,['encrypt'])
  const kind='reflection',rid=crypto.randomUUID().replaceAll('-',''),iv=crypto.getRandomValues(new Uint8Array(12))
  const data=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:enc(kind+':'+rid)},aes,enc(plain))
  const wrapped=await crypto.subtle.encrypt({name:'RSA-OAEP'},key,await crypto.subtle.exportKey('raw',aes))
  return {rid,kind,iv:base(iv),key:base(wrapped),data:base(data)}
 }
 let busy=false,packet=null,last='',opener
 const viewport=window.visualViewport
 let frame=0
 function fitViewport(){
  if(!d.open)return
  cancelAnimationFrame(frame)
  frame=requestAnimationFrame(()=>{
   if(!d.open)return
   const mobile=innerWidth<=760&&viewport&&viewport.scale===1
   const height=mobile?viewport.height:innerHeight
   const compact=mobile&&(height<innerHeight-70||height<520)
   d.classList.toggle('rfCompact',!!compact)
   if(!compact)return
   d.style.setProperty('--rfHeight',Math.floor(height)+'px')
   d.style.setProperty('--rfTop',Math.floor(viewport.offsetTop)+'px')
   const active=document.activeElement
   if(!form.contains(active)||!active.matches('textarea,[name=contact],[name=consent]'))return
   const box=active.closest('label').getBoundingClientRect()
   const top=d.getBoundingClientRect().top+9, bottom=send.getBoundingClientRect().top-12
   if(box.top<top||box.bottom>bottom)d.scrollTop+=box.top-top
  })
 }
 function trackViewport(on){
  const method=on?'addEventListener':'removeEventListener'
  viewport?.[method]('resize',fitViewport)
  viewport?.[method]('scroll',fitViewport)
  form[method]('focusin',fitViewport)
 }
 function open(btn){
  if(d.open)return
  opener=btn
  d.showModal()
  d.scrollTop=0
  trackViewport(true)
  fitViewport()
  if(!busy&&!done.hidden)done.querySelector('button').focus()
 }
 triggers.forEach(btn=>btn.addEventListener('click',()=>open(btn)))
 function close(){if(!busy)d.close()}
 d.querySelector('.rfClose').onclick=close
 done.querySelector('button').onclick=close
 d.addEventListener('cancel',e=>{if(busy)e.preventDefault()})
 d.addEventListener('click',e=>{if(e.target!==d)return;const b=d.getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)close()})
 d.addEventListener('close',()=>{
  trackViewport(false)
  cancelAnimationFrame(frame)
  d.classList.remove('rfCompact')
  if(location.hash==='#brief')history.replaceState(history.state,'',location.pathname+location.search)
  if(!done.hidden){form.reset();form.hidden=false;done.hidden=true;form.oninput()}
  if(opener?.isConnected)opener.focus({preventScroll:true})
 })
 function invalid(el,text){
  err.textContent=text
  if(el){el.setAttribute('aria-invalid','true');el.focus()}
  err.scrollIntoView({block:'nearest'})
 }
 form.oninput=()=>{
  form.querySelector('output').textContent=fields.brief.value.length+' / 800'
  err.textContent=''
  for(const el of form.querySelectorAll('[aria-invalid]'))el.removeAttribute('aria-invalid')
 }
 form.onsubmit=async e=>{
  e.preventDefault()
  if(busy||fields.website.value)return
  const contact=fields.contact.value.trim(),description=fields.brief.value.trim()
  if(description.length<10||description.length>800)return invalid(fields.brief,'Опиши задачу чуть подробнее. Нужно от 10 до 800 символов.')
  if(!/^(?:@[a-zA-Z0-9_]{5,32}|[^@\s<>]{1,63}@[^@\s<>]{1,75}\.[A-Za-z]{2,18})$/.test(contact))return invalid(fields.contact,'Проверь email или укажи ник Telegram с @, минимум 5 символов после @.')
  if(!fields.consent.checked)return invalid(fields.consent,'Нужно согласие на обработку заявки.')
  if(!window.crypto?.subtle||!crypto.randomUUID)return invalid(null,'Открой сайт в актуальном браузере, чтобы отправить заявку защищённо.')
  const source=location.pathname.includes('/cases/')?'Кейс '+document.title.split(' — ')[0]:document.body.dataset.page==='home'?'Главная':'Проекты'
  const brief=fields.topic.value+' / '+fields.budget.value+'\n'+description+'\nИсточник · '+source
  const plain=JSON.stringify({contact,brief,consent:true})
  busy=true;err.textContent='';send.firstElementChild.textContent='Отправляю…'
  const disabled=[...form.querySelectorAll('input,textarea,button'),d.querySelector('.rfClose')]
  disabled.forEach(el=>el.disabled=true)
  const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),19000)
  try{
   if(!packet||last!==plain){packet=await seal(plain);last=plain}
   const r=await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(packet),credentials:'omit',referrerPolicy:'no-referrer',signal:controller.signal})
   if(r.status===429)return invalid(null,'Слишком много заявок. Попробуй позже, текст остался в форме.')
   if(!r.ok)throw Error()
   const result=await r.json()
   if(!/^[A-F0-9]{12}$/.test(result.id)||!result.reply)throw Error()
   done.querySelector('.rfReceipt').textContent='№ '+result.id
   done.querySelector('p').textContent=result.reply
   form.hidden=true;done.hidden=false;last='';packet=null
   d.scrollTop=0;done.querySelector('button').focus({preventScroll:true})
  }catch{invalid(null,'Нет подтверждения от сервера. Повтори отправку без изменения текста, чтобы не создать дубль.')}
  finally{clearTimeout(timer);busy=false;send.firstElementChild.textContent='Отправить заявку';disabled.forEach(el=>el.disabled=false)}
 }
 const direct=()=>{if(location.hash==='#brief')open(null)}
 direct();window.addEventListener('hashchange',direct)
})()
