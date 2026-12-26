import {type Shot,type Track,normalizeAngle,standardShot} from './core/physics.ts'
import {type Game, type Action, type Option,type Transition,type Config,type Call,type Stroke, fresh,apply,defaultCall,whiteOf,clampPlace} from './core/game.ts'
import {type Point,table,legalPlace,dir,clamp,dist,rules} from './core/table.ts'
import AiWorker from './core/ai.worker.ts?worker&inline'
import {startAim,hint,computer} from './core/aim.ts'
import {drills} from './core/practice.ts'
import {Stage,views,type View} from './view/stage.ts'
import {exhibits} from './core/exhibits.ts'
import type {Clip} from './core/clip.ts'
import {Book} from './ui/book.ts'
import {AudioDesk} from './ui/audio.ts'
import {settings,stats,read,save} from './ui/settings.ts'
import {mount,syncHud,syncShot,el,ballTag} from './ui/hud.ts'
import {escape} from './ui/icons.ts'
import {panel,type Panel,roomQR,emotes} from './ui/panels.ts'
import {input} from './ui/input.ts'
import {Room,lobby,invitation,validCode,lastTicket,type Network} from './net/room.ts'

type Saved={g:Game,shot:Shot,call:Call}
type Recording={before:Game,after:Game,move:Stroke,track:Track}
type Animation=Recording&{time:number,prev:number,review:boolean,paused:boolean,rate:number,eventIndex:number,impact:boolean}
export class App{
  stage:Stage
  book=new Book()
  lesson?:Clip
  private bookResume?:Animation
  settings=read('settings',settings)
  stats=read('stats',stats)
  game=fresh()
  shot=startAim(this.game)
  call:Call={}
  audio=new AudioDesk()
  trails=false
  rushTime=90
  rushPrev=0
  rushRecord=false
  usedHelp=false
  place=false
  placingId=0
  panel:Panel=''
  waiting=false
  config:Config={mode:'cpu',level:1,rule:'heyball',drill:0,three:false}
  animation?:Animation
  last?:Recording
  reviewReturn?:Saved&{camera:View}
  history:Saved[]=[]
  ai?:Worker
  aiTimer=0
  aiId=0
  feedTimer=0
  toastTimer=0
  room?:Room
  roomKind:Network='lan'
  joinCode=''
  local={url:location.origin+location.pathname,enabled:false}
  lastEmote=-9999
  draftSpin?:Shot
  constructor(){
    mount()
    this.stage=new Stage(el('table'))
    this.stage.resize(this.settings.quality)
    this.setAudio()
    this.refresh()
    input(this)
    this.tick(performance.now())
    el('loader').remove()
    window.addEventListener('pagehide',()=>this.room?.remember())
    window.addEventListener('hashchange',()=>this.openClip())
    this.findRoom()
  }
  async findRoom(){
    this.local=await lobby()
    const inv=invitation(),saved=lastTicket()
    if(saved&&this.local.enabled&&(!inv||inv.kind==='lan'&&inv.code===saved.code)){
      this.roomKind='lan'
      this.restart(saved.game)
      this.show('online')
      this.connect(saved.code,saved)
    }else if(inv){
      this.roomKind=inv.kind;this.joinCode=inv.code
      this.show('online')
    }else{
      if(!this.local.enabled)this.roomKind='web'
      if(!this.panel)this.openClip()
    }
  }
  private openClip(){
    if(this.game.ask)return
    const id=location.hash.match(/^#trick=([1-4])$/)?.[1]
    if(id){this.showExhibit(Number(id)-1);return}
    if(!location.hash.startsWith('#shot='))return
    if(this.book.select(location.hash,'好友分享'))this.show('book')
    else this.toast('球谱码无效或版本不兼容')
  }
  private showExhibit(index:number){
    if(!exhibits[index])return
    this.book.current=exhibits[index];this.book.origin='花式球谱'
    this.show('book')
  }
  private study(c=this.book.current,replay=true){
    if(!c||this.room)return
    const before={...fresh({rule:c.rule}),balls:c.balls.map(b=>({...b}))}
    const move:Stroke={type:'shot',shot:{...c.shot}}
    const tx=apply(before,move)
    this.restart(before)
    this.lesson=c
    this.shot={...c.shot}
    this.stage.balls.storeOrientations()
    this.last={before,after:tx.state,move,track:tx.track!}
    if(!replay){this.refresh();return}
    this.replay()
    const i=this.book.featured
    if(i>=0){
      if(i===1){
        this.stage.yaw=.453;this.stage.pitch=.245;this.stage.distance=3.3;this.stage.pivot.set(0,0,0)
      }
      this.stage.switch(i===1&&this.stage.width>this.stage.height*1.45?'free':i===0?'arena':'top',false)
      this.trails=true;syncHud(this)
    }
    this.toast('球谱演示 · 退出回放即可复练',1800)
  }
  setAudio(){
    const s=this.settings
    this.audio.set(s.sound,s.shake,s.ambient)
  }
  saveSettings(){save('settings',this.settings);this.setAudio()}
  toast(text:string,life=2400){
    clearTimeout(this.toastTimer)
    el('toast').textContent=text
    this.toastTimer=window.setTimeout(()=>{el('toast').textContent=''},life)
  }
  isMine(){
    const g=this.game
    if(g.mode==='online')return !!this.room?.connected&&!this.room.busy&&g.turn===this.room.seat
    return g.mode!=='cpu'||g.turn===0
  }
  canShoot(){
    return !this.animation&&!this.game.ask&&this.game.winner===undefined&&this.isMine()&&!this.place
  }
  nomination(){return defaultCall(this.game,this.shot,this.call)}
  draw(){
    if(this.animation)return
    const g=this.game
    const pocket=g.winner===undefined&&!g.ask&&g.rule==='eight'&&!g.breaking&&g.mode!=='solo'&&!this.call.safety&&this.isMine()?this.nomination().pocket:undefined
    this.stage.display(g,this.shot,this.settings.assist,this.place,pocket,g.winner!==undefined||!!g.ask||g.mode==='online'&&!this.isMine())
    if(g.mode==='online'&&this.isMine()&&!g.ask&&g.winner===undefined)this.room?.preview(this.shot,g.hand==='none'?undefined:whiteOf(g))
  }
  refresh(){
    this.stage.load(this.game,this.settings.cloth)
    this.draw()
    syncHud(this)
  }
  show(p:Panel){
    if(p==='book'&&this.animation&&!this.animation.paused){
      this.bookResume=this.animation
      this.animation.paused=true
      syncHud(this)
    }
    if(p==='spin'&&!this.canShoot())return
    if(p==='spin')this.draftSpin={...this.shot}
    if(p==='new'){
      this.config={...this.config,rule:this.game.rule,mode:['online','solo','rush'].includes(this.game.mode)?'cpu':this.game.mode,drill:this.game.drill}
    }
    if(p==='online'&&this.game.mode!=='drill')this.config.rule=this.game.rule
    this.panel=p
    this.paintPanel()
  }
  paintPanel(){
    el('dialog').innerHTML=panel(this)
    if(this.panel==='online'&&this.room?.code&&this.room.seat===0)void roomQR(this)
    if(this.panel==='spin')syncShot(this)
    if(this.panel==='help')el('dialog').querySelector('details')?.setAttribute('open','')
    if(this.panel)document.querySelector<HTMLElement>('#dialog .window')?.focus({preventScroll:true})
  }
  dismiss(){
    if(this.panel==='spin'&&this.draftSpin){
      this.shot=this.draftSpin;this.draftSpin=undefined
    }
    if(this.panel==='choice'&&this.game.ask)return
    if(this.panel==='book'&&this.bookResume&&this.bookResume===this.animation)this.bookResume.paused=false
    this.bookResume=undefined
    this.panel='';this.paintPanel();this.refresh()
    this.scheduleAI()
  }
  start(config:Partial<Config>,scatter=true){
    if(this.room)this.disconnect()
    this.restart(fresh(config,0,scatter))
    if(this.game.mode==='solo'&&!scatter)this.shot=startAim(this.game)
  }
  private restart(g:Game){
    this.cancelAI();this.animation=undefined;this.last=undefined;this.bookResume=undefined;this.history=[];this.reviewReturn=undefined
    this.panel='';this.paintPanel();this.place=false
    this.lesson=undefined
    this.game=g;this.call={};this.shot=startAim(g)
    this.rushTime=90;this.rushRecord=false;this.usedHelp=false;this.rushPrev=performance.now()
    this.stage.balls.resetOrientations()
    this.stage.switch('arena',false)
    el('feed').innerHTML='';this.refresh()
    this.afterMove()
  }
  view(v:View){
    if(v==='free'&&this.stage.view==='free')this.stage.focus(null)
    else this.stage.switch(v)
    syncHud(this)
  }
  aim(angle:number){
    if(!this.canShoot())return
    this.shot.angle=normalizeAngle(angle)
    this.draw()
    if(this.game.rule==='eight'||this.game.rule==='snooker'&&!this.game.on)syncHud(this)
  }
  power(n:number){
    if(!this.canShoot())return
    this.shot.power=clamp(n,.01,1)
    syncShot(this);this.draw()
  }
  setSpin(x:number,y:number){
    const m=Math.hypot(x,y)
    this.shot.side=m<.055?0:x/Math.max(1,m);this.shot.top=m<.055?0:y/Math.max(1,m)
    syncShot(this);this.draw()
  }
  togglePlace(){
    if(!this.place&&(!this.canShoot()||this.game.hand==='none'&&this.game.mode!=='solo'))return
    this.panel='';this.paintPanel()
    this.place=!this.place
    if(this.place&&this.stage.view!=='arena'&&this.stage.view!=='top')this.view('top')
    if(!this.place){this.shot=startAim(this.game);this.call={}}
    this.refresh()
  }
  moveBall(id:number,p:Point){
    const g=this.game,t=table(g.rule)
    if(!this.place||!this.isMine()||g.mode!=='solo'&&id!==0)return
    const hand=g.hand==='none'?'any':g.hand
    const pos=clampPlace(t,p,hand)
    if(!legalPlace(t,pos,g.balls,hand,id))return
    this.game={...g,balls:g.balls.map(b=>b.id===id?{id,...pos}:b)}
    this.draw()
  }
  point(p:Point){
    if(!this.canShoot())return
    const white=whiteOf(this.game)
    if(dist(p,white)<.003)return
    const t=table(this.game.rule)
    const obj=this.game.balls.find(b=>b.id&&dist(p,b)<t.r*1.49)
    this.aim(dir(white,obj??p))
  }
  assist(){
    if(!this.canShoot()||this.game.mode==='online'||this.game.mode==='rush')return
    this.usedHelp=true
    const {shot,message}=hint(this.game)
    this.shot=shot;this.call={}
    this.dismiss();this.toast(message)
  }
  shoot(){
    if(this.place){this.togglePlace();return}
    if(this.game.winner!==undefined){this.show('win');return}
    if(!this.canShoot()||this.panel)return
    const a:Stroke={type:'shot',shot:{...this.shot},call:{...this.nomination()}}
    if(this.game.hand!=='none'){const b=whiteOf(this.game);a.white={x:b.x,z:b.z}}
    this.submit(a)
  }
  submit(a:Action){
    try{
      if(this.room&&this.game.mode==='online'){this.room.play(a);return}
      const tx=apply(this.game,a)
      this.transition(tx,a)
    }catch(err){this.toast(err instanceof Error?err.message:'暂时不能击球')}
  }
  transition(tx:Transition,a:Action){
    if(this.animation)this.endPlayback(false)
    if(this.panel!=='settings'&&this.panel!=='help'){this.panel='';this.paintPanel()}
    this.place=false
    if(a.type!=='shot'||!tx.track||!tx.start){
      this.game=tx.state;this.shot=startAim(this.game);this.call={}
      this.refresh();this.afterMove()
      return
    }
    if(!['online','rush'].includes(this.game.mode)&&(this.game.mode!=='cpu'||this.game.turn===0)){
      this.history.push({g:this.game,shot:{...a.shot},call:{...this.call}})
      if(this.history.length>24)this.history.shift()
    }
    const before={...this.game,balls:tx.start}
    this.last={before,after:tx.state,move:a,track:tx.track}
    this.stage.balls.storeOrientations()
    this.play(this.last,false)
  }
  private play(r:Recording,review:boolean){
    this.cancelAI()
    this.shot={...r.move.shot};this.game=r.before
    this.place=false
    this.stage.balls.restoreOrientations()
    this.stage.display(this.game,this.shot,review?0:this.settings.assist)
    if(review)this.stage.reserveHeader(true)
    if(review&&r.track.events.some(e=>e.kind==='drop'&&e.a))this.stage.switch('tv',false)
    if(this.stage.view==='cue')this.stage.switch('cue',false)
    el('feed').innerHTML=''
    this.animation={...r,time:-.35,prev:performance.now(),review,paused:false,rate:review?.5:this.settings.speed,eventIndex:0,impact:false}
    syncHud(this)
  }
  private afterMove(){
    const g=this.game
    if(g.winner!==undefined){
      this.show('win')
      return
    }
    if(g.ask&&this.isMine()){this.show('choice');return}
    this.scheduleAI()
  }
  private pocketEffect(index:number){
    const p=this.stage.t.pockets[index]
    const {x,y}=this.stage.screen(p,.038)
    const pulse=document.createElement('span')
    pulse.className='pot-fx'
    const hero=this.stage.width>800?1:.71
    pulse.style.left=x+'px';pulse.style.top=y+'px'
    el('particles').append(pulse)
    pulse.animate([{scale:hero*.15,opacity:.85},{scale:hero,opacity:0}],{duration:580,easing:'ease-out'}).onfinish=()=>pulse.remove()
    for(let i=0;i<13;i++){
      const bit=document.createElement('i')
      const angle=i*Math.PI*2/13,d=(23+Math.random()*37)*hero
      bit.style.left=x+'px';bit.style.top=y+'px'
      el('particles').append(bit)
      bit.animate([{transform:'scale(.25)',opacity:0},{opacity:1,offset:.14},{transform:'translate('+Math.cos(angle)*d+'px,'+(Math.sin(angle)*d-18)+'px) rotate(160deg) scale(.3)',opacity:0}],{duration:390+Math.random()*275,easing:'ease-out'}).onfinish=()=>bit.remove()
    }
  }
  private pulse(win:boolean){
    if(!this.settings.effects)return
    for(let i=0;i<(win?52:15);i++){
      const piece=document.createElement('i')
      const direction=Math.random()*Math.PI*2,d=(win?360:53)*(.28+Math.random())
      piece.style.left='50%';piece.style.top=win?'40%':'21%'
      piece.style.background=['#f4cc88','#78f6df','#fff0c3'][i%3]
      el('particles').append(piece)
      piece.animate([{transform:'translate(0,0) rotate(0)',opacity:1},{transform:'translate('+Math.cos(direction)*d+'px,'+(Math.sin(direction)*d+26)+'px) rotate(252deg)',opacity:0}],{duration:win?1300:585,easing:'cubic-bezier(.1,.67,.5,1)'}).onfinish=()=>piece.remove()
    }
  }
  private report(r:Recording){
    const g=r.after,rep=g.report
    if(!rep)return
    const mine=g.mode==='cpu'||g.mode==='online'?r.before.turn===(this.room?.seat??0):true
    if(mine){
      this.stats.shots++
      if(!rep.foul)this.stats.potted+=rep.pots.length
      this.stats.best=Math.max(this.stats.best,g.high[r.before.turn])
      if(g.rule==='snooker')this.stats.snooker=Math.max(this.stats.snooker,g.high[r.before.turn])
    }
    if(g.winner!==undefined){
      const won=g.winner===(this.room?.seat??0)
      if(g.mode==='drill'){
        if(won&&!this.stats.cleared.includes(g.drill))this.stats.cleared.push(g.drill)
        if(won&&!this.usedHelp&&!this.stats.perfect.includes(g.drill))this.stats.perfect.push(g.drill)
      }else if(g.mode==='cpu'||g.mode==='online'){this.stats.games++;if(won)this.stats.wins++}
      this.audio.chime(won||g.mode==='local')
      if(won||g.mode==='local')this.pulse(true)
    }else if(!g.ask){
      clearTimeout(this.feedTimer)
      const label=rep.pots.length>0&&!rep.foul&&g.run>=2&&g.rule!=='snooker'&&g.mode!=='rush'?g.run+' 连进':escape(rep.text)
      el('feed').innerHTML='<b class="'+(rep.foul?'foul':'')+'">'+rep.pots.slice(0,6).map(id=>ballTag(g.rule,id,22)).join('')+label+'</b><small>'+escape(rep.detail)+'</small>'
      this.feedTimer=window.setTimeout(()=>{el('feed').innerHTML=''},1950)
      if(mine&&rep.pots.length&&!rep.foul)this.pulse(false)
    }
    save('stats',this.stats)
  }
  endPlayback(next=true){
    const anim=this.animation
    if(!anim)return
    this.animation=undefined
    const back=anim.review?this.reviewReturn:undefined
    if(back?.g===anim.before)this.stage.balls.restoreOrientations()
    else this.stage.balls.commitOrientations(anim.track)
    this.game=back?.g??anim.after
    this.shot=back?.shot??startAim(this.game);this.call=back?.call??{};this.reviewReturn=undefined
    if(back)this.stage.switch(back.camera,false)
    if(!anim.review)this.report(anim)
    this.refresh()
    if(next)this.afterMove()
  }
  replay(){
    if(this.game.mode==='rush'&&this.game.winner===undefined){this.toast('挑战结束后可以回放');return}
    if(!this.last){this.toast('出杆后可回放上一杆');return}
    if(this.animation)return
    if(this.game.mode==='online'&&this.game.winner===undefined&&!this.isMine()){this.toast('轮到你时可查看上一杆');return}
    this.reviewReturn={g:this.game,shot:{...this.shot},call:{...this.call},camera:this.stage.view}
    this.panel='';this.paintPanel();this.play(this.last,true)
  }
  undo(){
    if(this.animation||this.room||this.game.mode==='rush')return
    const rec=this.history.pop()
    if(!rec){this.toast('出杆后可恢复上一杆');return}
    this.cancelAI()
    this.game=rec.g;this.shot=rec.shot;this.call=rec.call;this.last=undefined
    this.stage.balls.restoreOrientations()
    el('feed').innerHTML=''
    this.place=false;this.dismiss();this.toast('已恢复击球前的位置')
  }
  seek(ratio:number){
    const m=this.animation
    if(!m?.review)return
    m.time=clamp(ratio)*m.track.duration;m.impact=true
    m.eventIndex=m.track.events.findIndex(e=>e.time>m.time)
    if(m.eventIndex<0)m.eventIndex=m.track.events.length
    this.stage.move(m.track,m.time,true,this.trails)
  }
  private cancelAI(){
    this.aiId++
    clearTimeout(this.aiTimer)
    this.ai?.terminate();this.ai=undefined;this.waiting=false
  }
  private scheduleAI(){
    const g=this.game
    if(this.panel||g.mode!=='cpu'||g.turn===0||g.winner!==undefined||this.animation||this.waiting)return
    this.waiting=true
    const id=++this.aiId
    const doIt=(a:Action)=>{
      if(id!==this.aiId)return
      this.waiting=false
      if(!this.panel&&g===this.game)this.submit(a)
    }
    this.aiTimer=window.setTimeout(()=>{
      if(this.panel){this.waiting=false;return}
      if(g.ask){doIt({type:'choice',option:g.ask.options[0]});return}
      const ready=(a:Stroke)=>{
        if(id!==this.aiId)return
        this.ai?.terminate();this.ai=undefined
        this.shot={...a.shot};this.call={...a.call}
        if(a.white)this.stage.display({...g,balls:g.balls.map(b=>!b.id?{...a.white!,id:0}:b)},this.shot,1)
        else this.draw()
        syncHud(this)
        this.aiTimer=window.setTimeout(()=>doIt(a),690)
      }
      try{
        const worker=this.ai=new AiWorker()
        worker.onmessage=e=>ready(e.data)
        worker.onerror=()=>ready(computer(g))
        worker.postMessage(g)
      }catch{ready(computer(g))}
    },710)
  }
  private tick=(now:number)=>{
    const a=this.animation
    if(!a&&this.game.mode==='rush'&&!this.panel&&!document.hidden&&this.game.winner===undefined){
      const remaining=Math.ceil(this.rushTime)
      this.rushTime=Math.max(0,this.rushTime-clamp((now-this.rushPrev)*.001,0,.3))
      if(this.rushTime<=0){
        this.place=false;this.game={...this.game,winner:0,reason:'瞄准时间已用完'}
        this.rushRecord=this.game.score[0]>this.stats.rushBest
        this.stats.rushBest=Math.max(this.stats.rushBest,this.game.score[0])
        save('stats',this.stats)
        this.refresh();this.audio.chime(this.game.score[0]>0);this.show('win')
      }else if(Math.ceil(this.rushTime)!==remaining){
        const label=el('rushClock')
        if(label){label.textContent=Math.ceil(this.rushTime)+'s';label.classList.toggle('urgent',this.rushTime<=10)}
        if(this.rushTime<=5)this.audio.click()
      }
    }
    this.rushPrev=now
    if(a&&!a.paused&&!document.hidden){
      const delta=Math.min(.11,Math.max(0,(now-a.prev)*.001))
      a.prev=now
      if(delta>0)a.time+=delta*(a.time<0?1:a.rate)
      if(a.time<0){
        const f=1+a.time/.35
        const d=f<.67?.04+Math.sin(f/.67*Math.PI/2)*a.move.shot.power*.235:(.04+a.move.shot.power*.235)*(1-((f-.67)/.33)**2)
        this.stage.guide.setPull(Math.max(0,d));this.stage.dirty=true
      }else{
        if(!a.impact){a.impact=true;this.audio.cue(a.move.shot.power,0)}
        this.stage.move(a.track,a.time,a.review,a.review&&this.trails)
        while(a.eventIndex<a.track.events.length&&a.track.events[a.eventIndex].time<=a.time){
          const e=a.track.events[a.eventIndex++]
          if(e.kind==='drop'&&e.a&&!a.review&&this.settings.effects)this.pocketEffect(e.b)
          if(e.kind!=='line'&&e.kind!=='jump')this.audio.event(e,this.stage.screen(e).x/this.stage.width*2-1)
        }
        const scrub=el<HTMLInputElement>('scrub')
        if(scrub)scrub.value=String(Math.round(a.time/Math.max(.01,a.track.duration)*1000))
        if(a.time>=a.track.duration+.17)this.endPlayback()
      }
    }else if(a)a.prev=now
    this.stage.draw(now)
    requestAnimationFrame(this.tick)
  }

  connect(code='',resume?:ReturnType<typeof lastTicket>){
    if(code&&!validCode(code)){this.toast('请填写正确的六位房间码');return}
    if(this.room&&this.room.phase!=='failed')return
    const room=this.room=new Room(this.roomKind,this.config.rule,this.config.three,code,{
      update:()=>{
        if(this.room!==room)return
        const g=this.game
        if(!room.connected&&g.mode==='online'&&!this.panel&&!this.animation)this.show('online')
        else if(this.panel==='online')this.paintPanel()
        syncHud(this)
      },
      sync:g=>{
        if(this.room!==room)return
        const reconnect=this.game.mode==='online'&&this.game.shots===g.shots
        if(!reconnect)this.restart(g)
        else{
          this.animation=undefined;this.game=g;this.shot=startAim(g);this.panel='';this.paintPanel()
          this.refresh();this.afterMove()
        }
        this.toast(reconnect?'已同步球局':room.seat?'已加入房间 · 等待房主开球':'好友已加入 · 请开球')
      },
      preview:(shot,white)=>{
        const g=this.game
        if(this.animation||this.isMine()||g.ask||g.winner!==undefined||g.mode!=='online')return
        const balls=white?g.balls.map(b=>!b.id?{id:0,x:white.x,z:white.z}:b):g.balls
        this.stage.display({...g,balls},shot,0)
      },
      notice:text=>this.toast(text),move:(tx,move)=>this.transition(tx,move),gesture:i=>this.bubble(i,false)
    })
    if(resume)room.resume(resume)
    void room.open()
  }
  get inviteUrl(){
    const room=this.room
    if(!room)return ''
    const url=room.kind==='lan'?this.local.url:location.origin+location.pathname
    return url+'#join='+room.kind+'.'+room.code
  }
  disconnect(){
    this.room?.leave();this.room=undefined;this.joinCode=''
    if(invitation())history.replaceState({},'',location.pathname+location.search)
  }
  bubble(i:number,mine:boolean){
    const node=el('bubbles')
    if(mine&&performance.now()-this.lastEmote<1400){this.toast('稍等一会再发');return}
    if(mine){this.room?.emote(i);this.lastEmote=performance.now()}
    node.textContent=emotes[i]
    node.style.right=mine?'70%':'19%'
    node.getAnimations().forEach(a=>a.cancel())
    node.animate([{opacity:0,transform:'translateY(8px) scale(.55)'},{opacity:1,transform:'translateY(0) scale(1.15)',offset:.17},
      {opacity:1,offset:.72},{opacity:0,transform:'translateY(-30px)'}],{duration:2000,fill:'both'})
  }
  async copy(text:string,what='邀请信息'){
    try{await navigator.clipboard.writeText(text)}
    catch{
      const node=document.createElement('textarea')
      node.value=text;node.style.cssText='position:fixed;left:-100vw;user-select:text'
      document.body.append(node);node.select()
      const ok=document.execCommand('copy')
      node.remove()
      if(!ok){this.toast(what==='球谱'?'请展开球谱码，长按复制':'请长按房间码或链接复制');return}
    }
    this.toast('已复制'+what)
  }
  private async full(){
    try{
      if(document.fullscreenElement)await document.exitFullscreen()
      else if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen()
      else this.toast('当前浏览器可通过添加到主屏幕全屏体验')
    }catch{this.toast('当前浏览器不支持全屏')}
  }
  act(action:string){
    const [what,arg]=action.split('-'),n=Number(arg),g=this.game,m=this.animation
    this.audio.unlock()
    if(!['shoot','left','right'].includes(what))this.audio.click()
    switch(what){
      case 'new':if(this.room)this.show('leave');else this.show('new');return
      case 'help':case 'settings':case 'toolbox':case 'spin':case 'emotes':case 'online':case 'leave':case 'drills':case 'stats':this.show(what);return
      case 'book':{
        const r=this.last
        if(r){
          this.book.current={rule:r.before.rule,balls:r.before.balls,shot:r.move.shot}
          this.book.origin='上一杆'
        }
        this.show('book')
        return
      }
      case 'readclip':{
        if(this.book.select(el<HTMLInputElement>('editClip').value,'好友分享'))this.paintPanel()
        else this.toast('球谱码无效或版本不兼容')
        return
      }
      case 'demo':this.showExhibit(n);return
      case 'entry':if(this.book.select(this.book.entries[n],'本机收藏'))this.paintPanel();return
      case 'favorite':{
        const message=this.book.toggle()
        this.paintPanel()
        if(message)this.toast(message)
        return
      }
      case 'copyclip':void this.copy(this.book.link(this),'球谱');return
      case 'study':this.study();return
      case 'close':this.dismiss();return
      case 'fullscreen':void this.full();return
      case 'sound':this.settings.sound=!this.settings.sound;this.saveSettings();syncHud(this);return
      case 'view':if(Object.hasOwn(views,arg))this.view(arg as View);return
      case 'hint':this.assist();return
      case 'shoot':this.shoot();return
      case 'left':case 'right':this.aim(this.shot.angle+(what==='left'?-1:1)*.00055);return
      case 'place':this.togglePlace();return
      case 'undo':this.undo();return
      case 'replay':this.replay();return
      case 'pause':if(m){m.paused=!m.paused;syncHud(this)}return
      case 'skip':this.endPlayback();return
      case 'trails':
        if(m?.review){
          this.trails=!this.trails;syncHud(this)
          this.stage.move(m.track,Math.max(0,m.time),true,this.trails)
        }
        return
      case 'speed':if(m){m.rate=({'.25':.5,'0.25':.5,'0.5':1,'1':2,'2':.25} as Record<string,number>)[m.rate]??1;syncHud(this)}return
      case 'call':if(this.canShoot())this.show('call');return
      case 'target':this.call.id=n;this.call.safety=false;this.paintPanel();return
      case 'pocket':this.call.pocket=n;this.call.safety=false;this.paintPanel();return
      case 'free':this.call.free=this.call.free===n?undefined:n;this.paintPanel();return
      case 'safety':this.call.safety=!this.call.safety;this.dismiss();return
      case 'push':this.call.push=!this.call.push;this.dismiss();return
      case 'unpin':this.call={};this.dismiss();return
      case 'choice':this.submit({type:'choice',option:arg as Option});return
      case 'resetspin':this.shot={...standardShot(this.shot.angle,this.shot.power)};this.paintPanel();this.draw();return
      case 'apply':this.draftSpin=undefined;this.dismiss();return
      case 'preset':{
        const [x,y,angle]=[[0,0,0],[0,.82,0],[0,-.9,0],[-.86,0,0],[.86,0,0],[0,.4,49]][n]
        this.setSpin(x,y);this.shot.elevation=angle;this.paintPanel();this.draw();return
      }
      case 'rule':this.config.rule=rules[n];this.paintPanel();return
      case 'mode':{
        if(arg==='drill'){this.show('drills');return}
        if(arg==='cpu'||arg==='local'||arg==='solo')this.config.mode=arg
        this.paintPanel();return
      }
      case 'level':this.config.level=n as 0|1|2;this.paintPanel();return
      case 'three':this.config.three=!this.config.three;this.paintPanel();return
      case 'start':if(this.config.mode==='drill')this.show('drills');else this.start(this.config,arg!=='rack');return
      case 'rush':this.start({mode:'rush'});return
      case 'rack':this.start({mode:'solo',rule:g.rule},false);return
      case 'retry':
        if(g.mode==='online')this.room?.rematch()
        else if(g.mode==='solo'&&this.lesson)this.study(this.lesson,false)
        else this.start(g)
        return
      case 'drill':this.start({mode:'drill',drill:n});return
      case 'next':this.start({mode:'drill',drill:(g.drill+1)%drills.length});return
      case 'toggle':if(['sound','ambient','effects','shake','keys','lefty'].includes(arg)){
        const k=arg as 'sound'|'ambient'|'effects'|'shake'|'keys'|'lefty'
        this.settings[k]=!this.settings[k]
      }break
      case 'quality':this.settings.quality=n;this.stage.resize(n);break
      case 'assist':this.settings.assist=n as 0|1|2;break
      case 'cloth':this.settings.cloth=n;break
      case 'sensitivity':this.settings.aimSpeed=n/10;break
      case 'rate':this.settings.speed=n;break
      case 'lan':case 'web':this.roomKind=what;this.joinCode='';this.paintPanel();return
      case 'create':this.connect();return
      case 'join':{
        const code=el<HTMLInputElement>('code').value.trim().toUpperCase()
        if(!validCode(code)){this.toast('请输入六位房间码');return}
        this.connect(code);return
      }
      case 'copy':void this.copy(arg==='code'?this.room!.code:this.inviteUrl);return
      case 'share':{
        const url=this.inviteUrl
        if(navigator.share)void navigator.share({title:'极夜台球',text:'来和我打一局，房间码 '+this.room?.code,url}).catch(()=>{})
        else void this.copy(url)
        return
      }
      case 'disconnect':{
        this.disconnect()
        if(g.mode==='online')this.start({})
        else this.dismiss()
        return
      }
      case 'again':this.disconnect();this.show('online');return
      case 'emote':this.bubble(n,true);this.dismiss();return
      case 'concede':this.show('concede');return
      case 'surrender':this.submit({type:'concede'});return
      default:return
    }
    this.saveSettings();this.refresh();this.paintPanel()
  }
}
