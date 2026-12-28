(()=>{
 const nav=document.querySelector('nav[aria-label="Разделы Reflection"]')
 if(!nav)return
 const owner='rfOwner2'
 let req,entry,cinema
 function hide(){
  req?.abort()
  entry?.remove()
  entry=null
  cinema?.remove();cinema=null
 }
 async function verify(){
  hide()
  try{
   const hex=localStorage.getItem(owner)
   if(!/^[a-f0-9]{64}$/.test(hex||''))return
   const control=req=new AbortController()
   const bytes=Uint8Array.from(hex.match(/../g),v=>parseInt(v,16))
   const hash=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
   if(control.signal.aborted)return
   const authorization='Bearer '+Array.from(hash,v=>v.toString(16).padStart(2,'0')).join('')
   const timer=setTimeout(()=>control.abort(),12000)
   let office
   try{
    const res=await fetch('https://khpet27.ru/drop/diary',{method:'POST',body:'{"owner":true}',headers:{Authorization:authorization,'Content-Type':'application/json'},cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:control.signal})
    if(!res.ok)return
    office=(await res.json()).office
   }finally{clearTimeout(timer)}
   if(control.signal.aborted||hex!==localStorage.getItem(owner)||!/^https:\/\/khpet27\.ru\/workspace-[a-z0-9]+\/$/.test(office))return
   entry=document.createElement('a')
   entry.className='ownerLink'
   entry.href=/Android|iPhone|iPad/i.test(navigator.userAgent)||navigator.maxTouchPoints>1?office:'http://127.0.0.1:39624/#admin'
   entry.target='_blank'
   entry.rel='noreferrer noopener'
   entry.setAttribute('aria-label','Работа · открыть личный кабинет')
   entry.title='Работа · личный кабинет'
   entry.innerHTML='<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="3"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M2 12q10 5 20 0M12 13v4"/></svg><span>Работа ↗</span>'
   nav.append(entry)
   if(!document.getElementById('rfNow')){
    cinema=document.createElement('a')
    cinema.className='ownerLink cinemaLink'
    cinema.href='./watch.html'
    cinema.title='Кинотеатр'
    cinema.setAttribute('aria-label','Кинотеатр')
    cinema.innerHTML='<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="4"/><path fill="currentColor" stroke="none" d="M10 8l6 4-6 4Z"/></svg><span>Кинотеатр</span>'
    nav.append(cinema)
   }
  }catch{}
 }
 window.addEventListener('storage',e=>{if(!e.key||e.key===owner)verify()})
 window.addEventListener('pagehide',hide)
 window.addEventListener('pageshow',e=>{if(e.persisted)verify()})
 window.addEventListener('online',verify)
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)verify()})
 verify()
})()
