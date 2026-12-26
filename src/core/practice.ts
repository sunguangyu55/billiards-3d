import {ball, pt, type Ball, type Point, type Rule} from './table.ts'
import type {Outcome} from './physics.ts'

const layout=(entries:number[][])=>entries.map(([id,x,z])=>ball(id,x,z))
export function exhibition(){
  return layout([
    [0,-.753,.21],[1,.227,-.14],[2,-.419,-.351],[3,.663,.215],[4,-.164,.379],
    [5,1.029,-.264],[6,.074,-.442],[7,.925,.391],[8,.485,.033],[9,-.984,-.142],
    [10,.336,.43],[11,-.681,-.19],[12,.709,-.485],[13,-.396,.268],[14,.885,-.012],[15,.045,.197]
  ])
}
export type Drill={
  name:string, brief:string, rule:Rule, balls:Ball[], target:number, shots:number,
  bank?:boolean,kick?:boolean,first?:number,zone?:Point,rad?:number,pocket?:number
}
export const drills:Drill[]=[
  {name:'开门红',brief:'直线打进 3 号球，白球留在台上',rule:'heyball',
    balls:layout([[0,-.68,.33],[3,.45,-.231]]),target:3,shots:1},
  {name:'薄如蝉翼',brief:'把 2 号球薄切进远端中袋',rule:'heyball',
    balls:layout([[0,-.80,.28],[2,-.18,-.264],[5,.377,-.055],[8,-.34,-.42]]),target:2,shots:1,pocket:1},
  {name:'一箭双星',brief:'先碰 1 号，借力传进 9 号',rule:'nine',first:1,
    balls:layout([[0,-.75,.1],[1,.23,-.096],[9,.841,-.402],[6,.62,.24]]),target:9,shots:1},
  {name:'收放自如',brief:'打进 8 号，白球回到金圈内',rule:'heyball',zone:pt(-.33,.17),rad:.21,
    balls:layout([[0,-.6,.297],[8,.04,-.02]]),target:8,shots:1},
  {name:'折射之美',brief:'让 4 号球至少碰库一次再进袋',rule:'eight',bank:true,
    balls:layout([[0,-.91,.14],[4,-.115,-.293],[7,.54,-.496]]),target:4,shots:1},
  {name:'绝地解围',brief:'白球先反弹一库，再打进黑球',rule:'snooker',kick:true,
    balls:layout([[0,-1,.15],[21,1.51,-.74],[19,.13,-.28],[16,.52,-.58]]),target:21,shots:1},
  {name:'三连星',brief:'三杆内清光彩球，不能洗袋',rule:'snooker',
    balls:layout([[0,-.58,.136],[19,-.17,-.44],[20,1.17,-.57],[21,1.11,.55]]),target:0,shots:3},
  {name:'黄金清台',brief:'六杆内打完五球，黑八最后进袋',rule:'heyball',
    balls:layout([[0,-.673,.31],[1,.42,-.199],[2,-.936,-.489],[3,.838,.376],[4,-.238,.2],[8,.067,-.413]]),target:0,shots:6}
]
export function drillResult(d:Drill,record:Outcome,strokes:number){
  const {events,end}=record, pots=events.filter(e=>e.kind==='drop')
  const first=events.find(e=>e.kind==='ball'&&e.a===0), cue=end.find(b=>!b.id)
  if(!cue)return {success:false,reason:'白球离台'}
  if(events.some(e=>e.kind==='out'))return {success:false,reason:'球飞出台面'}
  if(d.target===0){
    if(d.rule==='heyball'&&pots.some(e=>e.a===8)&&(end.length>1||pots.at(-1)?.a!==8))return {success:false,reason:'过早打进黑八'}
    if(end.length===1)return {success:true,reason:'漂亮的清台'}
    if(strokes<d.shots)return
    return {success:false,reason:'用完了所有杆数'}
  }
  const pot=pots.find(e=>e.a===d.target)
  if(!pot)return {success:false,reason:'目标球未入袋'}
  if(d.pocket!==undefined&&pot.b!==d.pocket)return {success:false,reason:'进错了袋口'}
  if(d.first&&first?.b!==d.first)return {success:false,reason:'首碰顺序不对'}
  if(d.bank&&!events.some(e=>e.kind==='rail'&&e.a===d.target))return {success:false,reason:'目标球需要先碰库'}
  if(d.kick&&!events.some(e=>e.kind==='rail'&&e.a===0&&e.time<(first?.time??0)))return {success:false,reason:'白球需要先碰库'}
  if(d.zone&&Math.hypot(cue.x-d.zone.x,cue.z-d.zone.z)>d.rad!)return {success:false,reason:'进球成功，白球停在圈外'}
  return {success:true,reason:'完美击球'}
}
