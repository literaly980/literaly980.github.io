// Matching is local. The catalog has no diary fields and never receives search seeds.
;(() => {
  const clean=s=>String(s||'').toLocaleLowerCase('ru').replace(/ё/g,'е').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^\p{L}\d]/gu,'')
  const label={crime:'Криминал',dark:'Чёрный юмор',drama:'Драма',thriller:'Триллер',mystery:'Тайны',indie:'Инди',psychological:'Психология',horror:'Хоррор',comedy:'Комедия',story:'Сюжет',music:'Музыка',rpg:'Ролевые игры',strategy:'Стратегия',shooter:'Шутер',survival:'Выживание',scifi:'Фантастика',action:'Экшен',biography:'Биография',adventure:'Приключения',romance:'Романтика',fantasy:'Фэнтези',animation:'Анимация',family:'Семейное',history:'История',documentary:'Документальное',western:'Вестерн',puzzle:'Головоломки',platform:'Платформер',racing:'Гонки',sandbox:'Песочница',simulation:'Симулятор',openworld:'Открытый мир',atmosphere:'Атмосфера',explore:'Исследования',pixel:'Пиксельная графика',casual:'Казуальные',arcade:'Аркада',roguelike:'Рогалик',social:'Для компании',soundtrack:'Саундтрек'}
  const hash=s=>{
    let h=2166136261
    for(const c of s)h=Math.imul(h^c.charCodeAt(0),16777619)
    return (h>>>0)/4294967296
  }
  const impact=n=>!n?0:n<4?-2.4:n<8?.35:1.55
  const byName=(kind,name)=>kind+'-'+clean(name)
  const artist=t=>clean(t.artist.split(/, | & | feat\.? /i)[0])
  const sameSong=t=>clean(t.artist+' '+t.title)
  // The diary also stores an empty string when an entry has no artwork.
  const posterId=r=>r.pickId||r.steam||String(r.poster||'').match(/\/(tt\d{5,12})\/|\/apps\/(\d+)\//)?.slice(1).find(Boolean)
  const traits={триллер:'thriller',ужас:'horror',хоррор:'horror',комеди:'comedy',мистик:'mystery',драм:'drama',детектив:'mystery',криминал:'crime',выжива:'survival',фантаст:'scifi',шутер:'shooter',сюжет:'story',стратег:'strategy',головолом:'puzzle',психолог:'psychological'}
  function rank({catalog,library,entries,ratings,shows,blocked,day,plansOnly=false}){
    const cards=new Map(),index=new Map(),avoid=new Set(),knownNames=new Set()
    for(const [kind,id,name,tags,alias,year,minutes] of catalog){
      const key=kind+'-'+id
      if(cards.has(key))continue
      const item={kind,id,key,name,alias,year,minutes,tags,alt:tags.map(g=>label[g]).filter(Boolean).slice(0,2).join(' · ')}
      cards.set(key,item)
      for(const n of [name,alias])if(n)index.set(byName(kind,n),item)
    }
    const seeds=[],plans=[]
    for(const r of [...entries,...shows]){
      const key=byName(r.kind,r.name)
      knownNames.add(key)
      const id=posterId(r)
      const item=(id&&cards.get(r.kind+'-'+id))||index.get(key)
      if(id)avoid.add(r.kind+'-'+id)
      if(item)avoid.add(item.key)
      const tags=item?.tags||(Array.isArray(r.pickTags)?r.pickTags:null)||Object.entries(traits).filter(([w])=>String(r.review||'').toLowerCase().includes(w)).map(([,g])=>g)
      if(plansOnly&&r.stage===0&&!r.played){
        const validId=r.kind===2?/^\d+$/:/^tt\d+$/
        const code=item?.id||(validId.test(id)?String(id):'')
        plans.push({...item,kind:r.kind,id:code,name:r.name,key:'plan-'+(item?.key||key),record:r,
          tags,alt:item?.alt||tags.map(t=>label[t]).filter(Boolean).slice(0,2).join(' · '),
          minutes:r.planMinutes||item?.minutes,mood:r.planMood})
      }
      if(r.score&&tags.length)seeds.push({kind:r.kind,name:r.name,tags,value:impact(r.score)})
    }
    const buckets=[[],[],[],[]]
    for(const item of plansOnly?plans:cards.values()){
      const {kind,key,name,alias,tags}=item
      if(!plansOnly&&(avoid.has(key)||blocked(key)||knownNames.has(byName(kind,name))||alias&&knownNames.has(byName(kind,alias))))continue
      let score=0,best=0
      for(const seed of seeds){
        const common=tags.filter(g=>seed.tags.includes(g))
        if(!common.length)continue
        const power=common.reduce((n,g)=>n+(['drama','action','indie','adventure'].includes(g) ? .5 : 1),0)
        const link=kind===seed.kind?1:kind<2&&seed.kind<2 ? .78 : .30
        const w=link*seed.value*power/Math.sqrt(Math.max(2,tags.length))
        score+=w
        if(w>best){
          best=w;item.source=seed.name
          item.common=common.map(g=>label[g]).filter(Boolean).slice(0,2).join(' · ')
        }
      }
      item.reason=item.source?'По оценке «'+item.source+'»':'Новое для тебя'
      item.score=score+hash(day+key)*.72
      buckets[kind].push(item)
    }
    if(library&&!plansOnly){
      const {tracks,saved=[],hidden=[],recent=[]}=library
      const played=new Set([...saved,...hidden,...recent,...ratings.map(r=>r.id)])
      const avoidSongs=new Set([...played].filter(i=>tracks[i]).map(i=>sameSong(tracks[i])))
      const influences=ratings.filter(r=>tracks[r.id]).map(r=>[tracks[r.id],impact(r.score)])
      const recommended=new Set(library.modes.flatMap(m=>m.recommendations||[]))
      for(const [id,t] of Object.entries(tracks)){
        const key='3-'+id
        if(played.has(id)||avoidSongs.has(sameSong(t))||blocked(key))continue
        avoidSongs.add(sameSong(t))
        let score=0,best=0,source=''
        for(const [other,w] of influences){
          const a=artist(other)===artist(t)
          const b=other.style&&other.style===t.style
          const v=w*((a?2:0)+(b?1:0)+(other.mode===t.mode ? .55 : 0))
          score+=v
          if(v>best){best=v;source=other.title}
        }
        const mode=library.modes.find(m=>m.id===t.mode)?.title
        if(recommended.has(id))score+=.2
        buckets[3].push({key,id,name:t.title,kind:3,alt:t.artist,audio:!!t.audio,source,common:mode,
          reason:source?'По оценке «'+source+'»':mode||'Ещё не звучало',score:score+hash(day+key)*.75})
      }
    }
    // Change the lead pick each day within a shortlist of comparably relevant titles.
    const daily=Math.floor(Date.parse(day)/86400000)||0
    for(const bucket of buckets){
      bucket.sort((a,b)=>b.score-a.score||a.key.localeCompare(b.key))
      if(bucket.length<2)continue
      const top=bucket.slice(0,6).filter(c=>c.score>=bucket[0].score-1.25&&!!c.source===!!bucket[0].source)
      if(top.length>1){
        top.sort((a,b)=>a.key.localeCompare(b.key))
        const lead=top[daily%top.length]
        bucket.splice(bucket.indexOf(lead),1)
        bucket.unshift(lead)
      }
    }
    return buckets
  }
  window.RfPicks={rank}
})()
