import {type Peer, type DataConnection} from 'peerjs'
import {type Action, type Game,type Seat, type Transition, apply,fresh,optionText} from '../core/game.ts'
import {type Rule,rules} from '../core/table.ts'
import {simulate,validShot} from '../core/physics.ts'
import {table,legalPlace,type Point} from '../core/table.ts'
import type {Shot} from '../core/physics.ts'

export type Network='lan'|'web'
export type Phase='connecting'|'waiting'|'playing'|'paused'|'failed'|'closed'
export const transportName={lan:'局域网',web:'公网直连'}
export type Lobby={url:string,enabled:boolean}
const prefix='midnight-billiards-1-'
const allowed='23456789ABCDEFGHJKLMNPQRSTUVWXYZ'
export function randomCode(){
  return Array.from(crypto.getRandomValues(new Uint8Array(6)),v=>allowed[v%32]).join('')
}
export const validCode=(s:string)=>typeof s==='string'&&s.length===6&&[...s].every(x=>allowed.includes(x))
export function invitation(){
  const match=location.hash.match(/^#join=(lan|web)\.([A-Z0-9]{6})$/)
  return match&&validCode(match[2])?{kind:match[1] as Network,code:match[2]}:null
}
export async function lobby():Promise<Lobby>{
  const url=location.origin+location.pathname
  if(location.protocol==='file:'||location.hostname.endsWith('.github.io'))return {url,enabled:false}
  try{
    const r=await fetch('./api/room',{signal:AbortSignal.timeout(3000)})
    if(!r.ok||!r.headers.get('Content-Type')?.includes('json'))return {url,enabled:false}
    const info=await r.json()
    if(info.protocol!==1)return {url,enabled:false}
    const self=['localhost','127.0.0.1','[::1]'].includes(location.hostname)
    return {enabled:true,url:self&&info.ips[0]?location.protocol+'//'+info.ips[0]+':'+info.port+'/':url}
  }catch{return {url,enabled:false}}
}
type Callbacks={
  update:()=>void,notice:(message:string)=>void,
  sync:(g:Game)=>void,move:(tx:Transition,move:Action)=>void,
  gesture:(icon:number)=>void,preview:(shot:Shot,white?:Point)=>void
}
type Channel={send:(d:unknown)=>void,close:()=>void}
function validateAction(a:Action){
  if(a?.type==='concede')return true
  if(a?.type==='choice')return typeof a.option==='string'&&Object.hasOwn(optionText,a.option)
  if(a?.type!=='shot'||!validShot(a.shot))return false
  if(a.white&&![a.white.x,a.white.z].every(Number.isFinite))return false
  const call=a.call
  if(!call)return true
  for(const key of [call.id,call.pocket,call.free])if(key!==undefined&&(!Number.isInteger(key)||key<0||key>21))return false
  return (call.pocket??0)<6&&[call.push,call.safety].every(v=>v===undefined||typeof v==='boolean')
}
function validateGame(g:Game){
  if(!g||g.mode!=='online'||!rules.includes(g.rule)||![0,1].includes(g.turn)||![undefined,0,1].includes(g.winner))return false
  if(g.solid!==null&&g.solid!==0&&g.solid!==1||!['none','d','head','any'].includes(g.hand))return false
  if(![g.score,g.fouls,g.high].every(pair=>Array.isArray(pair)&&pair.length===2&&pair.every(Number.isSafeInteger)))return false
  if(![g.on,g.run,g.shots,g.misses,g.level].every(Number.isSafeInteger))return false
  if(g.ask&&(!Array.isArray(g.ask.options)||!g.ask.options.every(s=>typeof s==='string'&&Object.hasOwn(optionText,s))))return false
  if(g.report&&(!Array.isArray(g.report.pots)||!g.report.pots.every(Number.isSafeInteger)))return false
  return Array.isArray(g.balls)&&g.balls.length<=22&&g.balls.every(b=>Number.isInteger(b.id)&&b.id>=0&&b.id<22&&Number.isFinite(b.x)&&Number.isFinite(b.z))
}
type Ticket={seat:Seat,code:string,ticket:string,game:Game,rev:number,at:number}
const resumeKey='midnight.lan.reload'
function captureTicket(value?:Ticket){
  try{
    if(value)sessionStorage.setItem(resumeKey,JSON.stringify(value))
    else sessionStorage.removeItem(resumeKey)
  }catch{}
}
export function lastTicket():Ticket|undefined{
  try{
    const ticket=JSON.parse(sessionStorage.getItem(resumeKey)??'null')
    captureTicket()
    if(!ticket||!validCode(ticket.code)||!validateGame(ticket.game)||!ticket.ticket||Date.now()-ticket.at>71000)return
    if(![0,1].includes(ticket.seat)||!Number.isSafeInteger(ticket.rev))return
    return ticket
  }catch{return}
}
export class Room{
  kind:Network
  phase:Phase='connecting'
  seat:Seat
  code=''
  reason=''
  connected=false
  busy=false
  game?:Game
  rev=0
  received=false
  private callbacks:Callbacks
  private ch?:Channel
  private socket?:WebSocket
  private ticket=''
  private peer?:Peer
  private conn?:DataConnection
  private timer=0
  private retries=0
  private invalidated=false
  private cooldown=0
  private lastPreview=-Infinity
  private lastReceived=-Infinity
  constructor(kind:Network,rule:Rule,three:boolean,code:string,callbacks:Callbacks){
    this.kind=kind;this.code=code;this.seat=code?1:0;this.callbacks=callbacks
    if(!code)this.game=fresh({mode:'online',rule,three})
  }
  remember(){
    if(this.kind!=='lan'||this.invalidated||!this.ticket||!this.game)return
    captureTicket({seat:this.seat,code:this.code,ticket:this.ticket,game:this.game,rev:this.rev,at:Date.now()})
  }
  resume(saved:Ticket){
    this.code=saved.code;this.ticket=saved.ticket;this.game=saved.game;this.rev=saved.rev;this.seat=saved.seat
  }
  async open(){
    this.state('connecting')
    this.timeout()
    try{
      if(this.kind==='lan')this.lan()
      else await this.web()
    }catch{this.fail('连接未能启动，请检查网络后重试')}
  }
  private state(phase:Phase,reason=''){
    if(this.invalidated)return
    this.phase=phase;this.reason=reason;this.connected=phase==='playing'
    this.callbacks.update()
  }
  private timeout(){
    clearTimeout(this.timer)
    this.timer=window.setTimeout(()=>this.fail(this.kind==='lan'?'连接超时，请确认两台设备使用相同网络':'公网直连超时，请换一个网络或使用局域网'),18000)
  }
  private fail(reason:string){
    if(this.invalidated)return
    clearTimeout(this.timer)
    this.busy=false;this.state('failed',reason);this.dispose()
  }
  private lan(){
    const ws=this.socket=new WebSocket((location.protocol==='https:'?'wss://':'ws://')+location.host+'/ws')
    const send=(obj:unknown)=>{if(ws.readyState===1)ws.send(JSON.stringify(obj))}
    this.ch={send:payload=>send({type:'data',payload}),close:()=>{send({type:'leave'});ws.close()}}
    ws.onopen=()=>send(this.ticket?{type:'resume',code:this.code,ticket:this.ticket}:this.seat?{type:'join',code:this.code}:{type:'create'})
    ws.onmessage=e=>{
      if(this.invalidated)return
      const m=JSON.parse(e.data)
      switch(m.type){
        case 'welcome':
          clearTimeout(this.timer);this.retries=0;this.code=m.code;this.ticket=m.ticket
          this.state('waiting');break
        case 'ready':this.ready();break
        case 'data':this.message(m.payload);break
        case 'left':this.state('waiting','对方已离开，可重新邀请');break
        case 'paused':this.state('paused','对方掉线，已保留球局');break
        case 'closed':this.fail('房主已结束房间');break
        case 'error':if(!this.ticket||!this.connected)this.fail(m.message)
          else {this.busy=false;this.callbacks.notice(m.message)}break
      }
    }
    ws.onclose=()=>{
      if(this.invalidated||this.socket!==ws)return
      if(!this.ticket||this.retries++>=18){this.fail('局域网连接中断，请重新进房');return}
      clearTimeout(this.timer);this.state('paused','正在恢复连接')
      this.timer=window.setTimeout(()=>this.lan(),Math.min(3500,500+this.retries*350))
    }
  }
  private async web(){
    const {Peer}=await import('peerjs')
    if(this.invalidated)return
    if(this.seat===0)this.code=randomCode()
    const env=import.meta.env
    const custom=env.VITE_PEER_HOST?{host:env.VITE_PEER_HOST,port:Number(env.VITE_PEER_PORT||443),secure:env.VITE_PEER_SECURE!=='false',path:env.VITE_PEER_PATH||'/'}:{}
    const peer=this.peer=new Peer(this.seat?prefix+'guest-'+randomCode()+randomCode():prefix+this.code,{debug:0,...custom})
    peer.on('open',()=>{
      if(this.seat===1)this.call()
      else{clearTimeout(this.timer);this.state('waiting')}
    })
    peer.on('connection',conn=>{
      if(this.seat===1||this.conn?.open||this.invalidated){conn.on('open',()=>{conn.send({kind:'full'});window.setTimeout(()=>conn.close(),300)});return}
      this.bind(conn)
    })
    peer.on('disconnected',()=>{
      if(this.invalidated||peer.destroyed)return
      if(!this.conn?.open)this.state('paused','信令服务断开，正在重连')
      try{peer.reconnect()}catch{if(!this.connected)this.fail('公网服务已断开')}
    })
    peer.on('error',e=>{
      if(this.invalidated||this.conn?.open)return
      if(e.type==='peer-unavailable'&&this.received&&this.retries<5){this.retryWeb();return}
      const reason=e
      this.fail(reason.type==='peer-unavailable'?'未找到房间，请核对房间码':reason.type==='unavailable-id'?'房间码冲突，请重新创建':'无法连接公网服务，请稍后再试或选择局域网')
    })
  }
  private call(){
    if(!this.peer||this.invalidated)return
    this.bind(this.peer.connect(prefix+this.code,{reliable:true,serialization:'binary'}))
  }
  private retryWeb(){
    clearTimeout(this.timer)
    if(this.retries++>=5){this.fail('直连已中断，请重新进房');return}
    this.state('paused','正在恢复直连')
    this.timer=window.setTimeout(()=>{this.timeout();this.call()},1600)
  }
  private bind(conn:DataConnection){
    this.conn=conn
    const send=(msg:unknown)=>{if(conn.open)conn.send(msg)}
    this.ch={send,close:()=>{send({kind:'leave'});conn.close()}}
    conn.on('open',()=>{if(!this.invalidated&&this.conn===conn)this.ready()})
    conn.on('data',d=>{if(!this.invalidated&&this.conn===conn)this.message(d)})
    conn.on('close',()=>{
      if(!this.invalidated&&this.conn===conn){
        this.conn=undefined
        if(this.seat===1)this.retryWeb()
        else this.state('waiting','对方已离开，可重新邀请')
      }
    })
    conn.on('error',()=>conn.close())
  }
  private ready(){
    clearTimeout(this.timer);this.retries=0
    this.busy=false
    if(!this.seat){
      this.state('playing')
      this.refresh()
    }else{
      this.timeout()
      this.ch?.send({kind:'request'})
    }
  }
  private refresh(){
    if(!this.game)return
    this.ch?.send({kind:'sync',game:this.game,rev:this.rev})
    this.received=true
    this.callbacks.sync(this.game)
  }
  rematch(){
    if(this.seat||!this.game||!this.connected||this.game.winner===undefined)return
    this.rev++;this.game=fresh(this.game,this.game.winner===1?0:1)
    this.refresh()
  }
  private message(payload:unknown){
    if(!payload||typeof payload!=='object'||this.invalidated)return
    const m=payload as {kind:string,action:Action,game:Game,icon:number,rev:number,reason:string}
    if(m.kind==='full'){if(this.seat)this.fail('房间已满');return}
    if(m.kind==='leave'){
      if(this.seat)this.fail('房主已结束房间')
      else this.state('waiting','对方已离开')
      return
    }
    if(m.kind==='aim'){
      if(!this.connected||!this.game||this.game.turn===this.seat||m.rev!==this.rev||performance.now()-this.lastReceived<45)return
      const p=m.action
      if(p?.type!=='shot'||!validateAction(p))return
      if(p.white&&(this.game.hand==='none'||!legalPlace(table(this.game.rule),p.white,this.game.balls,this.game.hand)))return
      this.lastReceived=performance.now();this.callbacks.preview(p.shot,p.white)
      return
    }
    if(m.kind==='emote'&&Number.isInteger(m.icon)&&m.icon>=0&&m.icon<6&&performance.now()>this.cooldown){
      this.callbacks.gesture(m.icon);this.cooldown=performance.now()+1000;return
    }
    if(!this.seat){
      if(!this.connected)return
      if(m.kind==='request'){
        this.ch?.send({kind:'sync',game:this.game,rev:this.rev});return
      }
      if(m.kind!=='play')return
      if(m.rev!==this.rev||this.game?.turn!==1||!validateAction(m.action)){this.ch?.send({kind:'sync',game:this.game,rev:this.rev});return}
      try{this.commit(m.action)}catch{this.ch?.send({kind:'reject'})}
      return
    }
    if(m.kind==='reject'){this.busy=false;this.callbacks.notice('操作被拒绝，请检查球位');this.callbacks.update();return}
    if(!['sync','commit'].includes(m.kind)||!validateGame(m.game)||!Number.isSafeInteger(m.rev)||m.rev<this.rev)return
    const old=this.game
    if(m.kind==='sync'&&m.rev===this.rev&&this.connected&&this.received&&!this.busy)return
    clearTimeout(this.timer);this.busy=false;this.received=true
    if(m.kind==='commit'&&old&&m.rev===this.rev+1&&validateAction(m.action)){
      const tx:Transition={state:m.game}
      if(m.action.type==='shot'){
        const stroke=m.action
        tx.start=old.balls.map(b=>!b.id&&stroke.white?{id:0,x:stroke.white.x,z:stroke.white.z}:b)
        tx.track=simulate(table(old.rule),tx.start,stroke.shot)
      }
      this.game=m.game;this.rev=m.rev
      this.callbacks.move(tx,m.action)
    }else {
      this.game=m.game;this.rev=m.rev
      this.state('playing');this.callbacks.sync(m.game)
    }
  }
  private commit(a:Action){
    const tx=apply(this.game!,a)
    this.rev++;this.game=tx.state
    this.ch?.send({kind:'commit',rev:this.rev,game:tx.state,action:a})
    this.callbacks.move(tx,a)
  }
  play(a:Action){
    if(!this.connected||!this.game||this.busy||this.game.turn!==this.seat)return
    if(this.seat===0)this.commit(a)
    else{
      this.busy=true;this.ch?.send({kind:'play',rev:this.rev,action:a});this.callbacks.update()
    }
  }
  preview(shot:Shot,white?:Point){
    if(!this.connected||this.game?.turn!==this.seat||this.busy||performance.now()-this.lastPreview<70)return
    this.lastPreview=performance.now()
    this.ch?.send({kind:'aim',rev:this.rev,action:{type:'shot',shot,white}})
  }
  emote(icon:number){if(this.connected)this.ch?.send({kind:'emote',icon})}
  leave(){this.dispose();this.phase='closed';this.connected=false}
  private dispose(){
    this.invalidated=true;clearTimeout(this.timer)
    if(this.kind==='lan')captureTicket()
    this.ch?.close();this.socket?.close();this.peer?.destroy()
  }
}
