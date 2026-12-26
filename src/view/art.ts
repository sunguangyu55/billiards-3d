import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type {Point} from '../core/table.ts'

export type Standard=T.MeshStandardMaterial
export type Ctx=CanvasRenderingContext2D
export type TextureSet=ReturnType<typeof textures>
export function rng(seed:number){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
}
export function canvas(w:number,h:number,fn:(ctx:Ctx)=>void,raw=false){
  const c=document.createElement('canvas')
  c.width=w;c.height=h
  fn(c.getContext('2d')!)
  const map=new T.CanvasTexture(c)
  map.colorSpace=raw?T.NoColorSpace:T.SRGBColorSpace
  map.anisotropy=4
  return map
}
export function repeat(map:T.Texture,x=1,y=x){
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(x,y)
  return map
}
export function textures(){
  const rand=rng(810)
  const felt=repeat(canvas(512,512,c=>{
    const img=c.createImageData(512,512)
    for(let y=0;y<512;y++)for(let x=0;x<512;x++){
      const i=(y*512+x)*4
      const v=125+(rand()+rand()-1)*117+14*Math.sin((x+y)*Math.PI*.5)+10*Math.cos((x-y)*Math.PI*.5)
      img.data[i]=v;img.data[i+1]=v;img.data[i+2]=v;img.data[i+3]=255
    }
    c.putImageData(img,0,0)
    for(let i=0;i<19000;i++){
      const x=rand()*512,y=rand()*512
      c.strokeStyle=rand()>.5?'rgba(255,255,255,.12)':'rgba(0,0,0,.15)'
      c.beginPath();c.moveTo(x,y);c.lineTo(x+.6+rand(),y+1+rand()*4);c.stroke()
    }
  },true))
  const walnut=repeat(canvas(1024,256,c=>{
    const grad=c.createLinearGradient(0,0,0,256)
    for(let i=0;i<10;i++)grad.addColorStop(i/9,['#53311f','#42261a','#472a20','#3b211b','#623826'][i%5])
    c.fillStyle=grad;c.fillRect(0,0,1024,256)
    for(let i=0;i<3800;i++){
      const y=rand()*270-7,x=rand()*1210-440,freq=rand()*.012+.005,phase=rand()*5
      c.beginPath();c.lineWidth=rand()*.65+.1
      c.strokeStyle=rand()>.48?'rgba(255,164,98,.135)':'rgba(12,2,2,.32)'
      for(let j=0;j<500;j+=18){
        const s=x+j
        c.lineTo(s,y+Math.sin(s*freq+phase)*2+Math.sin(s*.017+y*.035)*3+10*Math.exp(-((s-640)**2+(y-48)**2*8)/5400))
      }
      c.stroke()
    }
  }))
  const carpet=repeat(canvas(512,512,c=>{
    c.fillStyle='#18222f';c.fillRect(0,0,512,512)
    c.lineWidth=2
    for(let i=-2;i<=4;i++)for(let j=-2;j<=4;j++){
      const x=i*128,y=j*128
      c.strokeStyle='#243142'
      for(const d of [117,101,88,64,42]){
        c.beginPath();c.moveTo(x,y-d);c.lineTo(x+d,y);c.lineTo(x,y+d);c.lineTo(x-d,y);c.closePath();c.stroke()
      }
      c.fillStyle='#423833';c.fillRect(x-2,y-2,4,4)
    }
    for(let i=0;i<120000;i++){
      c.fillStyle=i%2?'rgba(10,14,24,.32)':'rgba(169,188,203,.05)';c.fillRect(rand()*512,rand()*512,1,3)
    }
  }),17,14)
  const city=canvas(2048,768,c=>{
    const g=c.createLinearGradient(0,0,0,768)
    g.addColorStop(0,'#020715');g.addColorStop(.53,'#183d65');g.addColorStop(.72,'#935a56');g.addColorStop(1,'#111a2d')
    c.fillStyle=g;c.fillRect(0,0,2048,768)
    for(let i=0;i<230;i++){c.fillStyle='rgba(157,214,249,.44)';c.fillRect(rand()*2048,rand()*350,1,1)}
    for(let k=0;k<3;k++){
      let x=-10
      while(x<2048){
        const w=Math.ceil(rand()*120+32),y=Math.ceil(295+k*112+(rand()-.45)*368)
        c.fillStyle=['#142b48','#0b1e35','#081222'][k];c.fillRect(x,y,w,780-y)
        if(rand()<.24){
          c.fillRect(x+w*.25,y-17,w*.5,22);c.fillRect(x+w*.5,y-57,2,50)
          c.fillStyle='#ff5442';c.fillRect(x+w*.5,y-61,3,3)
        }
        const color=['#dca669','#71bbdc','#57def9','#ffa170'][~~(rand()*4)]
        if(rand()<.21){c.fillStyle=color;c.fillRect(x,y,w,2)}
        for(let yy=y+7;yy<768;yy+=13)for(let xx=x+7;xx<x+w-7;xx+=9){
          c.fillStyle=rand()<.12?'#face83':color;c.globalAlpha=rand()>.65?rand()*.83+.15:.09
          c.fillRect(xx,yy,4,5)
        }
        c.globalAlpha=1;x+=w+rand()*14
      }
    }
    for(let i=0;i<190;i++){
      const x=rand()*2048,y=rand()*550+215,r=rand()*18+5
      const g=c.createRadialGradient(x,y,0,x,y,r),col=i%2?'254,164,67':'107,206,251'
      g.addColorStop(0,'rgba('+col+',.8)');g.addColorStop(.15,'rgba('+col+',.36)');g.addColorStop(1,'rgba('+col+',0)')
      c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2)
    }
  })
  const shadow=canvas(256,256,c=>{
    const g=c.createRadialGradient(128,128,0,128,128,127)
    for(const [p,a] of [[0,1],[.25,.99],[.38,.91],[.49,.61],[.68,.18],[.9,.036],[1,0]])g.addColorStop(p,'rgba(0,0,0,'+a+')')
    c.fillStyle=g;c.fillRect(0,0,256,256)
  })
  const glow=canvas(256,256,c=>{
    const g=c.createRadialGradient(128,128,0,128,128,128)
    for(const [p,a] of [[0,1],[.14,.74],[.33,.36],[.6,.11],[1,0]])g.addColorStop(p,'rgba(255,255,255,'+a+')')
    c.fillStyle=g;c.fillRect(0,0,256,256)
  })
  return {felt,walnut,carpet,city,shadow,glow}
}
export const mat=(color:T.ColorRepresentation,metalness=.04,roughness=.48,more:T.MeshStandardMaterialParameters={})=>
  new T.MeshStandardMaterial({color,metalness,roughness,envMapIntensity:1.05,...more})
