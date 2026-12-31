// Files only. Embedded services retain control over their own players.
;(()=>{
  const byId=id=>document.getElementById(id)
  const root=byId('rfArchive')
  if(!root)return
  const modal=document.createElement('dialog')
  modal.id='rfDownload'
  modal.setAttribute('aria-labelledby','saveTitle')
  modal.innerHTML=`<div class="saveHead"><h2 id="saveTitle">Скачать видео</h2>
    <button type="button" aria-label="Закрыть" id="saveClose">×</button></div>
    <p id="saveName"></p>
    <div id="attachedFiles"></div>
    <form id="fileDownload"><label for="saveUrl">Ссылка на видео</label>
      <input type="url" required autocomplete="off" placeholder="https://…/video.mp4" maxlength="2500" id="saveUrl">
      <button id="saveGo">Скачать файл ↓</button></form>
    <p id="saveTip"></p><div id="saveChoices"></div>
    <progress id="saveProgress" hidden></progress>
    <div role="status" id="saveMsg"></div>
    <a id="openSource" rel="noopener noreferrer" target="_blank" hidden>Открыть файл ↗</a>`
  document.body.append(modal)
  const input=byId('saveUrl'),go=byId('saveGo'),msg=byId('saveMsg'),original=byId('openSource')
  const choices=byId('saveChoices'),saved=byId('attachedFiles'),progress=byId('saveProgress')
  const limit=160*1024*1024
  let controller,session=0
  const connected=()=>document.body.classList.contains('author')&&!!localStorage.getItem('rfOwner2')
  const button=(label,fn)=>{
    const el=document.createElement('button')
    el.textContent=label;el.type='button';el.onclick=fn
    return el
  }
  function stop(){
    session++
    controller?.abort();controller=null
    input.value='';saved.replaceChildren();choices.replaceChildren()
    original.hidden=true;original.removeAttribute('href')
    msg.textContent='';progress.hidden=true
    go.disabled=input.disabled=false
  }
  function error(message){msg.textContent=message}
  function target(raw){
    const u=new URL(raw)
    if(u.protocol!=='https:'||u.username||u.password)throw Error()
    return u
  }
  function fallback(url,reason){
    original.href=url;original.hidden=false
    error(reason+' Открой файл и выбери «Сохранить» в браузере.')
  }
  async function saveFile(url,name){
    const ready=window.showSaveFilePicker
    let stream
    const signal=controller.signal
    try{
      const handle=ready?await window.showSaveFilePicker({suggestedName:name}):null
      signal.throwIfAborted()
      const response=await fetch(url,{credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer',signal})
      if(!response.ok||!response.body)return error('Файл недоступен. Проверь ссылку.')
      const type=response.headers.get('Content-Type')||''
      if(!/^(video\/|application\/(octet-stream|x-matroska))/i.test(type))return error('По этой ссылке нет видеофайла.')
      const total=Number(response.headers.get('Content-Length'))
      if(total>limit&&!handle)return fallback(url,'Для большого видео нужен загрузчик браузера.')
      if(handle)stream=await handle.createWritable()
      const chunks=[],reader=response.body.getReader()
      progress.hidden=false
      if(total>0){progress.max=total;progress.value=0}else progress.removeAttribute('value')
      let bytes=0
      while(true){
        const {done,value}=await reader.read()
        if(done)break
        signal.throwIfAborted()
        bytes+=value.byteLength
        if(!stream&&bytes>limit){
          await reader.cancel()
          return fallback(url,'Для большого видео нужен загрузчик браузера.')
        }
        if(stream)await stream.write(value)
        else chunks.push(value)
        if(total)progress.value=bytes
        msg.textContent='Скачано '+(bytes/1048576).toFixed(1)+' МБ'
      }
      signal.throwIfAborted()
      if(!bytes)throw Error()
      if(stream){await stream.close();stream=null}
      else{
        const a=document.createElement('a')
        const href=URL.createObjectURL(new Blob(chunks,{type}))
        a.download=name;a.href=href;a.click()
        setTimeout(()=>URL.revokeObjectURL(href),60000)
      }
      msg.textContent=stream===null?'Видео сохранено.':'Файл передан браузеру. Проверь загрузки.'
    }catch(e){
      if(stream)await stream.abort().catch(()=>{})
      if(signal.aborted||e.name==='AbortError')throw e
      if(e instanceof TypeError)return fallback(url,'Сервер не разрешил прямую загрузку.')
      throw e
    }
  }
  async function run(raw,path='/',file=false){
    if(controller||!modal.open)return
    const token=session
    controller=new AbortController()
    go.disabled=input.disabled=true
    original.hidden=true;choices.replaceChildren()
    msg.textContent='Подключаюсь…'
    try{
      const url=target(raw)
      if(/^(disk\.(360\.)?yandex\.(ru|com)|yadi\.sk)$/.test(url.hostname)){
        if(!connected())return error('Для Яндекс Диска войди в «Моё».')
        const disk=url.origin+url.pathname.replace(/\/$/,'')
        const result=await RfTV.send({watch:'disk',disk,path,file})
        if(token!==session||!connected())return
        if(file){
          const a=document.createElement('a')
          a.href=target(result.href).href;a.rel='noopener noreferrer';a.target='_blank';a.download=''
          a.textContent='Скачать с Диска ↓';choices.append(a)
          msg.textContent='Временная ссылка готова.'
        }else{
          if(path!=='/')choices.append(button('← Назад',()=>run(disk,path.slice(0,path.lastIndexOf('/'))||'/')))
          for(const row of result.items)choices.append(button((row.folder?'▸ ':'↓ ')+row.name,()=>run(disk,row.path,!row.folder)))
          msg.textContent=result.items.length?'Выбери видео на Диске.':'В этой папке нет видео.'
        }
      }else{
        const name=decodeURIComponent(url.pathname.split('/').pop()).replace(/[\\/:*?"<>|\x00-\x1f]/g,'_')
        if(!/\.(mp4|webm|mov|m4v|mkv)$/i.test(name))return error('Нужна прямая ссылка на видео MP4, MOV, M4V, WebM или MKV.')
        await saveFile(url.href,name)
      }
    }catch(e){
      if(token===session)error(e.name==='AbortError'?'Загрузка отменена.':'Не удалось скачать видео. Проверь ссылку и доступ к файлу.')
    }finally{
      if(token===session){
        controller=null;progress.hidden=true
        input.disabled=go.disabled=false
      }
    }
  }
  function open(episode){
    if(modal.open)return
    stop()
    const token=session
    const owner=connected()
    byId('saveName').textContent=episode?episode.title+' · '+episode.season+' сезон · '+episode.episode+' серия':'Фильм или серия'
    byId('saveTip').textContent='Подойдёт прямая HTTPS-ссылка на видео'+(owner?' или общая ссылка Яндекс Диска':'')+'. Внешний плеер доступен только для просмотра.'+(episode?' Для просмотра онлайн закрой окно и выбери серию.':'')
    modal.showModal()
    if(episode&&owner){
      RfTV.send({watch:'load'}).then(data=>{
        if(token!==session||!connected())return
        const row=data.items.find(x=>x.id===episode.id)
        const mark=row?.bookmarks?.[episode.season+'.'+episode.episode]
        if(mark?.url)saved.append(button('Скачать прикреплённую серию ↓',()=>run(mark.url)))
        else if(mark?.disk&&mark.path)saved.append(button('Получить серию с Диска ↓',()=>run(mark.disk,mark.path,true)))
        else if(row?.disk)saved.append(button('Выбрать видео на Диске',()=>run(row.disk)))
      }).catch(()=>{})
    }
  }
  byId('fileDownload').onsubmit=e=>{e.preventDefault();run(input.value.trim())}
  byId('saveClose').onclick=()=>modal.close()
  modal.addEventListener('close',stop)
  addEventListener('pagehide',()=>{if(modal.open)modal.close();stop()})
  addEventListener('rf-office',e=>{if(!e.detail&&modal.open)modal.close()})
  const shows=button('↓ Скачать',()=>open(RfTV.activity()?.show))
  shows.className='dlVideo'
  root.querySelector('.tvHead').append(shows)
  const film=button('↓ Скачать видео',()=>open(null))
  film.className='dlVideo';byId('libraryTop').append(film)
  addEventListener('message',e=>{
    if(e.origin!==location.origin||!e.source||e.source!==byId('seriesPanel').querySelector('iframe')?.contentWindow||e.data?.type!=='rfPanel'||e.data.action!=='download')return
    const {id,season,episode}=e.data
    const title=[...root.querySelectorAll('.tvShows a')].find(x=>x.dataset.series===id)?.querySelector('strong')?.textContent
    if(title&&Number.isInteger(season)&&Number.isInteger(episode))open({id,title,season,episode})
  })
})()
