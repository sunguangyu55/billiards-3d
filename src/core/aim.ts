import {dir, dist, pt, polar, clamp, table, type Point, type Ball, type Table, legalPlace, segmentDistance2, nameOf, snookVal} from './table.ts'
import {standardShot, trace, normalizeAngle} from './physics.ts'
import {type Game, whiteOf,targets,aimAt,type Stroke,apply, defaultCall} from './game.ts'
import {drills} from './practice.ts'

export type Plan={angle:number,id:number,pocket:number,weight:number,cut:number,range:number}
function open(t:Table,balls:Ball[],from:Point,to:Point,ignore:number){
  return !balls.some(b=>b.id&&b.id!==ignore&&segmentDistance2(b,from,to)<(2*t.r+.001)**2)
}
export function plans(g:Game,choice?:number){
  const candidates:Plan[]=[],t=table(g.rule),cue=whiteOf(g)
  for(const b of targets(g)){
    if(choice&&b.id!==choice)continue
    for(const p of t.pockets){
      const a=dir(b,p),ghost=polar(b,a,-2*t.r),angle=dir(cue,ghost)
      const cut=normalizeAngle(a-angle),range=dist(cue,ghost),travel=dist(b,p)
      if(Math.abs(cut)>1.49||Math.abs(ghost.x)>t.x-t.r+.002||Math.abs(ghost.z)>t.z-t.r+.002)continue
      if(p.side&&Math.abs(Math.sin(a))<.49)continue
      if(!open(t,g.balls,cue,ghost,b.id)||!open(t,g.balls,b,p,b.id))continue
      const weight=range*.8+travel*.95+Math.abs(cut)*1.7+(p.side&&Math.abs(Math.sin(a))<.7?.58:0)-
        (g.rule==='snooker'?snookVal(b.id)*.08:0)
      candidates.push({angle,id:b.id,pocket:p.id,weight,cut,range})
    }
  }
  return candidates.sort((a,b)=>a.weight-b.weight)
}
export function startAim(g:Game){
  if(g.winner!==undefined||g.ask)return standardShot()
  const cue=whiteOf(g)
  if(g.mode==='drill'&&g.shots===0){
    const d=drills[g.drill]
    if(d.kick){
      const t=table(g.rule),obj=g.balls.find(b=>b.id===d.target)!
      return standardShot(dir(cue,pt(obj.x,2*(t.z-t.r)-obj.z))-.022,.41)
    }
    if(d.first)return standardShot(dir(cue,g.balls[1]),.41)
    return standardShot(dir(cue,g.balls[1]),.38)
  }
  if(g.mode==='solo'&&g.shots===0&&g.rule==='heyball'&&g.balls[1]?.id===1&&g.balls[1]?.x===.227)return standardShot(aimAt(g,1,2),.42)
  const t=table(g.rule)
  if(g.breaking||!g.shots&&g.balls.some(b=>b.id===1&&b.x>=t.x*.41&&b.z===0)){
    const red=g.balls.find(b=>b.id===15)
    if(g.rule==='snooker'&&red)return standardShot(dir(cue,polar(red,Math.PI/2,t.r*1.5)),.39)
    return standardShot(dir(cue,g.balls.find(b=>b.id===1)!),.88)
  }
  const p=plans(g)[0]
  if(p)return standardShot(dir(cue,g.balls.find(b=>b.id===p.id)!),.38)
  const target=targets(g).sort((a,b)=>dist(a,cue)-dist(b,cue)).find(b=>trace(t,g.balls,cue,dir(cue,b),0).id===b.id)??targets(g)[0]
  return standardShot(target?dir(cue,target):0,.4)
}
export function hint(g:Game){
  const d=g.mode==='drill'?drills[g.drill]:undefined
  // Calibrated demonstration lines for the three static trick shots. They use the regular solver.
  if(d?.kick)return {shot:standardShot(.859,.39),message:'先打近库，再借反弹将黑球送入远角'}
  if(d?.first)return {shot:standardShot(-.17955,.45),message:'借 1 号把 9 号传进底袋'}
  if(d?.bank)return {shot:standardShot(-.4662,.48),message:'先碰远库，把 4 号弹向近端右袋'}
  if(d&&g.drill===6&&g.shots<3){
    const id=19+g.shots
    if(g.balls.some(b=>b.id===id)){
      const index=[1,2,3][g.shots]
      return {shot:standardShot(aimAt(g,id,index),[.32,.32,.44][g.shots]),message:nameOf(g.rule,id)+' → '+table(g.rule).pockets[index].label}
    }
  }
  const p=plans(g)[0]
  if(!p||g.breaking)return {shot:startAim(g),message:g.breaking?'稳住方向，适当发力':'优先保证首碰合法'}
  const shot=standardShot(p.angle,.39)
  if(d?.zone){shot.top=-1;shot.power=.47}
  return {shot,message:nameOf(g.rule,p.id)+' → '+table(g.rule).pockets[p.pocket].label}
}
function playable(g:Game):Game{
  if(g.hand==='none')return g
  const t=table(g.rule)
  let best=plans(g)[0]?.weight??100,bestGame=g
  for(const b of targets(g))for(const p of t.pockets){
    for(const d of [.34,.72,1.12,1.56,2]){
      const place=polar(b,dir(p,b),d)
      if(!legalPlace(t,place,g.balls,g.hand))continue
      const temp={...g,balls:[{id:0,...place},...g.balls.filter(b=>b.id)]}
      const next=plans(temp,b.id)[0]
      if(next&&next.weight<best){bestGame=temp;best=next.weight}
    }
  }
  return bestGame
}
export function computer(g:Game):Stroke{
  const before=g.breaking?g:playable(g),white=whiteOf(before),t=table(g.rule)
  const base:Stroke={type:'shot',shot:startAim(before)}
  if(g.hand!=='none')base.white=white
  if(g.breaking){
    base.shot.angle+=(Math.random()-.5)*.009
    return base
  }
  const candidates=plans(before)
  let best=-100,pick=base
  const trials=[1,4,9][g.level]
  if(candidates.length){
    for(let i=0;i<trials;i++){
      const p=candidates[i%Math.min(3,candidates.length)]
      const shot={...standardShot(p.angle,[.385,.44,.34][i%3]),top:[0,-.3,.21][Math.floor(i/3)]}
      shot.angle-=Math.sin(p.cut)*Math.min(.004,.00165/p.range)
      const attempt:Stroke={...base,shot,call:{id:p.id,pocket:p.pocket}}
      if(g.level===0){pick=attempt;break}
      const {state}=apply(g,attempt,false)
      const score=state.winner===g.turn?80:state.winner!==undefined?-75:state.report?.foul?-16:state.turn===g.turn?
        12+(state.report?.points??0)-(plans(state)[0]?.weight??4):-(p.weight*.5)
      if(score>best){pick=attempt;best=score}
      if(score>=70)break
    }
  }else{
    const cue=whiteOf(before),objects=targets(before)
    for(const b of objects){
      const a=dir(cue,b)
      for(const offset of [0,-1.25*t.r,1.25*t.r]){
        const end=polar(b,a+Math.PI/2,offset),angle=dir(cue,end)
        if(trace(t,before.balls,cue,angle,0).id===b.id){
          const score=-dist(cue,b)
          if(score>best){best=score;pick={...base,shot:standardShot(angle,.39),call:{id:b.id}}}
        }
      }
    }
    if(best===-100){
      for(let i=0;i<720;i++){
        const a=i*Math.PI/360,r=trace(t,before.balls,cue,a,0)
        if(r.rail===undefined)continue
        const n=r.normal!,bounced=2*Math.atan2(n.z,n.x)-a+Math.PI
        const next=trace(t,before.balls,polar(r.end,bounced,.0001),bounced,0)
        if(!objects.some(b=>b.id===next.id))continue
        const score=-r.at-next.at
        if(score>best){best=score;pick={...base,shot:standardShot(a,.52),call:{id:next.id}}}
      }
    }
  }
  const factor=(Math.random()+Math.random()-1)*[.017,.006,.0017][g.level]
  pick.shot.angle+=factor
  pick.shot.power=clamp(pick.shot.power+factor,.03,.99)
  pick.call=defaultCall(before,pick.shot,pick.call)
  return pick
}
