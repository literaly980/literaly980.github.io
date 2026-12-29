// A small, uncompressed OOXML package for this fixed five-column example.
// All strings are inline, including product names. No formulas, macros or remote workbook links.
(() => {
 'use strict'
 const encoder=new TextEncoder()
 const xml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
 const main='http://schemas.openxmlformats.org/spreadsheetml/2006/main'
 const office='http://schemas.openxmlformats.org/officeDocument/2006/relationships'
 const rels='http://schemas.openxmlformats.org/package/2006/relationships'
 const escape=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 function checksum(bytes){
  let c=-1
  for(const byte of bytes){
   c^=byte
   for(let j=0;j<8;j++)c=(c>>>1)^((c&1)?0xedb88320:0)
  }
  return (c^-1)>>>0
 }
 const pack=(...fields)=>{
  const size=fields.reduce((n,[w])=>n+w,0)
  const data=new DataView(new ArrayBuffer(size))
  let p=0
  for(const [w,n] of fields){if(w===2)data.setUint16(p,n,true);else data.setUint32(p,n,true);p+=w}
  return new Uint8Array(data.buffer)
 }
 function archive(files){
  const front=[],central=[]
  let pos=0,bytes=0
  for(const [path,content] of Object.entries(files)){
   const name=encoder.encode(path),data=encoder.encode(xml+content)
   const common=[[2,20],[2,0],[2,0],[2,0],[2,0x5ca1],[4,checksum(data)],[4,data.length],[4,data.length],[2,name.length],[2,0]]
   const header=pack([4,0x04034b50],...common)
   const record=pack([4,0x02014b50],[2,20],...common,[2,0],[2,0],[2,0],[4,0],[4,pos])
   front.push(header,name,data);central.push(record,name)
   pos+=header.length+name.length+data.length;bytes+=record.length+name.length
  }
  const n=Object.keys(files).length
  const end=pack([4,0x06054b50],[2,0],[2,0],[2,n],[2,n],[4,bytes],[4,pos],[2,0])
  return new Blob([...front,...central,end],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})
 }
 window.makeCatalogBook=(matrix,keys)=>{
  if(!keys.length||keys.length>5||!matrix.length||matrix.some(row=>row.length!==keys.length))throw Error('table')
  const last=String.fromCharCode(64+keys.length)+matrix.length
  const widths={sku:16,title:22,price:16,available:22,link:65}
  const cols=keys.map((k,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+widths[k]+'" customWidth="1"/>').join('')
  const sheet=matrix.map((row,i)=>'<row r="'+(i+1)+'" ht="'+(i?20:26)+'" customHeight="1">'+row.map((v,j)=>{
   const ref=String.fromCharCode(65+j)+(i+1)
   const cell='<c r="'+ref+'" s="'+(!i?1:keys[j]==='price'?2:0)+'"'
   if(v==null)return cell+'/>'
   if(typeof v==='number'&&Number.isFinite(v))return cell+'><v>'+v+'</v></c>'
   return cell+' t="inlineStr"><is><t>'+escape(v)+'</t></is></c>'
  }).join('')+'</row>').join('')
  const mime='application/vnd.openxmlformats-officedocument.spreadsheetml.'
  const relationship=(id,type,target)=>'<Relationship Id="rId'+id+'" Type="'+office+'/'+type+'" Target="'+target+'"/>'
  const wrap=body=>'<Relationships xmlns="'+rels+'">'+body+'</Relationships>'
  return archive({
   '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="'+mime+'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="'+mime+'worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="'+mime+'styles+xml"/></Types>',
   '_rels/.rels':wrap(relationship(1,'officeDocument','xl/workbook.xml')),
   'xl/workbook.xml':'<workbook xmlns="'+main+'" xmlns:r="'+office+'"><sheets><sheet name="Каталог" sheetId="1" r:id="rId1"/></sheets></workbook>',
   'xl/_rels/workbook.xml.rels':wrap(relationship(1,'worksheet','worksheets/sheet1.xml')+relationship(2,'styles','styles.xml')),
   'xl/styles.xml':'<styleSheet xmlns="'+main+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF184534"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="3" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>',
   'xl/worksheets/sheet1.xml':'<worksheet xmlns="'+main+'"><dimension ref="A1:'+last+'"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+cols+'</cols><sheetData>'+sheet+'</sheetData><autoFilter ref="A1:'+last+'"/></worksheet>'
  })
 }
})()
