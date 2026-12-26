import {test} from 'node:test'
import assert from 'node:assert/strict'
import {table,ball,legalPlace,spot,rack,rules,dist} from '../src/core/table.ts'
import {fresh,apply,adjudicate,decide,targets,defaultCall,snookered,whiteOf} from '../src/core/game.ts'
import {standardShot} from '../src/core/physics.ts'
import {aimAt} from '../src/core/game.ts'

const state=(rule='heyball',fields={})=>({...fresh({mode:'local',rule}),breaking:false,hand:'none',...fields})
const opening=(rule='heyball')=>fresh({mode:'local',rule})
const ev=(kind,a,b,time=1)=>({kind,a,b,time,speed:1,x:0,z:0})
const hit=(id,time=1)=>ev('ball',0,id,time),drop=(id,at=2,t=1.7)=>ev('drop',id,at,t),rail=(id,time=1.3)=>ev('rail',id,1,time)
const frame=(before,events,call={},end=before.balls.filter(b=>!events.some(e=>['drop','out'].includes(e.kind)&&e.a===b.id)))=>
  adjudicate(before,{end,events,duration:4},call)
const black=(rule='heyball')=>state(rule,{solid:0,balls:opening(rule).balls.filter(b=>!b.id||b.id>=8)})
const open=state()
const solid=state('heyball',{solid:0})
const sn=state('snooker')

