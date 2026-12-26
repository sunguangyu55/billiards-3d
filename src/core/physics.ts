import {clamp, dist2, pt, type Table, type Ball, type Point, type Pocket} from './table.ts'

export type Shot={angle:number,power:number,side:number,top:number,elevation:number}
export const standardShot=(angle=0,power=.43):Shot=>({angle,power,side:0,top:0,elevation:0})
export function validShot(s:Shot){
  return !!s&&[s.angle,s.power,s.side,s.top,s.elevation].every(Number.isFinite)&&Math.abs(s.angle)<1e4&&s.power>=.01&&s.power<=1&&
    s.side*s.side+s.top*s.top<=1.00001&&s.elevation>=0&&s.elevation<=70
}
export type EventKind='ball'|'rail'|'drop'|'out'|'bounce'|'jump'|'line'
export type Hit={kind:EventKind,time:number,a:number,b:number,speed:number,x:number,z:number}
export type Outcome={end:Ball[],events:Hit[],duration:number}
export type Track=Outcome & {ids:number[],frames:Float32Array[],interval:number}
type Body=Ball&{
  y:number,vx:number,vy:number,vz:number,wx:number,wy:number,wz:number,
  qx:number,qy:number,qz:number,qw:number,removed:boolean,fall:number,fallPocket?:Pocket,over:number
}
const G=9.81, DT=1/240, sample=2, stop=.001
const TAU=2*Math.PI
const create=(b:Ball):Body=>({id:b.id,x:b.x,z:b.z,y:0,vx:0,vy:0,vz:0,wx:0,wy:0,wz:0,
  qx:0,qy:0,qz:0,qw:1,removed:false,fall:0,over:-1})
