import {test} from 'node:test'
import assert from 'node:assert/strict'
import {once} from 'node:events'
import {WebSocket} from 'ws'
import {createClub} from '../server.mjs'

function client(url){
  const socket=new WebSocket(url)
  const buffered=[], listeners=[]
  socket.on('message',raw=>{
    const obj=JSON.parse(raw)
    if(listeners.length)listeners.shift()(obj)
    else buffered.push(obj)
  })
  const read=()=>buffered.length?Promise.resolve(buffered.shift()):new Promise(resolve=>listeners.push(resolve))
  return {socket,read,send:m=>socket.send(JSON.stringify(m))}
}
test('LAN · seat ownership, full rooms, relay, ticket resumption and leave',{timeout:5000},async t=>{
  const club=createClub({grace:1200})
  club.app.listen(0,'127.0.0.1');await once(club.app,'listening')
  t.after(()=>club.close())
  const url='ws://127.0.0.1:'+club.app.address().port+'/ws'
  async function connect(){
    const c=client(url);await once(c.socket,'open');return c
  }
  const host=await connect()
  host.send({type:'create'})
  const h=await host.read(),code=h.code
  assert.equal(h.seat,0);assert.match(code,/^[A-Z2-9]{6}$/)
  const guest=await connect()
  guest.send({type:'join',code})
  const g=await guest.read()
  assert.equal(g.seat,1);assert.notEqual(h.ticket,g.ticket)
  assert.equal((await guest.read()).type,'ready');assert.equal((await host.read()).type,'ready')
  const c=await connect()
  c.send({type:'join',code});assert.equal((await c.read()).type,'error')
  host.send({type:'data',payload:{kind:'sync',n:7}})
  assert.deepEqual((await guest.read()).payload,{kind:'sync',n:7})
  guest.send({type:'data',payload:{kind:'play',n:8}})
  assert.deepEqual((await host.read()).payload,{kind:'play',n:8})
  guest.socket.terminate()
  assert.equal((await host.read()).type,'paused')
  c.send({type:'resume',code,ticket:'invalid'});assert.equal((await c.read()).type,'error')
  c.send({type:'resume',code,ticket:g.ticket});assert.equal((await c.read()).seat,1)
  assert.equal((await c.read()).type,'ready');assert.equal((await host.read()).type,'ready')
  c.send({type:'leave'});assert.equal((await host.read()).type,'left')
  host.send({type:'leave'});await once(host.socket,'close')
})
test('LAN · a disconnected host releases the room after the grace period',{timeout:2500},async t=>{
  const club=createClub({grace:55})
  club.app.listen(0,'127.0.0.1');await once(club.app,'listening')
  t.after(()=>club.close())
  const url='ws://127.0.0.1:'+club.app.address().port+'/ws'
  const a=client(url),b=client(url)
  await Promise.all([once(a.socket,'open'),once(b.socket,'open')])
  a.send({type:'create'})
  const {code}=await a.read()
  b.send({type:'join',code});await b.read();await b.read()
  a.socket.terminate()
  assert.equal((await b.read()).type,'paused');assert.equal((await b.read()).type,'closed')
  assert.equal(club.rooms.size,0)
})
