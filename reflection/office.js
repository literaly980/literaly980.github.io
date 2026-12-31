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
 if(!document.getElementById('goWork'))return
 let req,confirmed
 function hide(pending=false){
  req?.abort()
  window.dispatchEvent(new CustomEvent('rf-office',{detail:pending===true?{pending:true}:null}))
  confirmed=null

 }
 async function verify(){
  req?.abort()
  let control
  try{
   const hex=localStorage.getItem(owner)
   if(!/^[a-f0-9]{64}$/.test(hex||''))return hide()
   if(confirmed!==hex)hide(true)
   control=req=new AbortController()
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
   if(control.signal.aborted||hex!==localStorage.getItem(owner))return
   if(!/^https:\/\/khpet27\.ru\/workspace-[a-z0-9]+\/$/.test(office))return hide()
   confirmed=hex
   window.dispatchEvent(new CustomEvent('rf-office',{detail:{office,workThread}}))
  }catch{if(control===req&&!confirmed)hide()}
 }
 window.addEventListener('storage',e=>{if(!e.key||e.key===owner)verify()})
 window.addEventListener('pagehide',hide)
 window.addEventListener('pageshow',e=>{if(e.persisted)verify()})
 window.addEventListener('online',verify)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)verify()})
 verify()
})()