test('Racks have the required number of balls, correct dimensions and no interpenetration',()=>{
  for(const rule of rules){
    const t=table(rule),bs=rack(t)
    assert.equal(bs.length,rule==='snooker'?22:rule==='nine'?10:16)
    assert.equal(new Set(bs.map(b=>b.id)).size,bs.length)
    for(const a of bs)assert.ok(legalPlace(t,a,bs,'any',a.id))
    for(const b of bs)for(const c of bs)if(b!==c)assert.ok(dist(b,c)>=2*t.r)
    if(rule==='nine')assert.equal(bs.find(b=>b.id===9).x,t.x*.5)
  }
})
test('H01 · legal 8 on break is a choice, not a win',()=>{
  const g=frame(opening(),[hit(1),drop(8)])
  assert.equal(g.winner,undefined);assert.equal(g.turn,0);assert.deepEqual(g.ask.options,['restore','rack'])
  const next=decide(g,'restore')
  assert.equal(next.balls.filter(b=>b.id===8).length,1)
  assert.equal(next.solid,null);assert.equal(decide(g,'rack').breaking,true)
})
test('H02, A02 · break scratch with 8 preserves the distinct choices',()=>{
  for(const rule of ['heyball','eight']){
    const g=frame(opening(rule),[hit(1),drop(8),drop(0)])
    assert.equal(g.turn,1);assert.equal(decide(g,'hand').hand,'head')
    assert.equal(g.ask.options.includes('otherRack'),rule==='heyball')
    assert.equal(decide(g,'rack').turn,1)
  }
})
test('H03 · open after a potted break, then assign the first group',()=>{
  const g=frame(opening(),[hit(1),drop(3)])
  assert.equal(g.turn,0);assert.equal(g.solid,null)
  assert.equal(frame(g,[hit(11),drop(11)]).solid,1)
})
test('H04 · simultaneous hits and two pots allow group choice independent of event array order',()=>{
  for(const [a,b] of [[1,11],[11,1]]){
    const g=frame(open,[hit(a),hit(b),drop(b),drop(a)])
    assert.deepEqual(g.ask.options,['solid','stripe'])
    assert.equal(decide(g,'solid').solid,0);assert.equal(decide(g,'stripe').solid,1)
  }
})
test('H05, H06 · no new cushion after contact is a foul, even with a pre-hit rail',()=>{
  for(const events of [[hit(1)],[rail(0,.2),hit(1)]]){
    const g=frame(solid,events);assert.equal(g.hand,'any');assert.equal(g.turn,1)
  }
  const legal=frame(solid,[hit(2),rail(0)])
  assert.equal(legal.hand,'none');assert.equal(legal.report.foul,false)
})
test('H07 · last group ball plus 8 loses even when the 8 drops last',()=>{
  const b=black();b.balls.push(ball(7,.37,.21))
  assert.equal(frame(b,[hit(7),drop(7),drop(8)]).winner,1)
})
test('H08, H09 · a scratch alone does not lose, uncalled black wins',()=>{
  const scratch=frame(black(),[hit(8),drop(0)])
  assert.equal(scratch.hand,'any');assert.equal(scratch.winner,undefined)
  assert.equal(frame(black(),[hit(8),drop(8,4)],{pocket:0,id:8}).winner,0)
})
test('H10 · unresolved first hit falls in favour of legal contact',()=>{
  assert.equal(frame(solid,[hit(12),hit(1),rail(12)]).report.foul,false)
  assert.equal(frame(solid,[hit(12),hit(1,1.1),rail(12)]).report.foul,true)
})
test('H11 · late drops in the physical record are resolved before the turn changes',()=>{
  const g=frame(solid,[hit(1),drop(1,2,3.2)])
  assert.equal(g.turn,0);assert.equal(g.score[0],1)
})
test('H12 & S09 · play away from an object frozen to the cue ball',()=>{
  for(const rule of ['heyball','snooker']){
    const g=state(rule,{balls:[ball(0,0,0),ball(1,2*table(rule).r,0)]})
    const r=apply(g,{type:'shot',shot:standardShot(Math.PI,.16)},false)
    assert.equal(r.state.report.foul,rule==='heyball');assert.equal(r.state.turn,1)
  }
})
test('H13 & S10 · jumping an obstructing ball before first contact',()=>{
  const action=[ev('jump',0,3,.5),hit(1),drop(1)]
  assert.equal(frame(solid,action).report.foul,false)
  assert.equal(frame(sn,action).report.foul,true)
  assert.equal(frame(sn,[hit(1),ev('bounce',0,-1,1.3)]).report.foul,false)
})
test('A01 · called 8 in the wrong pocket loses',()=>{
  const g=frame(black('eight'),[hit(8),drop(8,4)],{id:8,pocket:0})
  assert.equal(g.winner,1)
  assert.equal(frame(black('eight'),[hit(8),drop(8,4)],{id:8,pocket:4}).winner,0)
})
test('A03 · declared safety pots stand, but give up the turn',()=>{
  const g=frame(state('eight',{solid:0}),[hit(3),drop(3)],{safety:true,id:3,pocket:2})
  assert.equal(g.turn,1);assert.equal(g.report.foul,false);assert.ok(!g.balls.some(b=>b.id===3))
})
test('A04 · unambiguous straight shot infers its intended pocket',()=>{
  const g=state('eight',{balls:[ball(0,-.68,.33),ball(3,.45,-.231)]})
  const shot=standardShot(aimAt(g,3,2),.39)
  assert.deepEqual(defaultCall(g,shot),{id:3,pocket:2})
  const r=apply(g,{type:'shot',shot},false)
  assert.equal(r.state.turn,0);assert.equal(r.state.solid,0)
})
test('N01, N05 · legal combination can win, wrong first requires respot',()=>{
  const nine=state('nine');nine.balls=nine.balls.filter(b=>b.id!==1)
  assert.equal(targets(nine)[0].id,2)
  assert.equal(frame(nine,[hit(2),drop(9)]).winner,0)
  const g=frame(nine,[hit(3),drop(9)])
  assert.equal(g.hand,'any');assert.equal(g.winner,undefined);assert.ok(g.balls.some(b=>b.id===9))
})
test('N02 · push out does not win on 9 and lets opponent pass',()=>{
  const g=frame(state('nine',{push:true}),[drop(9)],{push:true})
  assert.equal(g.turn,1);assert.equal(g.ask.kind,'push')
  assert.ok(g.balls.some(b=>b.id===9))
  assert.equal(decide(g,'pass').turn,0)
})
test('N03 · two fouls are shown before the third foul loses',()=>{
  const g=frame(state('nine',{fouls:[1,0]}),[])
  assert.equal(g.fouls[0],2);assert.equal(g.winner,undefined)
  const back=frame(g,[hit(1),rail(1)])
  assert.equal(back.turn,0);assert.equal(back.fouls[0],2)
  assert.equal(frame(back,[]).winner,1)
})
test('N04, N06 · three-ball break shortfall, with and without the 9',()=>{
  for(const id of [2,9]){
    const g=frame({...opening('nine'),three:true},[hit(1),drop(id),ev('line',3,-1)])
    assert.equal(g.ask.kind,'three');assert.equal(g.winner,undefined)
    assert.equal(decide(g,'take').push,false);assert.equal(decide(g,'pass').push,true)
    assert.ok(g.balls.some(b=>b.id===9))
  }
})
test('S01 · two reds count 2, followed by a choice of colour',()=>{
  const g=frame(sn,[hit(1),drop(1),drop(5)])
  assert.equal(g.on,0);assert.equal(g.score[0],2);assert.equal(g.balls.length,20)
})
test('S02 · last red, black and ordered clearance total 35',()=>{
  let g={...sn,balls:sn.balls.filter(b=>b.id<=1||b.id>15)}
  for(const id of [1,21,16,17,18,19,20,21])g=frame(g,[hit(id),drop(id)],{id})
  assert.equal(g.score[0],35);assert.equal(g.high[0],35);assert.equal(g.winner,0)
})
test('S03 · blocked blue spot uses the highest open colour spot',()=>{
  const g=state('snooker',{balls:[ball(0,-.6,0),ball(1,0,0),ball(19,.2,0)]})
  const r=frame(g,[hit(19),drop(19)])
  const blue=r.balls.find(b=>b.id===19)
  assert.equal(dist(blue,spot(table('snooker'),21)),0)
})
test('S04 · penalty uses highest involved value, minimum four',()=>{
  assert.equal(frame(sn,[hit(21)]).score[1],7)
  assert.equal(frame(sn,[hit(16)]).score[1],4)
})
test('S05 · any red visible at both extremes prevents a free ball',()=>{
  const g={...sn,balls:[ball(0,0,0),ball(1,1,0),ball(2,0,.8),ball(16,0,.32)]}
  assert.equal(snookered(g),false)
  g.balls.push(ball(17,.51,.071));assert.equal(snookered(g),true)
})
test('S06 · free blue counts as a red and is replaced',()=>{
  const g=frame({...sn,free:true},[hit(19),drop(19)],{free:19})
  assert.equal(g.score[0],1);assert.equal(g.on,0);assert.equal(g.balls.length,sn.balls.length)
})
test('S07 · tied final black is respotted and the next score decides',()=>{
  const g=state('snooker',{on:7,score:[0,7],balls:[ball(0,0,0),ball(21,1,0)]})
  const r=frame(g,[hit(21),drop(21)])
  assert.deepEqual(r.score,[7,7]);assert.equal(r.ask.kind,'tie');assert.equal(r.hand,'d')
  const end=frame(decide(r,'take'),[hit(21),drop(21)])
  assert.equal(end.winner,r.turn)
})
const red={...sn,balls:[ball(0,0,0),ball(1,.5,0),ball(21,1.3,0)]}
test('S08 · replacing after a miss restores the table but keeps penalty points',()=>{
  const foul=frame(red,[],{},[ball(0,.2,.31),ball(1,.5,0),ball(21,1.3,0)])
  const next=decide(foul,'miss')
  assert.deepEqual(next.balls,red.balls);assert.equal(next.score[1],4);assert.equal(next.turn,0)
})
test('S11 · cue ball in off gives a D placement, valid on the diameter',()=>{
  const g=frame(sn,[hit(1),drop(0)]),t=table(g.rule)
  assert.equal(g.hand,'d');assert.ok(legalPlace(t,whiteOf(g),g.balls,g.hand))
  assert.ok(legalPlace(t,ball(0,-t.x+.737,.1),g.balls,g.hand))
  assert.throws(()=>apply(decide(g,'take'),{type:'shot',shot:standardShot(),white:{x:0,z:0}}))
})
test('S12 · no automatic miss with no clear path and snookers required',()=>{
  const g=frame({...red,score:[0,110],balls:[ball(0,0,0),ball(1,.5,0),ball(21,.2,0)]},[])
  assert.equal(g.report.foul,true);assert.ok(!g.ask.options.includes('miss'))
})
test('S13 · two replacements with full-ball path trigger a warning then loss',()=>{
  let g=red
  for(let i=0;i<2;i++)g=decide(frame(g,[]),'miss')
  assert.equal(g.misses,2);assert.equal(frame(g,[]).winner,1)
})
test('Invalid input and replays cannot mutate a finished game',()=>{
  const g=frame(black(),[hit(8),drop(8)])
  assert.throws(()=>apply(g,{type:'shot',shot:standardShot()}))
  for(const bad of [{power:NaN},{top:1,side:.2},{elevation:90},{angle:Infinity}]){
    assert.throws(()=>apply(open,{type:'shot',shot:{...standardShot(),...bad}}))
  }
})
test('Snooker · fifteen black combinations and colour clearance make a maximum of 147',()=>{
  let g=sn
  for(let id=1;id<=15;id++){
    g=frame(g,[hit(id),drop(id)])
    g=frame(g,[hit(21),drop(21)],{id:21})
  }
  assert.equal(g.score[0],120)
  for(let id=16;id<=21;id++)g=frame(g,[hit(id),drop(id)])
  assert.equal(g.winner,0);assert.equal(g.score[0],147);assert.equal(g.high[0],147)
})
test('Time attack · multiplier cap, bank bonus, streak reset, scratch and clean table',()=>{
  let g=fresh({mode:'rush'})
  g=frame(g,[hit(1),drop(1)]);assert.equal(g.score[0],100)
  g=frame(g,[hit(2),rail(2),drop(2)]);assert.equal(g.score[0],350)
  g=frame(g,[hit(3),drop(3),drop(4),drop(5),drop(6)]);assert.equal(g.score[0],2050)
  g=frame(g,[hit(7),rail(7)]);assert.equal(g.run,0)
  g=frame(g,[drop(0)]);assert.equal(g.score[0],2000);assert.equal(g.hand,'any')
  g.balls=g.balls.filter(b=>b.id<=0||b.id===7)
  g=frame(g,[hit(7),drop(7)]);assert.equal(g.score[0],2600);assert.equal(g.balls.length,16)
})
test('Eight ball · an 8 accompanied by a cue scratch loses and cannot be replayed for points',()=>{
  const r=frame(black('eight'),[hit(8),drop(8),drop(0)],{id:8,pocket:2})
  assert.equal(r.winner,1)
  assert.throws(()=>apply(r,{type:'shot',shot:standardShot()}))
})
test('H13 · an under-equator scoop over another ball is a foul, a top-side jump can be legal',()=>{
  const events=[ev('jump',0,4,.3),hit(1),drop(1)]
  const out={events,end:solid.balls.filter(b=>b.id!==1),duration:2.1}
  const low={...standardShot(0,.96),top:-1,elevation:24}
  const high={...standardShot(0,.8),top:.45,elevation:48}
  assert.equal(adjudicate(solid,out,{},low).report.foul,true)
  assert.equal(adjudicate(solid,out,{},high).report.foul,false)
})
