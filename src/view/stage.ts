import * as T from 'three'
import {RoomEnvironment} from 'three/examples/jsm/environments/RoomEnvironment.js'
import {textures,disposeGroup} from './art.ts'
import {type Game,whiteOf} from '../core/game.ts'
import {type Point,pt,clamp,table,type Table} from '../core/table.ts'
import type {Shot,Track} from '../core/physics.ts'
import {normalizeAngle} from '../core/physics.ts'
import {club} from './club.ts'
import {desk,cloths,trim} from './desk.ts'
import {Spheres} from './spheres.ts'
import {Guide,type Assist} from './cue.ts'

export type View='arena'|'cue'|'top'|'free'|'tv'
export const views:Record<View,string>={arena:'全台',cue:'杆后',top:'俯视',free:'自由',tv:'转播'}
type Pose={eye:T.Vector3,rot:T.Quaternion,zoom:number,ox:number,oy:number}
export class Stage{
  canvas:HTMLCanvasElement
  renderer:T.WebGLRenderer
  scene=new T.Scene()
  camera=new T.PerspectiveCamera(36,1,.008,32)
  layout=new T.PerspectiveCamera(36,1,.008,32)
  ray=new T.Raycaster()
  art=textures()
  guide=new Guide(this.art)
  room:T.Group
  tableMesh!:T.Group
  t!:Table
  balls!:Spheres
  view:View='arena'
  quality=1
  shade=-1
  yaw=-.65
  pitch=.58
  distance=3.05
  pivot=new T.Vector3()
  width=0
  height=0
  aim=0
  cue=pt(0,0)
  center=new T.Vector3()
  from?:Pose
  to?:Pose
  changed=0
  dirty=true
  private paths=new T.Group()
  private activeTrack?:Track
  tracking=false
  reserve=false
  insets={top:0,bottom:0,side:0}
  constructor(canvas:HTMLCanvasElement){
    this.canvas=canvas
    const r=this.renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false})
    r.setClearColor(0x09121e)
    const pmrem=new T.PMREMGenerator(r),env=new RoomEnvironment()
    this.scene.environment=pmrem.fromScene(env,.028).texture
    this.scene.environmentIntensity=.44
    env.dispose();pmrem.dispose()
    this.scene.fog=new T.FogExp2(0x091421,.047)
    const decor=club(this.art)
    this.room=decor.room
    this.scene.add(decor.base,this.room,this.guide.root,this.paths,new T.HemisphereLight(0xe8f6ff,0x392a23,.73))
    const key=new T.DirectionalLight(0xfff1d8,1.47);key.position.set(-1.6,3,1.85)
    const rim=new T.DirectionalLight(0xc9eaff,.79);rim.position.set(2,3,-1)
    this.scene.add(key,rim)
    this.resize()
  }
  resize(level=this.quality){
    this.quality=level
    this.balls?.setQuality(level)
    const w=this.width=this.canvas.clientWidth||innerWidth,h=this.height=this.canvas.clientHeight||innerHeight
    this.camera.aspect=this.layout.aspect=w/h
    const dpr=Math.min(Math.max(devicePixelRatio,level===2?1.5:1),[1,1.8,2.5][level],Math.sqrt([1200000,3200000,6200000][level]/w/h))
    this.renderer.setPixelRatio(dpr);this.renderer.setSize(w,h,false)
    const css=getComputedStyle(document.querySelector('header')!)
    const foot=getComputedStyle(document.querySelector('#footer')!)
    this.insets={top:parseFloat(css.top)||0,bottom:parseFloat(foot.bottom)||0,side:Math.max(parseFloat(css.left)||0,parseFloat(css.right)||0)}
    this.reframe(false)
  }
  reserveHeader(reserve:boolean){
    if(this.reserve!==reserve){this.reserve=reserve;this.reframe(false)}
  }
  load(g:Game,shade:number){
    this.reserveHeader(g.mode!=='solo')
    if(this.t?.rule===g.rule&&this.shade===shade)return
    if(this.tableMesh){
      this.scene.remove(this.tableMesh,this.balls.root)
      disposeGroup(this.tableMesh,this.art)
      this.balls.dispose()
    }
    this.t=table(g.rule);this.shade=shade;this.pivot.set(0,0,0)
    this.tableMesh=desk(this.scene,this.t,this.art,shade)
    this.balls=new Spheres(this.t,this.art,cloths[shade].hex)
    this.balls.setQuality(this.quality)
    this.scene.add(this.balls.root)
    this.reframe(false)
  }
  display(g:Game,shot:Shot,assist:Assist,placing=false,pocket?:number,hide=false){
    this.endPaths()
    this.balls.still(g.balls)
    this.aim=shot.angle
    const cue=whiteOf(g)
    this.cue=cue??pt(0,0)
    this.tracking=false
    this.guide.root.visible=!hide&&!!cue
    if(!hide&&cue)this.guide.aim(this.t,g,shot,assist,placing,pocket)
    if(this.view==='cue'||this.view==='tv')this.reframe(false)
    this.dirty=true
  }
  private endPaths(){
    if(!this.activeTrack)return
    this.activeTrack=undefined
    for(const line of this.paths.children){
      const l=line as T.Line<T.BufferGeometry,T.LineBasicMaterial>
      l.geometry.dispose();l.material.dispose()
    }
    this.paths.clear()
  }
  private renderPaths(track:Track,time:number){
    if(this.activeTrack!==track){
      this.endPaths()
      this.activeTrack=track
      const ids=new Set([0])
      const first=track.events.find(e=>e.kind==='ball'&&e.a===0)
      if(first)ids.add(first.b)
      for(const e of track.events)if(e.kind==='drop')ids.add(e.a)
      for(const id of ids){
        const index=track.ids.indexOf(id)*7,data=new Float32Array(track.frames.length*3)
        for(let i=0;i<track.frames.length;i++){
          const frame=track.frames[i],j=i*3
          data[j]=frame[index];data[j+1]=.002+Math.max(0,frame[index+1]);data[j+2]=frame[index+2]
        }
        const geometry=new T.BufferGeometry()
        geometry.setAttribute('position',new T.BufferAttribute(data,3))
        const material=new T.LineBasicMaterial({color:id?0xffd177:0xf5fffe,transparent:true,opacity:.82,depthWrite:false})
        const line=new T.Line(geometry,material)
        line.userData.last=track.events.find(e=>e.a===id&&(e.kind==='drop'||e.kind==='out'))?.time??Infinity
        this.paths.add(line)
      }
    }
    for(const child of this.paths.children){
      const line=child as T.Line
      line.geometry.setDrawRange(0,Math.min(track.frames.length,Math.floor(Math.min(time,child.userData.last)/track.interval)+1))
    }
  }
  move(track:Track,elapsed:number,review=false,paths=false){
    this.paths.visible=paths
    if(paths)this.renderPaths(track,elapsed)
    // Keep the challenge zone visible until the cue ball comes to rest.
    this.guide.cue.visible=this.guide.cueShadow.visible=this.guide.lines.visible=false
    this.guide.root.visible=this.guide.area.children.length>0
    this.balls.animate(track,elapsed)
    if(this.view==='tv'){
      const ball=this.balls.pieces.get(0)!.sphere
      const pot=review&&track.events.find(e=>e.kind==='drop'&&e.a&&elapsed>=e.time-.67&&elapsed<=e.time+.48)
      if(pot){
        this.closeUp(track,pot.b,pot.a,pot.time,elapsed)
      }else if(ball.visible){
        this.center.lerp(ball.position,.07)
        this.tracking=true
        this.reframe(false)
      }
    }
    this.dirty=true
  }
  private closeUp(track:Track,index:number,id:number,contact:number,now:number){
    const pocket=this.t.pockets[index]
    const at=Math.round(Math.max(0,Math.min(contact-.01,now))/track.interval)
    const point=track.frames[at],b=track.ids.indexOf(id)*7
    const moving=new T.Vector3(point[b],this.t.r,point[b+2])
    const target=new T.Vector3(pocket.x,this.t.r,pocket.z)
    const approach=moving.clone().sub(target).clampLength(0,.54)
    const sign=pocket.z>0?1:-1
    const yaw=Math.atan2(-pocket.z,-pocket.x)+(pocket.x>=0?-sign:sign)*.98
    const portrait=this.width<this.height
    const radius=portrait?1.04:.815
    const eye=target.clone().add(new T.Vector3(Math.cos(yaw)*radius,portrait?.65:.37,Math.sin(yaw)*radius))
    target.addScaledVector(approach,.67)
    this.layout.position.copy(eye);this.layout.lookAt(target)
    this.to={eye,rot:this.layout.quaternion.clone(),zoom:portrait?.72:1.17,ox:0,oy:.02}
    this.from=undefined;this.applyPose(1)
  }
  switch(view:View,animate=true){
    this.view=view;this.tracking=false;this.center.set(this.cue.x,0,this.cue.z)
    this.reframe(animate)
  }
  focus(p:Point|null){
    if(this.view!=='free')return
    if(p&&Math.abs(p.x)<this.t.x+.1&&Math.abs(p.z)<this.t.z+.1){
      this.pivot.set(p.x,this.t.r,p.z)
      this.distance=Math.min(this.distance,1.3)
      this.pitch=Math.max(.22,this.pitch)
    }else{
      this.pivot.set(0,0,0);this.distance=3.05;this.pitch=.58
    }
    this.reframe(true)
  }
  orbit(dx:number,dy:number,scale=1){
    this.yaw-=dx*.006;this.pitch=clamp(this.pitch+dy*.006,.064,1.569)
    this.distance=clamp(this.distance*scale,.79,4.07)
    this.view='free';this.reframe(false)
  }
  private reframe(animate:boolean){
    const t=this.t
    if(!t)return
    const w=this.width,h=this.height,c=this.layout,v=this.view,ratio=w/h
    const low=h<=520,portrait=!low&&(ratio<=.86||w<=680),slim=w<760
    const mode=v==='top'||v==='arena'
    let yaw=portrait?-Math.PI/2:0,pitch=1.57075
    let ox=0,oy=0
    let radius=4.62
    const target=new T.Vector3()
    c.zoom=1
    if(v==='arena'){
      yaw+=portrait?-.058:-.116
      pitch=portrait?1.064:clamp(1.52-ratio*.402,.54,1.19)
    }else if(v==='cue'){
      const length=portrait?.64:.51
      radius=length;pitch=portrait?.28:.193
      yaw=-Math.PI/2-this.aim
      target.set(this.cue.x,t.r*.92,this.cue.z)
      c.zoom=portrait?.49:.82
      oy=portrait?-.13:-.248
    }else if(v==='free'){
      yaw=this.yaw;pitch=this.pitch;radius=this.distance;target.copy(this.pivot)
      c.zoom=portrait?.61:1
    }else if(v==='tv'){
      yaw=-.94;pitch=.337;radius=portrait?3.1:2.76
      if(this.tracking)target.copy(this.center).multiplyScalar(.68)
      else target.set(this.cue.x*.45,0,this.cue.z*.4)
      c.zoom=portrait?.46:.83
    }
    const ceiling=v==='free'?Math.min(2.97,3.1-Math.abs(target.z),4-Math.abs(target.x)):2.97
    radius=Math.min(radius,ceiling/Math.max(.4,Math.cos(pitch)))
    c.position.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),Math.cos(yaw)*Math.cos(pitch)).multiplyScalar(radius).add(target)
    c.lookAt(target);c.updateMatrixWorld();c.updateProjectionMatrix()
    if(mode){
      const {top:head,bottom:foot,side:edge}=this.insets
      const top=Math.max(!portrait&&!low?Math.min(96,h*.13):0,head+(portrait?
        (this.reserve?115:92):low?(this.reserve?65:41):(this.reserve?97:63)))
      const bot=portrait?(h<=680?126:156)+foot:low?61+foot:Math.max(foot+92,Math.min(144,h*.163))
      const side=portrait?10:low?edge+46:Math.max(edge+(slim?52:64),Math.min(110,w*.081))
      const fitX=(w-side*2)/w,fitY=(h-top-bot)/h
      let left=Infinity,right=-Infinity,min=Infinity,max=-Infinity
      for(const sx of [-1,1])for(const sz of [-1,1])for(const y of [.047,-.134]){
        const p=new T.Vector3(sx*(t.x+trim),y,sz*(t.z+trim)).project(c)
        left=Math.min(left,p.x);right=Math.max(right,p.x);min=Math.min(min,p.y);max=Math.max(max,p.y)
      }
      c.zoom=Math.max(.12,Math.min(fitX*2/(right-left),fitY*2/(max-min)))
      ox=-(left+right)*.5*c.zoom
      oy=(bot-top)/h-(min+max)*.5*c.zoom
    }
    const next:Pose={eye:c.position.clone(),rot:c.quaternion.clone(),zoom:c.zoom,ox,oy}
    const current=this.camera
    if(animate&&this.to){
      this.from={eye:current.position.clone(),rot:current.quaternion.clone(),zoom:current.zoom,
        ox:-current.projectionMatrix.elements[8],oy:-current.projectionMatrix.elements[9]}
      this.changed=performance.now()
    }else this.from=undefined
    this.to=next
    this.applyPose(animate?0:1)
    this.dirty=true
  }
  private applyPose(f:number){
    const next=this.to!,from=this.from??next,c=this.camera
    c.position.lerpVectors(from.eye,next.eye,f)
    c.quaternion.slerpQuaternions(from.rot,next.rot,f)
    c.zoom=T.MathUtils.lerp(from.zoom,next.zoom,f)
    c.updateProjectionMatrix()
    c.projectionMatrix.elements[8]=-T.MathUtils.lerp(from.ox,next.ox,f)
    c.projectionMatrix.elements[9]=-T.MathUtils.lerp(from.oy,next.oy,f)
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
    c.updateMatrixWorld()
    if(f>=1)this.from=undefined
  }
  screen(p:Point,y=this.t.r){
    const v=new T.Vector3(p.x,y,p.z).project(this.camera)
    return {x:(v.x+1)*this.width/2,y:(1-v.y)*this.height/2}
  }
  pick(x:number,y:number,h=this.t.r){
    this.ray.setFromCamera(new T.Vector2(x/this.width*2-1,1-y/this.height*2),this.camera)
    const p=this.ray.ray.intersectPlane(new T.Plane(new T.Vector3(0,1,0),-h),new T.Vector3())
    return p?pt(p.x,p.z):null
  }
  draw(now:number){
    if(this.from){
      const f=clamp((now-this.changed)/490)
      this.applyPose(f*f*(3-2*f));this.dirty=true
    }
    if(!this.dirty)return
    this.room.visible=!!this.from||this.view!=='arena'&&this.view!=='top'
    this.renderer.render(this.scene,this.camera)
    this.dirty=false
  }
  delta(p:Point){
    return normalizeAngle(Math.atan2(p.z-this.cue.z,p.x-this.cue.x)-this.aim)
  }
}
