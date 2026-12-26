import {type Ball, type Point, type Rule,type Hand, type Table, table, freePlace, rack, cueStart, legalPlace, nameOf, dist2, dist, pt, segmentDistance2, snookVal, snookNames, respot, isRed, isStripe, dir, polar, spot} from './table.ts'
import {type Shot, type Track, type Outcome, simulate, validShot, trace} from './physics.ts'
import {exhibition, drills, drillResult} from './practice.ts'

export type Mode='solo'|'cpu'|'local'|'online'|'drill'|'rush'
export type Seat=0|1
export type Difficulty=0|1|2
export type Config={rule:Rule,mode:Mode,level:Difficulty,drill:number,three:boolean}
export const defaults:Config={mode:'solo',rule:'heyball',level:1,drill:0,three:false}
export const modeName:Record<Mode,string>={solo:'自由练习',cpu:'人机对战',local:'同机双人',online:'好友对战',drill:'挑战赛',rush:'限时连击'}
export const skillName=['新秀','高手','大师']
export const optionText={
  accept:'接受台面', hand:'线后手中球', take:'我来击球',pass:'交还对手', rack:'我来重开',otherRack:'对方重开',
  restore:'复位黑八 · 继续', solid:'选择全色',stripe:'选择花色',again:'对方接着打',miss:'原位重打'
}
export type Option=keyof typeof optionText
export type Ask={title:string,options:Option[],kind?:'tie'|'push'|'three'}
type SnookReplay={balls:Ball[],on:number,hand:Hand,free:boolean}
export type Report={text:string,detail:string,foul:boolean,pots:number[],points:number,first?:number}
export type Game=Config&{
  turn:Seat,balls:Ball[],shots:number,breaking:boolean,hand:Hand,solid:Seat|null,score:[number,number],
  fouls:[number,number],run:number,high:[number,number],push:boolean,on:number,free:boolean,misses:number,
  saved?:SnookReplay,ask?:Ask,winner?:Seat,reason?:string,report?:Report
}
export type Call={id?:number,pocket?:number,safety?:boolean,push?:boolean,free?:number}
export type Stroke={type:'shot',shot:Shot,white?:Point,call?:Call}
export type Action=Stroke|{type:'choice',option:Option}|{type:'concede'}
export type Transition={state:Game,track?:Track,start?:Ball[]}
export const other=(seat:Seat):Seat=>seat===0?1:0
export function fresh(config:Partial<Config>={},turn:Seat=0,scatter=true):Game{
  const c={...defaults,...config}, rush=c.mode==='rush',solo=c.mode==='solo'||rush, drill=c.mode==='drill'
  if(rush)c.rule='heyball'
  if(drill)c.rule=drills[c.drill].rule
  const t=table(c.rule)
  const balls=drill?drills[c.drill].balls.map(b=>({...b})):solo&&scatter&&c.rule==='heyball'?exhibition():rack(t)
  return {rule:c.rule,mode:c.mode,level:c.level,drill:c.drill,three:c.three,balls,turn,
    shots:0,breaking:!solo&&!drill,hand:solo||drill?'none':c.rule==='snooker'?'d':'head',
    solid:null,score:[0,0],fouls:[0,0],run:0,high:[0,0],push:false,on:1,free:false,misses:0}
}
export const whiteOf=(g:Game)=>g.balls.find(b=>b.id===0)!
export const remaining=(g:Game,s:Seat)=>g.balls.filter(b=>b.id!==0&&b.id!==8&&isStripe(b.id)===(g.solid!==s))
export function targets(g:Game):Ball[]{
  const objects=g.balls.filter(b=>b.id>0)
  if(g.mode==='solo'||g.mode==='rush')return objects
  if(g.mode==='drill'){
    const d=drills[g.drill]
    return objects.filter(b=>d.first?b.id===d.first:d.target?b.id===d.target:g.rule!=='heyball'||b.id!==8||objects.length===1)
  }
  if(g.rule==='snooker')return objects.filter(b=>!g.on?b.id>15:snookVal(b.id)===g.on)
  if(g.rule==='nine')return objects.filter(b=>b.id===Math.min(...objects.map(ball=>ball.id)))
  if(g.breaking)return objects
  const group=g.solid===null?objects.filter(b=>b.id!==8):remaining(g,g.turn)
  return group.length?group:objects.filter(b=>b.id===8)
}
export function objective(g:Game){
  if(g.winner!==undefined)return '本局结束'
  if(g.ask)return g.ask.title
  if(g.mode==='drill')return drills[g.drill].brief
  if(g.mode==='solo'||g.mode==='rush')return '自由击球'
  if(g.rule==='snooker')return (g.free?'自由球 · ':'')+(g.on?'击打'+snookNames[g.on]:'任选彩球')
  if(g.breaking)return g.rule==='nine'?'开球 · 先碰 1 号':'开球'
  if(g.rule==='nine')return '先碰 '+targets(g)[0]?.id+' 号'
  if(g.solid===null)return '开放球台'
  return !remaining(g,g.turn).length?'击打黑八':g.solid===g.turn?'全色球':'花色球'
}
function ensureCue(g:Game,hand:Hand){
  g.hand=hand
  const t=table(g.rule),white=whiteOf(g)
  if(!white||!legalPlace(t,white,g.balls,hand)){
    const p=freePlace(t,g.balls,hand,cueStart(t))
    if(white)Object.assign(white,p)
    else g.balls.unshift({id:0,...p})
  }
}
function add(g:Game,n:number){
  g.score[g.turn]+=n;g.run+=n;g.high[g.turn]=Math.max(g.run,g.high[g.turn])
}
function swap(g:Game,hand:Hand='none'){
  g.turn=other(g.turn);g.run=0
  if(hand!=='none')ensureCue(g,hand)
}
function finish(g:Game,winner:Seat,reason:string){g.winner=winner;g.reason=reason;g.ask=undefined}
function dropInfo(o:Outcome){
  const first=o.events.find(e=>e.kind==='ball'&&e.a===0)
  const contacts=o.events.filter(e=>e.kind==='ball'&&e.a===0&&e.time===(first?.time??-1)).map(e=>e.b)
  const pots=o.events.filter(e=>e.kind==='drop'&&e.a>0)
  const outs=o.events.filter(e=>e.kind==='out'&&e.a>0)
  const rails=o.events.filter(e=>e.kind==='rail'&&e.time>=(first?.time??Infinity))
  const scratch=!o.end.some(b=>!b.id)
  return {first,contacts,pots,outs,rails,scratch}
}
// Is either extreme obscured by a ball not on? Check both legal tangents for every candidate.
function sight(g:Game,white:Point,whole:boolean){
  const t=table(g.rule), legal=targets(g),block=g.balls.filter(b=>b.id&&(whole||!legal.includes(b)))
  return legal.some(obj=>{
    const a=dir(white,obj),d=dist(obj,white)
    const delta=whole?0:Math.asin(Math.min(1,2*t.r/d))
    return [a+delta,a-delta].every(bearing=>{
      const end=polar(white,bearing,whole?d-2*t.r:Math.sqrt(Math.max(0,d*d-4*t.r*t.r)))
      return !block.some(b=>b!==obj&&segmentDistance2(b,white,end)<(2*t.r)**2-1e-9)
    })
  })
}
export function snookered(g:Game){
  if(g.hand!=='d')return !sight(g,whiteOf(g),false)
  const t=table(g.rule),center=spot(t,18)
  for(let i=0;i<=16;i++)for(let j=0;j<=i*6;j++){
    const p=polar(center,Math.PI*.5+Math.PI*j/Math.max(1,i*6),i*.292/16)
    if(legalPlace(t,p,g.balls,'d')&&sight(g,p,false))return false
  }
  return true
}
function nominated(g:Game,shot:Shot,call:Call){
  const t=table(g.rule),legal=targets(g),white=whiteOf(g)
  const ray=trace(t,g.balls,white,shot.angle,0)
  const b=legal.find(b=>b.id===call.id)??legal.find(b=>b.id===ray.id)??legal[0]
  if(!b)return {}
  const angle=ray.id===b.id?dir(ray.end,b):dir(white,b)
  const pocket=[...t.pockets].sort((a,c)=>Math.cos(dir(b,c)-angle)-Math.cos(dir(b,a)-angle))[0].id
  return {id:b.id,pocket:call.pocket??pocket}
}
export function defaultCall(g:Game,shot:Shot,call:Call={}):Call{
  if(g.rule==='eight'||g.rule==='snooker'&&!g.on)return {...call,...nominated(g,shot,call)}
  return call
}
function snooker(before:Game,g:Game,o:Outcome,call:Call,t:Table){
  const rep=g.report!,s=g.turn,v=other(s),on=before.on
  const {first,contacts,pots,outs,scratch}=dropInfo(o)
  const free=before.free&&call.free&&before.balls.some(b=>b.id===call.free&&snookVal(b.id)!==on)?call.free:0
  const legal=(id:number)=>free?id===free:on?snookVal(id)===on:call.id===id
  const value=on||snookVal(call.id??contacts[0]??16)
  const touched=before.balls.find(b=>b.id&&legal(b.id)&&dist2(b,whiteOf(before))<=(2*t.r+.00006)**2&&
    o.end.some(c=>c.id===b.id&&dist2(c,b)<1e-10))
  const wrong=!touched&&(!first||!contacts.some(legal)||contacts.some(id=>!legal(id)&&!(free&&snookVal(id)===on)))
  const extra=pots.some(e=>!legal(e.a)&&!(free&&snookVal(e.a)===on))
  const jump=o.events.some(e=>e.kind==='jump'&&e.time<(first?.time??Infinity))
  const foul=scratch?'白球落袋或离台':outs.length?'目标球离台':jump?'非法跳球':wrong?(first?'首碰错误':'未碰到应击球'):extra?'误进非目标球':''
  const points=on===1?pots.length:pots.length?value:0
  const last=on===7
  for(const id of [...pots,...outs].map(e=>e.a).filter(id=>id>15).sort((a,b)=>b-a)){
    if(on<=1||foul||id===free)respot(t,g.balls,id)
  }
  const reds=g.balls.filter(b=>isRed(b.id)).length
  g.free=false;g.misses=0
  if(foul){
    const penalty=Math.max(4,value,...contacts.map(snookVal),...[...pots,...outs].map(e=>snookVal(e.a)))
    rep.foul=true;rep.text=foul;rep.points=-penalty;rep.detail='对方加 '+penalty+' 分'
    g.score[v]+=penalty
    g.on=on<=1?reds?1:2:on
    swap(g,scratch?'d':'none')
    if(!last){
      g.free=snookered(g)
      const visible=sight(before,whiteOf(before),true)
      const available=on>1?(on+7)*(8-on)/2:reds*8+27+(on===0?7:0)
      const miss=wrong&&visible&&Math.abs(before.score[0]-before.score[1])<=available
      if(miss&&before.misses>=2){finish(g,v,'警告后连续三次未击中');return}
      if(miss){g.misses=before.misses;g.saved={balls:before.balls,on,hand:before.hand,free:before.free}}
      g.ask={title:rep.text+' · 对手获 '+penalty+' 分',options:miss?['take','again','miss']:['take','again']}
      if(g.free)rep.detail+=' · 自由球'
    }
  }else if(points){
    add(g,points);rep.points=points;rep.text='得 '+points+' 分';rep.detail='单杆 '+g.run+' 分'
    g.on=on===1?0:on===0?reds?1:2:Math.min(7,on+1)
  }else{
    swap(g);g.on=on<=1?reds?1:2:on
  }
  if(last&&(points||foul)){
    if(g.score[0]!==g.score[1])finish(g,g.score[0]>g.score[1]?0:1,'决胜黑球')
    else{
      if(!g.balls.some(b=>b.id===21))respot(t,g.balls,21)
      g.turn=Math.random()<.5?0:1;g.on=7;g.run=0;ensureCue(g,'d')
      g.ask={title:'平分 · 重置黑球，抽签选先手',options:['take','pass'],kind:'tie'}
    }
  }
}
function pool(before:Game,g:Game,o:Outcome,call:Call,t:Table,shot?:Shot){
  const {first,contacts,pots,outs,rails,scratch}=dropInfo(o)
  const nine=g.rule==='nine',us=g.rule==='eight',opening=before.breaking
  const s=g.turn,v=other(s),rep=g.report!,isPush=before.push&&call.push&&nine
  const legal=targets(before),hit=contacts.find(id=>legal.some(b=>b.id===id))
  const badHead=before.hand==='head'&&first&&before.balls.find(b=>b.id===first.b)!.x< -t.x/2&&
    !o.events.some(e=>e.a===0&&e.time<first.time&&e.x> -t.x/2)
  const tilt=(shot?.elevation??0)*Math.PI/180
  const vertical=shot?Math.sin(tilt)*Math.sqrt(1-.52**2*(shot.top**2+shot.side**2))+Math.cos(tilt)*shot.top*.52:0
  const scoop=vertical<0&&o.events.some(e=>e.kind==='jump'&&e.time<(first?.time??Infinity))
  const badBreak=opening&&!pots.length&&new Set(rails.filter(e=>e.a>0).map(e=>e.a)).size<4
  const foul=scratch?'白球落袋或离台':outs.length?'目标球飞出台面':badHead?'线后手中球未过线':scoop?'非法挑跳':isPush?'':!first?'未击中目标球':
    !hit?'首碰错误':badBreak?'开球不足四球碰库':!pots.length&&!rails.length?'首碰后无球碰库':''
  rep.first=hit??first?.b
  const potted=(id:number)=>pots.find(e=>e.a===id)
  const down=(id:number)=>potted(id)||outs.some(e=>e.a===id)
  if(foul){rep.foul=true;rep.text=foul;rep.detail='对方获得手中球'}
  if(nine){
    const short=opening&&before.three&&!foul&&pots.length+new Set(o.events.filter(e=>e.kind==='line'&&!potted(e.a)).map(e=>e.a)).size<3
    if(down(9)){
      if(foul||isPush||short)respot(t,g.balls,9)
      else{add(g,pots.length);finish(g,s,'合法打进 9 号');return}
    }
    if(foul){
      if(++g.fouls[s]===3){finish(g,v,'连续三次犯规');return}
      swap(g,'any')
    }else{
      g.fouls[s]=0
      if(isPush||short){
        swap(g)
        g.ask={title:short?'未达到三球要求':'对手已推杆',options:['take','pass'],kind:short?'three':'push'}
      }else{
        g.push=opening
        if(pots.length)add(g,pots.length)
        else swap(g)
      }
    }
    return
  }
  if(opening){
    if(down(8)){
      respot(t,g.balls,8)
      if(foul)swap(g,'head')
      g.ask={title:foul?'开球犯规 · 黑八离台':'开球打进黑八',options:foul?(us?['hand','rack']:['hand','rack','otherRack']):['restore','rack']}
    }else if(foul){
      const justShort=badBreak&&!scratch&&!outs.length
      swap(g,justShort?'none':'head')
      if(justShort||!us)g.ask={title:foul,options:[justShort?'accept':'hand','rack','otherRack']}
    }else if(!pots.length)swap(g)
    else add(g,pots.length)
    return
  }
  if(down(8)){
    const intended=call.id===8&&call.pocket===potted(8)?.b&&!call.safety
    const late=legal.length===1&&legal[0].id===8
    const reason=!late?'提前打进黑八':foul?'黑八同杆犯规':us&&!intended?'黑八未进指定袋':'合法打进黑八'
    const ok=late&&!foul&&(!us||intended)
    if(ok)add(g,1)
    finish(g,ok?s:v,reason);return
  }
  if(foul){swap(g,'any');return}
  const called=us&&pots.find(e=>e.a===call.id&&e.b===call.pocket&&legal.some(b=>b.id===e.a))
  if(us&&(call.safety||!called)){
    if(pots.length)rep.text=call.safety?'防守结束':'未进指定袋'
    swap(g);return
  }
  if(g.solid===null){
    const matches=pots.filter(e=>contacts.some(id=>isStripe(e.a)===isStripe(id)))
    if(!us&&matches.some(e=>isStripe(e.a))&&matches.some(e=>!isStripe(e.a))){
      g.ask={title:'同时打进两组球',options:['solid','stripe']};add(g,pots.length);return
    }
    const assigned=called?called.a:matches[0]?.a
    if(!assigned){swap(g);return}
    g.solid=isStripe(assigned)?v:s
    rep.detail=g.solid===s?'确定全色球':'确定花色球'
  }
  const own=pots.filter(e=>isStripe(e.a)===(g.solid!==s))
  if(own.length)add(g,own.length)
  else swap(g)
}
export function adjudicate(before:Game,o:Outcome,call:Call={},shot?:Shot){
  const g:Game={...before,shots:before.shots+1,breaking:false,hand:'none',push:false,balls:o.end.map(b=>({...b})),
    score:[...before.score],fouls:[...before.fouls],high:[...before.high],saved:undefined,ask:undefined}
  const pots=o.events.filter(e=>e.kind==='drop'&&e.a>0).map(e=>e.a)
  const scratch=!whiteOf(g)
  const rep=g.report={text:pots.length?'进球 × '+pots.length:'交换球权',detail:'',pots,points:pots.length,foul:false,
    first:o.events.find(e=>e.kind==='ball'&&e.a===0)?.b} as Report
  const t=table(g.rule)
  if(g.mode==='rush'){
    if(scratch||o.events.some(e=>e.kind==='out')){
      if(scratch)ensureCue(g,'any')
      rep.foul=true;rep.text='离台犯规';g.run=0;rep.points=-Math.min(50,g.score[0])
      rep.detail='连击中断 · 扣 '+(-rep.points)+' 分'
    }else if(pots.length){
      const banks=pots.filter(id=>o.events.some(e=>e.kind==='rail'&&e.a===id)).length
      rep.points=banks*50
      for(const _ of pots)rep.points+=100*Math.min(5,++g.run)
      g.high[0]=Math.max(g.high[0],g.run)
      rep.text='+'+rep.points+' 分'
      rep.detail=(banks?'翻袋奖励 '+banks*50+' · ':'')+'下杆倍率 ×'+Math.min(5,g.run+1)
    }else{rep.points=0;g.run=0;rep.text='未进球';rep.detail='连击重置'}
    if(g.balls.length===1){
      g.balls=exhibition();g.hand='none'
      if(!rep.foul){rep.points+=500;rep.text='清台 +'+rep.points+' 分';rep.detail='额外奖励 500 · 继续挑战'}
    }
    g.score[0]+=rep.points;return g
  }
  if(g.mode==='solo'||g.mode==='drill'){
    if(scratch){ensureCue(g,'any');rep.foul=true;rep.text='白球落袋或离台';rep.detail='重新摆放白球'}
    if(!pots.length&&!scratch)rep.text='再试一杆'
    if(pots.length&&!scratch)add(g,pots.length)
    else g.run=0
    if(g.mode==='drill'){
      const result=drillResult(drills[g.drill],o,g.shots)
      if(result)finish(g,result.success?0:1,result.reason)
    }else if(g.balls.length===1)finish(g,0,'全台清空')
    return g
  }
  if(g.rule==='snooker')snooker(before,g,o,call,t)
  else pool(before,g,o,call,t,shot)
  if(rep.foul&&g.rule!=='snooker')rep.points=0
  if(!rep.detail)rep.detail=g.turn===before.turn?'继续击球':'轮到对方'
  if(!whiteOf(g)&&g.winner===undefined)ensureCue(g,'any')
  return g
}
export function decide(g:Game,option:Option):Game{
  if(!g.ask?.options.includes(option))throw new Error('无效选择')
  const next:Game={...g,ask:undefined,saved:undefined,report:undefined,misses:0}
  switch(option){
    case 'rack':case 'otherRack':return fresh(g,option==='rack'?g.turn:other(g.turn))
    case 'stripe':case 'solid':next.solid=option==='solid'?g.turn:other(g.turn);break
    case 'pass':swap(next);next.push=g.ask.kind==='three';break
    case 'again':swap(next);next.free=false;break
    case 'miss':swap(next);Object.assign(next,g.saved);next.misses=g.misses+1;break
  }
  return next
}
export function apply(g:Game,a:Action,record=true):Transition{
  if(g.winner!==undefined||!a)throw new Error('本局已结束')
  if(a.type==='concede')return {state:{...g,winner:other(g.turn),reason:autoName(g,g.turn)+'认输',ask:undefined}}
  if(a.type==='choice')return {state:decide(g,a.option)}
  if(a.type!=='shot'||!validShot(a.shot)||g.ask)throw new Error('出杆参数有误')
  const t=table(g.rule)
  if(a.white&&(g.hand==='none'||!legalPlace(t,a.white,g.balls,g.hand)))throw new Error('请在有效区域内摆球')
  const start=a.white?g.balls.map(b=>b.id?b:{id:0,x:a.white!.x,z:a.white!.z}):g.balls
  const before={...g,balls:start},call=defaultCall(before,a.shot,a.call)
  const track=simulate(t,start,a.shot,record)
  return {state:adjudicate(before,track,call,a.shot),track,start}
}
export function aimAt(g:Game,id:number,pocket:number){
  const t=table(g.rule),obj=g.balls.find(b=>b.id===id)
  if(!obj)return 0
  return dir(whiteOf(g),polar(obj,dir(t.pockets[pocket],obj),2*t.r))
}
export function describeHand(g:Game){return ({head:'开球线后摆球',d:'D 区摆球',any:'全台手中球',none:''})[g.hand]}
export function autoName(g:Game,seat:Seat=0){return g.mode==='cpu'&&seat===1?'AI · '+skillName[g.level]:g.mode==='online'?seat?'客队':'房主':g.mode==='local'?'玩家 '+(seat+1):'我'}
export function ballLabel(g:Game,id:number){return nameOf(g.rule,id)}
export function clampPlace(t:Table,p:Point,hand:Hand){
  let x=Math.max(-t.x+t.r,Math.min(hand==='head'?-t.x/2-.0001:t.x-t.r,p.x))
  const z=Math.max(-t.z+t.r,Math.min(t.z-t.r,p.z))
  if(hand==='d'){
    const a=spot(t,18)
    x=Math.min(a.x,x)
    if(dist(a,{x,z})>.292)return polar(a,dir(a,{x,z}),.29199)
  }
  return pt(x,z)
}