export const speedFor=(power:number)=>.095+1.27*power+8.75*power**2
export const powerFor=(speed:number)=>clamp((Math.sqrt(1.27**2+35*Math.max(speed-.095,0))-1.27)/17.5,.01,1)
export function launch(shot:Shot,r:number){
  const {side,top,elevation}=shot
  const tilt=elevation*Math.PI/180
  const v=speedFor(shot.power)*(1-.085*(side*side+top*top))
  const a=shot.angle-side*(.019+.026*Math.sin(tilt))
  const f=Math.cos(a),g=Math.sin(a)
  const horizontal=v*Math.cos(tilt)
  // A raised butt couples side English to horizontal spin, producing curvature during slip.
  const roll=(top*1.23-1.14*Math.sin(tilt))*v/r
  const curve=side*1.72*Math.sin(tilt)*v/r
  return {vx:f*horizontal,vz:g*horizontal,vy:Math.max(0,(v*Math.sin(tilt)-.92)*.365),
    wx:roll*g+curve*f,wy:side*1.28*Math.cos(tilt)*v/r,wz:-roll*f+curve*g}
}
function rotate(b:Body,dt:number){
  const {wx,wy,wz,qx,qy,qz,qw}=b
  const f=.5*dt
  const mag=1/Math.sqrt(1+f*f*(wx*wx+wy*wy+wz*wz))
  b.qx=(qx+f*(wx*qw+wy*qz-wz*qy))*mag
  b.qy=(qy+f*(wy*qw+wz*qx-wx*qz))*mag
  b.qz=(qz+f*(wz*qw+wx*qy-wy*qx))*mag
  b.qw=(qw-f*(wx*qx+wy*qy+wz*qz))*mag
}
function cloth(b:Body,t:Table,dt:number){
  const r=t.r
  const ux=b.vx+r*b.wz,uz=b.vz-r*b.wx,u=Math.sqrt(ux*ux+uz*uz)
  // With I = 2mR²/5 a unit friction impulse changes slip by 7/2.
  let rolling=dt
  if(u>1e-7){
    const f=Math.min(.20*G*dt/u,2/7)
    const ix=-ux*f,iz=-uz*f
    b.vx+=ix;b.vz+=iz;b.wx-=2.5*iz/r;b.wz+=2.5*ix/r
    rolling=Math.max(0,dt-u/(3.5*.20*G))
  }
  if(rolling>0){
    const v=Math.sqrt(b.vx*b.vx+b.vz*b.vz)
    const f=v<t.drag*rolling+stop?0:1-t.drag*rolling/v
    b.vx*=f;b.vz*=f;b.wx=b.vz/r;b.wz=-b.vx/r
  }
  b.wy=Math.sign(b.wy)*Math.max(0,Math.abs(b.wy)-10.7*dt)
}
function resolvePair(a:Body,b:Body,r:number){
  let nx=b.x-a.x,ny=b.y-a.y,nz=b.z-a.z
  const d2=nx*nx+ny*ny+nz*nz
  if(d2>=4*r*r||d2===0)return 0
  const d=Math.sqrt(d2)
  nx/=d;ny/=d;nz/=d
  const extra=(2*r-d)*.50001
  a.x-=extra*nx;a.z-=extra*nz;a.y=Math.max(0,a.y-extra*ny)
  b.x+=extra*nx;b.z+=extra*nz;b.y=Math.max(0,b.y+extra*ny)
  const dx=b.vx-a.vx,dy=b.vy-a.vy,dz=b.vz-a.vz
  const speed=-(dx*nx+dy*ny+dz*nz)
  if(speed<=0)return 0
  const impulse=(1+.958-Math.min(.027,speed*.003))*.5*speed
  // Tangential friction at the two contact patches accounts for cut and spin induced throw.
  const slip=(-dx*nz+dz*nx)+r*(a.wy+b.wy)
  const mu=.014+.047*Math.exp(-Math.abs(slip)*1.38)
  const jt=clamp(-slip/7,-mu*impulse,mu*impulse)
  const ix=nx*impulse-jt*nz,iz=nz*impulse+jt*nx
  a.vx-=ix;a.vz-=iz;a.vy-=impulse*ny
  b.vx+=ix;b.vz+=iz;b.vy+=impulse*ny
  a.wy+=jt*2.5/r;b.wy+=jt*2.5/r
  if(a.y===0&&a.vy<0)a.vy=0
  if(b.y===0&&b.vy<0)b.vy=0
  return speed
}
// A split hit has two coupled normal constraints. Resolving one first causes an
// artificial sideways kick, even if both resting balls are perfectly symmetric.
function splitContact(all:Body[],r:number,dt:number){
  const a=all[0],v2=a.vx*a.vx+a.vz*a.vz
  if(a.removed||a.y||a.vy||v2<1e-8)return
  let first:Body|undefined,second:Body|undefined,lag=0
  for(let i=1;i<all.length;i++){
    const b=all[i],x=b.x-a.x,z=b.z-a.z
    if(b.removed||Math.abs(x)>=2*r||Math.abs(z)>=2*r)continue
    const gap=4*r*r-x*x-z*z
    if(gap<=0)continue
    if(b.y||b.vy||b.vx||b.vz||second)return
    const dot=x*a.vx+z*a.vz
    if(dot<=0)return
    const back=gap/(dot+Math.sqrt(dot*dot+v2*gap))
    if(back>dt+1e-8)return
    if(!first){first=b;lag=back}
    else{
      if(Math.abs(back-lag)>1e-7)return
      second=b
    }
  }
  if(!first||!second)return
  const x=a.x-lag*a.vx,z=a.z-lag*a.vz
  const patch=(b:Body)=>{
    const nx=(b.x-x)/(2*r),nz=(b.z-z)/(2*r),speed=nx*a.vx+nz*a.vz
    const slip=a.vx*nz-a.vz*nx+r*(a.wy+b.wy)
    const mu=.014+.047*Math.exp(-Math.abs(slip)*1.38)
    return {b,nx,nz,speed,slip,mu,normal:0,tangent:0,rhs:(1+.958-Math.min(.027,speed*.003))*speed}
  }
  const p=patch(first),q=patch(second)
  const dot=p.nx*q.nx+p.nz*q.nz,cross=p.nx*q.nz-p.nz*q.nx
  if(p.speed<=0||q.speed<=0)return
  // [ 2 dot / dot 2 ] maps normal impulses to relative velocity changes.
  for(let i=0;i<3;i++){
    const u=p.rhs+cross*q.tangent,v=q.rhs-cross*p.tangent
    p.normal=(2*u-dot*v)/(4-dot*dot);q.normal=(2*v-dot*u)/(4-dot*dot)
    if(p.normal<=0||q.normal<=0)return
    for(const c of [p,q])c.tangent=clamp(-c.slip/7,-c.mu*c.normal,c.mu*c.normal)
  }
  a.x=x;a.z=z
  for(const c of [p,q]){
    const b=c.b
    b.vx=c.normal*c.nx-c.tangent*c.nz;b.vz=c.normal*c.nz+c.tangent*c.nx
    a.vx-=b.vx;a.vz-=b.vz
    b.wy+=c.tangent*2.5/r;a.wy+=c.tangent*2.5/r
    b.x+=b.vx*lag;b.z+=b.vz*lag
  }
  a.x+=a.vx*lag;a.z+=a.vz*lag
  return [p,q]
}
function hitCushion(b:Body,t:Table,nx:number,nz:number,depth:number){
  b.x+=nx*depth;b.z+=nz*depth
  const vn=b.vx*nx+b.vz*nz
  if(vn>=0)return 0
  const e=t.bounce+clamp(.07-.041*Math.abs(vn),-.14,.066)
  const impulse=-(1+e)*vn
  const tangent=-b.vx*nz+b.vz*nx+b.wy*t.r
  const jt=clamp(-tangent*.258,-.175*impulse,.175*impulse)
  b.vx+=nx*impulse-nz*jt;b.vz+=nz*impulse+nx*jt
  b.wy+=jt*2.44/t.r
  // The rubber nose is above the equator. Retain part of the incident roll.
  const slip=(b.wx*nz-b.wz*nx)*t.r
  const change=clamp(.42*impulse-.15*slip,-.64*impulse,.64*impulse)
  b.wx+=nz*change/t.r;b.wz-=nx*change/t.r
  return -vn
}
function throat(t:Table,x:number,z:number){
  const ax=Math.abs(x),az=Math.abs(z)
  if(az<t.z-.09||ax<t.x-.10&&ax>.095)return
  const p=t.pockets[(z>0?3:0)+(ax<.095?1:x>0?2:0)]
  const d2=(p.x-x)**2+(p.z-z)**2
  // Centre must reach the fall line beyond the shelf, not merely enter the mouth.
  if(d2<(p.radius-t.r*.33)**2||(p.side?az>t.z+.03&&ax<t.side-.012:ax+az>t.x+t.z+.026&&d2<p.radius**2*1.6))return p
}
export function simulate(t:Table,balls:Ball[],shot:Shot,record=true):Track{
  if(!validShot(shot))throw new RangeError('Invalid stroke')
  const sorted=[...balls].sort((a,b)=>a.id-b.id), all=sorted.map(create)
  const cue=all[0],r=t.r
  if(cue?.id!==0)throw new Error('Missing cue ball')
  Object.assign(cue,launch(shot,r))
  const events:Hit[]=[],frames:Float32Array[]=[]
  const crossed=new Set<number>(), jumped=new Set<number>()
  const railTime=new Map<number,number>(),clocked=new Map<number,number>()
  let time=0
  function log(kind:EventKind,b:Body,other:number,speed:number){
    events.push({kind,time,a:b.id,b:other,speed,x:b.x,z:b.z})
  }
  function frame(){
    if(!record)return
    const data=new Float32Array(all.length*7)
    for(let i=0;i<all.length;i++){
      const b=all[i],j=i*7
      data[j]=b.x;data[j+1]=b.y;data[j+2]=b.z
      data[j+3]=b.qx;data[j+4]=b.qy;data[j+5]=b.qz;data[j+6]=b.qw
    }
    frames.push(data)
  }
  frame()
  let maxSpeed=Math.hypot(cue.vx,cue.vz,cue.vy),rest=0
  for(let step=1;step<=240*34;step++){
    const steps=Math.max(1,Math.ceil(maxSpeed*DT/(r*.22)))
    const dt=DT/steps
    let moving=false, spinning=false
    for(let tick=0;tick<steps;tick++){
      time=((step-1)+(tick+1)/steps)*DT
      maxSpeed=0;moving=false;spinning=false
      for(const b of all){
        if(b.removed){
          if(time-b.fall>.33)continue
          const p=b.fallPocket
          if(p){
            b.x+=(p.x-b.x)*dt*18;b.z+=(p.z-b.z)*dt*18
          }else {b.x+=b.vx*dt;b.z+=b.vz*dt}
          b.y-=G*dt*(time-b.fall)
          moving=true
          continue
        }
        if(!(b.vx||b.vz||b.vy||b.y||b.wx||b.wy||b.wz))continue
        const inAir=b.y>0||b.vy>0
        if(inAir){
          b.y+=b.vy*dt-.5*G*dt*dt;b.vy-=G*dt
          if(b.y<=0){
            b.y=0
            if(b.vy<-.40)log('bounce',b,-1,-b.vy)
            b.vy=b.vy<-.4?-b.vy*.28:0
            b.vx*=.977;b.vz*=.977
          }
        }else cloth(b,t,dt)
        b.x+=b.vx*dt;b.z+=b.vz*dt
        if(record)rotate(b,dt)
        if(b.id&&b.x< -t.x/2&&!crossed.has(b.id)){
          crossed.add(b.id);log('line',b,-1,0)
        }
      }
      const split=splitContact(all,r,dt)
      if(split)for(const hit of split){
        clocked.set(hit.b.id,events.length)
        log('ball',cue,hit.b.id,hit.speed)
      }
      // Correct penetration in alternating order for dense racks.
      for(let pass=0;pass<4;pass++){
        let overlap=false
        for(let k=0;k<all.length-1;k++){
          const i=(pass+step)%2?k:all.length-2-k
          const a=all[i]
          if(a.removed)continue
          for(let l=i+1;l<all.length;l++){
            const j=(pass+step)%2?l:all.length-l+i
            const b=all[j]
            if(b.removed||Math.abs(a.x-b.x)>=2*r||Math.abs(a.z-b.z)>=2*r)continue
            if(a.id===0&&a.y>1.8*r&&dist2(a,b)<r*r&&!jumped.has(b.id)){
              jumped.add(b.id);log('jump',a,b.id,a.y)
            }
            const speed=resolvePair(a,b,r)
            if(speed>0){
              overlap=true
              const code=a.id*32+b.id
              // Repeated solver passes refine a single real contact, not separate impacts.
              const prior=clocked.get(code)
              if(prior===undefined||time-events[prior].time>.002){
                clocked.set(code,events.length)
                log('ball',a,b.id,speed)
              }else if(events[prior].time===time)events[prior].speed=Math.max(events[prior].speed,speed)
            }
          }
        }
        for(const b of all){
          if(b.removed||Math.abs(b.z)<t.z-r&&Math.abs(b.x)<t.x-r)continue
          const p=b.y<.004?throat(t,b.x,b.z):undefined
          if(p){
            log('drop',b,p.id,Math.hypot(b.vx,b.vz))
            b.removed=true;b.fall=time;b.fallPocket=p;moving=true
            continue
          }
          if(Math.abs(b.z)>t.z+t.depth+.008||Math.abs(b.x)>t.x+t.depth+.008||
            b.y<t.railHeight&&(Math.abs(b.z)>t.z+.004||Math.abs(b.x)>t.x+.004)&&b.over===1){
            log('out',b,-1,Math.hypot(b.vx,b.vz));b.removed=true;b.fall=time;moving=true
            continue
          }
          if(b.y>=t.railHeight){
            if(Math.abs(b.z)>t.z||Math.abs(b.x)>t.x)b.over=1
            continue
          }
          const rr=b.y>t.railHeight-r?Math.sqrt(Math.max(0,r*r-(b.y+r-t.railHeight)**2)):r
          for(const edge of t.edges){
            const k=clamp(((b.x-edge.a.x)*edge.dx+(b.z-edge.a.z)*edge.dz)/edge.len2)
            const dx=b.x-edge.a.x-k*edge.dx,dz=b.z-edge.a.z-k*edge.dz
            const d2=dx*dx+dz*dz
            if(d2>=rr*rr||d2<1e-16)continue
            const d=Math.sqrt(d2)
            const speed=hitCushion(b,t,dx/d,dz/d,rr-d+1e-8)
            if(speed>0){
              overlap=true
              const key=b.id*8+edge.index
              if(time-(railTime.get(key)??-1)>.03){log('rail',b,edge.index,speed);railTime.set(key,time)}
            }
          }
        }
        if(!overlap)break
      }
      for(const b of all){
        if(b.removed)continue
        const v2=b.vx*b.vx+b.vy*b.vy+b.vz*b.vz
        if(v2>maxSpeed*maxSpeed)maxSpeed=Math.sqrt(v2)
        if(v2>0||b.y||Math.abs(b.wx)+Math.abs(b.wz)>.02)moving=true
        if(Math.abs(b.wy)>.45)spinning=true
      }
    }
    if(step%sample===0)frame()
    if(!moving){rest+=DT;if((!spinning||rest>.56)&&step%sample===0)break}else rest=0
  }
  const end=all.filter(b=>!b.removed).map(({id,x,z})=>({id,x,z}))
  return {ids:all.map(b=>b.id),end,duration:time,events,frames,interval:sample*DT}
}
export type Ray={end:Point,at:number,id?:number,rail?:number,normal?:Point,pocket?:number}
export function trace(t:Table,balls:Ball[],from:Point,angle:number,skip:number,limit=10):Ray{
  const dx=Math.cos(angle),dz=Math.sin(angle)
  const at=(d:number)=>pt(from.x+dx*d,from.z+dz*d)
  let ray:Ray={end:at(limit),at:limit}
  function circle(p:Point,r:number,id?:number,rail?:number,pocket?:number){
    const a=p.x-from.x,b=p.z-from.z
    const proj=a*dx+b*dz, cross=a*dz-b*dx
    if(proj<=0||cross*cross>=r*r)return
    const d=Math.max(0,proj-Math.sqrt(r*r-cross*cross))
    if(d>=ray.at)return
    const end=at(d)
    ray={end,at:d,normal:pt((end.x-p.x)/r,(end.z-p.z)/r),id,rail,pocket}
  }
  for(const b of balls)if(b.id!==skip)circle(b,2*t.r,b.id)
  for(const p of t.pockets)circle(p,p.radius-t.r*.33,undefined,undefined,p.id)
  for(const e of t.edges){
    circle(e.a,t.r,undefined,e.index);circle(e.b,t.r,undefined,e.index)
    const len=Math.sqrt(e.len2)
    let nx=-e.dz/len,nz=e.dx/len
    if(nx*dx+nz*dz>0){nx=-nx;nz=-nz}
    const dot=nx*dx+nz*dz
    if(Math.abs(dot)<1e-8)continue
    const d=(t.r+(e.a.x-from.x)*nx+(e.a.z-from.z)*nz)/dot
    if(d<-1e-6||d>=ray.at)continue
    const end=at(Math.max(0,d)),k=((end.x-e.a.x)*e.dx+(end.z-e.a.z)*e.dz)/e.len2
    if(k>=0&&k<=1)ray={end,at:Math.max(0,d),normal:pt(nx,nz),rail:e.index}
  }
  return ray
}
export function normalizeAngle(a:number){return ((a+Math.PI)%TAU+TAU)%TAU-Math.PI}