export const unlit=(color:T.ColorRepresentation,more:T.MeshBasicMaterialParameters={})=>new T.MeshBasicMaterial({color,...more})
export function mesh<M extends T.Material>(parent:T.Object3D,geo:T.BufferGeometry,m:M,x=0,y=0,z=0){
  const obj=new T.Mesh(geo,m)
  obj.position.set(x,y,z);parent.add(obj)
  return obj
}
export function box(parent:T.Object3D,m:T.Material,x:number,y:number,z:number,w:number,h:number,d:number,radius=0){
  return mesh(parent,radius?new RoundedBoxGeometry(w,h,d,2,radius):new T.BoxGeometry(w,h,d),m,x,y,z)
}
export function cylinder(parent:T.Object3D,m:T.Material,x:number,y:number,z:number,a:number,b:number,h:number,seg=40,open=false){
  return mesh(parent,new T.CylinderGeometry(a,b,h,seg,1,open),m,x,y,z)
}
export function torus(parent:T.Object3D,m:T.Material,x:number,y:number,z:number,r:number,w:number,angle=Math.PI*2,segments=56){
  const o=mesh(parent,new T.TorusGeometry(r,w,8,segments,angle),m,x,y,z)
  o.rotation.x=-Math.PI/2
  return o
}
export function plane<M extends T.Material>(parent:T.Object3D,m:M,x:number,y:number,z:number,w:number,h:number,flat=false){
  const o=mesh(parent,new T.PlaneGeometry(w,h),m,x,y,z)
  if(flat)o.rotation.x=-Math.PI/2
  return o
}
export function polygon(parent:T.Object3D,m:T.Material,points:Point[],top:number,depth:number,bevel=.001){
  const shape=new T.Shape(points.map(p=>new T.Vector2(p.x,-p.z)))
  const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:!!bevel,bevelSize:bevel,bevelThickness:bevel,bevelSegments:3})
  geo.rotateX(-Math.PI*.5)
  return mesh(parent,geo,m,0,top-depth,0)
}
export function sign(word:string,w:number,h:number,color:string,font:string,spacing=0){
  const map=canvas(w,h,c=>{
    c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;c.font=font
    c.letterSpacing=spacing+'px';c.fillText(word,w/2+spacing/2,h/2+1,w-8)
  })
  return unlit(0xffffff,{map,transparent:true,depthWrite:false,alphaTest:.01})
}
export function flare(parent:T.Object3D,texture:T.Texture,color:number,x:number,y:number,z:number,w:number,h:number,opacity=.8){
  const material=unlit(color,{map:texture,transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity})
  return plane(parent,material,x,y,z,w,h)
}
// Bake repeated, non-moving trim by material. Keep moving elements in separate groups.
export function batch(root:T.Group){
  root.updateMatrixWorld(true)
  const groups=new Map<T.Material,T.BufferGeometry[]>(),inverse=root.matrixWorld.clone().invert()
  root.traverse(object=>{
    if(!(object instanceof T.Mesh))return
    const m=object.material as T.Material
    if(!groups.has(m))groups.set(m,[])
    const geo=object.geometry.index?object.geometry.toNonIndexed():object.geometry.clone()
    geo.applyMatrix4(new T.Matrix4().multiplyMatrices(inverse,object.matrixWorld))
    groups.get(m)!.push(geo)
    object.geometry.dispose()
  })
  root.clear()
  for(const [material,geos] of groups){
    const geo=geos.length===1?geos[0]:mergeGeometries(geos,false)
    if(geo)mesh(root,geo,material)
    if(geos.length>1)for(const g of geos)g.dispose()
  }
}
export function disposeGroup(root:T.Object3D,saved:TextureSet){
  const mats=new Set<T.Material>()
  root.traverse(o=>{
    if(o instanceof T.Mesh||o instanceof T.Line){o.geometry.dispose();mats.add(o.material as T.Material)}
  })
  for(const material of mats){
    const map=(material as T.MeshBasicMaterial).map
    if(map&&!Object.values(saved).includes(map))map.dispose()
    material.dispose()
  }
  root.clear()
}
