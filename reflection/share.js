(()=>{
 const button=document.querySelector('.shareRF')
 if(!button)return
 const project=!!document.querySelector('#projects')
 const url=new URL(project?'./projects.html':location.pathname,location.href).href
 const title=project?'Проекты — Reflection':document.title
 const note=document.createElement('div')
 note.setAttribute('role','status')
 note.className='sharedRF'
 document.body.append(note)
 let timer
 function message(text){
  clearTimeout(timer);note.textContent=text
  timer=setTimeout(()=>note.textContent='',2600)
 }
 button.onclick=async()=>{
  if(navigator.share){
   try{await navigator.share({title,url});return}
   catch(e){if(e.name==='AbortError')return}
  }
  try{await navigator.clipboard.writeText(url);message('Ссылка скопирована')}
  catch{window.prompt('Скопируй ссылку',url)}
 }
})()
