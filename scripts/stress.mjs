import {fresh,apply} from '../src/core/game.ts'
import {table,rules,dist,legalPlace} from '../src/core/table.ts'
let seed=217
const rand=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
let n=0,fail=0,maxTime=0,maxEvents=0,out=0,shelves=0,pockets=0
for(const rule of rules){
const t=table(rule)
for(let k=0;k<250;k++){
 const g=fresh({mode:'solo',rule},0,k%2===0)
 const p=rand()*6.28,r=rand()
 const shot={angle:k<75?(rand()-.5)*.17:rand()*6.28,power:.01+rand()*.99,side:r*Math.sin(p),top:r*Math.cos(p),elevation:k%4===0?rand()*68:0}
 const {state,track}=apply(g,{type:'shot',shot},false)
 const bs=track.end,wh=state.balls[0]
 if(!bs.every(b=>Number.isFinite(b.x)&&Number.isFinite(b.z)&&Math.abs(b.x)<t.x+.085&&Math.abs(b.z)<t.z+.086&&bs.every(c=>c===b||dist(b,c)>2*t.r-.000005))||track.duration>=34){
  if(fail++<3)console.log('bad',rule,k,shot,track.duration,track.events.length)
 }
 if(!legalPlace(t,wh,state.balls,'any'))shelves++
 maxTime=Math.max(track.duration,maxTime);maxEvents=Math.max(maxEvents,track.events.length)
 out+=track.events.filter(e=>e.kind==='out').length;pockets+=state.report.pots.length;n++
}
}
console.log({n,fail,maxTime,maxEvents,shelves,out,pockets})
if(fail)process.exitCode=1
