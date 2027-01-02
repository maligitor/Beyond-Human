import * as T from '../vendor/three.js';
import {vec} from './pose.js';
import {arcLight,handLights} from './surfaces.js';
import {ArcBatch} from './arcs.js';
import {ScorchMarks} from './scorch.js';
import {AIM_SECONDS,RUB_SECONDS} from './abilities.js';

const a=vec(),b=vec(),c=vec(),d=vec(),impactCenter=vec(),up=vec().set(0,1,0),side=vec().set(1,0,0),tau=Math.PI*2;
const colors=['#f6ffff','#aaf5ff','#308aff97','#0c47ff00'];

function glowTexture(){
  const cv=document.createElement('canvas');cv.width=cv.height=128;
  const ctx=cv.getContext('2d'),g=ctx.createRadialGradient(64,64,0,64,64,64);
  [0,.078,.27,1].forEach((n,i)=>g.addColorStop(n,colors[i]));
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128);
  const map=new T.CanvasTexture(cv);map.colorSpace=T.SRGBColorSpace;
  return map;
}

class Readout {
  constructor(scene){
    const cv=document.createElement('canvas');cv.width=640;cv.height=112;
    this.ctx=cv.getContext('2d');
    this.tex=new T.CanvasTexture(cv);this.tex.colorSpace=T.SRGBColorSpace;
    this.tex.minFilter=T.LinearFilter;this.tex.generateMipmaps=false;
    this.label=new T.Sprite(new T.SpriteMaterial({map:this.tex,transparent:true,depthWrite:false,depthTest:false}));
    this.label.renderOrder=58;this.label.visible=false;scene.add(this.label);
  }
  show(text,progress,pos,eye){
    const key=text+Math.round(progress*64);
    if(this.key!==key){
      this.key=key;
      const c=this.ctx;
      c.clearRect(0,0,640,112);
      c.fillStyle='rgba(4,17,32,.935)';
      c.beginPath();c.moveTo(8,7);c.lineTo(633,7);c.lineTo(633,74);c.lineTo(603,104);c.lineTo(8,104);
      c.closePath();c.fill();
      c.fillStyle='#246284';c.fillRect(21,92,577,5);
      c.fillStyle='#65e9ff';c.fillRect(21,92,577*Math.min(1,progress),5);
      c.font='700 44px Rajdhani, sans-serif';c.textAlign='center';c.fillStyle='#edfbff';
      c.fillText(text,320,66,580);this.tex.needsUpdate=true;
    }
    const distance=Math.max(.63,eye.distanceTo(pos));
    this.label.position.subVectors(pos,eye).normalize().multiplyScalar(distance).add(eye);
    this.label.scale.set(distance*.46,distance*.0805,1);
    this.label.visible=true;
  }
}

