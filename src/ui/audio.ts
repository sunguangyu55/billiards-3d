import {clamp} from '../core/table.ts'
import type {Hit} from '../core/physics.ts'

export class AudioDesk{
  enabled=true
  haptic=true
  ambience=false
  private ac?:BaseAudioContext
  offset=0
  private main?:GainNode
  private buf?:AudioBuffer
  private pad?:GainNode
  private last=-1
  private density=0
  unlock(){
    if(!window.AudioContext)return
    if(!this.ac)this.attach(new AudioContext())
    if(this.ac instanceof AudioContext&&this.ac.state==='suspended')void this.ac.resume()
  }
  attach(ac:BaseAudioContext){
      this.ac=ac
      const comp=ac.createDynamicsCompressor()
      comp.threshold.value=-14;comp.ratio.value=4;comp.attack.value=.003;comp.release.value=.1
      comp.connect(ac.destination)
      this.main=ac.createGain();this.main.gain.value=this.enabled?.64:0;this.main.connect(comp)
      this.buf=ac.createBuffer(1,ac.sampleRate,ac.sampleRate)
      const a=this.buf.getChannelData(0)
      for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1
      const pad=this.pad=ac.createGain()
      pad.gain.value=0;pad.connect(this.main)
      for(const f of [73.42,110,146.83,220.5,261.63,329.63]){
        const wave=ac.createOscillator(),lfo=ac.createOscillator(),amount=ac.createGain(),amplitude=ac.createGain()
        wave.frequency.value=f;lfo.frequency.value=.027+Math.random()*.069
        amount.gain.value=.63;amplitude.gain.value=.8
        lfo.connect(amount);amount.connect(amplitude.gain);wave.connect(amplitude);amplitude.connect(pad)
        wave.start();lfo.start()
      }
      this.set(this.enabled,this.haptic,this.ambience)
  }
  set(sound:boolean,haptic:boolean,ambience:boolean){
    this.enabled=sound;this.haptic=haptic;this.ambience=ambience
    if(!this.ac)return
    this.main!.gain.setTargetAtTime(sound?.64:0,this.ac.currentTime,.016)
    this.pad!.gain.setTargetAtTime(ambience?.014:0,this.ac.currentTime,.45)
  }
  private burst(freq:number,volume:number,life:number,pan=0,delay=0,dust=false,end=.96){
    if(!this.enabled||!this.ac||!this.main)return
    const ac=this.ac,time=ac.currentTime+this.offset+delay,gain=ac.createGain(),stereo=ac.createStereoPanner()
    stereo.pan.value=clamp(pan,-1,1)
    gain.connect(stereo);stereo.connect(this.main)
    gain.gain.setValueAtTime(.00001,time)
    gain.gain.exponentialRampToValueAtTime(Math.max(.0001,volume),time+.001)
    gain.gain.exponentialRampToValueAtTime(.00001,time+life)
    if(dust){
      const source=ac.createBufferSource(),filter=ac.createBiquadFilter()
      source.buffer=this.buf!;filter.type='bandpass';filter.Q.value=.78;filter.frequency.value=freq
      source.connect(filter);filter.connect(gain)
      source.start(time,Math.random()*.31);source.stop(time+life+.005)
    }else{
      const osc=ac.createOscillator()
      osc.frequency.setValueAtTime(freq,time);osc.frequency.exponentialRampToValueAtTime(freq*end,time+life*.5)
      osc.connect(gain);osc.start(time);osc.stop(time+life+.005)
    }
  }
  click(){this.burst(850,.052,.064);this.burst(2100,.041,.038,0,0,true)}
  cue(power:number,pan:number){
    const f=.25+.85*power
    this.burst(1380,f*.66,.086,pan,0,true)
    this.burst(218,f*.63,.105,pan,0,false,.61)
    this.burst(600,f*.4,.053,pan,0,false,.79)
    this.burst(2310,f*.12,.041,pan)
    if(this.haptic)navigator.vibrate?.(10+Math.round(power*12))
  }
  event(e:Hit,pan:number){
    if(!this.ac||!this.enabled)return
    const now=this.ac.currentTime+this.offset
    this.density=now-this.last<.009?this.density+1:0
    this.last=now
    const v=clamp(Math.sqrt(e.speed*.25),.09,1)*1/(1+this.density*.3)
    const detune=.936+.1*Math.random()
    if(e.kind==='ball'&&this.density<9){
      this.burst(3150*detune,.47*v,.042,pan,0,true)
      this.burst(1760*detune,.34*v,.043,pan)
      this.burst(2920*detune,.37*v,.028,pan)
      this.burst(660*detune,.18*v,.064,pan)
      this.burst(1820,.06*v,.105,-pan*.5,.042,true)
    }else if(e.kind==='rail'||e.kind==='bounce'){
      this.burst(138,.35*v,.155,pan,0,false,.62)
      this.burst(430,.6*v,.106,pan,.003,true)
      this.burst(836,.14*v,.076,pan)
    }else if(e.kind==='drop'){
      this.burst(450,.32,.164,pan,0,true)
      this.burst(105,.41,.262,pan,.071,false,.55)
      this.burst(1630,.3,.113,pan,.124,true)
      this.burst(272,.26,.183,pan,.146)
      this.burst(1160,.15,.115,pan,.251,true)
      if(this.haptic)navigator.vibrate?.(14)
    }
  }
  chime(win=true){
    const chord=win?[523.25,659.26,784,1046.5]:[392,329.63,261.63]
    chord.forEach((f,i)=>{this.burst(f,.098,.82,0,i*.092,false,1);this.burst(f*2,.026,.54,0,i*.092,false,1)})
  }
}
