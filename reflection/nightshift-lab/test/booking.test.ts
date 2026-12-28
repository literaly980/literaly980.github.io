import {test} from 'node:test'
import assert from 'node:assert/strict'
import {dayStart,slots,DAY,HOUR,HALF,overlaps,occupied,reserve,cancel,decode} from '../src/booking.ts'
const start=Date.parse('2027-01-03T23:30:00+10:00')
const draft={seat:1,hours:2,start}
const rows=reserve([],draft,start-1,'A')
const ticket=rows[0]!
test('touching intervals are allowed in either order',()=>{
  for(const delta of [-2,2]) assert.equal(overlaps(ticket,{seat:1,start:start+delta*HOUR,end:ticket.end+delta*HOUR}),false)
  assert.equal(reserve(rows,{...draft,start:ticket.end},start,'B').length,2)
})
test('overlap, containment and repeat clicks',()=>{
  for(const delta of [-3,-2,-1,0,1,2,3]) assert.throws(()=>reserve(rows,{...draft,start:start+delta*HALF},start-3*HOUR,'B'),/занято/)
  assert.throws(()=>reserve(rows,{...draft,hours:1},start,'B'))
  assert.throws(()=>reserve(rows,{...draft,seat:2},start,'A'))
  assert.equal(rows.length,1)
})
test('one slot on different PCs costs the correct amount',()=>{
  assert.equal(ticket.price,240)
  assert.equal(reserve(rows,{...draft,seat:18},start,'B')[1]?.price,400)
})
test('next-day demo session blocks a crossing reservation',()=>{
  assert.ok(occupied([],{...draft,seat:14}))
  assert.equal(occupied([],{...draft,seat:18,hours:1}),undefined)
})
test('invalid inputs and rolling seven-day horizon',()=>{
  for (const x of [{seat:19},{seat:0},{hours:-1},{hours:0},{hours:4},{start:start+1},{start:NaN},{start:start-HALF},{start:dayStart(start)+7*DAY}])
    assert.throws(()=>reserve([],{...draft,...x},start,'B'))
  assert.equal(reserve([],{...draft,start:start+6*DAY},start,'B').length,1)
})
test('at 23:30 the last slot is available, then rolls over',()=>{
  assert.deepEqual(slots(dayStart(start),start),[start])
  assert.deepEqual(slots(dayStart(start),start+1),[])
  assert.equal(slots(dayStart(start)+DAY,start+1).length,48)
})
test('cancel, reload and re-book',()=>{
  const saved=decode(JSON.stringify(rows))
  assert.deepEqual(saved,rows)
  assert.throws(()=>cancel(saved,'A',start+1))
  assert.throws(()=>cancel(saved,'other',start))
  assert.equal(reserve(cancel(saved,'A',start-1),draft,start,'B')[0]?.id,'B')
})
test('broken storage cannot be silently overwritten',()=>{
  assert.deepEqual(decode(null),[])
  for(const value of ['not json','{}','[null]','[{}]']) assert.throws(()=>decode(value))
})
