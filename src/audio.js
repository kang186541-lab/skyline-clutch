// Original, real-time Web Audio effects. All nodes have bounded lifetimes.
export class Synth {
  constructor(){ this.muted=false;this.context=null; }
  unlock() {
    if(this.muted)return;
    try {
      const Audio=window.AudioContext||window.webkitAudioContext;
      if(!Audio)return;
      if(!this.context) {
        const c=this.context=new Audio();
        this.bus=c.createGain();this.bus.gain.value=.34;this.bus.connect(c.destination);
        this.noise=c.createBuffer(1,c.sampleRate,c.sampleRate);
        const a=this.noise.getChannelData(0);
        for(let i=0;i<a.length;i++)a[i]=Math.random()*2-1;
      }
      if(this.context.state==='suspended')this.context.resume().catch(()=>{});
    }catch{this.context=null;}
  }
  mute(value) {
    this.muted=value;
    if(this.bus)this.bus.gain.value=value?0:.34;
    if(!value)this.unlock();
  }
  play(name) {
    const c=this.context;
    if(!c||this.muted||c.state!=='running')return;
    const now=c.currentTime;
    const envelope=(node,t,len,gain)=>{
      const out=c.createGain();out.gain.setValueAtTime(.0001,t);
      out.gain.exponentialRampToValueAtTime(gain,t+.006);
      out.gain.exponentialRampToValueAtTime(.0001,t+len);
      node.connect(out);out.connect(this.bus);
    };
    const tone=(a,b,len,vol=.25,delay=0,wave='sine')=>{
      const t=now+delay,o=c.createOscillator();o.type=wave;
      o.frequency.setValueAtTime(a,t);o.frequency.exponentialRampToValueAtTime(b,t+len);
      envelope(o,t,len,vol);o.start(t);o.stop(t+len+.015);
    };
    const air=(a,b,len,vol)=>{
      const src=c.createBufferSource(),filter=c.createBiquadFilter();
      src.buffer=this.noise;filter.type='bandpass';filter.Q.value=.85;
      filter.frequency.setValueAtTime(a,now);filter.frequency.exponentialRampToValueAtTime(b,now+len);
      src.connect(filter);envelope(filter,now,len,vol);src.start(now);src.stop(now+len+.02);
    };
    switch(name){
      case 'tick':tone(800,640,.11,.18);break;
      case 'go':tone(600,1320,.21,.24);break;
      case 'head':tone(1560,2010,.17,.30);tone(2700,2250,.13,.1,.016);air(1900,330,.08,.3);break;
      case 'body':tone(255,85,.16,.35);air(1050,300,.1,.34);break;
      case 'miss':air(1200,600,.09,.28);break;
      case 'warning':air(400,6700,.68,.46);tone(495,1290,.39,.13);break;
      case 'blinded':air(6100,320,.68,.52);tone(1020,800,.48,.10);break;
      case 'clear':case 'dodge':case 'ready':tone(720,1500,.18,.23);break;
      case 'defuse':tone(366,712,.23,.24);tone(366,712,.23,.24,.235);break;
      case 'steal':case 'defused':air(8500,86,.67,.86);tone(205,38,.58,.64,0,'triangle');tone(1790,740,.24,.14,.04);break;
      case 'early':case 'late':case 'timeout':case 'failed':case 'turnEarly':tone(220,64,.32,.25,0,'triangle');break;
      case 'finish':
        [392,587.33,783.99,987.77,1174.66].forEach((a,i)=>tone(a,a*1.004,.52,.18,i*.082,'triangle'));
        break;
    }
  }
}