(()=>{
 const nav=document.querySelector('nav[aria-label="Разделы Reflection"]')
 if(!nav)return
 const owner='rfOwner2'
 const mine=nav.querySelector('a[data-section="archive"]')
 if(mine&&!document.getElementById('rfNow')){
   let polling=false
   async function onAir(){
     if(document.hidden||polling)return
     polling=true
     let live,game
     try{
       const r=await fetch('https://khpet27.ru/drop/diary',{method:'POST',body:'{"watch":"public"}',headers:{'Content-Type':'application/json'},cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(7000)})
       if(r.ok){const data=await r.json();live=data.items.find(x=>x.live);game=data.steam}
     }catch{}finally{polling=false}
     mine.classList.toggle('onAir',!!(live||game))
     if(live||game){
       const text=game?'Играет прямо сейчас · '+game.title:'Смотрит прямо сейчас · '+live.title+' · '+live.season+' сезон · '+live.episode+' серия'
       mine.title=text
       mine.setAttribute('aria-label','Моё · '+text)
     }else{
       mine.removeAttribute('title')
       mine.removeAttribute('aria-label')
     }
   }
   onAir()
   document.addEventListener('visibilitychange',onAir)
   setInterval(onAir,10000)
 }
 let req,entry,confirmed
 function hide(){
  req?.abort()
  entry?.remove()
  window.dispatchEvent(new CustomEvent('rf-office',{detail:null}))
  confirmed=null
  entry=null

 }
 async function verify(){
  req?.abort()
  try{
   const hex=localStorage.getItem(owner)
   if(!/^[a-f0-9]{64}$/.test(hex||''))return hide()
   if(confirmed!==hex)hide()
   const control=req=new AbortController()
   const bytes=Uint8Array.from(hex.match(/../g),v=>parseInt(v,16))
   const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
   if(control.signal.aborted)return
   const authorization='Bearer '+Array.from(hash,v=>v.toString(16).padStart(2,'0')).join('')
   const timer=setTimeout(()=>control.abort(),12000)
   let office,workThread
   try{
    const res=await fetch('https://khpet27.ru/drop/diary',{method:'POST',body:'{"owner":true}',headers:{Authorization:authorization,'Content-Type':'application/json'},cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:control.signal})
    if(!res.ok){if(!control.signal.aborted)hide();return}
    ;({office,workThread}=await res.json())
   }finally{clearTimeout(timer)}
   if(control.signal.aborted||hex!==localStorage.getItem(owner)||!/^https:\/\/khpet27\.ru\/workspace-[a-z0-9]+\/$/.test(office))return
   confirmed=hex
   window.dispatchEvent(new CustomEvent('rf-office',{detail:{office,workThread}}))
   if(entry||document.getElementById('goWork'))return
   entry=document.createElement('a')
   entry.className='ownerLink'
   entry.href=office+'#vacancies'
   entry.target='_blank'
   entry.rel='noreferrer noopener'
   entry.setAttribute('aria-label','Поиск работы · открыть личный кабинет')
   entry.title='Работа · личный кабинет'
   entry.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="3"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M2 12q10 5 20 0M12 13v4"/></svg><span class="full46">Поиск работы ↗</span><span class="mini46">Работа ↗</span>'
   nav.append(entry)
   if(nav.closest('.overlay[hidden]'))window.rfHome?.openMenu?.()
  }catch{}
 }
 window.addEventListener('storage',e=>{if(!e.key||e.key===owner)verify()})
 window.addEventListener('pagehide',hide)
 window.addEventListener('pageshow',e=>{if(e.persisted)verify()})
 window.addEventListener('online',verify)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)verify()})
 verify()
})()
