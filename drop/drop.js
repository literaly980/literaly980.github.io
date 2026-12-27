const $=id=>document.getElementById(id)
const themes=[['Index','#ff4927','#181412','Веб-студия'],['Orbit','#4826ce','#d7fe54','Разработчик'],['Folio','#123f36','#ffe4b2','Фотограф']]
function art(i){
 return '<svg viewBox="-110 -110 220 220" aria-hidden="true">'+Array.from({length:24},(_,n)=>'<ellipse rx="'+[95-n*3,98,55][i]+'" ry="'+[95-n*3,36,13][i]+'" cx="'+(i===2?44:0)+'" transform="rotate('+(n*(i===1?6:15))+')" stroke="'+themes[i][2]+'" stroke-width="2" fill="'+(i===2?themes[i][2]:'none')+'"/>').join('')+'</svg>'
}
const defaults={name:'Forma',role:'Дизайн и разработка сайтов',about:'Работаю с небольшими командами. Собираю визуальный стиль, проектирую страницы и довожу сайт до запуска.',works:'Mono — каталог мебели\nEcho — фестиваль музыки\nStudio 12 — портфолио архитектора',price:'1490',handle:''}
let i=0,shop=false
const key='drop.studio.1',keys=Object.keys(defaults)
let saved={}
try{saved=JSON.parse(localStorage.getItem(key))||{}}catch{}
if([0,1,2].includes(saved.i))i=saved.i
$('themes').innerHTML=themes.map(([name,color,ink,type],n)=>'<button class="theme"><div class="art" style="background:'+color+'">'+art(n)+'<span>'+name+'</span></div><div class="row"><small>'+type+'</small><b>0'+(n+1)+'</b></div></button>').join('')
const esc=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const handle=()=>$('handle').value.trim().replace(/^@/,'')
const valid=()=>/^[a-z][a-z0-9_]{4,31}$/i.test(handle())
function render(store){
 const [title,bg,ink]=themes[i],get=k=>esc($(k).value.trim()),name=get('name')||title
 const price=Number($('price').value).toLocaleString('ru')+' ₽'
 const label=store?'Заказать за '+price:'Написать мне ↗'
 const contact=valid()?'<a href="https://t.me/'+handle()+'?text='+encodeURIComponent(store?'Хочу заказать шаблон '+title+' за '+price:'Привет! Хочу обсудить проект.')+'" target="_blank" rel="noopener">'+label+'</a>':store?'<small>Укажи Telegram для заказов</small>':''
 const rows=store?['Адаптивная вёрстка','Один HTML-файл с исходным кодом','Передача после согласования в Telegram']:get('works').split('\n').filter(Boolean)
 return '<!doctype html><html lang="ru"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'+name+' / '+title+'</title><style>*{box-sizing:border-box}body{margin:0;background:'+bg+';color:'+(i?ink:'#131313')+';font:18px Arial;overflow-wrap:anywhere;padding:4vw 6vw}header,section{display:flex;align-items:center;justify-content:space-between;gap:3vw}header{font:bold 14px monospace;border-bottom:1px solid;padding:15px 0}section{min-height:55vh;padding:5vw 0;'+['','flex-direction:row-reverse','text-align:center;flex-direction:column-reverse'][i]+'}svg{width:35%;flex:none}h1{font:'+['900 10vw/.88 Arial','bold 8vw/1 monospace','italic 11vw/.96 Georgia'][i]+';letter-spacing:-.08em;margin:0}h2{font-size:clamp(24px,4vw,70px);letter-spacing:-.05em;margin:24px 0}p{line-height:1.5;max-width:48ch;white-space:pre-line}article{padding:24px 0;border-top:1px solid;font-size:clamp(21px,3vw,54px)}small{font:14px monospace}a{display:inline-block;background:'+ink+';color:'+bg+';padding:16px 24px;border-radius:'+(i?'60px':'0')+';text-decoration:none;font-weight:bold;margin:16px 0}footer{margin-top:42px}@media(max-width:620px){section{flex-direction:column-reverse;align-items:stretch}svg{width:58%;margin:auto}h1{font-size:16vw}}</style><header><b>'+name+'</b><span>'+title+' / 0'+(i+1)+'</span></header><section><div><h1>'+(store?title:name)+'</h1><h2>'+(store?'Шаблон портфолио':get('role'))+'</h2><p>'+(store?'Готовый сайт для своих работ. Меняй тексты и контакты в любом редакторе кода.':get('about'))+'</p>'+contact+'</div>'+art(i)+'</section><footer>'+(store?'В комплекте':'Избранные работы')+'</footer>'+rows.map((r,j)=>'<article><small>'+String(j+1).padStart(2,'0')+' / </small>'+r+'</article>').join('')+'</html>'
}
function update(){
 $('message').textContent=''
 try{localStorage.setItem(key,JSON.stringify({i,...Object.fromEntries(keys.map(k=>[k,$(k).value]))}))}catch{$('message').textContent='Браузер блокирует сохранение черновика'}
 document.querySelectorAll('.theme').forEach((b,n)=>b.setAttribute('aria-pressed',n===i))
 $('site').setAttribute('aria-pressed',!shop)
 $('shop').setAttribute('aria-pressed',shop)
 $('preview').srcdoc=render(shop)
}
function init(data){keys.forEach(k=>{$(k).value=data[k]??defaults[k];$(k).oninput=update});update()}
document.querySelectorAll('.theme').forEach((b,n)=>b.onclick=()=>{i=n;update()})
$('reset').onclick=()=>{if(confirm('Вернуть пример вместо текущего черновика?')){i=0;shop=false;init(defaults)}}
$('size').onclick=()=>{$('size').textContent=$('window').classList.toggle('phone')?'Во всю ширину':'Вид телефона'}
$('site').onclick=()=>{shop=false;update()}
$('shop').onclick=()=>{shop=true;update()}
function download(store){
 if((store||handle())&&!valid()){$('handle').focus();$('message').textContent='Укажи Telegram в формате @username';return}
 if(store&&(!$('price').value||!$('price').reportValidity())){$('message').textContent='Проверь цену';return}
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([render(store)],{type:'text/html;charset=utf-8'}))
 a.download=store?'store.html':'index.html';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
$('store').onclick=()=>download(true)
$('download').onclick=()=>download(false)
init(saved)
