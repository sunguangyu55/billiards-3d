import * as T from 'three'
import {type TextureSet,box,cylinder,torus,plane,mat,unlit,sign,flare,batch} from './art.ts'

export function club(art:TextureSet){
  const base=new T.Group(),room=new T.Group(), wood=mat('#68504d',.17,.54,{map:art.walnut}), oak=mat('#784e38',.07,.49,{map:art.walnut})
  const metal=mat('#141d27',.57,.33),brass=mat('#a1784b',.73,.34),black=mat('#0b121a',.14,.73)
  const green=mat('#123b41',.11,.54),jade=mat('#154048',.18,.62)
  const wall=mat('#161f30',.016,.96),seat=mat('#532623',.02,.49)
  const pale=unlit('#f5c780'),amber=unlit('#ffaf52'),white=unlit('#fff2d9'),ring=unlit('#77f2e6')
  const floor=mat('#c3b8ae',.02,.9,{map:art.carpet,envMapIntensity:.16})
  const darkEdge=unlit('#030a13',{transparent:true,opacity:.43,depthWrite:false})
  plane(base,floor,0,-.761,0,13,11,true)
  plane(base,darkEdge,0,-.76,0,13,11,true)
  for(const x of [2.42,2.465]){
    const z=x-.65
    for(const s of [-1,1]){
      box(base,brass,0,-.758,s*z,x*2,.001,.005)
      box(base,brass,s*x,-.758,0,.005,.001,z*2)
    }
  }
  const contact=unlit('#000000',{map:art.shadow,transparent:true,depthWrite:false,opacity:.83})
  const bar=mat('#11262e',.35,.32),glass=mat('#283e3e',.44,.14),label=mat('#b59866',.15,.53)
  const brassLit=unlit('#d9a352')
  for(const s of [-1,1]){
    box(room,wall,s*4.7,1.27,0,.21,4.2,8)
    box(room,wall,0,1.27,s*3.7,9.4,4.2,.2)
    for(const h of [-.65,-.08,.79,2.26]){
      box(room,wood,0,h,s*3.56,9.4,.093,.14)
      box(room,brass,0,h+.045,s*3.485,9.4,.008,.014)
    }
    for(let i=-8;i<=8;i++){
      box(room,wood,i*.54,.45,s*3.54,.072,2.6,.09)
      box(room,brass,i*.54,.45,s*3.49,.008,2.6,.015)
    }
    for(const x of [-3.29,-1.65,1.65,3.29]){
      const z=s*3.31
      box(room,brass,x,.66,z,.075,.83,.043,.018)
      cylinder(room,white,x,.65,z-s*.046,.051,.051,.54)
      for(const dh of [-.29,.29])cylinder(room,brass,x,.65+dh,z-s*.046,.065,.065,.057)
      const f=flare(room,art.glow,0xffad47,x,.64,z-s*.13,1.35,1.57,.6)
      if(s>0)f.rotation.y=Math.PI
      const pool=flare(room,art.glow,0xf4a354,x,-.754,z-s*.68,2,4,.21)
      pool.rotation.x=-Math.PI/2
    }
    const window=plane(room,unlit('#c1d0ef',{map:art.city}),s*4.49,.97,0,6.54,2.4)
    window.rotation.y=-s*Math.PI/2
    for(let i=-4;i<=4;i++)box(room,metal,s*4.44,.98,i*.814,.105,2.51,.045)
    for(const y of [-.22,.22,1.75,2.18]){
      box(room,metal,s*4.43,y,0,.16,.048,6.8)
      box(room,brass,s*4.34,y,0,.005,.011,6.8)
    }
    for(const side of [-1,1]){
      const x=side*2.42,z=s*2.97
      plane(room,contact,x,-.754,z,3.3,2.02,true)
      plane(room,contact,x,-.753,z-s*.86,1.14,.86,true)
      box(room,wood,x,-.442,z,1.71,.45,.78,.07)
      box(room,brass,x,-.647,z,1.67,.026,.76,.012)
      for(const dx of [-.724,.724])for(const dz of [-.28,.28]){
        cylinder(room,brass,x+dx,-.699,z+dz,.046,.038,.117,12)
      }
      box(room,seat,x,-.123,z+s*.27,1.71,.78,.225,.063)
      for(const dx of [-.79,.79])box(room,seat,x+dx,-.21,z,.145,.43,.792,.062)
      for(let i=-4;i<=4;i++)box(room,seat,x+i*.168,-.052,z+s*.18,.157,.58,.195,.072)
      for(const dx of [-.359,.359])box(room,seat,x+dx,-.236,z,.7,.19,.61,.065)
      cylinder(room,wood,x,-.227,z-s*.86,.352,.315,.074)
      cylinder(room,brass,x,-.193,z-s*.86,.354,.354,.014)
      cylinder(room,black,x,-.185,z-s*.86,.34,.34,.013)
      cylinder(room,metal,x,-.49,z-s*.86,.059,.059,.53)
      cylinder(room,metal,x,-.717,z-s*.86,.226,.256,.07)
      cylinder(room,pale,x,-.116,z-s*.86,.038,.045,.115)
      cylinder(room,brass,x,-.059,z-s*.86,.044,.044,.009,20)
      cylinder(room,brass,x,-.174,z-s*.86,.048,.055,.015,20)
      const lamp=flare(room,art.glow,0xff8634,x,-.098,z-s*.927,.43,.38,.56)
      lamp.material.side=T.DoubleSide
      const reflected=flare(room,art.glow,0xff9a44,x,-.176,z-s*.86,.56,.49,.47)
      reflected.rotation.x=-Math.PI/2
      for(let k=0;k<2;k++){
        cylinder(room,brass,x-.148+.248*k,-.134,z-s*.76,.029,.024,.093)
        cylinder(room,wood,x-.148+.248*k,-.078,z-s*.76,.028,.028,.033)
      }
    }
    // Backlit club crest mounted on fluted walnut.
    box(room,wood,0,.826,s*3.365,2.71,1.438,.24,.03)
    for(let i=-20;i<=20;i++)box(room,oak,i*.065,.826,s*3.233,.034,1.39,.029,.009)
    const symbol=sign('M I D N I G H T',1024,132,'#ffe2a6','bold 89px Georgia',3)
    const sub=sign('B   I   L   L   I   A   R   D   S',1024,128,'#afefea','bold 72px Georgia',2)
    for(const [m,y,w] of [[symbol,.693,1.92],[sub,.445,.96]] as const){
      const p=plane(room,m,0,y,3.177*s,w,w*.13)
      if(s===1)p.rotation.y=Math.PI
    }
    const ringA=torus(room,ring,0,1.14,3.15*s,.221,.007);ringA.rotation.x=0
    const ringB=torus(room,brass,0,1.14,3.153*s,.246,.006);ringB.rotation.x=0
    const eight=plane(room,sign('8',256,256,'#ffdfa1','bold 216px Georgia'),0,1.14,s*3.12,.4,.4)
    if(s===1)eight.rotation.y=Math.PI
    const crest=flare(room,art.glow,0x00afad,0,1.14,s*3.115,1.23,.99,.38)
    if(s===1)crest.rotation.y=Math.PI
    for(const dx of [-.765,.765])box(room,amber,dx,1.14,s*3.19,.67,.006,.015)
    for(const k of [-1,1]){
      box(room,metal,s*3.97,-.42,k*.91,.87,.68,1.69,.032)
      plane(room,contact,s*3.7,-.754,k*.91,2.95,3.15,true)
      box(room,brassLit,s*3.511,-.112,k*.91,.008,.012,1.684)
      box(room,brass,s*3.51,-.634,k*.91,.01,.009,1.66)
      for(let i=0;i<20;i++)box(room,bar,s*3.53,-.372,k*(.156+i*.078),.029,.449,.035)
      const wash=flare(room,art.glow,0xd9913a,s*3.49,-.121,k*.91,.45,2.23,.35)
      wash.rotation.set(0,-s*Math.PI/2,Math.PI/2)
      for(let i=0;i<6;i++){
        const z=k*(.344+i*.16),x=s*(4.196+.068*Math.cos(i))
        cylinder(room,glass,x,.045,z,.041,.042,.22,12)
        cylinder(room,glass,x,.169,z,.017,.038,.03,12)
        cylinder(room,glass,x,.211,z,.016,.016,.062,12)
        cylinder(room,label,x,.041,z,.042,.042,.079,12)
        cylinder(room,brass,x,.241,z,.018,.018,.012,12)
      }
      box(room,brass,s*3.97,-.078,k*.91,.93,.013,1.73,.006)
      box(room,green,s*3.97,-.064,k*.91,.908,.015,1.71)
      for(const dz of [-.35,.35]){
        const px=s*3.09,pz=k*.91+dz
        plane(room,contact,px,-.752,pz,.86,.77,true)
        cylinder(room,brass,px,-.727,pz,.126,.173,.048)
        cylinder(room,metal,px,-.511,pz,.034,.052,.473)
        cylinder(room,brass,px,-.274,pz,.179,.154,.044)
        cylinder(room,jade,px,-.229,pz,.165,.175,.071)
        torus(room,brass,px,-.545,pz,.145,.011)
      }
    }
  }
  box(room,black,0,5.3,0,10,.18,7.75)
  batch(base)
  batch(room)
  // Warm sconces, blue window spill and soft falloff with distance from a light source.
  // Evaluate in the static room's metre coordinates, keeping the mobile cost independent of lamp count.
  for(const part of room.children){
    if(!(part instanceof T.Mesh)||!(part.material instanceof T.MeshStandardMaterial))continue
    const m=part.material
    m.customProgramCacheKey=()=> 'club-wash'
    m.onBeforeCompile=shader=>{
      shader.vertexShader='varying vec3 clubPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nclubPos=position;')
      shader.fragmentShader='varying vec3 clubPos;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
        vec3 p=abs(clubPos);
        vec3 spot=vec3(min(abs(p.x-1.65),abs(p.x-3.29)),(clubPos.y-.56)*.615,p.z-3.37);
        float sconces=exp(-dot(spot,spot)*4.6);
        vec3 bulb=vec3((p.x-2.42),clubPos.y+.101,p.z-2.11);
        float glow=exp(-dot(bulb,bulb)*3.);
        float bar=exp(-abs(p.x-3.55)*4.-abs(clubPos.y+.105)*9.);
        float blue=smoothstep(2.5,4.67,p.x)*smoothstep(-.74,.12,clubPos.y);
        float logo=exp(-pow(p.x/1.44,2.)-pow((clubPos.y-.8),2.)*2.)*smoothstep(3.,3.5,p.z);
        vec3 washed=outgoingLight*vec3(.14,.17,.23);
        washed+=outgoingLight*(sconces+bar+glow)*vec3(2.15,1.19,.57);
        washed+=outgoingLight*(blue+logo)*vec3(.22,.53,.9);
        washed+=vec3(.12,.054,.015)*pow(sconces,2.);
        washed*=.48+.52*smoothstep(-.78,-.15,clubPos.y);
        outgoingLight=washed;
        #include <opaque_fragment>`)
    }
  }
  return {base,room}
}
