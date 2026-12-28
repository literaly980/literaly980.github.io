import React, {useEffect, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {KEY,DAY,dayStart,nextSlot,slots,occupied,rate,isVIP,stations,lengths,interval,reserve,decode,cancel} from './booking.ts'
import type {Booking,Ticket} from './booking.ts'

const clock=new Intl.DateTimeFormat('ru-RU',{timeZone:'Asia/Vladivostok',hour:'2-digit',minute:'2-digit'})
const calendar=new Intl.DateTimeFormat('ru-RU',{timeZone:'Asia/Vladivostok',day:'numeric',month:'short'})
const pc=(n:number)=>'PC '+String(n).padStart(2,'0')
const zone=(n:number)=>isVIP(n)?'VIP':'Standard'
const period=({start,end}:{start:number,end:number})=>clock.format(start)+' – '+clock.format(end)+(dayStart(start)!==dayStart(end)?' (+1)':'')
const dates=(now:number)=>Array.from({length:7},(_,i)=>dayStart(now)+i*DAY).filter(t=>t+DAY>nextSlot(now))
const source='https://github.com/literaly980/literaly980.github.io/tree/master/reflection/nightshift-lab'
function read(){return decode(localStorage.getItem(KEY))}
function Computer({n,active,busy,choose}:{n:number,active:boolean,busy:boolean,choose:()=>void}){
  return <button aria-pressed={active} className="pc" onClick={choose} disabled={busy}
     aria-label={pc(n)+' · '+zone(n)+(busy?' · занято':' · свободно')}>
    <svg viewBox="0 0 76 63" fill="none" aria-hidden="true">
      <path d="M7 16Q38 10 69 16L65 46H11Z" fill="currentColor" opacity=".09"/>
      <path d="M8 16Q38 10 68 16M8 16L5 44Q5 47 9 47H67Q71 47 71 44L68 16" stroke="currentColor" opacity=".45"/>
      <path stroke="currentColor" strokeWidth="3" strokeLinecap="round" d="M18 7Q38 3 58 7"/>
      <path d="M25 57L26 52H50L51 57Q38 64 25 57Z" fill="currentColor" opacity=".64"/>
    </svg><b>{String(n).padStart(2,'0')}</b>
  </button>
}
function MapView({rows,draft,choose}:{rows:Ticket[],draft:Booking,choose:(n:number)=>void}){
  const taken=stations.map(n=>!!occupied(rows,{...draft,seat:n}))
  return <div className="map">
    <div className="mapTitle"><h2>Карта зала</h2><span>{taken.filter(x=>!x).length} из 18 свободно</span></div>
    {[1,13].map(first=><section className={first===1?'standard':'vip'} key={first}>
      <div className="zone"><strong>{zone(first)}</strong><span>{rate(first)} ₽ / ч</span></div>
      <div className="seats">{stations.filter(n=>isVIP(n)===isVIP(first)).map(n=>
        <Computer n={n} key={n} active={n===draft.seat&&!taken[n-1]} busy={!!taken[n-1]} choose={()=>choose(n)}/>)}</div>
    </section>)}
    <div className="legend"><span>Свободно</span><span>Выбрано</span><span>Занято</span></div>
  </div>
}
function Pass({row,now,onCancel}:{row:Ticket,now:number,onCancel:()=>void}) {
  const [confirm,setConfirm]=useState(false)
  const isPast=row.end<=now
  return <article className="pass">
    <div><small>{isPast?'Завершено':row.start<now?'Сеанс идёт':'Забронировано'}</small>
      <h2>{pc(row.seat)} · {zone(row.seat)}</h2>
      <span>{calendar.format(row.start)} · {period(row)}</span></div>
    <div><small>Код брони</small><strong>{row.id}</strong></div>
    <b>{row.price} ₽</b>
    {row.start>=now&&(confirm?<div className="confirm"><button onClick={onCancel}>Да, отменить</button>
       <button onClick={()=>setConfirm(false)}>Оставить</button></div>:<button onClick={()=>setConfirm(true)}>Отменить бронь</button>)}
  </article>
}
function App(){
 const [now,tick]=useState(Date.now)
 const [rows,setRows]=useState<Ticket[]>([])
 const [error,warn]=useState('')
 const [notice,report]=useState('')
 const [mine,show]=useState(false)
 const [waiting,wait]=useState(false)
 const [draft,set]=useState<Booking>(()=>({seat:1,hours:2,start:nextSlot(now)}))
 const day=dayStart(draft.start)
 const conflict=occupied(rows,draft)
 const active=rows.filter(t=>t.end>now).length
 const blocked=!!conflict||day<dayStart(now)||draft.start<nextSlot(now)
 const change=(x:Partial<Booking>)=>{set(b=>({...b,...x}));report('')}
 const tab=(v:boolean)=>{show(v);report('')}
 useEffect(()=>{
   function refresh(){
     const stamp=Date.now()
     tick(stamp)
     try{setRows(read());warn('')}catch{warn('Не удалось прочитать данные браузера. Брони защищены от перезаписи.')}
     set(b=>b.start<nextSlot(stamp)?{...b,start:nextSlot(stamp)}:b)
   }
   refresh()
   const handle=setInterval(refresh,30000)
   window.addEventListener('storage',refresh)
   window.addEventListener('focus',refresh)
   return ()=>{clearInterval(handle);window.removeEventListener('storage',refresh);window.removeEventListener('focus',refresh)}
 },[])
 async function save(id?:string) {
   if(waiting)return
   wait(true);report('')
   function write(){
     const latest=read(),stamp=Date.now()
     setRows(latest)
     const updated=id?cancel(latest,id,stamp):reserve(latest,draft,stamp,crypto.randomUUID().slice(0,8).toUpperCase())
     localStorage.setItem(KEY,JSON.stringify(updated))
     setRows(updated)
   }
   try{
     if(navigator.locks)await navigator.locks.request(KEY,write)
     else write()
     show(true);report(id?'Бронь отменена. Компьютер снова доступен.':'Бронь сохранена на этом устройстве.')
     window.scrollTo(0,0)
   }catch(e){report(e instanceof DOMException||e instanceof SyntaxError?'Не удалось сохранить. Проверь доступ к хранилищу.':(e as Error).message)}
   finally{wait(false)}
 }
 return <>
   <header><a href="../cases/nightshift.html" className="logo" aria-label="Кейс NIGHTSHIFT"><i/>NIGHTSHIFT</a>
     <nav><button aria-pressed={!mine} onClick={()=>tab(false)}>Зал</button><button aria-pressed={mine} onClick={()=>tab(true)}>Мои брони <b>{active}</b></button></nav>
     <a className="github" href={source}>Исходники ↗</a></header>
   <div className="heading"><div><small>Хабаровск　/　UTC+10</small><h1>{mine?'Мои брони':'Выбери место'}<em>.</em></h1></div>
    <p>Демо без оплаты. <br/>Брони только в этом браузере.</p></div>
   {error&&<p role="alert">{error}</p>}
   {mine?<div className="list">
    <strong role="status">{notice}</strong>
    {!rows.length&&<p>Здесь появится код твоей первой брони.</p>}
    {rows.slice().reverse().map(t=><Pass key={t.id} row={t} now={now} onCancel={()=>save(t.id)}/>)}
    <button className="cta" onClick={()=>tab(false)}>Выбрать место →</button>
   </div>:<>
    <div className="controls">
     <label>Дата<select value={day} onChange={e=>{
       const next=Number(e.target.value)
       change({start:Math.max(nextSlot(Date.now()),next+draft.start-day)})
     }}>{dates(now).map(t=><option key={t} value={t}>{t===dayStart(now)?'Сегодня, ':t===dayStart(now)+DAY?'Завтра, ':''}{calendar.format(t)}</option>)}</select></label>
     <label>Начало<select value={draft.start} onChange={e=>change({start:Number(e.target.value)})}>
       {slots(day,now).map(t=><option key={t} value={t}>{clock.format(t)}</option>)}</select></label>
     <div className="length" role="group" aria-label="Длительность">Длительность<div>{lengths.map(h=>
      <button key={h} aria-pressed={h===draft.hours} onClick={()=>change({hours:h})}>{h} ч</button>)}</div></div>
    </div>
    <div className="layout">
      <MapView rows={rows} draft={draft} choose={seat=>change({seat})}/>
      <aside><div className="strip"><span>Твой сеанс</span><b>NS / 18</b></div>
        <div className="body"><div className="big">{pc(draft.seat)} <small>{zone(draft.seat)}</small></div>
        <div className="line"><span>{calendar.format(draft.start)}</span><b>{period(interval(draft))}</b></div>
        <div className="line"><span>Тариф</span><b>{rate(draft.seat)} ₽ × {draft.hours} ч</b></div>
        <div className="total">Итого <b>{draft.hours*rate(draft.seat)} ₽</b></div>
        <p role="status">{notice||(blocked?'Это место занято. Выбери другое место или время.':'')}</p>
        <button className="cta" disabled={waiting||blocked||!!error} onClick={()=>save()}>Забронировать <span>↗</span></button>
        <div className="barcode" aria-hidden="true"/></div>
      </aside>
    </div>
   </>}
   <footer><a href="../projects.html#nightshift">← Reflection</a><a href={source+'/test'}>React + TypeScript　/　Тесты ↗</a></footer>
 </>
}
createRoot(document.getElementById('root')!).render(<App/>)
