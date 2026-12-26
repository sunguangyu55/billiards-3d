import * as T from 'three'
import {type TextureSet,mesh,box,cylinder,torus,plane,mat,unlit,polygon,sign,flare,batch} from './art.ts'
import {type Table,pt,spot} from '../core/table.ts'

export const cloths=[
  {name:'翡翠湾',hex:'#0b9083',dark:'#0e524d',edge:'#178378',light:'#37c3ad',glow:0x00eed0},
  {name:'深海蓝',hex:'#167bc0',dark:'#0c4171',edge:'#1169a3',light:'#59c7ff',glow:0x419eff},
  {name:'锦标绿',hex:'#22844d',dark:'#0a462b',edge:'#127140',light:'#42ab68',glow:0x28d277},
  {name:'勃艮第',hex:'#b43451',dark:'#64172d',edge:'#8d203a',light:'#de5573',glow:0xff4963}
]
export const trim=.145
function surface(parent:T.Group,t:Table,art:TextureSet,palette:typeof cloths[number]){
  const {x,z}=t
  const bed=new T.Shape()
  const w=x+.088,h=z+.11
  bed.moveTo(-w,-h);bed.lineTo(w,-h);bed.lineTo(w,h);bed.lineTo(-w,h);bed.closePath()
  for(const p of t.pockets){
    const ring=new T.Path()
    ring.absarc(p.x,-p.z,p.radius,0,Math.PI*2,true)
    bed.holes.push(ring)
  }
  const geo=new T.ShapeGeometry(bed,36)
  geo.rotateX(-Math.PI*.5)
  const cloth=new T.ShaderMaterial({
    uniforms:{weave:{value:art.felt},size:{value:new T.Vector2(x,z)},
      tint:{value:new T.Color(palette.hex).convertLinearToSRGB()},radius:{value:new T.Vector2(t.pockets[0].radius,t.pockets[1].radius)}},
    vertexShader:`varying vec2 p;
      void main(){p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform vec3 tint;uniform vec2 size,radius;uniform sampler2D weave;varying vec2 p;
      void main(){
        vec2 a=abs(p), rel=a/size;
        float mouth=length(a-size-vec2(.017))-radius.x;
        float side=length(vec2(a.x,a.y-size.y-.043))-radius.y;
        float shelf=min(mouth,side);
        float edge=min(size.x-a.x,size.y-a.y);
        float ao=1.-.49*exp(-max(edge,0.)*78.)-.19*exp(-max(edge,0.)*14.);
        ao=mix(ao,.66,1.-smoothstep(.0,.06,shelf));
        ao*=.42+.58*smoothstep(-.003,.031,shelf);
        float pool=.96-.172*dot(rel,rel)-.05*rel.y*rel.y;
        vec2 light=(vec2(abs(p.x)-size.x*.49,p.y+.044))/size;
        float key=.28*exp(-dot(light,light)*2.98)+.055*cos(p.y*4.+1.);
        float grain=texture2D(weave,p*2.75).r-.49;
        float nap=texture2D(weave,p*.75).r-.5;
        vec3 col=tint*(ao*(pool+key+grain*.263+nap*.053));
        col+=vec3(.006,.018,.066)*(1.-smoothstep(-size.y,size.y,p.y));
        col+=vec3(.009,.025,.015)*(1.-rel.x);
        gl_FragColor=vec4(col,1.);
      }`
  })
  mesh(parent,geo,cloth)
  const chalk=unlit('#e4f5dc',{transparent:true,opacity:t.rule==='snooker'?.69:.37,depthWrite:false})
  const dot=unlit('#e2f0d3',{transparent:true,opacity:.62})
  if(t.rule==='snooker'){
    const a=spot(t,18)
    box(parent,chalk,a.x,.00025,0,.0025,.0002,2*z)
    const arc=torus(parent,chalk,a.x,.00025,0,.292,.0014,Math.PI)
    arc.rotateZ(Math.PI/2)
    for(let i=16;i<=21;i++){
      const p=spot(t,i);cylinder(parent,dot,p.x,.0002,p.z,.004,.004,.0003)
    }
  }else{
    for(const s of [-1,1]){
      cylinder(parent,dot,x*.5*s,.0004,0,.006,.006,.0003)
    }
    if(t.rule==='heyball')box(parent,chalk,-x/2,.0003,0,.0019,.0001,z*2)
  }
}
export function desk(parent:T.Object3D,t:Table,art:TextureSet,index=0){
  const style=cloths[index],{x,z}=t,outerX=x+trim,outerZ=z+trim
  const group=new T.Group();parent.add(group)
  const frame=mat('#1a1b22',.53,.235), ebony=mat('#20212a',.26,.215)
  const dark=mat('#10151b',.32,.38),leather=mat('#171517',.045,.68,{bumpMap:art.felt,bumpScale:.002})
  const gild=mat('#dda968',.88,.21),gold=mat('#ffd997',.68,.22),brass=mat('#ae753f',.83,.25)
  const sight=mat('#fff1b5',.34,.19,{emissive:0x5e4524})
  const wood=mat('#b79175',.095,.268,{map:art.walnut})
  const cloth=mat(style.edge,.015,.86,{bumpMap:art.felt,bumpScale:.0014,envMapIntensity:.28})
  const line=mat(style.light,0,.83,{envMapIntensity:.14})
  const under=mat(style.dark,.02,.95)
  const shine=unlit(style.glow),deep=unlit(0x030509)
  const light=unlit('#ffc76f')
  surface(group,t,art,style)
  // Layered frame, brass mouldings and six turned legs.
  box(group,dark,0,-.132,0,2*outerX-.042,.12,2*outerZ-.042,.045)
  box(group,frame,0,-.203,0,2*outerX-.085,.075,2*outerZ-.085,.029)
  box(group,brass,0,-.225,0,2*outerX-.075,.007,2*outerZ-.075,.002)
  box(group,ebony,0,-.259,0,2*outerX-.148,.064,2*outerZ-.148,.028)
  box(group,shine,0,-.279,0,2*outerX-.145,.006,2*outerZ-.145,.003)
  box(group,dark,0,-.312,0,2*outerX-.236,.062,2*outerZ-.236,.022)
  for(const sx of [-1,0,1])for(const sz of [-1,1]){
    const px=sx*(x-.158),pz=sz*(z-.082)
    cylinder(group,ebony,px,-.492,pz,.102,.07,.434,24)
    cylinder(group,wood,px,-.508,pz,.101,.076,.281,24)
    for(const [h,r,d,material] of [[-.358,.115,.02,gild],[-.391,.106,.009,brass],[-.645,.084,.023,gild],[-.69,.092,.053,ebony],[-.72,.088,.014,brass],[-.744,.098,.035,dark]] as const)
      cylinder(group,material,px,h,pz,r,r,d,24)
  }
  const badge=sign('M I D N I G H T',1024,100,'#efc887','600 72px Georgia',8)
  const sideSign=sign('◆   M B   ◆',512,128,'#e6bc7d','bold 80px Georgia',4)
  for(const side of [-1,1]){
    const signObj=plane(group,badge,0,-.145,side*(outerZ-.010),.48,.051)
    if(side<0)signObj.rotation.y=Math.PI
    plane(group,sideSign,side*(outerX-.0195),-.128,0,.198,.05).rotation.y=side*Math.PI/2
    for(const sign of [-1,1]){
      box(group,brass,sign*x*.68,-.128,side*(outerZ-.021),x*.67,.0023,.002)
      box(group,brass,side*(outerX-.021),-.128,sign*z*.645,.002,.0023,z*.70)
    }
  }
  // Six separate rails. All jaws use the exact polyline in the physics table.
  for(const rail of t.rails){
    const {nose,out,length,along}=rail
    const long=!!along.x,side=out.x||out.z
    const mid=long?(nose[0].x<0?-x*.5:x*.5):0
    const strip=(material:T.Material,offset:number,y:number,width:number,height:number,len:number,radius=0,center=mid)=>
      box(group,material,long?center:side*(x+offset),y,long?side*(z+offset):center,
        long?len:width,height,long?width:len,radius)
    const full=length-(long?.154:.166)
    strip(ebony,.096,-.026,.096,.131,full+.015,.009)
    strip(wood,.094,.034,.089,.023,full+.012,.006)
    strip(frame,.099,.044,.065,.007,full+.006,.003)
    strip(wood,.094,.046,.048,.004,full+.004,.0019)
    strip(gild,.052,.042,.005,.006,full+.006,.001)
    strip(brass,.06,.046,.0017,.002,full,.0006)
    strip(gild,.137,.044,.004,.004,full+.008,.001)
    strip(brass,.127,.047,.0015,.002,full)
    strip(gild,.145,.008,.002,.006,full+.019)
    strip(wood,.144,-.026,.005,.055,full+.015)
    strip(gild,.145,-.059,.004,.004,full+.015)
    strip(ebony,.133,-.08,.019,.032,full+.019,.004)
    strip(light,.142,-.071,.002,.002,full+.013)
    for(let i=-1;i<=1;i++){
      const o=strip(sight,.091,.048,.012,.002,.012,.0007,mid+i*length*.25)
      o.rotation.y=Math.PI/4
      if(long)o.scale.z=1.18
      else o.scale.x=1.18
    }
    const endA=nose[0],endB=nose.at(-1)!
    const more=(p:typeof endA)=>pt(p.x+out.x*.005,p.z+out.z*.005)
    const start=(p:typeof endA)=>pt(p.x+out.x*.01,p.z+out.z*.01)
    polygon(group,under,[...nose,more(endB),more(endA)],.030,.032,.0012)
    polygon(group,cloth,[...nose,more(endB),more(endA)],t.railHeight+.002,.016,.002)
    polygon(group,cloth,[...nose.map(start),more(endB),more(endA)],t.railHeight+.004,.011,.0015)
    strip(line,.003,t.railHeight+.002,.0014,.0015,full-.056,.0004)
    strip(under,.046,.043,.002,.004,full+.011)
  }
  // Deep leather liners, rounded corner castings, fine metal bezel and inset rivets.
  for(const p of t.pockets){
    const sx=Math.sign(p.x),sz=Math.sign(p.z),rad=p.radius
    cylinder(group,deep,p.x,-.068,p.z,rad+.001,rad+.001,.003)
    const lining=unlit('#0a0b10',{side:T.BackSide})
    cylinder(group,lining,p.x,-.035,p.z,rad+.0005,rad*.85,.072,48,true)
    torus(group,leather,p.x,-.002,p.z,rad+.002,.003)
    const start=p.side?0:-Math.PI/2
    const sweep=p.side?Math.PI:Math.PI*1.5
    function shell(inner:number,outer:number,y:number,h:number,m:T.Material){
      const point=(a:number,r:number)=>pt(p.x+(sx||1)*Math.cos(a)*r,p.z+sz*Math.sin(a)*r)
      const points=[]
      for(let i=0;i<=40;i++)points.push(point(start+i/40*sweep,outer))
      for(let i=40;i>=0;i--)points.push(point(start+i/40*sweep,inner))
      polygon(group,m,points,y,h,.001)
    }
    shell(rad-.001,rad+.021,.042,.044,leather)
    shell(rad+.015,rad+.020,.044,.004,brass)
    if(!p.side){
      const pts=[]
      // Stretch the outer rim to the square outer frame, round the corner in plan view.
      pts.push(pt(sx*(x+.145),sz*(z-.077)),pt(sx*(x+.145),sz*(z+.077)))
      for(let i=1;i<=18;i++){
        const a=i/18*Math.PI/2
        pts.push(pt(sx*(x+.077+.068*Math.cos(a)),sz*(z+.077+.068*Math.sin(a))))
      }
      pts.push(pt(sx*(x-.077),sz*(z+.145)),pt(sx*(x-.077),sz*(z+.049)))
      for(let i=40;i>=0;i--){
        const a=start+i/40*sweep
        pts.push(pt(p.x+sx*Math.cos(a)*(rad+.016),p.z+sz*Math.sin(a)*(rad+.016)))
      }
      pts.push(pt(sx*(x+.049),sz*(z-.077)))
      polygon(group,frame,pts,.044,.136,.0025)
      polygon(group,gild,pts,.047,.003,.0013)
      polygon(group,brass,pts,-.062,.011,.001)
      cylinder(group,ebony,sx*(x+.09),.049,sz*(z+.09),.013,.013,.002)
      cylinder(group,gold,sx*(x+.09),.05,sz*(z+.09),.006,.006,.002)
    }else{
      const pts=[pt(-.075,sz*(z+.145)),pt(.075,sz*(z+.145)),pt(.075,sz*(z+.041))]
      for(let i=0;i<=40;i++){
        const a=i/40*Math.PI
        pts.push(pt((rad+.016)*Math.cos(a),p.z+sz*(rad+.016)*Math.sin(a)))
      }
      pts.push(pt(-.075,sz*(z+.041)))
      polygon(group,frame,pts,.045,.134,.003)
      polygon(group,gild,pts,.047,.004,.001)
      polygon(group,brass,pts,-.062,.011,.001)
      for(const s of [-1,1])cylinder(group,ebony,.058*s,.0485,sz*(z+.12),.005,.005,.002)
    }
  }
  const halo=flare(group,art.glow,style.glow,0,-.756,0,outerX*3.25,outerZ*3.66,.22)
  halo.rotation.x=-Math.PI/2
  plane(group,unlit('black',{map:art.shadow,transparent:true,depthWrite:false,opacity:.89}),0,-.755,0,outerX*4.3,outerZ*4.4,true)
  batch(group)
  for(const child of group.children){
    if(!(child instanceof T.Mesh))continue
    const material=child.material
    if(!(material instanceof T.MeshStandardMaterial))continue
    const isGold=[gild,gold,brass,sight].includes(material)
    const isCushion=[under,line,cloth].includes(material)
    material.customProgramCacheKey=()=>isGold?'gilt':isCushion?'cushion':'frame'
    material.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 vPlace;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPlace=position;')
      shader.fragmentShader='varying vec3 vPlace;\n'+shader.fragmentShader.replace('#include <opaque_fragment>', `
        vec3 wp=vPlace;
        float sheen=sin(wp.x*14.+wp.z*9.);
        float gleam=pow(abs(cos(wp.x*5.5+wp.z*4.2)),12.);
        float lambert=pow(max(0.,normal.y),3.);
        outgoingLight*=mix(.25,.96,smoothstep(-.45,.052,wp.y));
        ${isGold?`
          float brush=.55+.24*cos(wp.x*19.+wp.z*22.)+.16*sheen+.09*sin(wp.z*58.+wp.x*51.);
          outgoingLight*=brush;
          outgoingLight+=vec3(.81,.61,.36)*gleam*.57+vec3(.51,.34,.19)*pow(max(0.,sheen),31.)*.27;
        `:isCushion?`
          outgoingLight*=.48+.55*smoothstep(.014,.043,wp.y);
          outgoingLight*=.8+.12*cos(wp.x*5.)+.09*cos(wp.z*6.);
        `:`
          outgoingLight*=.51+.11*sheen+.25*gleam;
          outgoingLight+=vec3(.013,.016,.022)*lambert;
        `}
        #include <opaque_fragment>`)
    }
  }
  return group
}
