import type {App} from '../app.ts'
import {el,syncShot,syncHud} from './hud.ts'
import {clamp,dist,dir} from '../core/table.ts'
import {whiteOf} from '../core/game.ts'
import {normalizeAngle} from '../core/physics.ts'
import {views,type View} from '../view/stage.ts'

type Finger={x:number,y:number,sx:number,sy:number}
export function input(a:App){
  const stage=a.stage,c=stage.canvas
  const points=new Map<number,Finger>()
  let orbit=false,dragged=false,ignored=false,spin=false,lastD=1,repeat=0,pending=0,repeatCount=0
  const held=(d:number)=>{
    if(!a.canShoot())return
    a.aim(a.shot.angle+d*(repeatCount++<10?.00055:repeatCount<36?.00114:.0023))
  }
  function stop(){
    clearInterval(repeat);clearTimeout(pending);repeatCount=0
  }
  let pull:{id:number,x:number,y:number,initial:number,drag:boolean,cancel:boolean}|undefined
  let blockedUntil=0
  const releasePull=(fire=false)=>{
    const shot=pull
    if(!shot)return
    pull=undefined
    if(!shot.drag&&fire&&!shot.cancel)return
    blockedUntil=performance.now()+420
    el('hud').classList.remove('pull','pull-cancel')
    el('pullLabel').textContent=''
    if(fire&&shot.drag&&!shot.cancel&&a.canShoot()){
      a.shoot()
      if(a.animation&&!a.animation.review)a.animation.time=-.114
    }else{
      a.power(shot.initial)
      if(shot.drag)a.toast('已取消出杆',940)
    }
  }
  const clear=()=>{points.clear();stop();spin=false;ignored=false;releasePull()}
  window.addEventListener('blur',clear)
  document.addEventListener('visibilitychange',()=>{clear();if(a.animation)a.animation.prev=performance.now()})
  document.addEventListener('fullscreenchange',()=>{clear();stage.resize();syncHud(a)})
  window.addEventListener('resize',()=>{clear();stage.resize()})
  new ResizeObserver(()=>{if(stage.width!==c.clientWidth||stage.height!==c.clientHeight)stage.resize()}).observe(c)
  document.addEventListener('click',e=>{
    const node=e.target as HTMLElement
    const button=node.closest<HTMLButtonElement>('button[data-do]')
    if(button){
      const action=button.dataset.do!
      if((action==='left'||action==='right')&&e.detail!==0)return
      if(action==='shoot'&&(points.size||ignored||performance.now()<blockedUntil))return
      if(!button.disabled)a.act(action)
      if(e.detail)button.blur()
    }else if(node.classList.contains('veil')||node===el('dialog'))a.dismiss()
  })
  const adjustSpin=(e:PointerEvent)=>{
    const pad=el('spinPad')
    if(!pad)return
    const r=pad.getBoundingClientRect()
    a.setSpin(((e.clientX-r.left)/r.width-.5)*2.5,(.5-(e.clientY-r.top)/r.height)*2.5)
  }
  document.addEventListener('pointerdown',e=>{
    if(pull&&e.pointerId!==pull.id){
      releasePull();e.preventDefault();e.stopImmediatePropagation()
      return
    }
    if(points.size&&(e.target as Element).closest('.shoot')){
      ignored=true;blockedUntil=performance.now()+650
      e.preventDefault();e.stopImmediatePropagation()
    }
  },{capture:true})
  document.addEventListener('pointerdown',e=>{
    a.audio.unlock()
    const target=e.target as HTMLElement
    const pad=target.closest<HTMLElement>('#spinPad')
    const key=target.closest<HTMLButtonElement>('button[data-do]')?.dataset.do
    if(key==='shoot'&&a.canShoot()&&!a.panel&&e.button===0&&e.isPrimary){
      const button=target.closest('button')!
      pull={id:e.pointerId,x:e.clientX,y:e.clientY,initial:a.shot.power,drag:false,cancel:false}
      button.setPointerCapture(e.pointerId)
    }
    if(pad){spin=true;pad.setPointerCapture(e.pointerId);adjustSpin(e)}
    if(key==='left'||key==='right'){
      const d=key==='left'?-1:1
      stop();held(d);pending=window.setTimeout(()=>{repeat=window.setInterval(()=>held(d),35)},300)
    }
  })
  document.addEventListener('pointermove',e=>{
    if(spin)adjustSpin(e)
    if(!pull||pull.id!==e.pointerId)return
    const dx=(pull.x-e.clientX)*(a.settings.lefty?-1:1)
    const dy=pull.y-e.clientY
    if(!pull.drag&&Math.hypot(dx,dy)<9)return
    pull.drag=true
    pull.cancel=dy>62||e.clientX<=0||e.clientX>=innerWidth||e.clientY<0||e.clientY>=innerHeight
    const hud=el('hud');hud.classList.add('pull');hud.classList.toggle('pull-cancel',pull.cancel)
    a.power(Math.round(clamp(pull.initial+dx/Math.min(390,Math.max(144,stage.width*.34)),.01,1)*100)/100)
    a.stage.guide.setPull(.042+a.shot.power*.234)
    a.stage.dirty=true
    el('pullLabel').textContent=pull.cancel?'松开取消':'松手击球 · 上划取消'
  })
  const release=(e:PointerEvent)=>{
    stop();spin=false
    if(pull?.id===e.pointerId){
      const inside=e.clientX>0&&e.clientX<innerWidth&&e.clientY>0&&e.clientY<innerHeight
      releasePull(e.type==='pointerup'&&inside)
    }
  }
  document.addEventListener('pointerup',release)
  document.addEventListener('pointercancel',release)
  document.addEventListener('input',e=>{
    const input=e.target as HTMLInputElement,v=input.valueAsNumber
    if(input.id==='power')a.power(v/100)
    if(input.id==='scrub')a.seek(v/1000)
    if(input.id==='elevation'){a.shot.elevation=v;syncShot(a);a.draw()}
    if(input.id==='code'){
      const code=input.value.toUpperCase().replace(/[^A-Z0-9]/g,'').slice(0,6)
      a.joinCode=input.value=code
    }
  })
  const pinch=()=>{
    const [a,b]=points.values()
    return Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))
  }
  c.addEventListener('contextmenu',e=>e.preventDefault())
  c.addEventListener('pointerdown',e=>{
    if(a.panel||e.button>2)return
    c.setPointerCapture(e.pointerId)
    const x=e.clientX,y=e.clientY
    points.set(e.pointerId,{x,y,sx:x,sy:y})
    if(points.size>1){
      ignored=true;lastD=pinch()
      if(stage.view!=='free'){stage.distance=3.36;stage.pitch=.88;stage.yaw=stage.width/stage.height<.86?-Math.PI/2:-.13}
      return
    }
    orbit=e.button===2||e.button===1||stage.view==='free'
    ignored=dragged=false
    if(a.place){
      a.placingId=0
      if(a.game.mode==='solo'){
        const near=a.game.balls.map(b=>{const p=stage.screen(b);return {d:Math.hypot(p.x-x,p.y-y),id:b.id}}).sort((x,y)=>x.d-y.d)[0]
        if(near.d<30)a.placingId=near.id
      }
      const p=stage.pick(x,y);if(p)a.moveBall(a.placingId,p)
    }
  })
  c.addEventListener('pointermove',e=>{
    const f=points.get(e.pointerId)
    if(!f||a.panel)return
    const x=e.clientX,y=e.clientY,dx=x-f.x,dy=y-f.y,px=f.x,py=f.y
    f.x=x;f.y=y
    if(Math.hypot(f.sx-x,f.sy-y)>3)dragged=true
    if(!dragged)return
    if(points.size>1){
      const d=pinch()
      if(d>20&&!a.place){
        stage.orbit(0,0,lastD/d);lastD=d;syncHud(a)
      }
      return
    }
    if(ignored)return
    if(a.place){const p=stage.pick(x,y);if(p)a.moveBall(a.placingId,p);return}
    if(orbit){
      stage.orbit(dx,dy);syncHud(a)
      return
    }
    if(!a.canShoot())return
    const sensitivity=a.settings.aimSpeed*(e.shiftKey?.18:1)
    if(stage.view==='cue'){
      a.aim(a.shot.angle+dx*.00115*sensitivity);return
    }
    const p=stage.pick(x,y),prev=stage.pick(px,py),cue=whiteOf(a.game)
    if(p&&prev){
      const delta=normalizeAngle(dir(cue,p)-dir(cue,prev))
      if(dist(cue,p)>.045)a.aim(a.shot.angle+clamp(delta,-.24,.24)*sensitivity)
    }
  })
  c.addEventListener('pointerup',e=>{
    const f=points.get(e.pointerId)
    if(!f)return
    if(!ignored&&!dragged&&!a.place&&!a.panel&&e.button===0&&stage.view!=='free'){
      const p=stage.pick(e.clientX,e.clientY)
      if(p)a.point(p)
    }
    if(!ignored&&!dragged&&!a.place&&!a.panel&&stage.view==='free'){
      stage.focus(e.button===0?stage.pick(e.clientX,e.clientY):null)
    }
    points.delete(e.pointerId)
    if(points.size===0)ignored=false
  })
  c.addEventListener('lostpointercapture',e=>{points.delete(e.pointerId);if(!points.size)ignored=false})
  c.addEventListener('pointercancel',clear)
  c.addEventListener('wheel',e=>{
    e.preventDefault()
    if(a.panel||a.place)return
    if(e.shiftKey){a.power(a.shot.power-Math.sign(e.deltaY)*.02);return}
    stage.orbit(0,0,Math.exp(clamp(e.deltaY*.0014,-.46,.46)))
    syncHud(a)
  },{passive:false})
  document.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return
    if(e.key==='Escape'){
      if(pull){releasePull();return}
      if(a.panel)a.dismiss()
      else if(a.place)a.togglePlace()
      else if(a.animation?.review)a.endPlayback()
      else if(stage.view!=='arena')a.view('arena')
      return
    }
    if(pull)return
    if(a.panel){
      if(e.key==='Enter'&&(e.target as HTMLElement).id==='code')a.act('join')
      if(e.key==='Enter'&&(e.target as HTMLElement).id==='editClip')a.act('readclip')
      return
    }
    if((e.target as HTMLElement)?.tagName==='BUTTON'&&(e.key===' '||e.key==='Enter'))return
    const key=e.key.toLowerCase()
    if(['arrowleft','arrowright','arrowup','arrowdown',' '].includes(key))e.preventDefault()
    if(key==='arrowleft'||key==='arrowright'){
      a.aim(a.shot.angle+(key==='arrowleft'?-1:1)*(e.shiftKey?.00025:e.repeat?.002:.0007));return
    }
    if(key==='arrowup'||key==='arrowdown'){a.power(a.shot.power+(key==='arrowup'?1:-1)*(e.shiftKey?.05:.01));return}
    if(e.repeat)return
    if(/^[1-5]$/.test(key)){a.view((Object.keys(views) as View[])[Number(key)-1]);return}
    if(key===' ')a.act(a.animation?'pause':'shoot')
    if(key==='r')a.act('replay')
    if(key==='h')a.act('hint')
    if(key==='z')a.act('undo')
    if(key==='f')a.act('fullscreen')
    if(key==='x')a.act('spin')
    if(key==='v'){const modes=Object.keys(views) as View[];a.view(modes[(modes.indexOf(stage.view)+1)%modes.length])}
  })
}
