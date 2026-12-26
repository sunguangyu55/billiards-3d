import type {App} from '../app.ts'
import {launch} from '../core/physics.ts'
import {title,colorOf,table,type Rule} from '../core/table.ts'
import {objective,autoName,other,modeName,remaining,targets,describeHand} from '../core/game.ts'
import {drills} from '../core/practice.ts'
import {views,type View} from '../view/stage.ts'
import {button as btn,icon,glyphs,escape,pad,type Icon} from './icons.ts'
export const el=<T extends HTMLElement=HTMLElement>(id:string)=>document.getElementById(id) as T
export function ballTag(rule:Rule,id:number,size=22){
  const sn=rule==='snooker',stripe=!sn&&id>8
  return '<i class="billiard '+(stripe?'stripe ':'')+(sn||id===0?'plain':'')+'" style="--diam:'+size+'px;--ink:'+colorOf(rule,id)+'">'+(!sn&&id?'<b>'+id+'</b>':'')+'</i>'
}
const tool=(action:string,i:Icon,label:string)=>btn(action,icon(i,21)+'<span>'+label+'</span>','tool',label)
const viewButtons=(Object.keys(views) as View[]).map(v=>btn('view-'+v,glyphs[v]+'<span>'+views[v]+'</span>','camera',views[v]+'视角')).join('')
export function spinBall(big=false){
  return '<span class="aim-ball '+(big?'big':'')+'"><i></i><u class="red-tip"></u></span>'
}
export function mount(){
  el('hud').innerHTML=`
    <div class="atmosphere"></div>
    <header>
      ${btn('new','<img src="'+import.meta.env.BASE_URL+'emblem.svg" alt=""><span><b>极夜台球</b><small>MIDNIGHT</small></span>','brand','极夜台球 · 开新局')}
      ${btn('new',glyphs.rack+'<span>开新局</span>','new-game thin','开新局')}
      <div class="scoreboard" id="scoreboard"></div>
      <nav>
        ${btn('online',icon('UsersRound',18)+'<span id="invite">好友联机</span>','network thin','好友联机')}
        ${btn('sound',icon('Volume2',22),'round sound','音效开关')}
        ${btn('fullscreen',icon('Maximize',19),'round screen','全屏显示')}
        ${btn('settings',icon('Settings2',21),'round settings','设置')}
      </nav>
    </header>
    <div class="camera-row">${viewButtons}</div>
    <div class="tools" id="tools"></div>
    <div class="situation" id="situation"></div>
    <div class="view-hint" id="viewHint"></div>
    <div id="pullLabel"></div>
    <div id="feed" aria-live="polite"></div>
    <div id="bubbles"></div>
    <div id="playback"></div>
    <div id="footer">
      <div class="set-shot">
        ${btn('spin',spinBall()+'<span class="spin-txt"><b id="english">中杆</b><small>击点</small></span>','spin','调节击点与加塞')}
        ${btn('spin',glyphs.angle+'<span class="angle-txt"><b id="elev">0°</b><small>仰角</small></span>','angle','调节仰角')}
      </div>
      <div class="strength">
        <div class="power-head"><span><i></i>力度<b id="pVal">42</b><em>%</em></span>
          <div class="micro">${btn('left',icon('ChevronLeft',17),'','向左微调')}<span>微调</span>${btn('right',icon('ChevronRight',17),'','向右微调')}</div>
        </div>
        <div class="force">
          <div class="power-line"><div class="scale"></div><div class="lightbar"></div><i class="peg"></i></div>
          <input type="range" id="power" aria-label="击球力度" min="1" max="100" step="1" value="42">
        </div>
      </div>
      <div class="fire">
        ${btn('shoot',glyphs.shoot+'<strong id="fireLabel">击球</strong><kbd>SPACE</kbd>','gold shoot','击球')}
        ${btn('help',icon('BadgeHelp',21),'round help','玩法与快捷键')}
      </div>
    </div>
    <div id="smallTools"></div>
    <div id="result"></div>
    <div id="particles"></div>
  `
}
function setHtml(node:HTMLElement,html:string){
  if(node.dataset.raw===html)return
  node.innerHTML=html;node.dataset.raw=html
}
export function spinName(x:number,y:number){
  const a=x<-.15?'左':x>.15?'右':''
  return a+(y>.15?'高杆':y<-.15?'低杆':a?'塞':'中杆')
}
export function syncShot(a:App){
  const s=a.shot
  const percent=Math.round(s.power*100)
  el('pVal').textContent=String(percent)
  el<HTMLInputElement>('power').value=String(percent)
  el('footer').style.setProperty('--progress',percent+'%')
  el('english').textContent=spinName(s.side,s.top)
  el('elev').textContent=Math.round(s.elevation)+'°'
  document.querySelectorAll<HTMLElement>('.red-tip').forEach(dot=>{
    dot.style.left=50+s.side*40+'%';dot.style.top=50-s.top*40+'%'
  })
  if(el('angleValue'))el('angleValue').textContent=Math.round(s.elevation)+'°'
  if(el('spinName'))el('spinName').textContent=spinName(s.side,s.top)
}
function score(a:App){
  const g=a.game,solo=g.mode==='solo'||g.mode==='drill',drill=g.mode==='drill'
  if(g.mode==='rush')return '<div class="stat rush-stat"><b>'+g.score[0]+'</b></div>'+
    btn('new','<strong>限时连击</strong><span>倍率 ×'+Math.min(5,g.run+1)+'</span>','match-kind','开新局')+
    '<div class="stat reverse rush-stat"><b id="rushClock" class="'+(a.rushTime<=10?'urgent':'')+'">'+Math.ceil(a.rushTime)+'s</b></div>'
  const center=btn('new','<strong>'+(drill?drills[g.drill].name:title[g.rule])+icon('ChevronDown',14)+'</strong>'+
    '<span><i></i>'+(drill?'挑战 '+pad(g.drill+1):modeName[g.mode])+'</span>','match-kind','选择球种与玩法')
  if(solo){
    return stat('进球',g.score[0]) + center +stat(drill?'剩余':'杆数',drill?Math.max(0,drills[g.drill].shots-g.shots):g.shots,true)
  }
  const player=(k:0|1)=>{
    const side=k===0?'home':'away',active=g.turn===k&&g.winner===undefined
    const filtered=(g.rule==='heyball'||g.rule==='eight')&&g.solid!==null
    const n=filtered?7-remaining(g,k).length:g.score[k]
    let label=autoName(g,k)
    if(g.mode==='online'&&k===a.room?.seat)label='我'
    const set=filtered?ballTag(g.rule,remaining(g,k).length===0?8:g.solid===k?1:9,17):''
    return '<div class="player '+side+(active?' active':'')+'"><div><b>'+label+'</b><small>'+(set?set+(g.solid===k?'全色':'花色'):active?'击球中':'等待')+'</small></div><strong>'+n+'</strong></div>'
  }
  return player(0)+center+player(1)
}
function stat(name:string,n:number,reverse=false){
  return '<div class="stat '+(reverse?'reverse':'')+'"><span>'+name+'</span><b>'+pad(n)+'</b></div>'
}
export function syncHud(a:App){
  const {game:g,settings:s,stage,room}=a,playing=!!a.animation,review=a.animation?.review
  const drill=g.mode==='drill',rush=g.mode==='rush',solo=g.mode==='solo'||rush,net=g.mode==='online',locked=!a.canShoot()
  const hud=el('hud')
  hud.classList.toggle('lefty',s.lefty)
  hud.classList.toggle('no-tips',!s.keys)
  hud.classList.toggle('playing',playing)
  hud.classList.toggle('review',!!review)
  hud.classList.toggle('competitive',!solo&&!drill)
  hud.classList.toggle('drill',drill)
  hud.classList.toggle('aim-lock',locked)
  hud.dataset.view=stage.view
  setHtml(el('scoreboard'),score(a))
  const invite=el('invite')
  invite.textContent=net&&room?(room.connected?'已联机':'房间'):'好友联机'
  invite.parentElement!.classList.toggle('live',!!room?.connected)
  setHtml(hud.querySelector<HTMLElement>('.sound')!,icon(s.sound?'Volume2':'VolumeX',21))
  setHtml(hud.querySelector<HTMLElement>('.screen')!,icon(document.fullscreenElement?'Minimize':'Maximize',19))
  hud.querySelectorAll<HTMLButtonElement>('.camera').forEach(b=>{
    const active=b.dataset.do==='view-'+stage.view
    b.classList.toggle('current',active);b.setAttribute('aria-pressed',String(active))
  })
  const tools=rush?[tool('help','BookOpen','规则'),tool('settings','Settings2','设置')]:[!net?tool('hint','Lightbulb','提示'):tool('emotes','MessageCircle','表情'),
    solo?tool('place','Move',a.place?'完成':'摆球'):drill?tool('retry','RefreshCcw','重试'):tool('call','Crosshair','选球'),
    !net&&!drill?tool('undo','Undo2','复打'):tool('help','BookOpen','规则'),
    tool('replay','History','回放')]
  setHtml(el('tools'),tools.join(''))
  el('tools').querySelectorAll<HTMLButtonElement>('button').forEach(b=>{
    const act=b.dataset.do
    b.classList.toggle('active',act==='place'&&a.place)
    b.classList.toggle('idle',act==='replay'&&!a.last||act==='undo'&&!a.history.length)
  })
  const state=objective(g),possible=targets(g),announcements:string[]=[]
  if(net&&room&&!room.connected)announcements.push(btn('online',icon('Radio',16)+escape(room.reason||'等待好友加入'),'chip'))
  else if(a.place)announcements.push(btn('place',icon('Move',15)+'拖动球摆位 · 完成','chip highlight'))
  else if(rush&&!playing&&g.winner===undefined)announcements.push(g.hand!=='none'?btn('place',icon('Hand',15)+describeHand(g),'chip highlight'):'<span class="chip">'+icon('Zap',15)+(g.run?g.run+' 连进 · ':'')+'最佳 '+a.stats.rushBest+' 分</span>')
  else if(drill)announcements.push('<span class="chip">'+icon('Target',16)+escape(state)+'</span>')
  else if(!solo&&!playing&&g.winner===undefined&&!g.ask){
    const target=possible.length===1?ballTag(g.rule,possible[0].id,17):''
    let desc=state
    if(g.rule==='snooker')desc+=(g.run?' · 单杆 '+g.run:'')
    if(g.rule==='nine'&&g.fouls[g.turn]===2)desc+=' · 已两犯'
    if(g.misses===2)desc+=' · 再次失误判负'
    announcements.push(btn('call',target+escape(desc),'chip'))
    if(g.hand!=='none'&&a.isMine())announcements.push(btn('place',icon('Hand',15)+describeHand(g),'chip highlight'))
    if(g.push&&a.isMine())announcements.push(btn('push',a.call.push?'取消推杆':'推杆','chip'))
    if(g.rule==='eight'&&!g.breaking&&a.isMine()){
      const call=a.nomination()
      announcements.push(btn('call',a.call.safety?'已报防守':(call.id??'—')+' 号 · '+(table(g.rule).pockets[call.pocket??0]?.label||'报袋'),'chip highlight'))
    }
    if(g.rule==='snooker'&&(!g.on||g.free)&&a.isMine()){
      const id=a.call.free||a.nomination().id
      announcements.push(btn('call',id?ballTag(g.rule,id,17)+'选球':'指定自由球','chip highlight'))
    }
  }else if(solo&&g.shots>0&&g.run>1&&!playing)announcements.push('<span class="chip">'+icon('Zap',15)+g.run+' 连进</span>')
  setHtml(el('situation'),announcements.join(''))
  const viewText=stage.view==='free'?'拖动环视 · 轻点聚焦 · 双指缩放':stage.view==='cue'?'左右拖动微调方向':''
  setHtml(el('viewHint'),s.keys&&!playing&&!announcements.length?viewText:'')
  const text=playing?'击球中':a.place?'完成摆球':g.winner!==undefined?'结算':net&&!room?.connected?'等待联机':room?.busy?'同步中':
    !a.isMine()?g.mode==='cpu'?'思考中':'对方回合':a.call.push?'推杆':a.call.safety?'防守':'击球'
  el('fireLabel').textContent=text
  const shoot=hud.querySelector<HTMLButtonElement>('.shoot')!
  shoot.disabled=locked&&g.winner===undefined&&!a.place
  shoot.classList.toggle('waiting',text.length>2)
  el<HTMLInputElement>('power').disabled=locked
  syncShot(a)
  if(review){
    const v=launch(a.animation!.move.shot,table(g.rule).r),speed=Math.hypot(v.vx,v.vy,v.vz)
    setHtml(el('situation'),'<span class="chip">'+icon('Gauge',15)+'出速 '+speed.toFixed(2)+' m/s　 · 　力度 '+Math.round(a.animation!.move.shot.power*100)+'%</span>')
  }
  if(!playing)setHtml(el('playback'),'')
  else {
    const strip=btn('pause',icon(a.animation!.paused?'Play':'Pause',18),'round','播放或暂停')+
      '<span>'+(review?'精彩回放':'球路')+'</span><input type="range" id="scrub" aria-label="回放进度" min="0" max="1000" value="0" '+(!review?'disabled':'')+'>'+
      (review?btn('book',icon('BookOpen',17)+'<span>球谱</span>','trails','收藏与分享球谱')+btn('trails',icon('Radar',17)+'<span>轨迹</span>','trails'+(a.trails?' on':''),'球路轨迹'):'')+
      btn('speed',a.animation!.rate+'×','rate','播放速度')+btn('skip',icon(review?'X':'FastForward',17)+(review?'退出':'跳过'),'skip')
    setHtml(el('playback'),strip)
    el<HTMLInputElement>('scrub').value=String(Math.max(0,Math.round(a.animation!.time/a.animation!.track.duration*1000)))
  }
  setHtml(el('smallTools'),btn('toolbox',icon('Ellipsis',20),'round','更多操作'))
}
export const winnerText=(a:App)=>{
  const g=a.game
  if(g.mode==='rush')return a.rushRecord?'刷新纪录':'时间到'
  if(g.mode==='drill')return g.winner===0?'挑战成功':'再试一次'
  if(g.mode==='solo')return '清台成功'
  if(g.mode==='local')return autoName(g,g.winner)+' 获胜'
  return g.winner===(a.room?.seat??0)?'漂亮的胜利':'惜败一局'
}
export const versus=(a:App)=>a.game.mode==='local'||a.game.mode==='online'?autoName(a.game,other(a.game.turn)):'对手'
