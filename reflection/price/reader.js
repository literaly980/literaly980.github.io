'use strict';
const MAXROW=10001,MAXCOL=80,MAXCELL=180000,MAXFILE=5*1024*1024;
function fail(msg){throw Error(msg)}
function checkTable(rows){
 while(rows.length&&!rows[0].some(c=>c.trim()))rows.shift();
 if(rows.length<2||!rows.slice(1).some(r=>r.some(c=>c.trim())))fail('Нужны шапка и хотя бы одна строка данных.');
 if(rows[0].length<2)fail('Нужны два столбца. Для CSV подойдут табуляция, точка с запятой, запятая или |.');
 if(rows.length>MAXROW||rows.some(r=>r.length>MAXCOL))fail('Максимум 10 000 строк и 80 столбцов. Выберите часть таблицы.');
 if(rows.flat().length>MAXCELL)fail('Уберите лишние столбцы. Лимит 180 000 ячеек.');
 return rows;
}
function csv(text,sep){
 text=text.replace(/^\ufeff/,'').replace(/\r\n?/g,'\n');
 if(text.length>MAXFILE)fail('Вставьте до 5 МБ текста.');
 let directive=text.match(/^sep=(.)\n/i); if(directive){sep=directive[1];text=text.slice(6)}
 if(!sep){
  let header=text.trimStart().split('\n')[0].replace(/"(?:[^"]|"")*"/g,'');
  sep=['\t',';',',','|'].sort((a,b)=>header.split(b).length-header.split(a).length)[0];
 }
 let rows=[],r=[],word='',q=false,n=0;
 for(let i=0;i<=text.length;i++){
  let c=text[i]??'\n';
  if(c==='"'&&(q||word==='')){
   if(q&&text[i+1]==='"'){word+='"';i++}else q=!q;
  }else if(!q&&(c===sep||c==='\n')){
   r.push(word);word='';
   if(++n>MAXCELL||r.length>MAXCOL)fail('Слишком много ячеек или неверный разделитель.');
   if(c==='\n'){if(i!==text.length||r.length>1||r[0])rows.push(r);r=[];if(rows.length>MAXROW)fail('Больше 10 000 строк. Разбейте файл на части.')}
  }else word+=c;
 }
 if(q)fail('Не закрыта кавычка. Проверьте последнюю строку или сохраните CSV заново.');
 return checkTable(rows)
}
function decode(buf){
 let b=new Uint8Array(buf);
 if(b[0]===255&&b[1]===254)return new TextDecoder('utf-16le').decode(b);
 if(b[0]===254&&b[1]===255)return new TextDecoder('utf-16be').decode(b);
 if(b.includes(0))fail('Похоже на бинарный файл. Пересохраните как XLSX или CSV.');
 try{return new TextDecoder('utf-8',{fatal:true}).decode(b)}catch{return new TextDecoder('windows-1251').decode(b)}
}
async function workbook(buf){
 const view=new DataView(buf),u16=p=>view.getUint16(p,true),u32=p=>view.getUint32(p,true),utf=new TextDecoder();
 const zip=new Map(),limit=20*1024*1024;
 let p=buf.byteLength-22;
 while(p>=0&&p>=buf.byteLength-65557&&u32(p)!==0x06054b50)p--;
 if(p<0||p<buf.byteLength-65557)fail('Невозможно прочитать XLSX. Уберите пароль или сохраните в CSV.');
 let count=u16(p+10);if(count>1200)fail('Слишком сложная книга. Экспортируйте нужный лист в CSV.');
 p=u32(p+16);
 for(let i=0;i<count;i++){
  if(u32(p)!==0x02014b50||u16(p+8)&1)fail('Архив повреждён или зашифрован.');
  let len=u16(p+28),name=utf.decode(buf.slice(p+46,p+46+len));
  zip.set(name,{pos:u32(p+42),size:u32(p+20),full:u32(p+24),method:u16(p+10)});
  p+=46+len+u16(p+30)+u16(p+32)
 }
 async function xml(file){
  const f=zip.get(file);if(!f)fail('Нет листа с данными. Сохраните нужный лист как CSV.');
  const start=f.pos+30+u16(f.pos+26)+u16(f.pos+28);
  if(f.full>limit||start+f.size>buf.byteLength)fail('Слишком большой лист или повреждённая книга.');
  let stream=new Blob([buf.slice(start,start+f.size)]).stream();
  if(f.method===8)stream=stream.pipeThrough(new DecompressionStream('deflate-raw'));
  else if(f.method!==0)fail('Сжатие не поддерживается. Используйте CSV.');
  let reader=stream.getReader(),data=new Uint8Array(f.full),offset=0;
  try{while(true){let {done,value}=await reader.read();if(done)break;if(offset+value.length>f.full)fail('Неверный размер листа.');data.set(value,offset);offset+=value.length}}finally{reader.cancel().catch(()=>{})}
  if(offset!==f.full)fail('Неполный файл.');
  const raw=utf.decode(data);if(/<!DOCTYPE|<!ENTITY/i.test(raw))fail('Неподдерживаемый XML.');
  let doc=new DOMParser().parseFromString(raw,'application/xml');
  if(doc.querySelector('parsererror'))fail('Проверьте формат книги.');return doc
 }
 const all=(el,tag)=>Array.from(el.getElementsByTagNameNS('*',tag));
 const book=await xml('xl/workbook.xml'),rels=await xml('xl/_rels/workbook.xml.rels');
 const links=new Map(all(rels,'Relationship').filter(e=>!e.getAttribute('TargetMode')).map(e=>[e.getAttribute('Id'),e.getAttribute('Target')]));
 const sheets=all(book,'sheet').filter(e=>!['hidden','veryHidden'].includes(e.getAttribute('state'))).map(e=>{
  let target=links.get(e.getAttribute('r:id')||e.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','id'))||'';
  return {name:e.getAttribute('name'),path:target.startsWith('/')?target.slice(1):'xl/'+target}
 }).filter(x=>/^xl\/worksheets\/[^/]+\.xml$/.test(x.path));
 if(!sheets.length)fail('Нет видимых листов.');
 const rich=e=>all(e,'t').map(n=>n.textContent).join('');
 let ss=zip.has('xl/sharedStrings.xml')?all(await xml('xl/sharedStrings.xml'),'si').map(rich):[];
 return {names:sheets.map(x=>x.name),read:async n=>{
  let doc=await xml(sheets[n].path),rows=[],cells=0;
  for(let row of all(doc,'row')){
   const num=Number(row.getAttribute('r')||rows.length+1);
   if(!Number.isInteger(num)||num<1||num>MAXROW)fail('Максимум 10 000 строк. Удалите пустой хвост листа.');
   let values=[];
   for(let cell of all(row,'c')){
    const ref=cell.getAttribute('r')||'',col=ref.match(/^[A-Z]+/);
    let at=col?[...col[0]].reduce((v,c)=>v*26+c.charCodeAt(0)-64,0)-1:values.length;
    if(at>=MAXCOL||++cells>MAXCELL)fail('Уберите лишние столбцы из книги.');
    const type=cell.getAttribute('t'),v=all(cell,'v')[0]?.textContent??'';
    const text=all(cell,'f').length?'=формула':type==='s'?ss[Number(v)]??'':type==='inlineStr'?rich(cell):v;
    while(values.length<at)values.push('');
    values[at]=text
   }
   while(rows.length<num-1)rows.push([]);
   rows.push(values)
  }
  return checkTable(rows)
 }}
}
async function readFile(f){
 if(!f.size)fail('Файл пуст.');
 if(f.size>MAXFILE)fail('Максимальный размер файла 5 МБ.');
 if(!/\.(xlsx|csv|tsv|txt)$/i.test(f.name))fail('Подойдут XLSX, CSV или TSV. Старый XLS пересохраните в XLSX.');
 const buf=await f.arrayBuffer();
 if(/\.xlsx$/i.test(f.name))return workbook(buf);
 return {names:[],read:async()=>csv(decode(buf),/\.tsv$/i.test(f.name)?'\t':null)}
}
