import {test} from 'node:test'
import assert from 'node:assert/strict'
import {decodeClip,encodeClip} from '../src/core/clip.ts'
import {rules,table,ball} from '../src/core/table.ts'
import {fresh} from '../src/core/game.ts'
import {simulate,standardShot} from '../src/core/physics.ts'
import {startAim} from '../src/core/aim.ts'

for(const rule of rules)test('Shot book · '+rule+' survives copying and re-simulation without rounding',()=>{
  const game=fresh({mode:'local',rule})
  const shot={...startAim(game),side:-.109384578892,top:.2655897911,elevation:3}
  const original={rule,balls:game.balls,shot}
  const code=encodeClip(original)
  assert.match(code,/^MB1-[A-Za-z0-9_-]+$/)
  assert.ok(code.length<560)
  const other=decodeClip('https://example.invalid/games/midnight/#shot='+code)
  assert.deepEqual(other,original)
  assert.deepEqual(decodeClip(code),original)
  const a=simulate(table(rule),game.balls,shot),b=simulate(table(rule),other.balls,other.shot)
  assert.deepEqual(b.end,a.end)
  assert.deepEqual(b.events,a.events)
  assert.deepEqual(b.frames,a.frames)
  const keys=a.events.filter(e=>e.kind==='ball').map(e=>[e.a,e.b,e.time].join(' '))
  assert.equal(keys.length,new Set(keys).size)
})
test('Shot book · partial snooker layout, minimum two-ball layout, arbitrary valid cue settings',()=>{
  const g={...fresh({rule:'snooker'}),balls:[ball(0,-.23,.14),ball(1,1,0)]}
  const s=startAim(g)
  assert.ok(Number.isFinite(s.angle))
  const tiny={rule:g.rule,balls:g.balls,shot:{...s,side:-1,power:.01,elevation:70}}
  assert.deepEqual(decodeClip(encodeClip(tiny)),tiny)
})
test('Shot book · rejects out-of-range, truncated, non-finite and overlapping layouts',()=>{
  const clip={rule:'nine',balls:[ball(0,-.23,.14),ball(1,1,0)],shot:standardShot()}
  const code=encodeClip(clip)
  for(const val of [null,'','MB1-','MB1-x',code.slice(0,-1),code+'!',code+'A','MB2-'+code.slice(4),code.repeat(32),new Uint8Array()]){
    assert.equal(decodeClip(val),undefined)
  }
  for(const cards of [[ball(0,.1,0),ball(0,-.2,0)],[ball(0,.1,0),ball(3,.1,.02)],[ball(0,.1,0),ball(12,.5,0)],
    [ball(1,.1,0),ball(2,-.2,0)],[ball(0,10,0),ball(3,-.2,0)],[ball(0,0,Infinity),ball(5,0,.14)]]){
    assert.equal(decodeClip(encodeClip({...clip,balls:cards})),undefined)
  }
  for(const change of [{angle:NaN},{side:4},{power:1.1},{top:1,side:.3},{elevation:-3}]){
    assert.equal(decodeClip(encodeClip({...clip,shot:{...clip.shot,...change}})),undefined)
  }
})

import {exhibits} from '../src/core/exhibits.ts'
function play(i){
  const c=decodeClip(encodeClip(exhibits[i]))
  const t=simulate(table(c.rule),c.balls,c.shot)
  assert.ok(t.end.some(b=>b.id===0))
  return t
}
test('One stroke, three pockets · equal impacts keep the cue on axis throughout',()=>{
  const tr=play(0),p=tr.events.filter(e=>e.kind==='drop')
  assert.deepEqual(p.map(e=>e.b).sort(),[0,1,2])
  assert.ok(p.every(e=>Math.abs(e.time-p[0].time)<=1/120))
  assert.ok(tr.frames.every(f=>Math.abs(f[0])<1e-7))
  const c=exhibits[0],mirrored=c.balls.map(b=>({...b,x:-b.x}))
  const reverse=simulate(table(c.rule),mirrored,c.shot)
  assert.ok(reverse.frames.every(f=>Math.abs(f[0])<1e-7))
  assert.equal(reverse.end.length,1)
})
test('Jump · clears three blockers, strikes the 1 on landing and pots it',()=>{
  const t=play(1)
  assert.equal(t.events.filter(e=>e.kind==='jump').length,3)
  assert.deepEqual(t.events.filter(e=>e.kind==='ball').map(e=>e.b),[1])
  assert.equal(t.events.find(e=>e.kind==='drop').a,1)
})
test('Swerve · curves around a cluster with no collisions before potting the 3',()=>{
  const t=play(2)
  assert.deepEqual(t.events.filter(e=>e.kind==='ball').map(e=>e.b),[3])
  assert.equal(t.events.find(e=>e.kind==='drop').b,4)
})
test('Three-cushion kick · three different cushions before potting the 8',()=>{
  const t=play(3),strike=t.events.find(e=>e.kind==='ball')
  assert.equal(strike.b,8)
  const rails=t.events.filter(e=>e.kind==='rail'&&e.time<strike.time)
  assert.equal(rails.length,3)
  assert.equal(new Set(rails.map(e=>e.b)).size,3)
  assert.equal(t.events.find(e=>e.kind==='drop').a,8)
})
