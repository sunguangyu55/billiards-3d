import {encodeClip,decodeClip,type Clip} from '../core/clip.ts'
import {title,table,colorOf} from '../core/table.ts'
import {exhibits} from '../core/exhibits.ts'
import {read,save} from './settings.ts'
import {button as btn,escape,icon,pad} from './icons.ts'
import {spinName} from './hud.ts'
import type {App} from '../app.ts'

const limit=12
export class Book{
  current?:Clip
  origin=''
  entries:string[]=[]
  constructor(){
    const raw=read<{codes:unknown}>('book',{codes:[]}).codes
    if(Array.isArray(raw))this.entries=raw.slice(0,limit).filter(v=>decodeClip(v))
  }
  get featured(){return exhibits.findIndex(e=>this.code===encodeClip(e))}
  get code(){return this.current?encodeClip(this.current):''}
  select(value:unknown,origin:string){
    const clip=decodeClip(value)
    if(!clip)return false
    this.current=clip;this.origin=origin
    return true
  }
  toggle(){
    const code=this.code
    if(!code)return
    if(this.entries.includes(code))this.entries=this.entries.filter(s=>s!==code)
    else if(this.entries.length>=limit)return '收藏已满，请先移出一杆'
    else this.entries.unshift(code)
    if(!save('book',{codes:this.entries}))return '存储不可用，本次改动仅在当前页面保留'
    return this.entries.includes(code)?'已收藏到本机':'已取消收藏'
  }
  link(a:App){
    if(!this.current)return ''
    const url=a.local.url
    const bare=location.protocol==='file:'||!a.local.enabled&&['127.0.0.1','localhost','[::1]'].includes(location.hostname)
    return bare?this.code:url+'#shot='+this.code
  }
}
function mini(c:Clip){
  const {rule,balls,shot}=c,t=table(rule)
  const x=(v:number)=>+(110+98*v/t.x).toFixed(2),z=(v:number)=>+(60+49*v/t.z).toFixed(2)
  const white=balls.find(b=>!b.id)!,r=+(98*t.r/t.x).toFixed(2)
  const pts=t.pockets.map(p=>'<circle cx="'+x(p.x)+'" cy="'+z(p.z)+'" r="4.5" fill="#050d12"/>').join('')
  const dots=balls.map(b=>{
    const cx=x(b.x),cy=z(b.z),stripe=rule!=='snooker'&&b.id>8
    return '<circle cx="'+cx+'" cy="'+cy+'" r="'+r+'" fill="'+colorOf(rule,b.id)+'" stroke="'+(stripe?'#fffbe6':'#08221c')+'" stroke-width="'+(stripe?1:.36)+'"/>'
  }).join('')
  const line='<line x1="'+x(white.x)+'" y1="'+z(white.z)+'" x2="'+x(white.x+.37*Math.cos(shot.angle))+'" y2="'+z(white.z+.37*Math.sin(shot.angle))+'" stroke="#ffedb0" stroke-dasharray="2 1"/>'
  return '<svg viewBox="0 0 220 120" aria-hidden="true"><rect x="5" y="4" width="210" height="112" rx="9" fill="#392e26" stroke="#b39564" stroke-width=".8"/><rect x="12" y="11" width="196" height="98" fill="'+(rule==='snooker'?'#15774c':rule==='heyball'?'#0d746c':'#16658f')+'"/>'+pts+line+dots+'</svg>'
}
export function bookPage(a:App){
  const b=a.book,c=b.current,link=b.link(a),starred=b.entries.includes(b.code),bare=link===b.code
  const feature=exhibits[b.featured]
  const importing='<div class="join-row"><input id="editClip" maxlength="2400" autocomplete="off" spellcheck="false" aria-label="球谱码或链接" placeholder="粘贴好友的球谱码或链接">'+btn('readclip','导入','join-btn')+'</div>'
  const head=c?'<div class="diagram">'+mini(c)+'<div><small>'+escape(feature?.name??b.origin)+'</small><strong>'+title[c.rule]+'</strong><span>'+spinName(c.shot.side,c.shot.top)+' · '+Math.round(c.shot.power*100)+'%</span><span>仰角 '+Math.round(c.shot.elevation)+'°</span></div></div>'+
    '<div class="actions">'+btn('favorite',icon(starred?'CheckCircle2':'Crown',16)+(starred?'已收藏':'收藏'),'plain-btn'+(starred?' marked':''))+
    btn('copyclip',icon('Copy',16)+(bare?'复制球谱码':'复制链接'),'plain-btn')+
    (a.room?'':btn('study',icon('Play',16)+'复练','gold primary'))+'</div>'+
    '<p class="note">'+(feature?.tip??'')+(a.room?'联机期间可以收藏，退出房间后可复练。':'复练会开启新的练习局，回放后回到出杆前。')+(bare?'好友在「开新局 → 球谱」导入球谱码。':a.local.enabled?'同一局域网可打开链接。异地好友可以粘贴链接导入。':'好友可打开链接复现球路。')+'</p>'+
    '<details class="clip-code"><summary>查看球谱码</summary><div>'+escape(b.code)+'</div></details>':
    '<p class="note">回放时点「球谱」，即可收藏这一杆，或发给好友复练。球谱会保留球位、瞄准方向、力度、击点和仰角。</p>'
  const entries=b.entries.map((code,i)=>{
    const clip=decodeClip(code)!
    return btn('entry-'+i,mini(clip)+'<div><strong>'+pad(i+1)+' · '+title[clip.rule]+'</strong><small>'+spinName(clip.shot.side,clip.shot.top)+'　'+Math.round(clip.shot.power*100)+'%</small></div>',code===b.code?'selected':'')
  }).join('')
  const samples=exhibits.map((e,i)=>btn('demo-'+i,mini(e)+'<div><strong>'+e.name+'</strong><small>'+spinName(e.shot.side,e.shot.top)+'　'+Math.round(e.shot.power*100)+'%</small></div>',i===b.featured?'selected':'')).join('')
  return head+importing+'<h3>花式球谱</h3><div class="shelf">'+samples+'</div><h3>本机收藏　'+b.entries.length+' / '+limit+'</h3>'+
    (entries?'<div class="shelf">'+entries+'</div>':'<p class="note">还没有收藏。试着打进一球，再来看回放吧。</p>')
}
