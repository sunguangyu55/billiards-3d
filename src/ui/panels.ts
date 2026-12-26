import {bookPage} from './book.ts'
import type {App} from '../app.ts'
import {type Icon,button as btn,escape,pad,icon,glyphs} from './icons.ts'
import {type Rule,title,edition,table,rules,nameOf,snookVal} from '../core/table.ts'
import {type Mode,modeName,autoName,targets,objective,optionText,skillName} from '../core/game.ts'
import {drills} from '../core/practice.ts'
import {cloths} from '../view/desk.ts'
import {spinBall,ballTag,winnerText,el} from './hud.ts'
import {transportName} from '../net/room.ts'

export type Panel=''|'book'|'spin'|'online'|'help'|'new'|'settings'|'toolbox'|'emotes'|'leave'|'drills'|'stats'|'choice'|'win'|'call'|'concede'
export const emotes=['👍','👏','😎','🎯','🤝','😅']
export async function roomQR(a:App){
  const node=el<HTMLImageElement>('qr'),url=a.inviteUrl
  if(!node||!url)return
  try{
    const qr=await import('qrcode')
    const img=await qr.toDataURL(url,{errorCorrectionLevel:'M',margin:2,width:380,color:{dark:'#071a25',light:'#fff9ea'}})
    if(el('qr')===node)node.src=img
  }catch{node.alt='请复制链接邀请'}
}
const go=(action:string,label:string,i?:Icon,cls='gold primary')=>btn(action,(i?icon(i,18):'')+label,cls)
const small=(action:string,label:string,i?:Icon)=>go(action,label,i,'plain-btn')
const row=(title:string,body:string,cls='')=>'<div class="option-row '+cls+'"><b>'+title+'</b>'+body+'</div>'
const group=(content:string)=>'<div class="segmented">'+content+'</div>'
const options=(key:string,list:string[],index:number)=>group(list.map((label,i)=>btn(key+'-'+i,label,index===i?'on':'')).join(''))
const toggle=(action:string,on:boolean,label:string)=>btn(action,'<i></i>','toggle '+(on?'on':''),label,'role="switch" aria-checked="'+on+'"')
const section=(label:string,body:string)=>'<h3>'+label+'</h3>'+body
const actions=(list:string[])=>'<div class="actions">'+list.join('')+'</div>'
const text=(html:string)=>'<p class="note">'+html+'</p>'
const frame=(cls:string,eyebrow:string,title:string,content:string,iconName?:Icon,closable=true)=>
  '<div class="veil"><section tabindex="-1" class="window '+cls+'" role="dialog" aria-modal="true" aria-labelledby="panelTitle">'+
    '<div class="window-top"><div>'+(iconName?'<div class="panel-mark">'+icon(iconName,22)+'</div>':'')+
    '<div><small>'+eyebrow+'</small><h2 id="panelTitle">'+title+'</h2></div></div>'+
    (closable?btn('close',icon('X',19),'round close','关闭'):'')+'</div><div class="window-content">'+content+'</div></section></div>'
