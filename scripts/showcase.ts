/** Development-only movie export. Uses the exact table, meshes, physics tracks and sounds of the running game. */
import {AudioBufferSource,BufferTarget,CanvasSource,Mp4OutputFormat,Output} from 'mediabunny'
import {AudioDesk} from '../src/ui/audio.ts'
import {type Config,fresh,apply} from '../src/core/game.ts'
import {exhibits} from '../src/core/exhibits.ts'
import {startAim,hint} from '../src/core/aim.ts'
import {clamp} from '../src/core/table.ts'
import type {Stage,View} from '../src/view/stage.ts'

const shots=[
  {start:0,at:3.43,until:6.46,config:{mode:'solo'},color:0,name:'杆后瞄准',detail:'中式八球    /    进袋慢放'},
  {start:6.46,at:7.2,until:10.73,config:{mode:'local'},color:1,name:'大力开球',detail:'中式八球    /    全台视角'},
  {start:10.73,at:11.31,until:14.35,config:{mode:'local',rule:'snooker'},color:2,name:'斯诺克',detail:'15 颗红球    /    自由视角'},
  {start:14.35,at:14.98,until:18.01,config:{mode:'drill',drill:3},color:0,name:'低杆回拉',detail:'落点挑战    /    白球轨迹'},
  {start:18.01,at:18.7,until:21.65,config:{mode:'drill',drill:2},color:1,name:'组合进球',detail:'花式九球    /    借球传九'},
  {start:21.65,at:22.33,until:25.03,config:{mode:'solo'},color:0,name:'凌空越障',detail:'花式球谱    /    53° 跳球'},
  {start:25.03,at:25.56,until:28.18,config:{mode:'solo'},color:2,name:'弧线绕球',detail:'花式球谱    /    65° 右塞'},
  {start:28.18,at:28.92,until:31.86,config:{mode:'solo'},color:0,name:'一杆三进',detail:'花式球谱    /    对称分球'}
] as const
const outro=31.86,length=34.20
const tempo=(k:number)=>k===5?.33:k===6?.68:k===7?.555:1
const fade=(f:number)=>clamp(f)
const timeIn=(k:number,m:number)=>k===0&&m>1.19?1.19+(m-1.19)*.402:k===4&&m>.92?.92+(m-.92)*.49:m*tempo(k)
const clockAt=(k:number,m:number)=>k===0&&m>1.19?1.19+(m-1.19)/.402:k===4&&m>.92?.92+(m-.92)/.49:m/tempo(k)
export async function movie(stage:Stage,w=1920,h=1080,fps=30){
  const film=document.createElement('canvas')
  film.width=w;film.height=h
  const ctx=film.getContext('2d',{alpha:false})!
  const target=new BufferTarget()
  const output=new Output({target,format:new Mp4OutputFormat({fastStart:'in-memory'})})
  const picture=new CanvasSource(film,{codec:'avc',bitrate:w>1400?8_600_000:4_500_000})
  const music=new AudioBufferSource({codec:'aac',bitrate:160000})
  output.addVideoTrack(picture,{frameRate:fps});output.addAudioTrack(music)
  output.setMetadataTags({title:'极夜台球 · 实机球路',artist:'Midnight Billiards'})
  const tracks=shots.map((s,k)=>{
    const g=fresh(s.config as Partial<Config>)
    const trick=exhibits[[1,2,0][k-5]]
    if(trick)g.balls=trick.balls
    const shot=trick?.shot??(g.mode==='drill'?hint(g).shot:startAim(g))
    return {...s,g,shot,tr:apply(g,{type:'shot',shot}).track!}
  })
  const offline=new OfflineAudioContext(2,Math.ceil(length*48000),48000)
  const audio=new AudioDesk()
  audio.haptic=false;audio.ambience=true;audio.attach(offline)
  tracks.forEach((s,k)=>{
    audio.offset=s.at;audio.cue(s.shot.power,-.3)
    for(const e of s.tr.events){
      audio.offset=s.at+clockAt(k,e.time)
      if(audio.offset<s.until&&e.kind!=='line'&&e.kind!=='jump')audio.event(e,clamp(e.x*.55,-.72,.72))
    }
  })
  audio.offset=outro+.04;audio.chime()
  const buffer=await offline.startRendering()
  for(let ch=0;ch<2;ch++){
    const data=buffer.getChannelData(ch)
    for(let i=0;i<data.length;i++)data[i]*=Math.min(1,i/26000,(data.length-i)/45000)
  }
  await document.fonts.ready
  const logo=new Image();logo.src='/emblem.svg';await logo.decode()
  await output.start()
  const backing=music.add(buffer).then(()=>music.close())
  let current=-1,angle=''
  const set=(v:View)=>{
    if(v!==angle){angle=v;stage.switch(v,false)}
  }
  const orbit=(yaw:number,pitch:number,d:number)=>{
    stage.yaw=yaw;stage.pitch=pitch;stage.distance=d;stage.pivot.set(0,0,0);stage.switch('free',false);angle='free'
  }
  stage.resize(1)
  const paint=(time:number)=>{
    const k=tracks.findIndex(s=>time<s.until),s=tracks[k<0?0:k]
    const {g,shot,tr}=s,m=time-s.at,elapsed=timeIn(k,m)
    if(k!==current){
      stage.load(g,s.color);stage.balls.resetOrientations();stage.display(g,shot,k===0?2:0)
      current=k;angle=''
    }
    if(k<0)orbit(-.655+(time-outro)*.033,.319,3.37)
    else if(k===0){
      if(time<2.56)orbit(-.535-time*.036,.349-.012*time,3.74)
      else if(elapsed<1.19)set('cue')
      else set('tv')
    }else if(k===1)set('arena')
    else if(k===2)orbit(-.95+(time-s.start)*.072,.68+(time-s.start)*.028,4.04)
    else if(k===3)set('top')
    else if(k===4)set(elapsed<.94?'arena':'tv')
    else if(k===5)orbit(.455,.208,3.04)
    else if(k===6)set('top')
    else if(k===7)set('arena')
    if(k>=0&&elapsed>=0)stage.move(tr,elapsed,k===0||k===4,k===3||k===6||k===7)
    if(k>=0&&elapsed<0){
      const f=clamp(1+(time-s.at)/.42)
      stage.guide.setPull(.032+shot.power*.328*(f<.68?Math.sin(f/.68*Math.PI*.5):1-((f-.68)/.32)**2))
    }
    stage.dirty=true;stage.draw(performance.now())
    ctx.drawImage(stage.canvas,0,0,w,h)
    ctx.save();ctx.scale(w/1920,h/1080)
    const shade=ctx.createLinearGradient(0,645,0,1080)
    shade.addColorStop(0,'#020b1400');shade.addColorStop(1,'#020812df')
    ctx.fillStyle=shade;ctx.fillRect(0,645,1920,435)
    const intro=time<2.56||k<0
    if(intro){
      const fadeIn=k<0?fade((time-outro)*3):fade(time*2)
      ctx.fillStyle='rgba(3,10,20,'+(k<0?.58:.07)+')';ctx.fillRect(0,0,1920,1080)
      ctx.globalAlpha=fadeIn
      ctx.translate(k<0?698:78,k<0?448:866)
      ctx.drawImage(logo,0,0,130,130)
      ctx.fillStyle='#ffe7b1';ctx.font='800 74px "PingFang SC",sans-serif';ctx.fillText('极 夜 台 球',164,72)
      ctx.font='600 24px "Oxanium Variable", sans-serif';ctx.fillText('M I D N I G H T    B I L L I A R D S',168,119)
      if(k<0){ctx.font='500 26px "PingFang SC",sans-serif';ctx.fillStyle='#d9e6ee';ctx.fillText('自由练习      ·      人机对战      ·      好友联机',17,198)}
    }else {
      ctx.globalAlpha=fade((time-Math.max(2.56,s.start))/.24)*fade((s.until-time)/.17)
      ctx.fillStyle='#e5c186';ctx.fillRect(80,895,5,102)
      ctx.font='700 51px "PingFang SC",sans-serif';ctx.fillStyle='#fff6e2';ctx.fillText(s.name,112,940)
      ctx.font='550 26px "PingFang SC",sans-serif';ctx.fillStyle='#d6e4eb';ctx.fillText(s.detail,113,990)
      ctx.globalAlpha=.91;ctx.drawImage(logo,1750,907,94,94)
    }
    ctx.restore()
    const black=1-Math.min(fade(time/.42),fade((length-time)/.49))
    if(black>0){ctx.fillStyle='rgba(4,10,16,'+black+')';ctx.fillRect(0,0,w,h)}
  }
  for(let frame=0;frame<Math.floor(length*fps);frame++){
    paint(frame/fps)
    await picture.add(frame/fps,1/fps)
  }
  picture.close();await backing;await output.finalize()
  return new Uint8Array(target.buffer!)
}
