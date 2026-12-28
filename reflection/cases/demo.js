const stage=document.querySelector('.stage'), modal=document.querySelector('dialog'), full=modal.querySelector('img')
let view=matchMedia('(max-width:650px)').matches?'mobile':'pc'
function show(mode){
 stage.dataset.view=mode
 document.querySelectorAll('[data-mode]').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.mode===mode))
}
function enlarge(m){
 view=m
 const img=stage.querySelector(m==='pc'?'.desk img':'.mobile img')
 full.src=img.src;full.alt=img.alt
 modal.classList.remove('expanded')
 modal.querySelector('small').textContent=m==='pc'?'Экран ПК':'Экран телефона'
 if(!modal.open)modal.showModal()
 modal.scrollTop=modal.scrollLeft=0
}
document.querySelectorAll('[data-mode]').forEach(btn=>btn.onclick=()=>show(btn.dataset.mode))
stage.querySelector('.desk').onclick=()=>enlarge('pc')
stage.querySelector('.mobile').onclick=()=>enlarge('mobile')
document.querySelector('.zoom').onclick=()=>enlarge(stage.dataset.view==='all'?view:stage.dataset.view)
modal.querySelector('button').onclick=()=>enlarge(view==='mobile'?'pc':'mobile')
modal.querySelector('button:last-child').onclick=()=>modal.close()
full.onclick=()=>modal.classList.toggle('expanded')
