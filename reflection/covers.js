// Local, deterministic artwork. No track names are sent to image services.
;(() => {
  const covers=new Map()
  const colors=[
    ['15113b','7949bd','ff896d','ffefa7'],['071c32','16798d','4fd4b1','ffefbc'],
    ['220920','be334c','ff8153','ffe5ae'],['111633','3641ab','ad9fff','fbf4ff'],
    ['10122e','9b426f','ffad96','facab0'],['0e1e37','365da5','69c9eb','ffdb7c'],
    ['1e151d','704547','ffa358','ffffda'],['071a20','3b575c','9cc784','f6edbd']
  ]
  function seedFor(id){
    let seed=2166136261
    for(const c of String(id))seed=Math.imul(seed^c.charCodeAt(0),16777619)>>>0
    return seed
  }
  const next=seed=>(Math.imul(seed,1664525)+1013904223)>>>0
  const palette=seed=>colors[Math.floor(seed/4294967296*colors.length)].map(c=>'#'+c)
  cover.palette=id=>palette(next(seedFor(id)))
  function cover(id){
    if(covers.has(id))return covers.get(id)
    let seed=next(seedFor(id))
    const random=n=>{seed=next(seed);return Math.floor(seed*n/4294967296)}
    const [ink,mid,lite,pearl]=palette(seed)
    const style=random(5),x=115+random(160),y=100+random(77)
    const many=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('')
    const disk=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
    const rect=(x,y,w,h,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`
    const path=(d,c)=>`<path d="${d}" fill="${c}"/>`
    const stars=many(56,()=>disk(random(400),random(230),[.55,.9,1,1.3,1.6][random(5)],pearl))
    const hills=(h,c)=>path('M0 400L0 '+h+many(11,i=>`L${40*i} ${h+random(52)-26}`)+'V400Z',c)
    let drawing
    if(style===0){ // the last train
      drawing=disk(x,y,71,pearl)+hills(209,mid)+many(16,i=>{
        const top=149+random(147),left=i*27
        return rect(left,top,29,400-top,ink)+rect(left+8,top-random(48),2,56,ink)+
          many(15,j=>random(4)?'':rect(left+3+7*(j%3),top+10+10*Math.floor(j/3),4,5,lite))
      })+path('M-10 118Q190 322 440 90M-10 142Q190 338 440 126','none').replace('fill=',`stroke="${ink}" stroke-width="3" fill=`)
    }else if(style===1){ // low tide
      drawing=disk(x,180,99,pearl)+hills(212,mid)+rect(0,218,400,182,ink)+many(94,i=>{
        const w=random(49)+3
        return rect(x+random(125)-60-w/2,219+i*2,w,1.5,i<20?pearl:i<54?lite:mid)
      })+path('M0 218L44 182L85 215L176 242L0 337ZM400 231L307 267L222 368L400 400Z',ink)
    }else if(style===2){ // transit
      drawing=disk(200,191,115,mid)+disk(200,191,103,ink)+
        `<g transform="rotate(-27 200 191)" fill="none" stroke="${pearl}">${many(6,i=>`<path d="M${-8-i*8} 191a${208+i*8} ${35+i*4} 0 0 0 ${416+16*i} 0" stroke-width="${i===0?6:1.6}"/>`)}</g>`+
        disk(311,68,24,pearl)+disk(104,334,12,lite)
    }else if(style===3){ // window
      drawing=rect(0,0,400,400,ink)+`<clipPath id="w"><path d="M80 355V154a120 120 0 0 1 240 0v201Z"/></clipPath><g clip-path="url(#w)">`+
        rect(0,0,400,400,'url(#sky)')+stars+disk(x,y,57,pearl)+hills(216,mid)+hills(265,ink)+rect(0,303,400,97,lite)+many(9,i=>rect(0,306+i*6,400,1+i/2,ink))+'</g>'
    }else{
      drawing=disk(x,y,68,pearl)+hills(221,mid)+hills(251,ink)+many(13,i=>`<path d="M-20 ${339+i*6} Q122 ${188+i*17} 209 ${282+i*10} T426 ${261+i*9}" stroke="${i<4?lite:mid}" stroke-width="2" fill="none"/>`)
    }
    const svg=`<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600" viewBox="0 0 400 400"><defs><linearGradient id="sky" x2="0" y2="1"><stop stop-color="${ink}"/><stop offset=".38" stop-color="${mid}"/><stop offset=".63" stop-color="${lite}"/><stop offset="1" stop-color="${ink}"/></linearGradient></defs><rect width="400" height="400" fill="url(#sky)"/>${stars}${drawing}</svg>`
    const url='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg)
    if(covers.size>=120)covers.delete(covers.keys().next().value)
    covers.set(id,url)
    return url
  }
  window.RfCover=cover
})()
