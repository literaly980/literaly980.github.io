(() => {
  const ownerKey='rfOwner2', endpoint='https://khpet27.ru/drop/diary'
  async function send(data, keepalive=false) {
    const headers={'Content-Type':'application/json'}
    if(data.watch!=='public'){
      const secret=localStorage.getItem(ownerKey)||''
      if(!/^[a-f0-9]{64}$/.test(secret))throw Object.assign(Error(),{status:403})
      const bytes=Uint8Array.from(secret.match(/../g),v=>parseInt(v,16))
      const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))
      headers.Authorization='Bearer '+Array.from(digest,x=>x.toString(16).padStart(2,'0')).join('')
    }
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),14500)
    try{
      const res=await fetch(endpoint,{method:'POST',headers,body:JSON.stringify(data),credentials:'omit',
        cache:'no-store',referrerPolicy:'no-referrer',signal:controller.signal,keepalive})
      const json=await res.json().catch(()=>({}))
      if(!res.ok)throw Object.assign(Error(),{status:res.status,...json})
      return json
    }finally{clearTimeout(timer)}
  }
  function poster(img,show){
    img.referrerPolicy='no-referrer'
    img.alt=''
    img.onerror=()=>{img.style.visibility='hidden'}
    img.src='https://images.metahub.space/poster/small/'+show.art+'/img'
  }
  window.RfTV={send,poster,ownerKey}
  const strip=document.getElementById('rfNow')
  if(!strip)return
  let busy=false,fingerprint=''
  async function showNow(){
    if(document.hidden||busy)return
    busy=true
    try{
      let owner=false,items
      if(localStorage.getItem(ownerKey)){
        try{items=(await send({watch:'load'})).items;owner=true}catch{}
      }
      if(!owner)items=(await send({watch:'public'})).items
      const hash=JSON.stringify([owner,items.map(x=>[x.id,x.visible,x.season,x.episode])])
      if(hash===fingerprint)return
      fingerprint=hash
      strip.hidden=!owner&&!items.length
      strip.querySelector('a').hidden=!owner
      const row=strip.querySelector('.tvShows')
      row.replaceChildren()
      for(const x of items){
        const el=document.createElement(owner?'a':'div')
        if(owner)el.href='./watch.html?show='+x.id
        el.innerHTML='<img><div><strong></strong><span></span></div>'
        poster(el.firstChild,x)
        el.querySelector('strong').textContent=x.title
        el.querySelector('span').textContent=x.season+' сезон · '+x.episode+' серия'+(x.visible===false?' · Скрыто':'')
        row.append(el)
      }
    }catch{strip.hidden=true;fingerprint=''}finally{busy=false}
  }
  showNow()
  addEventListener('pageshow',showNow)
  document.addEventListener('visibilitychange',showNow)
  setInterval(showNow,60000)
})()
