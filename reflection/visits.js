(()=>{
 if(navigator.globalPrivacyControl||navigator.doNotTrack==='1')return
 const map={'/reflection/':'home','/reflection/index.html':'home','/reflection/projects.html':'projects','/reflection/larp.html':'larp','/reflection/nightshift.html':'nightshift','/reflection/jobs/':'jobs','/reflection/jobs/index.html':'jobs','/drop/studio.html':'studio','/drop/':'shop','/drop/index.html':'shop'}
 let last=''
 function count(){
  const page=map[location.pathname]
  if(document.visibilityState!=='visible'||!page||page===last)return
  last=page
  try{
   const key='rf.visit.'+location.pathname.split('/')[1]
   const first=sessionStorage.getItem(key)?0:1
   sessionStorage.setItem(key,'1')
   fetch('https://khpet27.ru/drop/visit',{method:'POST',mode:'no-cors',credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,body:page+':'+first}).catch(()=>{})
  }catch{}
 }
 document.addEventListener('visibilitychange',count)
 window.addEventListener('pageshow',e=>{if(e.persisted)last='';count()})
 window.addEventListener('popstate',count)
 window.addEventListener('rfpage',count)
 count()
})()
;(()=>{
 if(navigator.globalPrivacyControl||navigator.doNotTrack==='1')return
 const slug=location.pathname.match(/^\/reflection\/cases\/(college|nightshift|campus|hunter|drop|wrapped)\.html$/)?.[1]
 function record(kind,id){
  try{
   const day=Math.floor((Date.now()+36000000)/86400000)
   const key='rf.case.'+id+'.'+kind
   if(sessionStorage.getItem(key)===String(day))return
   sessionStorage.setItem(key,String(day))
   const first=kind==='open'&&!sessionStorage.getItem('rf.visit.reflection')
   if(first)sessionStorage.setItem('rf.visit.reflection','1')
   fetch('https://khpet27.ru/drop/visit',{method:'POST',mode:'no-cors',credentials:'omit',referrerPolicy:'no-referrer',keepalive:true,body:kind+'-'+id+':'+Number(first)}).catch(()=>sessionStorage.removeItem(key))
  }catch{}
 }
 function enter(){if(slug&&document.visibilityState==='visible')record('open',slug)}
 enter()
 document.addEventListener('visibilitychange',enter)
 window.addEventListener('pageshow',enter)
 function follow(e){
  if(!e.isTrusted||e.defaultPrevented||(e.type==='auxclick'&&e.button!==1))return
  const link=e.target.closest('a.action,a.caseDirect')
  if(!link)return
  if(slug&&link.matches('.action')){record('open',slug);record('out',slug)}
  else if(link.matches('.caseDirect')){
   const id=link.closest('[id]')?.id
   if(['college','nightshift','campus','jobs','drop','wrapped'].includes(id))record('direct',id==='jobs'?'hunter':id)
  }
 }
 document.addEventListener('click',follow)
 document.addEventListener('auxclick',follow)
})()
