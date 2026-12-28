(()=>{
 if(!localStorage.getItem('rfOwner2')||/Android|iPhone|iPad/i.test(navigator.userAgent))return
 const a=document.createElement('a')
 a.textContent='Работа ↗'
 a.href='http://127.0.0.1:39624/#admin'
 a.target='_blank'
 a.rel='noreferrer'
 a.style.cssText='position:fixed;right:3vw;top:24px;padding:10px 14px;border:1px solid #fff4;border-radius:20px;background:#101012b0;color:white;font:600 13px Arial;z-index:101;text-decoration:none'
 const update=()=>a.hidden=innerWidth<900||!location.pathname.endsWith('/projects.html')
 update()
 addEventListener('resize',update)
 addEventListener('popstate',update)
 if(window.navigation)navigation.addEventListener('currententrychange',update)
 document.body.append(a)
})()
