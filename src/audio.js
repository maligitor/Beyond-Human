// Non-musical UI and room sounds. All generated locally after a user gesture.
export class LabSound {
  constructor(settings){
    this.settings=settings;
    this.zone=-1;
    document.addEventListener('visibilitychange',()=>{
      if(!this.ctx)return;
      if(document.hidden)this.ctx.suspend().catch(()=>{});
      else if(!settings.muted)this.ctx.resume().catch(()=>{});
    });
  }
  unlock(){
    if(!window.AudioContext||this.settings.muted||!this.settings.volume)return;
    try{
      if(!this.ctx){
        const a=this.ctx=new AudioContext();
        this.master=a.createGain();this.master.gain.value=0;this.master.connect(a.destination);
        this.wind=a.createBuffer(1,a.sampleRate*3,a.sampleRate);
        const data=this.wind.getChannelData(0);
        for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
        const fan=a.createBufferSource();fan.buffer=this.wind;fan.loop=true;
        this.filter=a.createBiquadFilter();this.filter.type='lowpass';this.filter.Q.value=.55;
        this.roomGain=a.createGain();this.roomGain.gain.value=0;
        fan.connect(this.filter).connect(this.roomGain).connect(this.master);
        fan.start();
        this.volume();this.room(this.zone);
      }
      if(this.ctx.state==='suspended')this.ctx.resume().catch(()=>{});
    }catch{ /* Audio is optional. */ }
  }
  volume(){
    if(!this.ctx)return;
    const value=this.settings.muted?0:Math.pow(this.settings.volume/100,1.7);
    this.master.gain.setTargetAtTime(value,this.ctx.currentTime,.023);
  }
  room(zone){
    this.zone=zone;
    if(!this.ctx)return;
    const t=this.ctx.currentTime;
    this.filter.frequency.setTargetAtTime([321,197,264,124,472][zone]||158,t,.27);
    this.roomGain.gain.setTargetAtTime([.097,.158,.098,.209,.061][zone]||.052,t,.3);
  }
  play(effect='tap'){
    if(!this.ctx||this.settings.muted||!this.settings.volume)return;
    const a=this.ctx,now=a.currentTime;
    const teleport=effect==='jump',hover=effect==='hover';
    const end=now+(teleport?.34:hover?.042:.097);
    const noise=a.createBufferSource(),filter=a.createBiquadFilter(),env=a.createGain();
    noise.buffer=this.wind;
    noise.loop=true;
    filter.type='bandpass';
    filter.frequency.setValueAtTime(teleport?180:hover?1400:1650,now);
    filter.frequency.exponentialRampToValueAtTime(teleport?1600:hover?950:260,end);
    filter.Q.value=teleport?.7:2.7;
    env.gain.setValueAtTime(.0001,now);
    env.gain.exponentialRampToValueAtTime(teleport?.64:hover?.15:.85,now+(teleport?.087:.003));
    env.gain.exponentialRampToValueAtTime(.0001,end);
    noise.connect(filter).connect(env).connect(this.master);
    noise.start(now,Math.random()*2);
    noise.stop(end+.01);
  }
}
