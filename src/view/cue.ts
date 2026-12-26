import * as T from 'three'
import {type TextureSet,mesh,mat,unlit,cylinder,plane,box,canvas,torus,batch,rng} from './art.ts'
import {type Shot,trace,launch} from '../core/physics.ts'
import {type Ball, type Point,type Table,dir,dist,polar,pt} from '../core/table.ts'
import {type Game,targets,whiteOf} from '../core/game.ts'
import {drills} from '../core/practice.ts'

export function cueStick(art:TextureSet){
  const root=new T.Group(),map=canvas(128,1024,c=>{
    const rand=rng(123)
    const grad=c.createLinearGradient(0,0,0,1024)
    grad.addColorStop(0,'#d29044');grad.addColorStop(.84,'#f5ce9d');grad.addColorStop(1,'#ffe0b1')
    c.fillStyle=grad;c.fillRect(0,0,128,1024)
    for(let i=0;i<800;i++){
      c.beginPath()
      c.strokeStyle='rgba(61,24,8,'+rand()*.21+')';c.lineWidth=rand()*.8
      const x=rand()*128,y=rand()*1200
      c.moveTo(x,y);c.lineTo(x+rand()*2,y-rand()*300);c.stroke()
    }
  })
  const maple=mat('#fff8ed',.04,.29,{map}),chalk=mat('#3e8b9c',.03,.81)
  const ferrule=mat('#fff4df',.01,.21),ebony=mat('#141318',.31,.2)
  const gold=mat('#efbd6a',.74,.18),wrap=mat('#1c2832',.26,.61,{bumpMap:art.felt,bumpScale:.002})
  const inlay=mat('#138782',.45,.22),silver=mat('#efefed',.85,.2)
  function part(m:T.Material,start:number,end:number,r1:number,r2=r1){
    return cylinder(root,m,0,-(start+end)/2,0,r1,r2,end-start,28)
  }
  part(chalk,0,.004,.005,.0064)
  part(ebony,.004,.007,.0064)
  part(ferrule,.007,.029,.0064,.0067)
  part(ebony,.029,.031,.0068)
  part(maple,.031,.677,.00675,.0109)
  part(ebony,.677,1.443,.01095,.0157)
  part(silver,.691,.713,.0113)
  part(wrap,1.051,1.357,.01368,.0157)
  part(inlay,1.364,1.394,.0159)
  part(gold,1.415,1.43,.0159)
  part(wrap,1.443,1.475,.0157,.0146)
  for(const d of [.51,.523,.68,.72,.735,1.04,1.055,1.352,1.361,1.4])
    part(gold,d,d+.005,d<.6?.0101:d<1?.0117:d<1.2?.0143:.016)
  for(let i=0;i<6;i++){
    const a=i*Math.PI/3
    const o=box(root,i%2?inlay:gold,.012*Math.cos(a),-.874,.012*Math.sin(a),.0017,.205,.003)
    o.rotation.y=-a
  }
  batch(root)
  return root
}
const V=(p:Point,y:number)=>new T.Vector3(p.x,y,p.z)
export type Assist=0|1|2
export class Guide{
  root=new T.Group()
  cue:T.Group
  cueShadow:T.Mesh<T.PlaneGeometry,T.ShaderMaterial>
  lines=new T.Group()
  area=new T.Group()
  art:TextureSet
  white=pt(0,0)
  back=new T.Vector3()
  base=new T.Vector3()
  constructor(art:TextureSet){
    this.art=art
    this.cue=cueStick(art)
    this.root.add(this.cue,this.lines,this.area)
    const shadow=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{size:{value:new T.Vector2(1,1)}},
      vertexShader:`varying vec3 world;varying vec2 coord;void main(){world=(modelMatrix*vec4(position,1.)).xyz;coord=uv;gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
      fragmentShader:`uniform vec2 size;varying vec2 coord;varying vec3 world;void main(){
        if(any(greaterThan(abs(world.xz),size)))discard;
        float f=abs(coord.x-.5);gl_FragColor=vec4(0.,.0,.0,(1.-smoothstep(.04,.42,f))*.29);
      }`
    })
    this.cueShadow=new T.Mesh(new T.PlaneGeometry(.061,1.47),shadow)
    this.root.add(this.cueShadow)
  }
  setPull(offset:number){
    this.cue.position.copy(this.base).addScaledVector(this.back,offset)
    this.cueShadow.position.copy(this.cue.position).addScaledVector(this.back,.73)
    this.cueShadow.position.y=.00054
  }
  static clear(g:T.Group){
    for(const c of g.children){
      if(c instanceof T.Mesh){c.geometry.dispose();c.material.dispose()}
    }
    g.clear()
  }
  mark(t:Table,g:Game,white:Point,place:boolean,chosen?:number){
    Guide.clear(this.area)
    const drill=g.mode==='drill'?drills[g.drill]:undefined
    const p=chosen??drill?.pocket
    if(p!==undefined){
      const pocket=t.pockets[p]
      torus(this.area,unlit(0xffd777),pocket.x,.049,pocket.z,pocket.radius+.004,.003)
    }
    if(drill?.zone){
      const r=drill.rad!,{x,z}=drill.zone
      mesh(this.area,new T.CircleGeometry(r,64),unlit(0xffc562,{transparent:true,opacity:.23,depthWrite:false}),x,.001,z).rotation.x=-Math.PI/2
      torus(this.area,unlit(0xffdb82),x,.001,z,r,.002)
    }
    if(place){
      torus(this.area,unlit(0xffda85),white.x,.0017,white.z,t.r*1.47,.002)
      const m=unlit(0xffdf92,{transparent:true,opacity:.19,depthWrite:false})
      if(g.hand==='head')plane(this.area,m,-.75*t.x,.00064,0,t.x*.5,2*t.z,true)
      if(g.hand==='d'){
        const geo=new T.CircleGeometry(.292,64,Math.PI/2,Math.PI)
        mesh(this.area,geo,m,-t.x+.737,.001,0).rotation.x=-Math.PI/2
      }
    }
  }
  aim(t:Table,g:Game,shot:Shot,help:Assist,placing:boolean,pocket?:number){
    Guide.clear(this.lines)
    const cue=whiteOf(g)
    if(!cue)return
    this.white=cue
    this.mark(t,g,cue,placing,pocket)
    const {angle,elevation,side,top}=shot
    const a=Math.cos(angle),b=Math.sin(angle),r=t.r
    let tilt=(elevation+2.7)*Math.PI/180
    this.base.set(cue.x-b*side*r*.52,r+top*r*.52,cue.z+a*side*r*.52)
    const edge=trace(t,[],cue,angle+Math.PI,0,1.51)
    if(edge.rail!==undefined){
      const needed=Math.atan2(.061-this.base.y,edge.at+r+.012)
      tilt=Math.max(tilt,needed)
    }
    for(const obj of g.balls){
      if(!obj.id)continue
      const x=obj.x-this.base.x,z=obj.z-this.base.z,d=-a*x-b*z,gap=Math.abs(z*a-x*b)
      if(d<=0||d>1.48||gap>=r+.011)continue
      const reach=Math.sqrt((r+.011)**2-gap**2)
      tilt=Math.max(tilt,Math.atan2(r+reach-this.base.y,d))
    }
    tilt=Math.min(tilt,1.28)
    this.back.set(-a*Math.cos(tilt),Math.sin(tilt),-b*Math.cos(tilt))
    this.base.addScaledVector(this.back,r*Math.sqrt(1-.52**2*(side*side+top*top)))
    this.cue.quaternion.setFromUnitVectors(new T.Vector3(0,-1,0),this.back)
    this.cueShadow.rotation.set(-Math.PI/2,-angle,0,'YXZ')
    this.cueShadow.rotation.y=-angle+Math.PI/2
    this.cueShadow.material.uniforms.size.value.set(t.x,t.z)
    this.setPull(.023+shot.power*.056)
    this.root.visible=this.lines.visible=true
    this.cue.visible=this.cueShadow.visible=!placing
    if(!help||placing)return
    const v=launch(shot,r)
    const bearing=Math.atan2(v.vz,v.vx)
    const hit=trace(t,g.balls,cue,bearing,0)
    const y=r*1.01
    const valid=hit.id===undefined||targets(g).some(b=>b.id===hit.id)
    const col=valid?0xfff2ca:0xff715f
    const d=hit.at
    if(d>r*1.45)this.line(polar(cue,bearing,r*1.2),hit.end,y,col,.78,.00175,false)
    if(help===1)return
    const n=hit.normal
    if(!n)return
    if(hit.id!==undefined){
      const object=g.balls.find(b=>b.id===hit.id) as Ball
      const out=dir(hit.end,object),distToRay=trace(t,g.balls,object,out,object.id,1.5)
      const length=Math.min(.47,distToRay.at)
      const outline=new T.ShaderMaterial({
        transparent:true,depthWrite:false,uniforms:{tint:{value:new T.Color(col).convertLinearToSRGB()}},
        vertexShader:`varying vec3 n,v;void main(){vec4 s=modelViewMatrix*vec4(position,1.);n=normalMatrix*normal;v=-s.xyz;gl_Position=projectionMatrix*s;}`,
        fragmentShader:`varying vec3 n,v;uniform vec3 tint;void main(){float rim=1.-smoothstep(.08,.48,dot(normalize(n),normalize(v)));gl_FragColor=vec4(tint,.09+.78*rim);}`
      })
      mesh(this.lines,new T.SphereGeometry(r,22,16),outline,hit.end.x,y,hit.end.z)
      if(length>r)this.line(polar(object,out,r),polar(object,out,length),y,valid?0xffd17a:0xff8273,.93,.00245,true)
      const diff=bearing-out
      if(Math.abs(Math.sin(diff))>.035){
        const side=out+Math.sign(Math.sin(diff))*Math.PI/2
        const end=trace(t,g.balls.filter(b=>b.id!==object.id),hit.end,side,0,.09+Math.abs(Math.sin(diff))*.244)
        if(end.at>r)this.line(polar(hit.end,side,r),end.end,y,0xf1ffff,.78,.00165,true)
      }
    }else if(hit.rail!==undefined){
      const out=Math.atan2(n.z,n.x)*2-bearing+Math.PI
      const end=trace(t,g.balls,polar(hit.end,out,.0001),out,0,.5)
      this.line(hit.end,end.end,y,col,.87,.0017,true)
      torus(this.lines,unlit(col),hit.end.x,y,hit.end.z,r*.34,.002)
    }
  }
  line(start:Point,end:Point,h:number,color:number,opacity:number,width:number,dashed:boolean){
    const l=dist(start,end)
    if(l<.0005)return
    const m=new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:{
        col:{value:new T.Color(color).convertLinearToSRGB()},alpha:{value:opacity},
        count:{value:dashed?Math.max(1,Math.round(l/.033)):0}},
      vertexShader:`varying float u;void main(){u=uv.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:`varying float u;uniform vec3 col;uniform float count,alpha;void main(){
        float k=count==0.?1.:1.-smoothstep(.59,.66,fract(u*count));gl_FragColor=vec4(col,alpha*k);
      }`
    })
    const a=V(start,h),b=V(end,h),diff=b.clone().sub(a).normalize(),c=a.clone().lerp(b,.5)
    const o=cylinder(this.lines,m,c.x,h,c.z,width,width,l,8)
    o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),diff)
  }
}
