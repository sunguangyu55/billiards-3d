import {type Ball,type Rule,dist2,rules,table} from './table.ts'
import {type Shot,validShot} from './physics.ts'

/** Version 1 keeps IEEE doubles intact. A tiny rounding error changes a break. */
export type Clip={rule:Rule,balls:Ball[],shot:Shot}
const head='MB1-',fields=['angle','power','side','top','elevation'] as const
const bytes=1+8*fields.length

export function encodeClip(c:Clip){
  const data=new Uint8Array(bytes+17*c.balls.length),view=new DataView(data.buffer)
  data[0]=rules.indexOf(c.rule)
  fields.forEach((f,i)=>view.setFloat64(1+8*i,c.shot[f]))
  c.balls.forEach((b,i)=>{
    const offset=bytes+17*i
    data[offset]=b.id
    view.setFloat64(offset+1,b.x)
    view.setFloat64(offset+9,b.z)
  })
  return head+btoa(String.fromCharCode(...data)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
}

// A shared link carries only the starting positions and cue settings. Results are simulated locally.
export function decodeClip(text:unknown):Clip|undefined{
  if(typeof text!=='string'||text.length>2400)return
  const val=text.trim().split('#shot=').at(-1)!
  if(!/^MB1-[A-Za-z0-9_-]{100,554}$/.test(val))return
  try{
    const binary=atob(val.slice(head.length).replaceAll('-','+').replaceAll('_','/'))
    const data=Uint8Array.from(binary,c=>c.charCodeAt(0)),view=new DataView(data.buffer)
    const rule=rules[data[0]]
    if(!rule)return
    const t=table(rule),max=rule==='snooker'?21:rule==='nine'?9:15
    const count=(data.length-bytes)/17
    if(!Number.isInteger(count)||count<2||count>max+1)return
    const shot={} as Shot
    fields.forEach((f,i)=>shot[f]=view.getFloat64(1+8*i))
    if(!validShot(shot))return
    const balls:Ball[]=[]
    for(let i=0;i<count;i++){
      const k=bytes+17*i
      const id=data[k],x=view.getFloat64(k+1),z=view.getFloat64(k+9)
      if(id>max||!Number.isFinite(x)||!Number.isFinite(z)||Math.abs(x)>t.x+.086||Math.abs(z)>t.z+.086)return
      if(balls.some(b=>b.id===id||dist2(b,{x,z})<(2*t.r-.00002)**2))return
      balls.push({id,x,z})
    }
    if(!balls.some(b=>b.id===0))return
    const clip={rule,balls,shot}
    return encodeClip(clip)===val?clip:undefined
  }catch{return}
}
