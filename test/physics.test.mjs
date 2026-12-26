import {test} from 'node:test'
import assert from 'node:assert/strict'
import {table,rack,rules,ball,dir,dist} from '../src/core/table.ts'
import {simulate,standardShot,trace,speedFor} from '../src/core/physics.ts'
import {apply,fresh,whiteOf,targets} from '../src/core/game.ts'
import {startAim,hint,computer} from '../src/core/aim.ts'
import {drills} from '../src/core/practice.ts'
const t=table('heyball')
test('T01 · straight rolls agree with the analytical model within 1% in both directions',()=>{
  for(const power of [.11,.15,.18]){
    const v=speedFor(power),a=.2*9.81,tau=v/(3.5*a)
    const travel=v*tau-a*tau*tau/2+(5*v/7)**2/(2*t.drag)
    for(const sign of [-1,1]){
      const out=simulate(t,[ball(0,0,0)],standardShot(sign===1?0:Math.PI,power))
      const b=out.end[0]
      assert.ok(Math.abs(sign*b.x/travel-1)<.01)
      assert.ok(Math.abs(b.z)<1e-12)
    }
  }
})
test('T02 · same low hit draws near, wears off with distance, high hit follows',()=>{
  function after(distance,top){
    const o=simulate(t,[ball(0,-distance*.7,0),ball(3,.3*distance,0)],{...standardShot(0,.44),top})
    const hit=o.events[0]
    assert.equal(hit.kind,'ball')
    return o.frames[Math.round((hit.time+.45)/o.interval)][0]-hit.x
  }
  assert.ok(after(.4,-1)<-.1)
  assert.ok(Math.abs(after(.4,-.4))<.02)
  assert.ok(after(.4,1)>.16)
  assert.ok(after(1.2,-1)>0)
})
test('T03 · opposite sidespin alters rebound in opposite directions at the same bearing',()=>{
  function angle(side){
    const o=simulate(t,[ball(0,-.3,0)],{...standardShot(1.24+side*.019,.38),side})
    const e=o.events[0],a=o.frames[Math.floor((e.time+.08)/o.interval)],b=o.frames[Math.floor((e.time+.1)/o.interval)]
    assert.equal(e.kind,'rail')
    return Math.atan2(b[0]-a[0],a[2]-b[2])
  }
  assert.ok(angle(-1)>angle(0)+.03);assert.ok(angle(1)<angle(0)-.03)
})
test('T04 · all six pockets capture a straight ball on all table types',()=>{
  for(const rule of rules){
    const tableSpec=table(rule)
    for(const pocket of tableSpec.pockets){
      const cue=ball(0,0,0)
      const o=simulate(tableSpec,[cue],standardShot(dir(cue,pocket),.42),false)
      assert.equal(o.events.find(e=>e.kind==='drop')?.b,pocket.id)
      assert.equal(o.end.length,0)
    }
  }
})
test('T04b · a missed side pocket reaches a cushion, not an invisible catch area',()=>{
  for(const rule of rules){
    const cue=ball(0,.125,0)
    const o=simulate(table(rule),[cue],standardShot(Math.PI/2,.32),false)
    assert.equal(o.events[0]?.kind,'rail');assert.ok(o.end.length)
  }
})
test('T05 · high-speed rack is stable with reversed input order and no overlaps',()=>{
  for(const rule of rules){
    const bs=rack(table(rule)),spec=table(rule)
    const shot=standardShot(rule==='snooker'?-.076:0,1)
    const a=simulate(spec,bs,shot,false),b=simulate(spec,bs.reverse(),shot,false)
    assert.deepEqual(a.end,b.end);assert.deepEqual(a.events,b.events)
    for(const i of a.end){
      for(const j of a.end)if(i!==j)assert.ok(dist(i,j)>=spec.r*2-.000005)
    }
    assert.ok(a.duration<34)
  }
})
test('T06 · canonical result agrees whether or not frames are recorded, frames are read-only',()=>{
  const g=fresh(),input={type:'shot',shot:startAim(g)}
  const before=JSON.stringify(g),a=apply(g,input),b=apply(g,input,false)
  assert.deepEqual(a.state,b.state)
  assert.deepEqual(a.track.events,b.track.events)
  assert.equal(a.state.balls.length,g.balls.length-1)
  assert.equal(a.state.score[0],1)
  assert.equal(b.track.frames.length,0)
  const tr=a.track
  for(const fps of [30,60,120]){
    for(let t=0;t<tr.duration;t+=1/fps)assert.ok(tr.frames[Math.floor(t/tr.interval)].every(Number.isFinite))
    assert.equal(JSON.stringify(g),before)
    assert.equal(a.state.score[0],1)
  }
})
test('H13 · airborne cue really clears an obstacle and strikes a ball beyond it',()=>{
  const o=simulate(t,[ball(0,-.67,.04),ball(2,-.36,.04),ball(1,.54,.04)],{...standardShot(0,.73),elevation:52,top:.55})
  assert.equal(o.events.find(e=>e.kind==='jump')?.b,2)
  assert.equal(o.events.find(e=>e.kind==='ball')?.b,1)
  assert.ok(o.frames.some(f=>f[1]>2*t.r))
})
test('Swerve from an elevated off-centre strike is mirrored when English reverses',()=>{
  const mirrored=[-.9,.9].map(side=>simulate(t,[ball(0,-.45,0)],{...standardShot(0,.31),elevation:24,side}))
  const left=mirrored[0].frames[96],right=mirrored[1].frames[96]
  assert.ok(Math.abs(left[2])>.01);assert.ok(Math.abs(left[2]+right[2])<1e-6)
})
test('Aim ray and solver agree on the first object for a clean shot',()=>{
  const g=fresh(),s=startAim(g)
  assert.equal(trace(t,g.balls,whiteOf(g),s.angle,0).id,1)
  assert.equal(simulate(t,g.balls,s,false).events[0].b,1)
})
for(const [drill,d] of drills.entries())test('Challenge '+(drill+1)+' · '+d.name+' is solvable within the allowed strokes',()=>{
  let g=fresh({mode:'drill',drill})
  for(let n=0;n<d.shots&&g.winner===undefined;n++){
    const {shot}=hint(g)
    g=apply(g,{type:'shot',shot},false).state
  }
  assert.equal(g.winner,0)
})
test('Four full matches: CPU play uses the regular rules and legal strokes',{timeout:25000},()=>{
  const save=Math.random
  let seed=862
  Math.random=()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
  try{
    for(const rule of rules){
      let g=fresh({mode:'cpu',rule,level:2})
      for(let i=0;i<130&&g.winner===undefined;i++){
        assert.ok(targets(g).length>0)
        const a=g.ask?{type:'choice',option:g.ask.options[0]}:computer(g)
        g=apply(g,a,false).state
      }
      assert.notEqual(g.winner,undefined,rule+' should resolve')
    }
  }finally{Math.random=save}
})
