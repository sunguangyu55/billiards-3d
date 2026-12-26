// Metres, seconds and radians. +y is up, +x points to the rack and +z to the near rail.
export type Rule = 'heyball' | 'snooker' | 'nine' | 'eight'
export type Point = { x:number, z:number }
export type Ball = Point & { id:number }
export type Segment = { a:Point, b:Point, dx:number, dz:number, len2:number, index:number }
export type Pocket = Point & { id:number, radius:number, side:boolean, label:string }
export type Rail = { index:number, nose:Point[], out:Point, along:Point, length:number, cornerA:boolean, cornerB:boolean }
export type Table = {
  rule:Rule, x:number, z:number, r:number, pockets:Pocket[], rails:Rail[], edges:Segment[],
  drag:number, bounce:number, depth:number, corner:number, side:number, railHeight:number
}
export const rules:Rule[]=['heyball','snooker','nine','eight']
export const title:Record<Rule,string>={heyball:'中式八球',snooker:'斯诺克',nine:'花式九球',eight:'美式八球'}
export const edition:Record<Rule,string>={heyball:'Heyball · 2025',snooker:'15 红球 · 2024/25',nine:'WPA · 2026',eight:'WPA · 2026'}
export const pt=(x:number,z:number):Point=>({x,z})
export const clamp=(n:number,min=0,max=1)=>Math.max(min,Math.min(max,n))
export const dist2=(a:Point,b:Point)=>(a.x-b.x)**2+(a.z-b.z)**2
export const dist=(a:Point,b:Point)=>Math.sqrt(dist2(a,b))
export const dir=(a:Point,b:Point)=>Math.atan2(b.z-a.z,b.x-a.x)
export const polar=(p:Point,a:number,d:number)=>pt(p.x+d*Math.cos(a),p.z+d*Math.sin(a))
export const ball=(id:number,x:number,z:number):Ball=>({id,x,z})
export const isRed=(n:number)=>n>0&&n<=15
export const snookVal=(n:number)=>n>15?n-14:n>0?1:0
export const snookNames=['白球','红球','黄球','绿球','棕球','蓝球','粉球','黑球']
export function nameOf(rule:Rule,id:number){return rule==='snooker'?snookNames[snookVal(id)]:id===0?'白球':id+' 号球'}
export function colorOf(rule:Rule,id:number){
  if(id===0)return '#fff9e9'
  return rule==='snooker'?['','#e80c24','#ffd322','#159c54','#a54515','#1661e5','#fc779a','#15141c'][snookVal(id)]:
    ['#11131b','#ffc116','#125ae5','#ed2836','#712bc2','#fb6615','#00a56b','#9c1835'][id%8]
}
export const isStripe=(id:number)=>id>8
export function segmentDistance2(p:Point,a:Point,b:Point){
  const dx=b.x-a.x, dz=b.z-a.z
  const s=clamp(((p.x-a.x)*dx+(p.z-a.z)*dz)/(dx*dx+dz*dz||1))
  return (p.x-a.x-s*dx)**2+(p.z-a.z-s*dz)**2
}
// The rounded jaws and flat cuts are shared by the renderer, guide and collision solver.
function buildTable(rule:Rule){
  const snooker=rule==='snooker', us=rule==='eight'||rule==='nine'
  const x=snooker?1.7845:1.27, z=snooker?.889:us?.635:.63, r=snooker?.02625:.028575
  const corner=snooker?.069:us?.082:.076, side=snooker?.049:us?.065:.057
  const depth=snooker?.045:.048
  const pockets:Pocket[]=[], rails:Rail[]=[], edges:Segment[]=[]
  for(const sz of [-1,1])for(const sx of [-1,0,1]){
    pockets.push({id:pockets.length,x:sx*(x+.017),z:sz*(z+(sx===0?.043:.017)),
      radius:(sx===0?side*.94:corner*.73),side:sx===0,label:(sz<0?'远':'近')+['左袋','中袋','右袋'][sx+1]})
  }
  function rail(origin:Point,along:Point,out:Point,length:number,cornerA:boolean,cornerB:boolean){
    const index=rails.length
    // Local rail coordinates measured from each pocket axis towards the cushion.
    function jaw(positive:boolean,isCorner:boolean){
      const gap=isCorner?corner:side
      const curve=us?.002:snooker?.023:.019
      const endGap=gap-(isCorner?(us?.031:.036):(us?.010:.012))
      const local=[pt(endGap,depth)]
      const a=pt(gap-(isCorner?.013:.006),curve), b=pt(gap-.002,0), c=pt(gap+curve,0)
      for(let i=0;i<=6;i++){
        const t=i/6,u=1-t
        local.push(pt(a.x*u*u+2*b.x*t*u+c.x*t*t,a.z*u*u))
      }
      return local.map(p=>{
        const s=positive?p.x:length-p.x
        return pt(origin.x+along.x*s+out.x*p.z,origin.z+along.z*s+out.z*p.z)
      })
    }
    const nose=[...jaw(true,cornerA),...jaw(false,cornerB).reverse()]
    rails.push({index,nose,out,along,length,cornerA,cornerB})
    for(let i=1;i<nose.length;i++){
      const a=nose[i-1],b=nose[i],dx=b.x-a.x,dz=b.z-a.z
      edges.push({a,b,dx,dz,len2:dx*dx+dz*dz,index})
    }
  }
  for(const s of [-1,1]){
    rail(pt(-x,s*z),pt(1,0),pt(0,s),x,true,false)
    rail(pt(0,s*z),pt(1,0),pt(0,s),x,false,true)
    rail(pt(s*x,-z),pt(0,1),pt(s,0),z*2,true,true)
  }
  return {rule,x,z,r,pockets,rails,edges,drag:snooker?.135:.185,bounce:snooker?.83:.79,depth,corner,side,railHeight:1.30*r}
}
const tables=new Map<Rule,Table>(rules.map(rule=>[rule,buildTable(rule)]))
export function table(rule:Rule){return tables.get(rule)!}
export function spot(t:Table,id:number){
  if(t.rule!=='snooker')return pt(t.x/2,0)
  const baulk=-t.x+.737
  return [pt(baulk,.292),pt(baulk,-.292),pt(baulk,0),pt(0,0),pt(t.x/2,0),pt(t.x-.324,0)][id-16]
}
export type Hand='none'|'any'|'head'|'d'
export function legalPlace(t:Table,p:Point,balls:Ball[],hand:Hand='any',except=0,margin=0){
  if(!Number.isFinite(p.x)||!Number.isFinite(p.z)||Math.abs(p.x)>t.x-t.r||Math.abs(p.z)>t.z-t.r)return false
  if(hand==='head'&&p.x>=-t.x/2)return false
  if(hand==='d'&&(p.x>-.0000001-t.x+.7370002||dist2(p,spot(t,18))>.292**2+1e-9))return false
  return !balls.some(b=>b.id!==except&&dist2(p,b)<(2*t.r+margin)**2-1e-10)
}
export function freePlace(t:Table,balls:Ball[],hand:Hand,desired:Point,except=0){
  if(legalPlace(t,desired,balls,hand,except))return desired
  for(let radius=t.r*.25;radius<2*t.x;radius+=t.r*.25){
    const n=Math.ceil(2*Math.PI*radius/(t.r*.35))
    for(let i=0;i<n;i++){
      const p=polar(desired,i/n*2*Math.PI,radius)
      if(legalPlace(t,p,balls,hand,except))return p
    }
  }
  throw new Error('No legal position')
}
export const cueStart=(t:Table)=>t.rule==='snooker'?pt(-t.x+.62,.165):pt(-.59*t.x,0)
export function respot(t:Table,balls:Ball[],id:number){
  const original=spot(t,id)
  const open=(p:Point)=>legalPlace(t,p,balls,'any',id,.00005)
  let p=original
  if(!open(p)&&t.rule==='snooker')for(let i=21;i>=16;i--){const q=spot(t,i);if(open(q)){p=q;break}}
  if(!open(p)){
    for(const s of [1,-1]){
      for(let u=.0002;u<2*t.x;u+=.0002){
        const q=pt(original.x+s*u,original.z)
        if(open(q)){p=q;break}
      }
      if(open(p))break
    }
  }
  balls.push(ball(id,p.x,p.z))
}
export function rack(t:Table):Ball[]{
  const sn=t.rule==='snooker', nine=t.rule==='nine', white=cueStart(t), balls=[ball(0,white.x,white.z)]
  const order=sn?Array.from({length:15},(_,i)=>i+1):nine?[1,3,5,8,9,2,6,4,7]:[1,10,7,5,8,14,12,3,9,6,4,13,15,2,11]
  const step=2*t.r+.000025
  const foot=t.x/2+(sn?step+.001:nine?-Math.sqrt(3)*step:0)
  let j=0
  for(let i=0;i<5;i++){
    const n=nine&&i>2?5-i:i+1
    for(let k=0;k<n;k++)balls.push(ball(order[j++],foot+Math.sqrt(.75)*step*i,(k-(n-1)/2)*step))
  }
  if(sn) for(let id=16;id<=21;id++)balls.push({id,...spot(t,id)})
  return balls
}
