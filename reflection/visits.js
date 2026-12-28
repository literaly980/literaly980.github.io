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