export class ElectricFX {
  constructor(scene,sim,sound,settings){
    this.scene=scene;this.sim=sim;this.sound=sound;this.settings=settings;
    this.marks=new ScorchMarks(scene);this.arcs=new ArcBatch(scene);this.info=new Readout(scene);
    this.events=[];this.charged=new Map();this.time=0;
    this.glows=[];this.map=glowTexture();
  }
  glow(pos,size,opacity){
    let sprite=this.glows[this.used];
    if(!sprite){
      sprite=new T.Sprite(new T.SpriteMaterial({
        map:this.map,transparent:true,blending:T.AdditiveBlending,depthWrite:false
      }));
      sprite.renderOrder=18;this.glows.push(sprite);this.scene.add(sprite);
    }
    this.used++;
    sprite.visible=true;sprite.position.copy(pos);sprite.scale.setScalar(size);
    sprite.material.opacity=opacity;
  }
  clear(resetMarks){
    this.glows.forEach(s=>s.visible=false);
    this.events.length=0;this.charged.clear();
    this.arcs.mesh.visible=this.info.label.visible=false;
    if(resetMarks)this.marks.clear();
    arcLight.w=handLights[0].w=handLights[1].w=0;
    this.sound.hum(0);
  }
  electrify(prop,duration){this.charged.set(prop,duration);}
  impact(kind,start,hit){
    const big=kind==='strike',small=kind==='poke',wave=kind==='wave';
    if(!hit.sky){
      if(!hit.prop?.enemy)this.marks.add(hit,big?2.75:small?.054:wave?.92:.285);
      if(big&&(hit.prop||hit.point.y>.22)){
        const floor=this.sim.ray(hit.point.clone().addScaledVector(hit.normal,.021),vec().set(0,-1,0),7,hit.prop?.enemy?undefined:hit.prop?.body);
        if(floor&&!floor.prop?.enemy&&floor.normal.y>.7&&floor.point.distanceTo(hit.point)>.21)this.marks.add(floor,2.64);
      }
    }
    if(hit.prop)this.electrify(hit.prop,big?1.25:small?.64:.89);
    const v=[],count=big?67:wave?32:small?9:22;
    for(let i=0;i<count;i++){
      const vel=vec().randomDirection().addScaledVector(hit.normal,.81);
      vel.multiplyScalar((big?5.6:small?.96:2.75)*(.31+Math.random()));
      vel.y+=big?1.92:.6;v.push(vel);
    }
    this.events.push({kind,start:start.clone(),end:hit.point.clone(),normal:hit.normal.clone(),
      age:0,duration:big?.91:small?.33:.48,v,sky:hit.sky});
    if(this.events.length>7)this.events.shift();
  }
  ring(center,normal,radius,width,amount,glow=1){
    const n=a.crossVectors(normal,Math.abs(normal.y)>.91?side:up).normalize();
    const t=b.crossVectors(n,normal);
    for(let i=0;i<=56*amount;i++){
      const angle=tau*i/56;
      c.copy(center).addScaledVector(n,Math.cos(angle)*radius).addScaledVector(t,Math.sin(angle)*radius);
      if(i)this.arcs.line(d,c,width,glow);
      d.copy(c);
    }
  }
  showEvent(e,dt){
    const beam=this.arcs,large=e.kind==='strike',poke=e.kind==='poke',wave=e.kind==='wave';
    const f=e.age/e.duration,fade=Math.max(0,1-f);
    const power=(large?2.45:poke?.026:wave?.54:.22)*fade**3;
    const quiet=!this.settings.motion;
    if(!e.sky){
      const center=impactCenter.copy(e.end).addScaledVector(e.normal,large?.19:.046);
      const brightness=power*(quiet?.45:1);
      if(brightness>arcLight.w)arcLight.set(center.x,center.y,center.z,brightness);
      this.glow(center,(large?3.15:poke?.245:1.33)*(.39+fade*.86),Math.min(1,fade*1.77));
      if(f<.51)this.ring(center,e.normal,(large?2.19:poke?.076:.49)*Math.sqrt(f*2),large?.094:poke?.006:.023,1,.69*fade);
    }
    if(large&&f<.65){
      // The channel stays in place with finer self-similar filaments at its edges.
      const seed=beam.seed;beam.seed=71071;
      a.copy(e.end).addScaledVector(up,18);a.x+=1.9;
      beam.bolt(a,e.end,.355*fade,.117,7,1.42*fade,12,.13);
      beam.seed=seed;
      beam.bolt(a,e.end,.103*fade,.21,6,.93*fade,6,.58);
    }else if(e.kind==='bolt'&&f<.65){
      beam.bolt(e.start,e.end,.069,.102,5,1.54*fade,4);
      beam.bolt(e.start,e.end,.021,.137,5,.98*fade,2,.82);
      this.glow(e.start,.288,fade);
    }else if(!wave&&!e.sky&&f<.68){
      for(let j=0;j<(poke?3:7);j++){
        a.copy(e.end).addScaledVector(e.normal,.006);
        b.set(beam.rand()-.5,beam.rand()-.5,beam.rand()-.5).normalize();
        b.addScaledVector(e.normal,-b.dot(e.normal)).multiplyScalar(poke?.073:.317).add(a);
        beam.bolt(a,b,poke?.007:.026,.36,3,fade,1,j%2);
      }
    }
    if(!e.sky)for(const v of e.v){
      const time=e.age+.002;
      a.copy(e.end).addScaledVector(v,time);a.y-=4.91*time*time;
      if(a.y<.012)continue;
      b.copy(a).addScaledVector(v,-.017);b.y+=.167*time;
      beam.line(a,b,(large?.027:poke?.005:.012)*fade,fade*1.7,.28);
    }
    e.age+=dt;
  }
  showWave(w){
    const beam=this.arcs,r=w.radius;
    if(r>74)return;
    const steps=Math.min(184,Math.max(32,Math.floor(r*16)));
    const opacity=Math.min(1,(w.duration-w.time)*3);
    for(let j=0;j<2;j++){
      const radius=r*(j?.936:1);
      for(let i=0;i<=steps;i++){
        const angle=i/steps*tau;
        const dx=Math.cos(angle),dz=Math.sin(angle);
        a.set(w.center.x+dx*radius,w.center.y+j*.012,w.center.z+dz*radius);
        if(i){
          beam.bolt(b,a,j?.028:.084,.36,2,opacity,0,j*.78);
          if(i%6===0&&j===0){
            c.copy(a).addScaledVector(up,.09+beam.rand()*.34);c.x-=dx*.13;c.z-=dz*.13;
            beam.bolt(a,c,.034,.52,3,.81*opacity,1,.27);
          }
        }
        b.copy(a);
      }
    }
  }
  palm(h,i){
    const p=h.pose,beam=this.arcs,level=h.charge;
    const center=a.copy(p.palm).addScaledVector(p.normal,-.029);
    handLights[i].set(center.x,center.y,center.z,(this.settings.motion?.013:.006)*level);
    this.glow(center,.244*level,.49);
    for(let j=0;j<3+level*3;j++){
      const begin=p.points[[0,6,9,16,11,4][j]];
      const end=p.points[[6,21,0,4,14,21][j]];
      a.copy(begin).addScaledVector(p.normal,-.015);
      b.copy(end).addScaledVector(p.normal,-.018);
      beam.bolt(a,b,.009*level,.52,3,.96,0,j%2);
    }
  }
  feedback(hands,eye,state){
    const [l,r]=hands.map(h=>h.pose),sky=state.sky,rub=state.rub;
    if(!l.live||!r.live)return;
    const beam=this.arcs;
    if(sky.ready||sky.raised>0){
      const origin=c.lerpVectors(l.palm,r.palm,.5);
      if(sky.hit){
        const hit=sky.hit;
        a.copy(hit.point).addScaledVector(hit.normal,.028);
        beam.line(origin,a,.012,.46);
        const radius=Math.max(.092,.045*hit.distance);
        const pos=a.clone();
        this.ring(pos,hit.normal,radius,.024,1,.39);
        this.ring(pos,hit.normal,radius*1.18,.047,sky.hold/AIM_SECONDS,1.5);
        this.glow(pos,radius*1.43,.97);
        pos.y+=radius*1.93;
        this.info.show('STRIKE   /   '+(AIM_SECONDS-sky.hold).toFixed(1)+' s',sky.hold/AIM_SECONDS,pos,eye);
      }else{
        if(sky.ready){
          beam.bolt(l.palm,r.palm,.023,.19,4,.86,2,.49);
          a.copy(origin);a.y+=3.56;
          b.copy(origin);b.y+=.36;
          beam.bolt(a,b,.064,.13,5,.88,3);
          this.glow(b,.44,.76);
        }
        origin.y+=origin.y>=eye.y-.08?-.17:.18;
        this.info.show(sky.ready?'JOIN HANDS   /   AIM':'SUMMONING',sky.ready?1:sky.raised/.39,origin,eye);
      }
    }else if(rub.ready||rub.duration>.11){
      if(rub.contact)beam.bolt(l.palm,r.palm,.019,.57,3,1,2,.31);
      c.lerpVectors(l.palm,r.palm,.5);c.y+=.195;
      const label=rub.ready&&!rub.contact?'PALMS DOWN   /   '+rub.duration.toFixed(1)+' s':'RUB   /   '+rub.duration.toFixed(1)+' s';
      this.info.show(label,rub.duration/RUB_SECONDS,c,eye);
    }
  }
  frame(dt,hands,eye,state){
    this.used=0;this.time+=dt;
    arcLight.w=0;this.info.label.visible=false;
    const beam=this.arcs;beam.start(29132+Math.floor(this.time*(this.settings.motion?23:7)));
    let energy=0;
    for(let i=0;i<hands.length;i++){
      const h=hands[i];handLights[i].w=0;
      if(h.tracked&&h.charge>0){this.palm(h,i);energy=Math.max(energy,h.charge);}
    }
    this.sound.hum(energy);
    if(state.busy)this.feedback(hands,eye,state);
    for(let i=this.events.length-1;i>=0;i--){
      const e=this.events[i];this.showEvent(e,dt);
      if(e.age>e.duration)this.events.splice(i,1);
    }
    for(const [o,left] of this.charged){
      const r=Math.max(o.radius*.77,.057);
      for(let j=0;j<4;j++){
        const angle=j*tau/4+this.time*3;
        const origin=o.pivot.position;
        a.set(Math.sin(angle),beam.rand()-.5,Math.cos(angle)).multiplyScalar(r).add(origin);
        b.set(Math.cos(angle),beam.rand()-.5,-Math.sin(angle)).multiplyScalar(r).add(origin);
        beam.bolt(a,b,Math.min(.044,.069*r+.006),.41,3,Math.min(1,left*4),0,j%2);
      }
      if(left<=dt)this.charged.delete(o);else this.charged.set(o,left-dt);
    }
    if(state.burst)this.showWave(state.burst);
    for(let i=this.used;i<this.glows.length;i++)this.glows[i].visible=false;
    beam.end();
  }
}
