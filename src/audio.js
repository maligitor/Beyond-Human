// Non-musical UI and room sounds. All generated locally after a user gesture.
export class LabSound {
  constructor(settings){
    this.settings=settings;
    this.zone=-1;this.face({x:0,z:4.2},0);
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
        const coil=this.coil=a.createBiquadFilter();
        coil.type='bandpass';coil.frequency.value=740;coil.Q.value=18;
        this.coilGain=a.createGain();this.coilGain.gain.value=0;
        fan.connect(coil).connect(this.coilGain).connect(this.master);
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
  hum(amount){
    if(!this.ctx||!this.coil||Math.abs((this.level||0)-amount)<.008&&amount!==0||this.level===amount)return;
    this.level=amount;
    const t=this.ctx.currentTime;
    this.coil.frequency.setTargetAtTime(210+amount*1030,t,.045);
    this.coilGain.gain.setTargetAtTime(.31*amount,t,.045);
  }
  face(eye,yaw){
    this.x=eye.x;this.z=eye.z;this.sin=Math.sin(yaw);this.cos=Math.cos(yaw);
  }
  discharge(effect,source){
    const a=this.ctx;
    let output=this.master;
    if(source&&a.createStereoPanner){
      const x=source.x-this.x,z=source.z-this.z;
      const pan=a.createStereoPanner();
      pan.pan.value=.85*(x*this.cos-z*this.sin)/Math.max(.34,Math.hypot(x,z));
      pan.connect(this.master);output=pan;
    }
    // Filtered noise impulses form a dry snap, a sizzle and delayed low thunder.
    const burst=(offset,duration,f1,f2,gain,type='bandpass')=>{
      const noise=a.createBufferSource(),filter=a.createBiquadFilter(),v=a.createGain();
      noise.buffer=this.wind;noise.loop=true;
      const t=a.currentTime+offset;
      filter.type=type;filter.Q.value=.76;
      filter.frequency.setValueAtTime(f1,t);
      filter.frequency.exponentialRampToValueAtTime(f2,t+duration);
      v.gain.setValueAtTime(.00001,t);
      v.gain.exponentialRampToValueAtTime(gain,t+.003);
      v.gain.exponentialRampToValueAtTime(.00001,t+duration);
      noise.connect(filter).connect(v).connect(output);
      noise.start(t,Math.random());noise.stop(t+duration+.005);
    };
    if(effect==='lift'){
      burst(0,2.07,114,312,.79,'lowpass');
      for(let i=0;i<12;i++)burst(i*.146,.267,280+Math.random()*460,119,.29);
      burst(1.691,.63,214,46,.97);return;
    }
    if(effect==='victory'||effect==='begin'){
      burst(0,1.518,434,1004,.52);burst(.14,2.16,677,253,.46);
      burst(.021,.55,143,39,.85,'lowpass');return;
    }
    if(effect==='wind'||effect==='rush'||effect==='slash'||effect==='orb'){
      burst(0,effect==='wind'?.77:.491,221,2670,.49);return;
    }
    if(effect==='armor'||effect==='block'||effect==='lock'){
      burst(0,.143,2133,744,.59);burst(.032,.46,543,171,.65);return;
    }
    if(effect==='hurt'||effect==='fall'||effect==='defeat'){
      burst(0,effect==='defeat'?1.62:.57,231,41,1.41);
      burst(.01,.197,841,117,.59);return;
    }
    if(effect==='grip'||effect==='drop'){burst(0,.108,effect==='grip'?646:403,96,.64);return;}
    if(effect==='ready'||effect==='summon'){
      burst(0,.31,1430,5820,.21);burst(.06,effect==='summon'?.92:.25,360,83,.82);return;
    }
    const large=effect==='strike',poke=effect==='poke',wave=effect==='wave';
    const energy=large?1:poke?.36:.61;
    burst(0,.17,3270,387,energy*.71);
    burst(.008,poke?.22:large?.79:.43,1208,54,energy*1.51);
    for(let i=0;i<(large?13:5);i++)burst(i*.025+Math.random()*.018,.053,4930,683,energy*(.36-Math.random()*.21));
    if(wave)burst(.05,1.46,225,3100,1.13);
    if(large){
      burst(.079,1.8,237,44,1.4,'lowpass');
      burst(.28,2.16,153,56,1.04,'lowpass');
      burst(.64,1.63,119,49,.66,'lowpass');
    }
  }
  play(effect='tap',source){
    if(!this.ctx||this.settings.muted||!this.settings.volume)return;
    if(!['tap','jump','hover'].includes(effect)){this.discharge(effect,source);return;}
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
