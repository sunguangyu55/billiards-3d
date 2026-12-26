import {createServer} from 'node:http'
import {networkInterfaces} from 'node:os'
import {resolve, extname,sep} from 'node:path'
import {fileURLToPath, pathToFileURL} from 'node:url'
import {readFile} from 'node:fs/promises'
import {randomInt,randomBytes} from 'node:crypto'
import {WebSocketServer,WebSocket} from 'ws'

export const alphabet='23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
const code=()=>Array.from({length:6},()=>alphabet[randomInt(alphabet.length)]).join('')
const token=()=>randomBytes(24).toString('hex')
const types={'.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.html':'text/html; charset=utf-8',
  '.woff2':'font/woff2','.svg':'image/svg+xml','.png':'image/png','.json':'application/json','.webmanifest':'application/manifest+json'}
const directory=fileURLToPath(new URL('./dist/',import.meta.url))
export function lanIPs(){
  const entries=Object.entries(networkInterfaces()).sort(([a],[b])=>Number(/^en|^eth|^wl/.test(b))-Number(/^en|^eth|^wl/.test(a)))
  return [...new Set(entries.flatMap(([,addresses])=>(addresses??[])
    .filter(e=>!e.internal&&e.family==='IPv4'&&/^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(e.address)).map(e=>e.address)))]
}
export function createClub({grace=75000}={}){
  const rooms=new Map()
  const app=createServer(async(req,res)=>{
    try{
      if(req.method!=='GET'&&req.method!=='HEAD'){res.writeHead(405).end();return}
      const url=new URL(req.url,'http://localhost')
      let path=decodeURIComponent(url.pathname)
      res.setHeader('X-Content-Type-Options','nosniff')
      res.setHeader('Referrer-Policy','no-referrer')
      res.setHeader('Cache-Control','no-store')
      if(path==='/api/room'){
        const remote=req.socket.remoteAddress?.replace(/^::ffff:/,'')
        const local=remote==='127.0.0.1'||remote==='::1'
        res.setHeader('Content-Type','application/json')
        res.end(JSON.stringify({protocol:1,ips:local?lanIPs():[],port:app.address().port}))
        return
      }
      if(path==='/')path='/index.html'
      const file=resolve(directory,'.'+path)
      if(!file.startsWith(resolve(directory)+sep)||!types[extname(file)]||!/^\/(index\.html|emblem\.svg|assets\/[a-zA-Z0-9_.-]+)$/.test(path)){
        res.writeHead(404).end('Not found');return
      }
      const data=await readFile(file)
      res.setHeader('Content-Type',types[extname(file)])
      if(path.startsWith('/assets/'))res.setHeader('Cache-Control','public,max-age=31536000,immutable')
      res.setHeader('Content-Length',data.length)
      res.end(req.method==='HEAD'?undefined:data)
    }catch{res.writeHead(404).end('Please run npm run build first.')}
  })
  const wss=new WebSocketServer({noServer:true,maxPayload:128*1024,perMessageDeflate:false})
  app.on('upgrade',(req,socket,head)=>{
    let valid=false
    try{valid=req.url==='/ws'&&(!req.headers.origin||new URL(req.headers.origin).host===req.headers.host)}catch{}
    if(!valid||wss.clients.size>128){socket.destroy();return}
    wss.handleUpgrade(req,socket,head,ws=>wss.emit('connection',ws,req))
  })
  const send=(ws,data)=>{if(ws?.readyState===WebSocket.OPEN)ws.send(JSON.stringify(data))}
  function dropRoom(r){
    rooms.delete(r.id)
    for(const seat of r.seats){
      clearTimeout(seat.timer)
      if(seat.ws){send(seat.ws,{type:'closed'});seat.ws.close(1000)}
    }
  }
  function release(r,index){
    const seat=r.seats[index]
    if(!rooms.has(r.id)||seat.ws)return
    if(index===0)dropRoom(r)
    else {seat.key='';send(r.seats[0].ws,{type:'left'})}
  }
  wss.on('connection',ws=>{
    ws.alive=true
    ws.on('pong',()=>ws.alive=true)
    ws.on('error',()=>{})
    let room,index=-1,bucket=0,start=Date.now(),leaving=false
    const err=message=>send(ws,{type:'error',message})
    const timeout=setTimeout(()=>{if(!room)ws.close()},15000)
    ws.on('message',(raw,binary)=>{
      if(Date.now()-start>1000){bucket=0;start=Date.now()}
      if(binary||++bucket>55){ws.close(1008);return}
      let m
      try{m=JSON.parse(raw)}catch{return err('无效消息')}
      if(!m||typeof m!=='object')return
      if(room){
        if(room.seats[index].ws!==ws)return
        if(m.type==='leave'){leaving=true;ws.close();return}
        if(m.type!=='data'||!m.payload)return
        const partner=room.seats[1-index].ws
        if(!partner)return err('对方已掉线')
        if(partner.bufferedAmount>512*1024)return err('连接较慢，请稍后再试')
        if(index===1&&raw.length>4096)return err('操作过大')
        send(partner,{type:'data',payload:m.payload})
        return
      }
      let r,n
      if(m.type==='create'){
        let id=code()
        while(rooms.has(id))id=code()
        r={id,seats:[{ws:null,key:''},{ws:null,key:''}]}
        rooms.set(id,r);n=0
      }else if(m.type==='join'||m.type==='resume'){
        r=rooms.get(m.code)
        if(!r)return err('房间不存在或已结束')
        n=m.type==='join'?1:r.seats.findIndex(s=>s.key&&s.key===m.ticket)
        if(n<0)return err('重连凭证已失效')
        if(m.type==='join'&&r.seats[n].key)return err('房间已满或正在等待重连')
      }else return err('请先创建或加入房间')
      clearTimeout(timeout)
      room=r;index=n
      const seat=r.seats[n]
      clearTimeout(seat.timer)
      seat.ws?.close(1000);seat.ws=ws
      if(!seat.key)seat.key=token()
      send(ws,{type:'welcome',code:r.id,seat:n,ticket:seat.key})
      const partner=r.seats[1-n].ws
      if(partner?.readyState===WebSocket.OPEN){
        send(ws,{type:'ready'});send(partner,{type:'ready'})
      }
    })
    ws.on('close',()=>{
      clearTimeout(timeout)
      if(!room||!rooms.has(room.id)||room.seats[index].ws!==ws)return
      const seat=room.seats[index];seat.ws=null
      if(leaving)release(room,index)
      else{
        send(room.seats[1-index].ws,{type:'paused'})
        seat.timer=setTimeout(()=>release(room,index),grace)
        seat.timer.unref()
      }
    })
  })
  const alive=setInterval(()=>{
    for(const ws of wss.clients){
      if(!ws.alive){ws.terminate();continue}
      ws.alive=false;ws.ping()
    }
  },14000)
  alive.unref()
  const close=()=>{
    clearInterval(alive)
    for(const r of rooms.values())dropRoom(r)
    for(const ws of wss.clients)ws.terminate()
    wss.close()
    return new Promise(resolve=>app.close(resolve))
  }
  return {app,rooms,close}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  const {app}=createClub()
  const port=Number(process.env.PORT??8787)
  app.on('error',err=>{console.error(err.code==='EADDRINUSE'?'端口已占用，请使用 PORT=8788 npm start':err.message);process.exitCode=1})
  app.listen(port,process.env.HOST??'0.0.0.0',()=>{
    console.log('极夜台球   http://localhost:'+port+'/')
    for(const ip of lanIPs())console.log('同一网络   http://'+ip+':'+port+'/')
  })
}
