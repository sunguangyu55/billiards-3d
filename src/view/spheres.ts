import * as T from 'three'
import {type Table,type Ball,colorOf,clamp} from '../core/table.ts'
import type {Track} from '../core/physics.ts'
import {canvas,mesh,plane,unlit,type TextureSet} from './art.ts'

// Reflections use the ball's world normal. Markings use object space so they roll with the resin.
const vertex=`
varying vec3 surface,eye,N;
void main(){
  vec4 w=modelMatrix*vec4(position,1.);
  surface=normal;
  N=normalize(mat3(modelMatrix)*normal);
  eye=cameraPosition-w.xyz;
  gl_Position=projectionMatrix*viewMatrix*w;
}`
const fragment=`
uniform vec3 pigment,tableTint;
uniform sampler2D glyph;
uniform float style;
varying vec3 surface,eye,N;
float rect(vec2 p,vec2 b,float blur){
  vec2 d=abs(p)-b;
  return 1.-smoothstep(-blur,blur,length(max(d,0.))+min(max(d.x,d.y),0.));
}
float spec(vec3 r, vec3 l, float expn){return pow(max(dot(r,normalize(l)),0.),expn);}
void main(){
  vec3 n=normalize(N),v=normalize(eye),s=normalize(surface);
  vec3 r=reflect(-v,n);
  vec3 ivory=vec3(1.,.976,.899);
  vec3 ink=pigment;
  float aa=max(.004,fwidth(s.y)*.58);
  if(style>1.5){
    float edge=abs(s.y);
    ink=mix(ink,ivory,smoothstep(.53-aa,.53+aa,edge));
  }
  if(style>.5){
    vec2 uv=s.xy;
    uv.x*=sign(s.z);
    float len=length(uv);
    float cap=1.-smoothstep(.432-aa,.432+aa,len);
    vec3 mark=mix(vec3(.012,.01,.011),ivory,texture2D(glyph,uv/.939+.5).r);
    ink=mix(ink,mark,cap);
  }
  float nv=clamp(dot(n,v),0.,1.);
  float key=clamp(n.y*.8+dot(n,normalize(vec3(-.4,1.,.22)))*.22,0.,1.);
  float occlusion=smoothstep(-1.,-.45,n.y);
  float shade=(.38+.535*sqrt(key)+.067*nv)*(.31+.69*occlusion);
  vec3 color=ink*shade;
  float band=1.-smoothstep(-.11,.11,r.y);
  color+=tableTint*(.07+.28*band)*(1.-nv*.82)*occlusion;
  float fres=pow(1.-nv,3.);
  color=mix(color,vec3(.91,.96,.99),.25*fres*smoothstep(-.35,.45,n.y));
  color+=vec3(.09,.10,.12)*fres;
  float wall=1.-smoothstep(0.,.25,abs(r.y-.03));
  color*=1.-.17*wall;
  color+=vec3(.051,.062,.086)*wall*smoothstep(.1,.66,cos(10.*atan(r.x,r.z)));
  float ceilMask=smoothstep(.36,.69,r.y);
  vec2 ref=r.xz/max(.1,r.y);
  float boxA=rect(ref-vec2(-.39,-.09),vec2(.28,.13),.055);
  float boxB=rect(ref-vec2(.40,-.09),vec2(.29,.13),.055);
  float strip=rect(ref-vec2(0.,.43),vec2(.67,.036),.04);
  color+=vec3(1.,.985,.93)*(boxA*.76+boxB*.68+strip*.31)*ceilMask;
  color+=vec3(1.,.963,.901)*(.10*spec(r,vec3(-.25,1.,-.12),9.)+.58*spec(r,vec3(-.38,1.,.08),72.));
  color+=vec3(.59,.82,1.)*(.68*spec(r,vec3(1.,.6,-.65),82.)+.16*spec(r,vec3(.44,.58,-1.),11.));
  color+=vec3(1.,.63,.29)*(.72*spec(r,vec3(-1.,.32,-.45),130.)+.25*spec(r,vec3(-1.,.35,.3),33.));
  color+=vec3(.93,.99,1.)*(.7*pow(max(dot(r,normalize(v+vec3(-.42,.65,.02))),0.),178.));
  gl_FragColor=vec4(color,1.);
}`
const tint=(c:string)=>new T.Color(c).convertLinearToSRGB()
function numberTexture(id:number){
  return canvas(256,256,c=>{
    c.fillStyle='white';c.fillRect(0,0,256,256)
    c.fillStyle='black';c.textAlign='center';c.textBaseline='middle'
    c.font='900 '+(id>=10?138:157)+'px Arial'
    c.fillText(String(id),128,136,164)
    if(id===6||id===9)c.fillRect(95,193,66,7)
  },true)
}
export class Spheres{
  root=new T.Group()
  t:Table
  art:TextureSet
  color:string
  pieces=new Map<number,{sphere:T.Mesh,shadow:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>,initial:T.Quaternion}>()
  geometry=new T.SphereGeometry(1,32,20)
  quality=1
  q1=new T.Quaternion()
  q2=new T.Quaternion()
  constructor(t:Table,art:TextureSet,color:string){this.t=t;this.art=art;this.color=color}
  setQuality(q:number){
    if(this.quality===q)return
    this.quality=q
    this.geometry.dispose()
    this.geometry=new T.SphereGeometry(1,[22,32,48][q],[14,20,32][q])
    for(const {sphere} of this.pieces.values())sphere.geometry=this.geometry
  }
  private add(id:number){
    const snooker=this.t.rule==='snooker'
    const style=snooker||!id?0:id>8?2:1
    const shader=new T.ShaderMaterial({vertexShader:vertex,fragmentShader:fragment,uniforms:{
      glyph:{value:style?numberTexture(id):null},style:{value:style},
      pigment:{value:tint(colorOf(this.t.rule,id))},tableTint:{value:tint(this.color)}
    }})
    const sphere=mesh(this.root,this.geometry,shader)
    sphere.scale.setScalar(this.t.r)
    const shadow=plane(this.root,unlit('white',{map:this.art.shadow,transparent:true,depthWrite:false,opacity:.88}),0,.00055,0,this.t.r*4.52,this.t.r*4.06,true)
    const initial=new T.Quaternion().setFromEuler(new T.Euler(-.651-.39*Math.sin(id*2.15),-.155+.619*Math.cos(id*2.4),.42*Math.sin(id*1.56),'YXZ'))
    sphere.quaternion.copy(initial)
    const value={sphere,shadow,initial}
    this.pieces.set(id,value);return value
  }
  place(id:number,x:number,y:number,z:number,offset=-1,a?:Float32Array,b?:Float32Array,k=0){
    const {sphere,shadow,initial}=this.pieces.get(id)??this.add(id)
    sphere.visible=y>-.145
    sphere.position.set(x,this.t.r+y,z)
    if(offset>=0&&a&&b){
      this.q1.fromArray(a,offset+3);this.q2.fromArray(b,offset+3)
      sphere.quaternion.copy(this.q1).slerp(this.q2,k).multiply(initial)
    }else sphere.quaternion.copy(initial)
    shadow.visible=y>=0&&sphere.visible
    shadow.position.set(x+.0021,.00062,z+.0012)
    shadow.material.opacity=.82/(1+Math.max(0,y)*19)
    shadow.scale.setScalar(1+Math.max(0,y)*4)
  }
  still(balls:Ball[]){
    for(const {sphere,shadow} of this.pieces.values())sphere.visible=shadow.visible=false
    for(const b of balls)this.place(b.id,b.x,0,b.z)
  }
  animate(track:Track,time:number){
    const v=clamp(time/track.interval,0,track.frames.length-1)
    const a=track.frames[Math.floor(v)],b=track.frames[Math.ceil(v)],k=v-Math.floor(v)
    for(let i=0;i<track.ids.length;i++){
      const j=i*7
      this.place(track.ids[i],a[j]*(1-k)+b[j]*k,a[j+1]*(1-k)+b[j+1]*k,a[j+2]*(1-k)+b[j+2]*k,j,a,b,k)
    }
  }
  saved=new Map<number,T.Quaternion>()
  resetOrientations(){
    for(const [id,{initial}] of this.pieces){
      initial.setFromEuler(new T.Euler(-.651-.39*Math.sin(id*2.15),-.155+.619*Math.cos(id*2.4),.42*Math.sin(id*1.56),'YXZ'))
    }
    this.saved.clear()
  }
  storeOrientations(){
    this.saved.clear()
    for(const [id,{initial}] of this.pieces)this.saved.set(id,initial.clone())
  }
  restoreOrientations(){
    for(const [id,{initial}] of this.pieces){const q=this.saved.get(id);if(q)initial.copy(q)}
  }
  commitOrientations(track:Track){
    const a=track.frames.at(-1)!
    track.ids.forEach((id,i)=>{
      const q=this.pieces.get(id)?.initial,base=this.saved.get(id)
      if(q&&base)q.fromArray(a,7*i+3).multiply(base).normalize()
    })
  }
  dispose(){
    this.geometry.dispose()
    for(const {sphere,shadow} of this.pieces.values()){
      const m=sphere.material as T.ShaderMaterial;m.uniforms.glyph.value?.dispose();m.dispose()
      shadow.material.dispose();shadow.geometry.dispose()
    }
    this.pieces.clear();this.root.clear()
  }
}
