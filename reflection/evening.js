// Select one activity from the owner's already filtered, personalized lists.
;(() => {
  const moods={
    any:{name:'Любой настрой'},
    calm:{name:'Расслабиться',tags:['casual','simulation','sandbox','family','romance','music','comedy','explore','animation'],avoid:['drama','thriller','horror','survival','action','dark','crime','psychological','mystery','shooter'],music:['вечер','ночь','библиотека','дождь','зима','инди']},
    laugh:{name:'Посмеяться',tags:['comedy','social'],music:[]},
    rush:{name:'Драйв',tags:['action','racing','shooter','arcade','roguelike','survival','sports'],music:['панк','гитары','поп']},
    mystery:{name:'Интрига',tags:['mystery','crime','thriller','psychological','puzzle','horror'],music:[]}
  }
  const clock=min=>min<60?min+' мин':Math.floor(min/60)+' ч'+(min%60?' '+min%60+' мин':'')
  function options(buckets,library,mood,minutes){
    const prefs=moods[mood], pool=[]
    if(!prefs||!Number.isFinite(minutes)||minutes<0)return pool
    const weight=c=>Math.max(-3,Math.min(3,c.score||0))
    for(const c of buckets.slice(0,3).flat()){
      const tags=c.tags
      if(c.mood&&mood!=='any'&&c.mood!==mood)continue
      if(!c.mood&&prefs.avoid?.some(t=>tags.includes(t)))continue
      const matches=prefs.tags?.filter(t=>tags.includes(t))
      if(!c.mood&&matches&&!matches.length)continue
      const relevance=weight(c)+Math.min(2,matches?.length||0)*.35
      if(minutes===0){
        if(c.record)pool.push({c,score:relevance,detail:c.minutes?(c.kind===1?'Серия ≈ ':'')+clock(c.minutes):'Без лимита'})
        continue
      }
      if(c.kind===2){
        // A session budget, never a promise about completing a game.
        const quick=tags.some(t=>['arcade','puzzle','casual','racing','platform','social'].includes(t))
        if(minutes<30&&!quick)continue
        if(minutes<60&&tags.some(t=>['openworld','strategy','rpg'].includes(t)))continue
        const score=relevance+(minutes<60 ? .6 : 0)+(quick&&minutes<=30 ? .5 : 0)
        pool.push({c,score,detail:'На игру · '+clock(minutes)})
      }else if(c.minutes>0&&c.minutes<=minutes){
        const score=relevance+2.3*c.minutes/minutes+(c.kind===0 ? .85 : .65)
        const detail=c.kind===1?'Серия ≈ '+clock(c.minutes):clock(c.minutes)
        pool.push({c,score,detail})
      }
    }
    if(minutes>0&&library&&buckets[3]?.length){
      const seconds=minutes*60
      const tracks=buckets[3].filter(c=>{
        const t=library.tracks[c.id]
        return t&&Number.isInteger(t.durationSeconds)&&t.durationSeconds>0&&t.durationSeconds<=seconds&&
          (!prefs.music||prefs.music.includes(t.style))
      })
      // Build finite queues. Keep the listening modes separate and avoid consecutive artists.
      const songs=[...tracks]
      while(songs.length){
        const first=songs.shift(), t=library.tracks[first.id]
        let used=t.durationSeconds,artist=first.alt
        const queue=[first.id]
        while(used<seconds){
          const fits=x=>{
            const u=library.tracks[x.id]
            return u.mode===t.mode&&used+u.durationSeconds<=seconds
          }
          let i=songs.findIndex(x=>x.alt!==artist&&fits(x))
          if(i<0)i=songs.findIndex(fits)
          if(i<0)break
          const next=songs.splice(i,1)[0]
          queue.push(next.id);artist=next.alt;used+=library.tracks[next.id].durationSeconds
        }
        const score=weight(first)+used/seconds*2+(minutes<=15 ? 2 : minutes<=30 ? .7 : -.6)
        const plural=queue.length%100>=11&&queue.length%100<=14?'треков':({1:'трек',2:'трека',3:'трека',4:'трека'})[queue.length%10]||'треков'
        const detail=(queue.length>1?queue.length+' '+plural+' · ':'')+clock(Math.ceil(used/60))
        pool.push({c:first,score,detail,queue,seconds:used})
      }
    }
    return pool.sort((a,b)=>b.score-a.score)
  }
  function mount({block,visible,getData,show,notify}){
    const head=block.querySelector('.eveTitle')
    const title=head.querySelector('strong'),sub=head.querySelector('span')
    const moodsBox=block.querySelector('.eveMoods'),times=block.querySelector('.eveTimes')
    const initial=title.textContent,initialSub=sub.textContent
    let choice=null,duration=0,previous='',lastType=-1,waiting=false
    const seen=new Set()
    function step(id,focus=true){
      waiting=false
      choice=id
      moodsBox.hidden=!!id;times.hidden=!id
      block.classList.toggle('choosing',!!id)
      title.textContent=id?'Сколько времени?':initial
      sub.textContent=id?'← '+moods[id].name:initialSub
      head.setAttribute('aria-label',id?'Назад к настроению':initial+' · '+initialSub)
      if(focus)(id?times:moodsBox).querySelector('button').focus({preventScroll:true})
    }
    function offer(another=false){
      if(!visible()||!choice)return
      const data=getData()
      if(data.loading&&!another){
        waiting=true;sub.textContent='Подбираю…';return
      }
      waiting=false
      sub.textContent='← '+moods[choice].name
      const rows=options(data.buckets,data.library,choice,duration)
      if(!rows.length){
        if(data.plansOnly)data.noMatch()
        else notify('Нет совпадений. Выбери другое время или настроение.')
        return
      }
      let fresh=rows.filter(x=>!seen.has(x.c.key))
      if(!fresh.length){seen.clear();fresh=rows.filter(x=>x.c.key!==previous)}
      const best=(another&&fresh.find(x=>x.c.kind!==lastType&&x.score>=fresh[0].score-2.5))||fresh[0]||rows[0]
      previous=best.c.key;lastType=best.c.kind
      seen.add(previous)
      show(best,moods[choice].name,rows.length>1?()=>offer(true):null)
    }
    head.onclick=()=>step(choice?null:'any')
    moodsBox.onclick=e=>{
      const id=e.target.closest('button')?.dataset.mood
      if(id)step(id)
    }
    times.onclick=e=>{
      const b=e.target.closest('button')
      if(!b)return
      duration=Number(b.dataset.minutes)
      offer()
    }
    block.onkeydown=e=>{
      if(e.key==='Escape'&&choice){e.preventDefault();step(null)}
    }
    return {
      update(){if(waiting&&!getData().loading)offer()},
      clear(){step(null,false);seen.clear();previous='';lastType=-1}
    }
  }
  window.RfEvening={options,mount}
})()
