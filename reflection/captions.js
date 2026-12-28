/* Independent subtitle layer. Only the public IMDb episode ID goes to the
   catalogue. Never send the video URL, viewing position, owner key or files. */
function createCaptions($){
 const layer=$('captionLayer'),line=layer.firstElementChild,languageKey='rf.subtitles.v1'
 const options=[...$('ccChoices').querySelectorAll('button')]
 const track=$('ccTrack'),status=$('ccState'),offset=$('ccOffset')
 const pace=$('ccPace'),pal=25/(24000/1001)
 let duration=0,rate=1,edition='',correction=0
 let language='rus',episode='',catalog=null,items=[],cues=[],delay=0,position=0
 let request=null,serial=0,chosen='',file=null
 try{language=localStorage.getItem(languageKey)||language}catch{}
 if(!['rus','eng','off'].includes(language))language='rus'
 function setState(detail,badge){
   status.textContent=detail
   $('ccLang').textContent=badge
   $('ccMenu').dataset.active=cues.length?'yes':'no'
   $('ccMenu').title='Субтитры · '+detail
   $('ccMenu').setAttribute('aria-label',$('ccMenu').title)
   $('adjustCC').hidden=!cues.length
   $('trackRow').hidden=!!file||items.length<2
   for(const btn of options)btn.setAttribute('aria-pressed',String(!file&&btn.dataset.lang===language))
 }
 function readSettings(){
   try{return JSON.parse(localStorage.getItem('rf.cc.'+episode+edition+'.'+language)||'{}')||{}}catch{return {}}
 }
 function remember(){
   if(file||!episode||!chosen)return
   try{localStorage.setItem('rf.cc.'+episode+edition+'.'+language,JSON.stringify({id:chosen,delay,pace:pace.value}))}catch{}
 }
 // The same cut may be streamed at 25 fps instead of 23.976.
 // Only infer a PAL speedup if cues extend well beyond the video,
 // and that correction would leave a plausible length of end credits.
 function timing(){
   const end=cues.at(-1)?.end||0
   const credits=duration-end/pal
   const fast=duration>0&&end-duration>duration*.015&&credits>=-2&&credits<100
   // This particular PAL transfer also has a shorter lead-in.
   correction=episode==='tt1520211:1:4'&&!edition&&!file&&pace.value==='auto'&&fast&&Math.abs(duration-2589.48)<.6&&/BDRip/i.test(items[track.selectedIndex]?.releaseFormat||items[track.selectedIndex]?.movieReleaseName||'')?-1:0
   pace.options[0].textContent=fast?'Авто (+4,3%)':'Авто'
   rate=pace.value==='fast'||(pace.value==='auto'&&fast)?pal:pace.value==='slow'?1/pal:1
 }
 pace.onchange=()=>{timing();render();remember()}
 function render(){
   const t=(position-delay-correction)*rate
   let lo=0,hi=cues.length
   while(lo<hi){
     const mid=(lo+hi)>>1
     if(cues[mid].start<=t)lo=mid+1
     else hi=mid
   }
   const visible=[]
   for(let i=lo-1;i>=0&&i>=lo-5;i--){
     if(cues[i].end>t&&!visible.includes(cues[i].text))visible.unshift(cues[i].text)
   }
   const text=visible.join('\n')
   if(line.textContent!==text)line.textContent=text
   layer.hidden=!text
 }
 function shift(value){
   delay=Number.isFinite(value)?Math.min(600,Math.max(-600,Math.round(value*10)/10)):0
   offset.value=String(delay);render()
 }
 offset.onchange=()=>{shift(offset.valueAsNumber);remember()}
 for(const [id,diff] of [['sooner',-.5],['later',.5],['resetCC',0]])$(id).onclick=()=>{shift(diff?delay+diff:0);remember()}
 function parse(bytes){
   if(bytes.byteLength>2e6)throw Error('size')
   let text
   try{text=new TextDecoder('utf-8',{fatal:true}).decode(bytes)}
   catch{text=new TextDecoder(language==='eng'?'windows-1252':'windows-1251').decode(bytes)}
   const rows=[],sec=t=>t.replace(',','.').split(':').reduce((n,s)=>n*60+Number(s),0)
   for(const block of text.replace(/\r\n?/g,'\n').split(/\n[ \t]*\n/)){
     const match=block.match(/^[ \t]*((?:\d+:)?\d{1,2}:\d\d[.,]\d{1,3})[ \t]*-->[ \t]*((?:\d+:)?\d{1,2}:\d\d[.,]\d{1,3}).*\n([\s\S]*)/m)
     if(!match)continue
     const start=sec(match[1]),end=sec(match[2])
     const cue=match[3].replace(/<[^>\n]*>|\{\\[^}]*\}/g,'').replace(/\\N/g,'\n').replace(/&(?:lt|gt|amp|quot|nbsp);/g,s=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&nbsp;':' '})[s]).trim()
     if(end>start&&cue)rows.push({start,end,text:cue.slice(0,600)})
   }
   if(!rows.length)throw Error('empty')
   return rows.sort((a,b)=>a.start-b.start)
 }
 async function fetchData(url,token,json){
   const controller=new AbortController()
   request=controller
   const timeout=setTimeout(()=>controller.abort(),20000)
   try{
     const r=await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'})
     if(!r.ok||Number(r.headers.get('Content-Length'))>2e6||serial!==token)throw Error('load')
     return await (json?r.json():r.arrayBuffer())
   }finally{clearTimeout(timeout);if(request===controller)request=null}
 }
 function cancel(){
   serial++;request?.abort()
   cues=[];chosen='';pace.value='auto';timing();shift(0)
 }
 function clear(){
   cancel()
   episode='';catalog=null;items=[];file=null;position=0;duration=0
   track.replaceChildren()
 }
 const priority=t=>/WEB|HMAX|AMZN/i.test(t.releaseFormat||t.movieReleaseName)?2:/BluRay|BDRip/i.test(t.releaseFormat||t.movieReleaseName)?1:0
 async function select(index){
   cancel()
   const token=serial
   setState('Ищу перевод…','…')
   if(file){
     try{
       const bytes=await file.arrayBuffer()
       if(serial!==token)return
       cues=parse(bytes);timing();render()
       setState('Файл на этом устройстве · '+file.name,/\.vtt$/i.test(file.name)?'VTT':'SRT')
     }catch{if(serial===token)setState('Файл не читается. Выбери SRT или VTT до 2 МБ.','!')}
     return
   }
   if(language==='off'){setState('Субтитры выключены','');return}
   const lang=language==='rus'?'Русские':'English'
   try{
     if(!catalog){
       const url='https://opensubtitles-v3.strem.io/subtitles/series/'+episode+'.json'
       let result
       try{result=await fetchData(url,token,true)}
       catch{
         if(serial!==token)return
         setState('Ещё раз проверяю перевод…','…')
         result=await fetchData(url,token,true)
       }
       if(serial!==token)return
       catalog=result.subtitles.filter(x=>typeof x.url==='string'&&x.url.startsWith('https://subs5.strem.io/'))
     }
     const [,season,number]=episode.split(':')
     items=catalog.filter(t=>t.lang===language&&(!Number(t.season)||Number(t.season)===Number(season))&&(!Number(t.episode)||Number(t.episode)===Number(number))).sort((a,b)=>priority(b)-priority(a))
     track.replaceChildren(...items.map((t,i)=>new Option((i+1)+' · '+String(t.movieReleaseName||t.subtitleFileName||t.releaseFormat||lang).slice(0,100),i)))
     if(!items.length){setState(lang+' недоступны для этой серии. Выбери другой язык или файл.','—');return}
     const prev=readSettings(),auto=index===undefined
     let at=auto?Math.max(0,items.findIndex(i=>i.id===prev.id)):index
     for(let k=0;k<(auto?Math.min(items.length,3):1);k++){
       const i=(at+k)%items.length,t=items[i]
       track.value=i
       try{
         const bytes=await fetchData(t.url,token,false)
         if(serial!==token)return
         cues=parse(bytes)
         chosen=t.id
         pace.value=chosen===prev.id&&['normal','fast','slow'].includes(prev.pace)?prev.pace:'auto'
         timing()
         shift(chosen===prev.id?prev.delay:0)
         if(!auto)remember()
         setState(lang+' · OpenSubtitles',language==='rus'?'RU':'EN')
         return
       }catch{if(serial!==token)return}
     }
     throw Error('track')
   }catch{if(serial===token)setState('Перевод не загрузился. Нажми на язык ещё раз или выбери файл.','!')}
 }
 for(const btn of options)btn.onclick=()=>{
   file=null;items=[];language=btn.dataset.lang
   try{localStorage.setItem(languageKey,language)}catch{}
   select()
 }
 track.onchange=()=>select(Number(track.value))
 $('ccFile').onclick=()=>$('ccInput').click()
 $('ccInput').onchange=()=>{
   const candidate=$('ccInput').files[0]
   $('ccInput').value=''
   if(!candidate)return
   if(candidate.size>2e6){status.textContent='Выбери файл до 2 МБ.';return}
   file=candidate;select()
 }
 return {clear,load(x,at,source='original'){
   edition=source==='goblin'?'.goblin':''
   episode=x.art+':'+x.season+':'+x.episode
   position=at
   select()
 },time(t,event,length){
   if(length!==duration){duration=length;timing()}
   position=t
   if(event==='ended'){layer.hidden=true;return}
   if(cues.length)render()
 }}
}
