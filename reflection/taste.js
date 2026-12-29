// Separate from the diary snapshot. One pending change per title, including resets.
// The server stores only ciphertext. Re-read and merge on a concurrent revision.
;(() => {
  const store='rfTaste12',legacy='rfTrackScores1'
  const codec=new TextEncoder(),aad=codec.encode('reflection/taste/1')
  let session=null,phase='',running=false,again=false,joining
  const fresh=()=>({rev:0,rows:{},pending:{}})
  let doc=fresh()
  const validId=id=>typeof id==='string'&&/^[\w-]{1,90}$/.test(id)
  const valid=r=>r&&['song','pass'].includes(r.type)&&validId(r.id)&&Number.isInteger(r.score)&&r.score>=0&&r.score<=10&&
    typeof r.name==='string'&&r.name.length<=600&&typeof r.version==='string'
  const current=s=>s&&s===session&&s.secret===localStorage.getItem('rfOwner2')
  const merged=()=>({...doc.rows,...doc.pending})
  function scores(){
    if(!current(session))return []
    return Object.values(merged()).filter(r=>r.type==='song'&&r.score).map(({id,score,name})=>({id,score,name,kind:3}))
  }
  function ignored(id){return !!(doc.pending['pass:'+id]||doc.rows['pass:'+id])?.score}
  function announce(next,changed=false){
    const was=phase
    phase=next
    for(const el of document.querySelectorAll('[data-taste-state]'))el.textContent=next
    if(changed)window.dispatchEvent(new Event('rf-taste'))
    if(was!==phase)window.dispatchEvent(new Event('rf-taste-state'))
  }
  function saveDoc(){
    try{localStorage.setItem(store,JSON.stringify({...doc,scope:session.scope}));return true}
    catch{return false}
  }
  function make(type,id,score,name,base){
    return {type,id,score,name:name.slice(0,600),base,version:crypto.randomUUID()}
  }
  function change(type,id,score,name=''){
    if(!current(session)||!validId(id)||!Number.isInteger(score)||score<0||score>10)return false
    const key=type+':'+id, old=doc.pending[key]
    doc.pending[key]=make(type,id,score,name,doc.rows[key]?.version||'')
    if(!saveDoc()){
      if(old)doc.pending[key]=old;else delete doc.pending[key]
      announce('Нет места на устройстве')
      return false
    }
    announce('Сохраняю…',true)
    sync()
    return true
  }
  async function pack(rows,s){
    const iv=crypto.getRandomValues(new Uint8Array(12))
    const buf=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad},s.key,codec.encode(JSON.stringify(rows)))
    const raw=new Uint8Array(buf.byteLength+12)
    raw.set(iv);raw.set(new Uint8Array(buf),12)
    let str=''
    for(let i=0;i<raw.length;i+=8192)str+=String.fromCharCode(...raw.subarray(i,i+8192))
    return btoa(str)
  }
  async function unpack(blob,s){
    const raw=Uint8Array.from(atob(blob),c=>c.charCodeAt(0))
    const buf=await crypto.subtle.decrypt({name:'AES-GCM',iv:raw.slice(0,12),additionalData:aad},s.key,raw.slice(12))
    const rows=JSON.parse(new TextDecoder().decode(buf))
    if(!rows||typeof rows!=='object'||Array.isArray(rows)||
       !Object.entries(rows).every(([k,r])=>valid(r)&&k===r.type+':'+r.id))throw Error('format')
    return rows
  }
  async function sync(){
    const s=session
    if(!current(s))return
    if(running){again=true;return}
    running=true
    let changed=false,conflict=false
    try{
      for(let attempt=0;attempt<4;attempt++){
        const peer=await RfTV.send({music:'taste',rev:doc.rev})
        if(!current(s))return
        if(!Number.isInteger(peer.rev))throw Error('revision')
        if(peer.rev!==doc.rev){
          const rows=peer.rev?await unpack(peer.payload,s):{}
          if(!current(s))return
          doc.rows=rows;doc.rev=peer.rev
          changed=true
        }
        // Old local entries fill gaps only. A cloud reset also counts as a saved decision.
        for(const [k,item] of Object.entries(doc.pending)){
          const saved=doc.rows[k]
          if(saved?.version===item.version||item.base!==(saved?.version||'')){
            if(!item.legacy&&saved?.version!==item.version&&saved?.score!==item.score)conflict=true
            delete doc.pending[k]
            changed=true
          }
        }
        const changes=Object.entries(doc.pending)
        if(!changes.length)break
        const rows={...doc.rows}
        for(const [k,{base,legacy,...item}] of changes)rows[k]=item
        const rev=doc.rev,payload=await pack(rows,s)
        if(!current(s))return
        let result
        try{result=await RfTV.send({music:'taste',rev,payload})}
        catch(e){if(e.status===409)continue;throw e}
        if(!current(s))return
        if(result.rev!==rev+1)throw Error('write')
        doc.rev=result.rev;doc.rows=rows
        for(const [k,item] of changes){
          const latest=doc.pending[k]
          if(latest?.version===item.version)delete doc.pending[k]
          else if(latest)latest.base=item.version
        }
        if(!Object.keys(doc.pending).length)break
      }
      if(!current(s))return
      if(!saveDoc())throw Error('storage')
      if(!Object.keys(doc.pending).length){
        if(s.imported&&localStorage.getItem(legacy)===s.imported)localStorage.removeItem(legacy)
        announce(conflict?'На другом устройстве оценка уже изменилась':'Синхронизировано',changed)
      }else announce('Ждёт синхронизации',changed)
    }catch(e){
      if(current(s))announce(e.status===403?'Нужно повторно войти':'На устройстве · повтор при подключении',changed)
    }finally{
      running=false
      if(again){again=false;queueMicrotask(sync)}
    }
  }
  function close(){
    joining=null;session=null;doc=fresh()
    announce('',true)
  }
  async function start(){
    const secret=localStorage.getItem('rfOwner2')
    if(!/^[a-f0-9]{64}$/.test(secret||''))return close()
    if(current(session)||joining===secret)return
    joining=secret
    const bytes=Uint8Array.from(secret.match(/../g),v=>parseInt(v,16))
    const key=await crypto.subtle.importKey('raw',bytes,'AES-GCM',false,['encrypt','decrypt'])
    const scope=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',codec.encode('taste-scope/'+secret))).slice(0,12)).join('.')
    if(joining!==secret||localStorage.getItem('rfOwner2')!==secret)return
    joining=null
    const imported=localStorage.getItem(legacy)
    session={secret,key,scope,imported}
    doc=fresh()
    try{
      const cached=JSON.parse(localStorage.getItem(store))
      if(cached?.scope===scope&&Number.isInteger(cached.rev)&&cached.rows&&cached.pending&&
         Object.values({...cached.rows,...cached.pending}).every(valid))doc=cached
    }catch{}
    if(imported){
      try{
        const rows=JSON.parse(imported)
        if(!Array.isArray(rows))throw Error()
        for(const r of rows){
          if(!validId(r?.id)||r.kind!==3||!Number.isInteger(r.score)||r.score<1||r.score>10||typeof r.name!=='string'){session.imported=null;continue}
          const k='song:'+r.id
          if(!doc.rows[k]&&!doc.pending[k])doc.pending[k]={...make('song',r.id,r.score,r.name,''),legacy:true}
        }
      }catch{session.imported=null}
    }
    announce('Сверяю оценки…',true)
    sync()
  }
  addEventListener('rf-office',e=>{if(e.detail?.office)start();else if(session)close()})
  addEventListener('online',sync)
  addEventListener('pageshow',e=>{if(e.persisted)sync()})
  addEventListener('storage',e=>{
    if(e.key==='rfOwner2'&&!current(session))close()
    if(e.key===store&&e.newValue&&current(session)){
      try{if(JSON.parse(e.newValue).rev>doc.rev)sync()}catch{}
    }
  })
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()})
  setInterval(()=>{if(!document.hidden)sync()},15000)
  window.RfTrackScores=scores
  window.RfTaste={start,scores,sync,ignored,get state(){return phase},get ready(){return !!current(session)},
    rate:(id,score,name)=>change('song',id,score,name),pass:(id,hide)=>change('pass',id,hide?1:0)}
})()
