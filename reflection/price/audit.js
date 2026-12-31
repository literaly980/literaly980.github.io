'use strict';
function analyse(table,map,label,strict=false){
 if(map.sku==null||map.price==null||map.sku===map.price)fail('Выберите разные столбцы для артикула и цены.');
 const heads=table[0].map(clean);
 const rep=new Map(),ean=new Map(),rows=[],issues=[],byCode=new Map(),loaded=rules.filter(rule=>map[rule.field]!=null);
 function note(r,title,tip,level='check',id='',field=''){
  if(level==='stop')r.block=true;
  if(issues.length>=30000)fail('Больше 30 000 замечаний. Проверьте назначение столбцов или разбейте файл.');
  issues.push({id,level,label,line:r.line,key:r.sku,title,tip,value:field?r[field]:r.name||'',field});
 }
 for(let i=1;i<table.length;i++){
  let a=table[i];
  if(!a.some(v=>v.trim()))continue;
  let r={line:i+1,block:false};
  for(let [k,j] of Object.entries(map))r[k]=a[j]??'';
  r.key=r.sku.trim().normalize('NFC');if(!strict)r.key=r.key.toUpperCase();
  r.num=amount(r.price);
  const head=table[0][map.price];
  const base=/₽|\bRUB\b|руб/i.test(head)?'RUB':/€|\bEUR\b/i.test(head)?'EUR':/\$|\bUSD\b/i.test(head)?'USD':'';
  r.currency=currency(r.cur)||moneyCode(r.price)||base;
  if(base&&base!==r.currency)note(r,'Валюта не совпадает с заголовком','Сверьте валюту в шапке и в строке.','stop','headCurrency');
  if(r.key)rep.set(r.key,(rep.get(r.key)||0)+1);
  if(r.ean&&codeShape(r.ean)){
   let x=codeDigits(r.ean);
   if(!ean.has(x))ean.set(x,new Set());
   ean.get(x).add(r.key)
  }
  if(a.length>heads.length&&a.slice(heads.length).some(x=>x.trim()))note(r,'Лишняя ячейка за заголовком','Сверьте разделители и число колонок.','stop','extra');
  if(clean(r.sku)===heads[map.sku]&&clean(r.price)===heads[map.price])note(r,'Заголовок среди товаров','Удалите повторную шапку.','stop','header');
  if([r.sku,r.price,r.name].some(v=>/^#(?:N\/A|Н\/Д|REF!|ССЫЛКА!|VALUE!|ЗНАЧ!|DIV\/0!|ДЕЛ\/0!)/i.test(v||'')))note(r,'Ошибка Excel','Проверьте исходные ссылки и формулы.','stop','excel');
  rows.push(r)
 }
 for(let r of rows){
  const ctx={rep:rep.get(r.key)||0,shared:(ean.get(codeDigits(r.ean||''))?.size||0)>1,kg:['вес кг','масса кг'].includes(heads[map.weight])};
  for(let a of loaded)if(a.test(r,ctx)){
   note(r,a.title,a.tip,a.level,a.id,a.field);
   if(a.id==='dup')issues.at(-1).value=[r.price,r.currency,r.unit].filter(Boolean).join(' · ')||'Цена не указана'
  }
  if(r.key)byCode.set(r.key,r)
 }
 if(!rows.length)fail('Нет строк с данными.');
 return {rows,issues,byCode,loaded:loaded.length}
}
const unit=s=>({штука:'шт',штук:'шт',pcs:'шт',килограмм:'кг',kg:'кг',литр:'л'})[clean(s)]||clean(s);
function compare(a,b){
 let items=[],groups=new Map(),blocked=0;
 for(let key of new Set([...a.byCode.keys(),...b.byCode.keys()])){
  let x=a.byCode.get(key),y=b.byCode.get(key),cur=y?.currency||x?.currency||'';
  let o={key,name:y?.name||x?.name||'',a:x?.num,b:y?.num,cur,from:x?.line,to:y?.line,tag:[],delta:null,pct:null};
  if(x?.block||y?.block){blocked++;continue}
  o.sides=[x,y].map(r=>r?{line:r.line,price:r.num,unit:r.unit?.trim()||'',currency:r.currency}:null);
  if(!x)o.status='Новый';
  else if(!y)o.status='Исчез';
  else if(x.currency!==y.currency)o.status='Валюта';
  else if(unit(x.unit)!==unit(y.unit))o.status='Единицы';
  else{
   o.delta=(Math.round(y.num*100)-Math.round(x.num*100))/100;o.pct=o.delta*100/x.num;
   o.status=o.delta>0?'Дороже':o.delta<0?'Дешевле':'Без изменений';
   let t=groups.get(cur)||{delta:0,n:0};t.delta+=Math.round(o.delta*100);t.n++;groups.set(cur,t);
   if(x.name&&y.name&&clean(x.name)!==clean(y.name))o.tag.push('Сменилось название');
   if(x.ean&&y.ean&&codeDigits(x.ean)!==codeDigits(y.ean))o.tag.push('Сменился штрихкод');
   let old=amount(x.stock),stock=amount(y.stock);
   if(old>0&&stock===0)o.tag.push('Закончился');
   if(old===0&&stock>0)o.tag.push('Снова в наличии');
   if(old>=0&&stock>=0&&old!==stock)o.stock=stock-old
  }
  items.push(o)
 }
 return {items,groups,blocked}
}
function reportCSV(lines){
 return '\ufeff'+lines.map(line=>line.map(x=>{
  let s=String(x??'');if(typeof x!=='number'&&/^[\s\u200b\ufeff]*[=+@\-]/.test(s))s="'"+s;
  return '"'+s.replaceAll('"','""')+'"'
 }).join(';')).join('\r\n')
}
function economics(x){
 let {price,hours,fee,cost,tax,goal,target,capacity,edits}=x;
 for(let n of Object.values(x))if(!Number.isFinite(n)||n<0||n>1e8)fail('Заполните все поля неотрицательными числами до 100 млн.');
 if(hours<=0||price<=0||fee+tax>=100||capacity>168)fail('Нужны цена и часы больше нуля, удержания ниже 100% и до 168 часов в неделю.');
 let k=(100-fee-tax)/100,net=price*k-cost,time=hours+edits,orders=Math.floor(capacity*4/time);
 return {net,rate:net/time,fees:price*fee/100,taxes:price*tax/100,min:Math.ceil((target*time+cost)/k),zero:Math.ceil(cost/k),orders,possible:orders*net,needed:net>0?Math.ceil(goal/net):null,margin:net*100/price,buffer:target>0?net/target-time:null}
}
