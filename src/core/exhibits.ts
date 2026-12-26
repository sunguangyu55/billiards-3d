import {type Clip} from './clip.ts'
import {ball} from './table.ts'
import {standardShot} from './physics.ts'

// Only inputs are stored. The normal physics engine resolves each example on the player's device.
export const exhibits:(Clip&{name:string,tip:string})[]=[
  {name:'一杆三进',tip:'正中两球，让白球继续向前撞进第三球。',rule:'heyball',
    balls:[ball(0,0,.535),ball(1,.0478,.21),ball(2,-.0478,.21),ball(3,0,-.225)],
    shot:{...standardShot(-Math.PI/2,.50),top:.29}},
  {name:'凌空越障',tip:'高杆抬起 53°，白球飞越三颗球后落地打进 1 号。',rule:'heyball',
    balls:[ball(0,-.95,.445),ball(8,-.501,.226),ball(1,.7125,-.36655),ball(14,-.432,.195),ball(10,-.569,.26)],
    shot:{...standardShot(-.4541258,.77),top:.65,elevation:53}},
  {name:'弧线绕球',tip:'抬杆加右塞，让白球绕过阻挡，把 3 号送入中袋。',rule:'heyball',
    balls:[ball(0,-.66,-.065),ball(8,-.32,.14),ball(4,-.39,.112),ball(7,-.25,.183),ball(3,-.029,.29)],
    shot:{...standardShot(0,.5),side:.95,top:.29,elevation:65}},
  {name:'三库解围',tip:'白球先碰三次库边，再薄切黑八进底袋。',rule:'heyball',
    balls:[ball(0,-.7,.12),ball(8,.49751,.21945),ball(11,-.032,.175),ball(4,.028,.185),ball(9,-.073,.126)],
    shot:standardShot(-.67,.76)}
]
