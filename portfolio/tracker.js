(()=>{
 const root=document.querySelector('#tracker'), form=root.querySelector('form'), result=root.querySelector('output'),buy=root.querySelector('#buy490')
 const param=new URLSearchParams(location.search).get('src')
 const source=['telegram','vk','portfolio'].includes(param)?param:'other'
 let checkout=''
 const sent=new Set(),track=event=>{
  if(location.hostname!=='literaly980.github.io'||new URLSearchParams(location.search).get('via')==='preview'||navigator.doNotTrack==='1'||navigator.globalPrivacyControl||sent.has(event))return
  sent.add(event)
  try{const key='t490_'+source+'_'+event;if(Date.now()-Number(sessionStorage.getItem(key))<1800000)return;sessionStorage.setItem(key,Date.now())}catch{}
  fetch('https://khpet27.ru/job86/event',{method:'POST',mode:'no-cors',credentials:'omit',referrerPolicy:'no-referrer',body:source+':'+event,keepalive:true}).catch(()=>{})
 }
 const fmt=x=>x.toLocaleString('ru-RU',{maximumFractionDigits:2})+' ₽'
 function calc(){
  let fields=[...form.querySelectorAll('input')], [price,paid,fee,cost,hours,refund]=fields.map(x=>Math.round(x.valueAsNumber*100))
  if(fields.some(x=>!x.validity.valid)||paid>price||refund>paid){
   result.textContent=paid>price?'Оплата выше цены заказа.':refund>paid?'Возврат больше оплаты.':'Заполните все поля неотрицательными числами.';return
  }
  let net=paid-fee-cost-refund
  result.innerHTML='<span>За час до налогов</span><strong>'+(hours?fmt(net/hours):'Нет часов')+'</strong><div><span>Осталось <b>'+fmt(net/100)+'</b></span><span>Долг клиента <b>'+fmt((price-paid)/100)+'</b></span></div>'
 }
 form.oninput=()=>{track('view');track('try');calc()}
 form.onreset=()=>setTimeout(calc,0)
 calc()
 fetch('https://khpet27.ru/job86/checkout',{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'}).then(r=>r.json()).then(({url})=>{
 if(!url)return
 const dest=new URL(url)
 if(dest.protocol!=='https:'||!['tribute.tg','www.tribute.tg','web.tribute.tg','t.me'].includes(dest.host)||dest.username||dest.password)return
 if(dest.host==='t.me'&&!/^\/tribute(\/app)?$/i.test(dest.pathname))return
 if(dest.host==='web.tribute.tg'&&!/^https:\/\/web\.tribute\.tg\/p\/[a-zA-Z0-9_-]{2,100}$/.test(url))return
 checkout=dest.href
 if(checkout){buy.href=checkout;buy.textContent='Купить за 490 ₽ ↗';root.querySelector('small.delivery').textContent='Разовая покупка в Tribute. В TXT придёт ссылка на архив.'}}).catch(()=>{})
 buy.onclick=e=>{
  track('view');track(checkout?'buy':'ask')
  if(!checkout){e.preventDefault();document.querySelector('#kit [data-service]').click()
   const t=document.querySelector('#request-form [name=brief]');if(!t.value)t.value='Хочу купить трекер заказов за 490 ₽. Пришлите ссылку на оплату.'}
 }
 let timer
 new IntersectionObserver(([entry])=>{clearTimeout(timer);if(entry.isIntersecting)timer=setTimeout(()=>{if(!document.hidden)track('view')},1000)},{threshold:.2}).observe(root)
})()
