const cacheName='campus-shell-1'
const files=['./','./app.js','./campus.css','./mark.svg','../assets/manrope-latin-wght-normal-DHIcAJRg.woff2','../assets/manrope-cyrillic-wght-normal-Dvxsihut.woff2']
const urls=files.map(s=>new URL(s,self.location.href).href)
self.addEventListener('install',e=>e.waitUntil(caches.open(cacheName).then(c=>c.addAll(files)).then(()=>self.skipWaiting())))
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 u.search=''
 if(!urls.includes(u.href))return
 e.respondWith((async()=>{
  const cache=await caches.open(cacheName)
  try{
   const r=await fetch(e.request)
   if(r.ok)await cache.put(u.href,r.clone())
   return r
  }catch{return (await cache.match(u.href))||Response.error()}
 })())
})
