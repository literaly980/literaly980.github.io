'use strict';
const byId=id=>document.getElementById(id);
const input=byId('start');
let committed=stage54('19:30'),version=1;
const show=(text,err=false)=>{
  byId('hint').textContent=text;
  byId('hint').classList.toggle('error',err);
};
function view(plan) {
  const list=byId('rows');
  list.replaceChildren();
  plan.rows.forEach(([name,time],i)=>{
    const line=document.createElement('div'), label=document.createElement('span'), old=document.createElement('s'), now=document.createElement('b');
    label.textContent=name; now.textContent=time;
    if(committed.rows[i][1]!==time)old.textContent=committed.rows[i][1];
    if(i===2)line.className='focus';
    line.append(label,old,now);list.append(line);
  });
}
function preview(){
  byId('notice').textContent='';
  try {
    const next=stage54(input.value);
    const diff=next.minutes-committed.minutes;
    view(next);byId('apply').disabled=false;
    byId('csv').disabled=byId('copy').disabled=Boolean(diff);
    input.removeAttribute('aria-invalid');
    show(diff?'Предпросмотр · '+(diff>0?'+':'−')+Math.abs(diff)+' мин. Обновите план, чтобы применить.':'План актуален. Для проверки измените время.');
    return next;
  }catch(e){
    show(e.message,true);input.setAttribute('aria-invalid','true');
    view(committed);byId('apply').disabled=byId('csv').disabled=byId('copy').disabled=true;
  }
}
function draw(){
  byId('poster').textContent=committed.start;
  byId('message').textContent=committed.brief;
  byId('state').textContent=version===1?'Исходный план':'План обновлён · версия '+version;
  byId('csv').disabled=byId('copy').disabled=byId('apply').disabled=false;
  view(committed);
}
input.addEventListener('input',preview);
input.addEventListener('change',preview);
byId('add').onclick=()=>{
  const delta=Number.isFinite(input.valueAsNumber)?input.valueAsNumber/60000:committed.minutes;
  input.value=clock54(Math.min(1439,delta+30));preview();
};
byId('apply').onclick=()=>{
  const plan=preview();if(!plan)return;
  if(plan.start===committed.start){show('Без изменений. Второй записи не появилось.');return;}
  committed=plan;version++;draw();show('Время изменено на афише и в сообщении.');
};
byId('reset').onclick=()=>{
  input.value='19:30';committed=stage54(input.value);version=1;preview();draw();show('Восстановлен исходный план.');
};
byId('csv').onclick=()=>{
  const data=[['Код','Дата','Этап','Время МСК'],...committed.rows.map(row=>[committed.id,'14 августа',...row])];
  const csv=data.map(row=>row.map(field=>'"'+field.replaceAll('"','""')+'"').join(';')).join('\r\n');
  const link=document.createElement('a'); link.download='echo-plan.csv';
  link.href=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
  link.click();setTimeout(()=>URL.revokeObjectURL(link.href),3000);
};
byId('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(committed.brief);byId('notice').textContent='Скопировано. Отправка вручную.';}
  catch{byId('notice').textContent='Выделите текст выше и скопируйте вручную.';}
};
for(let i=0;i<38;i++){
 const path=document.createElementNS('http://www.w3.org/2000/svg','path');
 const y=70+i*5.6;
 path.setAttribute('d','M -25 '+y+' C 42 '+(y+70)+' 72 '+(y-110)+' 144 '+(y-1.6*i)+' S 241 '+(y+110-4*i)+' 275 '+(y-24)+' S 341 '+(y-105+3*i)+' 428 '+(y+10));
 byId('sound').append(path);
}
draw();