export const HOUR = 3600000, HALF = HOUR / 2, DAY = 24 * HOUR, TZ = 10 * HOUR
export const KEY = 'reflection-nightshift-react-v1'
export const stations = Array.from({length:18}, (_, i) => i+1)
export const lengths = [1,2,3,5] as const
export type Stay = { seat:number, start:number, end:number }
export type Ticket = Stay & { id:string, price:number }
export type Booking = { seat:number, start:number, hours:number }
export const dayStart = (ts:number) => Math.floor((ts+TZ)/DAY)*DAY-TZ
export const nextSlot = (ts:number) => Math.ceil(ts/HALF)*HALF
export function slots(day:number,now:number) {
  return Array.from({length:48},(_,i)=>day+i*HALF).filter(t=>t>=nextSlot(now))
}
export const isVIP = (seat:number) => seat > 12
export const rate = (seat:number) => isVIP(seat) ? 200 : 120
export const overlaps = (a:Stay,b:Stay) => a.seat===b.seat && a.start<b.end && b.start<a.end
export const interval = ({seat,start,hours}:Booking):Stay => ({seat,start,end:start+hours*HOUR})
// Fixed demo blocks in local club time, including the next day for late starts.
export function house(start:number):Stay[] {
  return [dayStart(start),dayStart(start)+DAY].flatMap(d=>
    [[3,0,9],[5,9,16],[3,16,24],[9,0,14],[10,14,24],[14,0,11],[16,11,24],[7,18,22]]
    .map(([seat=0,a=0,b=0])=>({seat,start:d+a*HOUR,end:d+b*HOUR})))
}
export function occupied(rows:Ticket[],draft:Booking) {
  const block=interval(draft)
  return [...house(block.start),...rows].find(r=>overlaps(r,block))
}
export function reserve(rows:Ticket[],b:Booking,now:number,id:string):Ticket[] {
  if(!stations.includes(b.seat)||!lengths.some(h=>h===b.hours)||!Number.isSafeInteger(b.start)||b.start%HALF!==0)
    throw Error('Проверь место и длительность')
  if(b.start<nextSlot(now)||b.start>=dayStart(now)+7*DAY) throw Error('Выбери другое время')
  if(occupied(rows,b)) throw Error('Место уже занято. Выбери другое.')
  if(!id||rows.some(t=>t.id===id)) throw Error('Повторная бронь')
  return [...rows,{...interval(b),price:rate(b.seat)*b.hours,id}]
}
export function cancel(rows:Ticket[],id:string,now:number) {
  const ticket=rows.find(t=>t.id===id)
  if(!ticket||ticket.start<now) throw Error('Отмена недоступна')
  return rows.filter(r=>r.id!==id)
}
export function decode(raw:string|null):Ticket[] {
  const data:unknown = raw===null ? [] : JSON.parse(raw)
  if(!Array.isArray(data)||!data.every(t=>t&&typeof t.id==='string'&&stations.includes(t.seat)&&
    Number.isSafeInteger(t.start)&&t.start%HALF===0&&lengths.some(h=>t.end===t.start+h*HOUR&&t.price===rate(t.seat)*h)))
    throw Error('Не удалось прочитать брони')
  return data
}
