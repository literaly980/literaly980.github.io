// Stored scores stay on the original 0–10 scale for older clients and exports.
;(() => {
  const values=[2,5,9]
  const words=['Плохо','Норм','Хорошо']
  const index=n=>n<=0?-1:n<=3?0:n<=7?1:2
  function group(value,change,label='Оценка'){
    const line=document.createElement('div')
    line.className='rfFeeling'
    line.setAttribute('role','group')
    line.setAttribute('aria-label',label)
    const buttons=words.map((word,i)=>{
      const b=document.createElement('button')
      b.type='button'
      b.textContent=word
      b.onclick=()=>{
        const next=i===index(value)?0:values[i]
        if(change(next)!==false)draw(next)
      }
      b.onkeydown=e=>{
        if(!['ArrowLeft','ArrowRight'].includes(e.key))return
        e.preventDefault()
        buttons[(i+(e.key==='ArrowRight'?1:2))%3].focus()
      }
      line.append(b)
      return b
    })
    function draw(n){
      value=n
      buttons.forEach((b,i)=>{
        const on=i===index(value)
        b.setAttribute('aria-pressed',String(on))
        b.title=on?'Нажми ещё раз, чтобы снять оценку':words[i]
      })
    }
    draw(value)
    return line
  }
  function counts(scores){
    return words.map((word,i)=>({word,n:scores.filter(s=>index(s)===i).length,color:['#ff846b','#ffd37a','#8cede0'][i]}))
  }
  const summary=scores=>counts(scores).reverse().filter(c=>c.n).map(c=>c.word+' · '+c.n).join('   /   ')
  window.RfFeeling={group,counts,summary,label:score=>words[index(score)]||'Без оценки'}
})()