const ruleInfo:Record<Rule,string>={
  heyball:'中式袋角 · 不报袋',snooker:'15 红 · 红彩交替',nine:'小号优先 · 可推杆',eight:'指定球 · 指定袋'
}
const modeIcon:Record<Mode,Icon>={cpu:'Bot',local:'UsersRound',online:'Radio',solo:'Target',drill:'Trophy',rush:'Zap'}
function ruleChoice(a:App,compact=false){
  const selected=a.config.rule
  if(compact)return options('rule',rules.map(r=>title[r]),rules.indexOf(selected))
  return '<div class="rules-grid">'+rules.map((r,i)=>{
    const ids=[[11,8,1],[2,21,19],[2,9,3],[3,8,10]][i]
    const art='<div class="rule-art">'+ids.map((id,n)=>ballTag(r,id,n===1?51:34)).join('')+'</div>'
    return btn('rule-'+i,art+'<strong>'+title[r]+'</strong><small>'+ruleInfo[r]+'</small>'+(r===selected?icon('CheckCircle2',17):''),'rule-card '+r+(r===selected?' on':''))
  }).join('')+'</div>'
}
const threeRow=(a:App)=>a.config.rule==='nine'?row('排名赛三球要求',toggle('three',a.config.three,'排名赛三球要求')):''
function start(a:App){
  const {mode,level}=a.config
  const cards=section('球种',ruleChoice(a))
  const modes=section('玩法','<div class="mode-grid">'+(['cpu','local','solo','drill'] as Mode[]).map(m=>
    btn('mode-'+m,icon(modeIcon[m],18)+modeName[m],mode===m?'on':'')).join('')+'</div>')
  const detail=mode==='cpu'?row('电脑水平',options('level',skillName,level)):
    mode==='solo'?text('自由摆球、提示与复打，练习走位和击点。'):text('两名玩家轮流使用这台设备。')
  return frame('wide','NEW MATCH','开新局',cards+modes+detail+threeRow(a)+
    actions([small('online','好友联机','UsersRound'),...(mode==='solo'&&a.config.rule==='heyball'?[small('start-rack','摆满开球')]:[]),go('start',mode==='drill'?'选择挑战':'开始游戏','Play')])+
    '<div class="underlinks">'+btn('help','玩法指南')+'<i></i>'+btn('stats','我的战绩')+'<i></i>'+btn('book','球谱')+'<i></i>'+btn('rush',icon('Zap',14)+'90 秒连击')+'</div>','Gamepad2')
}
function challenge(a:App){
  return frame('wide','SKILL CHALLENGES','挑战赛  ·  '+a.stats.cleared.length+' / '+drills.length,
    btn('rush',icon('Zap',24)+'<div><b>90 秒连击</b><small>连进提升倍率，翻袋另加 50 分</small></div><strong>'+a.stats.rushBest+'</strong>'+icon('ChevronRight',18),'rush-link')+
    text('每关可重复练习。独立过关赢得金杯，使用提示也能通关。')+
    '<div class="drill-list">'+drills.map((d,i)=>btn('drill-'+i,
      '<strong>'+pad(i+1)+'</strong><div><b>'+d.name+'</b><small>'+d.brief+'</small></div>'+
      icon(a.stats.perfect.includes(i)?'Trophy':a.stats.cleared.includes(i)?'CheckCircle2':'ChevronRight',18),a.stats.perfect.includes(i)?'perfect':a.stats.cleared.includes(i)?'done':'')).join('')+'</div>',
    'Trophy')
}
function spin(a:App){
  const shot=a.shot
  return frame('spin-panel','CUE CONTROL','击点与仰角',
    '<div class="spin-layout"><div class="dial"><span>高杆</span><span>低杆</span><span>左</span><span>右</span>'+
    '<div id="spinPad" aria-label="在白球上拖动设置击点">'+spinBall(true)+'</div></div>'+
    '<div class="spin-presets"><strong id="spinName"></strong>'+
    ['中杆','高杆','低杆','左塞','右塞','跳杆'].map((name,i)=>small('preset-'+i,name)).join('')+'</div></div>'+
    '<div class="range-row">'+glyphs.angle+'<b>球杆仰角</b><input id="elevation" aria-label="球杆仰角" type="range" min="0" max="70" step="1" value="'+Math.round(shot.elevation)+'"><b id="angleValue"></b></div>'+
    text('拖动红点选择击点。抬高球杆配合侧旋可打弧线，高仰角大力出杆可跳球。斯诺克越障跳球会被判罚。')+
    actions([small('resetspin','重置','RefreshCcw'),go('apply','确认击点','Check')]),'Crosshair')
}
function online(a:App){
  const room=a.room,kind=a.roomKind,lan=kind==='lan',hasLan=a.local.enabled
  if(room){
    const {phase,seat,code}=room
    const title=phase==='connecting'?'正在连接':phase==='failed'?'连接中断':phase==='paused'?'等待重连':phase==='playing'?'对战房间':'等待好友'
    const explain=phase==='failed'?escape(room.reason):phase==='connecting'?(lan?'正在连接球房':'正在连接公网信令服务'):
      phase==='paused'?escape(room.reason):phase==='playing'?'双方已连接，房主统一结算。':
      lan?'好友需连接同一局域网。用手机相机扫码，或在另一台设备打开邀请链接。':'请把房间码发给使用相同版本的好友。双方都需要保持页面打开。'
    const retry=phase==='failed'
    const buttons=retry?[small('disconnect','退出房间'),go('again','重新连接','RefreshCcw')]:
      [small(phase==='playing'?'leave':'disconnect',seat?'离开房间':'关闭房间','LogOut'),...(phase==='playing'?[go('close','返回对局')]:[])]
    const privatePage=kind==='web'&&(a.local.enabled||location.protocol==='file:'||['localhost','127.0.0.1','[::1]'].includes(location.hostname))
    const share=code&&phase!=='connecting'&&!retry?(seat?
      '<div class="room-id">'+escape(code)+'</div>':privatePage?
      btn('copy-code',escape(code)+icon('Copy',18),'room-id','复制房间码')+text('当前是本地地址。请让异地好友先打开同版本的游戏，再选「公网直连」并输入房间码。'):
      '<div class="ticket"><img id="qr" alt="邀请二维码"><div><span>房间码</span>'+btn('copy-code',escape(code)+icon('Copy',14),'room-id','复制房间码')+
      '<div class="ticket-tools">'+small('copy-link','复制链接','Copy')+small('share','分享','Share2')+'</div></div></div>'+
      '<div class="url">'+escape(a.inviteUrl)+'</div>'):''
    return frame('network-panel',transportName[kind]+' / 1 V 1',title,
      text(explain)+share+(phase==='connecting'?'<div class="spinner"></div>':'')+actions(buttons),lan?'Wifi':'Globe2')
  }
  const status=lan?(hasLan?'连接同一 Wi-Fi，房主建房后可让好友扫码加入。':'这个地址没有局域网服务。请在电脑运行项目的局域网启动器，或改选公网直连。'):
    '双方各自打开游戏，用房间码直连。使用 PeerJS 公共信令服务，部分公司网络或运营商可能限制连接。'
  const unavailable=lan&&!hasLan
  const disabled=unavailable?'disabled':''
  const join='<div class="join-row"><input type="text" id="code" name="room-code" placeholder="六位房间码" maxlength="6" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="六位房间码" value="'+escape(a.joinCode)+'">'+btn('join','加入房间'+icon('ArrowRight',17),'join-btn','加入房间',disabled)+'</div>'
  const create=section('选择球种',ruleChoice(a,true))+threeRow(a)+btn('create',icon('Plus',19)+'创建房间','gold primary','创建房间',disabled)
  return frame('network-panel','PRIVATE ROOM','好友联机',
    group(btn('lan',icon('Wifi',17)+'局域网',lan?'on':'')+btn('web',icon('Globe2',17)+'公网直连',!lan?'on':''))+
    text(status)+(unavailable?go('web','切换到公网直连','Globe2'):a.joinCode?
      section('收到好友的邀请',join)+'<div class="or">或创建房间</div>'+create:
      create+'<div class="or">已有房间码</div>'+join),'UsersRound')
}
function preferences(a:App){
  const s=a.settings
  const choices=cloths.map((c,i)=>btn('cloth-'+i,'<i style="--cloth:'+c.hex+'">'+(i===s.cloth?icon('Check',16):'')+'</i>'+c.name,'swatch'+(i===s.cloth?' on':''))).join('')
  const flags=([['sound','击球音效'],['ambient','环境音乐'],['shake','触感反馈'],['effects','进球特效'],['lefty','左手布局'],['keys','操作提示']] as const)
  return frame('settings-panel','PREFERENCES','游戏设置',
    section('台呢配色','<div class="swatches">'+choices+'</div>')+
    row('画质',options('quality',['流畅','均衡','精细'],s.quality))+
    row('辅助线',options('assist',['关闭','基础','完整'],s.assist))+
    row('瞄准灵敏度',group([5,10,15].map((v,i)=>btn('sensitivity-'+v,['精细','标准','快速'][i],v===s.aimSpeed*10?'on':'')).join('')))+
    row('击球播放',group([1,2].map(v=>btn('rate-'+v,v+'×',v===s.speed?'on':'')).join('')))+
    '<div class="flags">'+flags.map(([key,label])=>row(label,toggle('toggle-'+key,s[key],label))).join('')+'</div>'+
    actions([small('help','玩法','BookOpen'),small('stats','战绩','Trophy'),go('close','完成','Check')]),'Settings2')
}
function tools(a:App){
  const g=a.game
  const list:[string,string,Icon][]=[]
  if(g.mode==='rush')return frame('toolbox','TIME ATTACK','限时连击','<div class="tool-grid">'+small('help','玩法规则','BookOpen')+small('settings','设置','Settings2')+small('retry','重新开始','RotateCcw')+small('new','开新局','Triangle')+'</div>','Zap')
  if(g.mode!=='online')list.push(['hint','球路提示','Lightbulb'])
  else list.push(['emotes','发送表情','MessageCircle'])
  if(g.mode==='solo'||g.hand!=='none')list.push(['place',a.place?'完成摆球':'自由摆球','Move'])
  if(g.mode==='solo')list.push(['rack','重新开球','Triangle'])
  if(g.mode==='drill')list.push(['retry','重新挑战','RotateCcw'])
  if(!['drill','solo','rush'].includes(g.mode))list.push(['call','选球与报袋','Crosshair'])
  if(g.mode!=='online')list.push(['undo','复打上一杆','Undo2'])
  list.push(['replay','精彩回放','History'],['help','玩法与规则','BookOpen'],['settings','游戏设置','Settings2'],['fullscreen','全屏显示','Maximize'])
  if(g.mode==='online')list.push(['leave','离开房间','LogOut'])
  return frame('toolbox','AT THE TABLE','更多操作','<div class="tool-grid">'+list.map(([key,name,i])=>small(key,name,i)).join('')+'</div>','LayoutGrid')
}
function callPanel(a:App){
  const g=a.game,t=table(g.rule),list=targets(g),call=a.nomination(),free=a.call.free
  const eight=g.rule==='eight'&&!g.breaking,selectable=eight||g.rule==='snooker'&&!g.on
  const objects='<div class="picks">'+list.map(b=>btn('target-'+b.id,ballTag(g.rule,b.id,30),selectable&&call.id===b.id?'on':'',nameOf(g.rule,b.id),selectable?'':'disabled')).join('')+'</div>'
  const pocket=eight?section('指定袋口','<div class="pockets">'+t.pockets.map(p=>btn('pocket-'+p.id,icon('CircleDot',15)+p.label,p.id===call.pocket?'on':'')).join('')+'</div>'):''
  const freeRow=g.free?section('自由球 · 再点一次取消','<div class="picks">'+g.balls.filter(b=>b.id&&snookVal(b.id)!==g.on).map(b=>btn('free-'+b.id,ballTag(g.rule,b.id,29),b.id===free?'on':'',nameOf(g.rule,b.id))).join('')+'</div>'):''
  return frame('call-panel',title[g.rule],objective(g),
    text(eight?'默认按瞄准方向判断目标球与袋口，手动指定后将保持选择。袋口名称对应横向全台视角。':g.rule==='snooker'?'红球可任意击打，选彩时可明确指定目标。':'本杆应先击中下列目标球。')+
    objects+freeRow+pocket+actions([...(selectable?[small('unpin','自动选择')]:[]),...(eight?[small('safety',call.safety?'取消防守':'声明防守')]:[]),
      ...(g.push?[small('push',call.push?'取消推杆':'声明推杆')]:[]),go('close','确定','Check')]),'Crosshair')
}
const instructions:Record<Rule,string[]>={
  heyball:['开球有目标球入袋或至少四颗目标球碰库。开球后仍为开放台。','开放台先碰全色或花色并打入同组球，即可定组。清完本组后，合法打进黑八获胜，无须报袋。','非开球阶段，未碰到合法目标，或首碰后没有球进袋、碰库，均属犯规。对方获全台手中球。'],
  snooker:['15 颗红球各 1 分，黄、绿、棕、蓝、粉、黑依次为 2 至 7 分。打进红球后选一颗彩球，彩球入袋后复位。','最后一红后再击打一颗彩球，随后按分值从低到高清彩。黑球结束时如平分，重置黑球决胜。','犯规给对手加 4 至 7 分。洗袋后在 D 区摆球。自由球、贴球、失误和重打由程序按几何近似处理。'],
  nine:['每杆先碰台面上号码最小的球，可通过组合球打进 9 号直接获胜。','合法开球后可选择推杆，轮到对方决定自己接打或交回。推杆打进的 9 号复位。','连续三次犯规判负。新建球局时可开启排名赛三球要求。'],
  eight:['开球后仍为开放台。按报球报袋规则将全色或花色合法打入后定组。','程序按瞄准方向自动报球报袋。组合球请点选应击球与袋口。声明防守后即使进球也换手。','清完本组再打黑八，黑八提前入袋、同杆犯规或进错袋均输局。']
}
function help(a:App){
  const g=a.game
  const info=(g.mode==='rush'?text('90 秒瞄准时间内不限杆数，球滚动或打开菜单时暂停计时。首球 100 分，连续进球的倍率每球增加 1，最高 5 倍。翻袋每颗另加 50 分，清台额外 500 分并自动补球。离台犯规扣 50 分。'):'')+'<div class="tips"><div>'+icon('MousePointer2')+'<b>瞄准</b><p>点球定向，拖动调整，箭头精调。自由视角中拖动环视，轻点球位聚焦，双指或滚轮缩放。再点自由视角复位。</p></div>'+
    '<div>'+icon('CircleDot')+'<b>击点</b><p>点左下角白球，拖动红点设置高低杆与左右塞。拖动力度条，点「击球」出杆。也可把击球键往屏幕中心拉，松手出杆，上划取消。</p></div>'+
    '<div>'+icon('Move')+'<b>摆位</b><p>点击摆球后拖动球，点完成锁定。手中球时点上方提示进入摆球，亦可直接使用当前球位。</p></div></div>'
  const keys='<div class="keys">'+[['空格','击球 / 暂停'],['← →','微调瞄准'],['↑ ↓','调节力度'],['1 – 5','切换视角'],['R / Z','回放 / 复打'],['H / X','提示 / 击点']].map(([key,desc])=>'<div><kbd>'+key+'</kbd>'+desc+'</div>').join('')+'</div>'
  const docs=[g.rule,...rules.filter(r=>r!==g.rule)].map(r=>'<details><summary>'+title[r]+'<small>'+edition[r]+'</small>'+icon('ChevronDown',16)+'</summary>'+instructions[r].map(text).join('')+'</details>').join('')
  return frame('guide-panel','HOW TO PLAY','玩法与规则',info+docs+section('键盘快捷键',keys)+
    text('以上为游戏规则预设。自由练习允许任意目标球，正式比赛仍以现场裁判为准。')+
    actions([...(g.winner===undefined&&a.isMine()&&!['drill','solo'].includes(g.mode)&&!a.animation?[small('concede','认输','Flag')]:[]),go('close','返回球台','Check')]),'BookOpen')
}
function statsPanel(a:App){
  const s=a.stats
  return frame('stats-panel','MY RECORD','我的战绩','<div class="stat-grid">'+
    [[s.games,'对战局数'],[s.wins,'胜局'],[s.shots,'出杆数'],[s.potted,'合法进球'],[s.snooker,'斯诺克单杆'],[s.cleared.length+' / '+drills.length,'挑战完成']].map(([value,label])=>'<div><strong>'+escape(value)+'</strong><span>'+label+'</span></div>').join('')+'</div>'+
    text('数据保存在本机。胜局统计人机和联机对战，自由练习和复打计入出杆数。')+actions([small('drills','挑战赛','Trophy'),small('book','球谱','BookOpen'),go('close','返回球台')]),'Trophy')
}
function win(a:App){
  const g=a.game,online=g.mode==='online',drill=g.mode==='drill'
  const won=g.winner===(a.room?.seat??0)||g.mode==='local'
  const stats=g.mode==='rush'?g.score[0]+' 分 · 最高 '+g.high[0]+' 连进':drill?drills[g.drill].name+' · '+g.shots+' 杆':g.mode==='solo'?g.shots+' 杆  /  '+g.score[0]+' 进球':
    autoName(g,0)+'   '+g.score[0]+'  —  '+g.score[1]+'   '+autoName(g,1)
  const reason=g.mode==='rush'?'个人最佳 '+a.stats.rushBest+' 分':drill&&won?(a.usedHelp?'已完成，试试不用提示独立过关':'无提示过关 · 获得金杯'):g.reason
  return frame('win-panel',title[g.rule]+'  /  '+modeName[g.mode],winnerText(a),
    '<div class="win-art '+(won?'won':'')+'">'+icon(won?'Trophy':'Flag',61,1.15)+'</div><h3>'+stats+'</h3>'+text(escape(reason))+
    (online&&a.room?.seat?text('等待房主开启下一局'):'')+
    actions([small(online?'leave':'new',online?'退出房间':'开新局'),...(a.last?[small('replay','回放','History')]:[]),
      ...(online&&a.room?.seat?[]:[go(drill&&won?'next':'retry',drill?won?'下一关':'再试一次':a.lesson?'重练这杆':'再来一局','ArrowRight')])]))
}
export function panel(a:App){
  switch(a.panel){
    case 'new':return start(a)
    case 'drills':return challenge(a)
    case 'spin':return spin(a)
    case 'online':return online(a)
    case 'settings':return preferences(a)
    case 'toolbox':return tools(a)
    case 'call':return callPanel(a)
    case 'help':return help(a)
    case 'stats':return statsPanel(a)
    case 'book':return frame('book-panel','SHOT BOOK','我的球谱',bookPage(a),'BookOpen')
    case 'win':return win(a)
    case 'emotes':return frame('emotes-panel','REACTIONS','球桌表情','<div class="emoji-list">'+emotes.map((s,i)=>btn('emote-'+i,s)).join('')+'</div>','MessageCircle')
    case 'concede':return frame('','CONCEDE','确认认输？',text('本局将结束，对方获胜。')+actions([small('close','取消'),go('surrender','确认认输')]),'Flag')
    case 'choice':{
      const g=a.game,ask=g.ask
      if(!ask)return ''
      return frame('ask-panel',autoName(g,g.turn)+' · 请选择',escape(ask.title),
        text(g.rule==='snooker'&&g.free?'当前可选择自由球':g.report?.detail?escape(g.report.detail):'由当前球员选择后续操作')+
        '<div class="choice-list">'+ask.options.map((k,i)=>go('choice-'+k,optionText[k],undefined,i?'plain-btn':'gold primary')).join('')+'</div>','Flag',false)
    }
    case 'leave':return frame('','LEAVE ROOM',a.room?.seat?'离开房间？':'结束房间？',text(a.room?.seat?'离开后，当前对战将中断。':'关闭后，本场好友对战将结束。')+actions([small('close','取消'),go('disconnect','退出房间')]),'LogOut')
    default:return ''
  }
}
