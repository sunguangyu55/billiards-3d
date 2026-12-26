import {
  type IconNode, Play,Pause,FastForward, RotateCcw, Undo2, Redo2, Settings2, Volume2, VolumeX, Maximize,Minimize, UsersRound, X, ArrowRight,ArrowLeft, BadgeHelp, Check, CheckCircle2,Copy,Share2,BookOpen, ChevronDown, ChevronLeft,ChevronRight, ChevronUp, Minus, Plus, Radar, Compass, LayoutGrid, Lightbulb, Crosshair, Move, SlidersHorizontal, Hand, Rotate3d, Video, Eye, TvMinimalPlay, Focus, Flag, History, Trophy, Sparkles, Shapes, Globe2, Wifi, RefreshCcw, Target, CircleDot, FlipHorizontal2, Ellipsis, Menu, Radio, Bot, UserRound, Triangle, MousePointer2, Keyboard, Shield, Zap, Gauge, MessageCircle, Dices, Crown, Clock3, Palette, MoveHorizontal, LogOut, Headphones, Scan, Sun, Layers, Gamepad2
} from 'lucide'
const icons={Play,Pause,FastForward,RotateCcw,Undo2,Redo2,Settings2,Volume2,VolumeX,Maximize,Minimize,UsersRound,X,ArrowRight,ArrowLeft,BadgeHelp,Check,CheckCircle2,Copy,Share2,BookOpen,ChevronDown,ChevronLeft,ChevronRight,ChevronUp,Minus,Plus,Radar,Compass,LayoutGrid,Lightbulb,Crosshair,Move,SlidersHorizontal,Hand,Rotate3d,Video,Eye,TvMinimalPlay,Focus,Flag,History,Trophy,Sparkles,Shapes,Globe2,Wifi,RefreshCcw,Target,CircleDot,FlipHorizontal2,Ellipsis,Menu,Radio,Bot,UserRound,Triangle,MousePointer2,Keyboard,Shield,Zap,Gauge,MessageCircle,Dices,Crown,Clock3,Palette,MoveHorizontal,LogOut,Headphones,Scan,Sun,Layers,Gamepad2}
export type Icon=keyof typeof icons
export const svg=(paths:string,size=20,weight=1.8)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="'+weight+'" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+paths+'</svg>'
export function icon(value:Icon,size=20,weight=1.75){
  const data:IconNode=icons[value]
  return svg(data.map(([tag,attrs])=>'<'+tag+' '+Object.entries(attrs).map(([key,v])=>key+'="'+v+'"').join(' ')+' />').join(''),size,weight)
}
export const glyphs={
  arena:svg('<path d="M5 5h14l3 12H2z M2 17v2h20v-2 M5 7h.6 M18.4 7h.6M5 15h.6m12.8 0h.6"/><circle cx="12" cy="11" r="1.6"/>',24,1.55),
  top:svg('<rect x="2" y="5" width="20" height="14" rx="2"/><path d="M5 8h.2M11.9 8h.2M18.8 8h.2M5 16h.2M11.9 16h.2M18.8 16h.2" stroke-width="2.4"/>',24,1.6),
  cue:svg('<path d="M12 2v4M2 12h4m12 0h4M12 18v4M5.5 8a7.5 7.5 0 1 1 0 8 7.5 7.5 0 0 1 0-8Z"/><circle cx="12" cy="12" r="2.2"/>',23,1.7),
  free:icon('Rotate3d',23),tv:icon('Video',23),
  shoot:svg('<circle cx="17.5" cy="6.5" r="4.6"/><path d="m2 19 9-8 2 2-8 9z M4 17l3 3 M3 8l4 1m1-6 1 3m8 10 3 2"/>',29,1.9),
  angle:svg('<path d="M4 18h17M4 18 20 6M12 18q0-3-2.3-4.4"/><circle cx="4" cy="18" r="1.3"/>',22),
  rack:svg('<path d="M2.4 17.4 10.2 4.5a2 2 0 0 1 3.6 0l7.8 12.9a2 2 0 0 1-1.8 3H4.2a2 2 0 0 1-1.8-3Z"/><circle cx="9" cy="15" r="2"/><circle cx="15" cy="15" r="2"/><circle cx="12" cy="10" r="2"/>',22)
}
export const escape=(input:unknown)=>String(input??'').replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]!))
export const pad=(n:number)=>String(n).padStart(2,'0')
export const button=(action:string,content:string,cls='',title='',extra='')=>'<button type="button" class="'+cls+'" data-do="'+action+'" '+(title?'aria-label="'+title+'" title="'+title+'"':'')+' '+extra+'>'+content+'</button>'
