import {vec} from './pose.js';

export const AIM_SECONDS=2, RUB_SECONDS=2, FIST_SECONDS=.43;
const a=vec(),b=vec(),c=vec();
const saturate=n=>Math.max(0,Math.min(n,1));
const nextFist=()=>({charge:0,spent:false,retracted:Infinity,rest:0});
const newSky=()=>({raised:0,ready:false,time:0,hold:0,direction:vec(),lock:null,hit:null});
const newRub=()=>({duration:0,strokes:0,pause:0,travel:0,axis:vec(),last:vec(),contact:false,ready:false,ground:0});

// Recognition happens in metres and seconds, independently of the render rate.
// Only one two-hand technique can own a hand. A held object always takes priority.
export class Abilities {
  constructor(sim,fx,sound,settings){
    this.sim=sim;this.fx=fx;this.sound=sound;this.settings=settings;
    this.sky=newSky();this.rub=newRub();this.burst=null;this.time=0;
    this.cooldown=0;this.missing=0;this.busy=false;
  }
  clearHand(h,loss=true){
    if(h.item)this.sim.release(h,false);
    h.fistState=nextFist();h.charge=0;h.wasTouch=false;
    h.lastPoke=-1;h.gripLock=false;h.pressed=0;h.aiming=false;
    if(loss)h.pose.constrained=false;
  }
  pause(hands){
    for(const h of hands)this.clearHand(h);
    this.sky=newSky();this.rub=newRub();this.burst=null;
    this.fx.clear(false);this.cooldown=.16;this.busy=false;this.missing=0;
  }
  reset(hands){
    this.pause(hands);this.sim.reset();this.fx.clear(true);
  }
  update(dt,hands,eye){
    this.time+=dt;this.cooldown=Math.max(0,this.cooldown-dt);
    const electric=this.settings.power==='electricity';
    let valid=0;
    for(const h of hands){
      h.charge=0;
      if(!h.tracked){
        if(h.wasTracked||h.item)this.clearHand(h);
        h.wasTracked=false;continue;
      }
      if(!h.wasTracked){this.clearHand(h);h.wasTracked=true;}
      valid++;
      const p=h.pose;
      this.sim.constrain(h,eye);
      if(h.item){
        h.gripGrace=p.grip?0:h.gripGrace+dt;
        if(h.gripGrace>.065){
          this.sim.release(h);
          this.sound.play('drop');
        }
      }
      if(!p.grip){h.pressed=0;h.gripLock=false;}
      else if(!h.item){
        h.pressed+=dt;
        // A fist formed in free space is a strike. An intentional closing
        // gesture at a surface, including a C-shaped grip, takes the object.
        if(!h.gripLock&&(!p.fist||h.pressed<.24||!electric)&&!this.sky.ready&&!this.rub.ready){
          const o=this.sim.attachable(p);
          if(o){
            this.sim.grab(h,o);
            this.sound.play('grip');
            h.fistState=nextFist();
          }
        }
      }
    }
    if(valid<2){
      this.missing+=dt;this.sky.hold=0;this.sky.hit=this.sky.lock=null;
      this.rub.contact=false;this.rub.ground=0;
      if(!this.sky.ready||this.missing>.65)this.sky=newSky();
      if(!this.rub.ready||this.missing>1.4)this.rub=newRub();
    }else this.missing=0;
    const pair=electric&&valid===2&&hands.every(h=>!h.item&&!h.aiming&&!h.pose.menuSign);
    if(pair&&this.cooldown<=0)this.twoHands(dt,hands[0].pose,hands[1].pose,eye);
    else if(valid===2){
      this.sky=newSky();this.rub=newRub();
    }
    this.busy=this.sky.ready||this.sky.raised>0||this.rub.ready||this.rub.contact;
    for(const h of hands){
      if(!h.tracked)continue;
      if(this.busy||h.item||h.aiming||h.pose.menuSign||!electric||this.cooldown>0){
        h.fistState=nextFist();h.wasTouch=!!h.pose.touch;
        if(this.busy){
          h.charge=this.sky.ready||this.rub.ready?1:
            Math.max(this.sky.raised/.39,saturate(this.rub.duration/RUB_SECONDS));
        }
      }else this.single(dt,h,eye);
    }
    if(this.burst)this.wave(dt);
    this.sim.step(dt,hands);
    for(const h of hands)if(h.tracked&&h.item)this.sim.fitGrip(h);
    this.fx.frame(dt,hands,eye,this);
  }
  single(dt,h,eye){
    const p=h.pose;
    const poking=p.extended&&p.touch&&!h.pinch.held;
    if(poking&&!h.wasTouch&&p.age>.065&&this.time-h.lastPoke>.29){
      const speed=p.tipVelocity.dot(p.index);
      if(speed>.052||p.point&&-p.tipVelocity.dot(p.touch.normal)>.044){
        const hit=p.touch;
        this.jolt('poke',p.points[9],hit,p.index);
        h.lastPoke=this.time;
      }
    }
    h.wasTouch=!!poking;
    let k=h.fistState;
    if(!p.fist){
      if(k.charge>0){
        k.rest+=dt;
        if(k.rest>.07)h.fistState=nextFist();
      }
      return;
    }
    k.rest=0;
    // Infer extension from the shoulder, never from the headset's look direction.
    const arm=a.subVectors(p.center,eye);arm.y+=.235;
    const reach=arm.length();arm.normalize();
    if(k.spent){
      if(reach<k.retracted+.045)h.fistState=nextFist();
      return;
    }
    k.retracted=Math.min(k.retracted,reach);
    const old=k.charge;
    k.charge=saturate(k.charge+dt/FIST_SECONDS);
    h.charge=k.charge;
    if(old<1&&k.charge===1)this.sound.play('ready');
    const contact=p.punch||p.contact;
    if(contact&&k.charge>.28&&-p.velocity.dot(contact.normal)>.085){
      this.jolt('punch',p.points[11],contact,p.forward);k.spent=true;h.charge=0;
      return;
    }
    if(k.charge<1||reach-k.retracted<.138||reach<.38||p.velocity.dot(arm)<.125)return;
    const aim=b.copy(p.forward);
    if(aim.dot(arm)<.32)aim.copy(arm);
    else aim.lerp(arm,.24).normalize();
    const start=p.points[11].clone().addScaledVector(aim,.013);
    const hit=this.sim.shot?this.sim.shot(start,aim,37):this.sim.ray(start,aim,37);
    if(hit&&hit.distance<.165){
      // Give direct knuckle contact priority over the ranged discharge.
      if(hit.distance>.022)return;
      this.jolt('punch',start,hit,aim);
    }else this.jolt('bolt',start,hit||{point:start.clone().addScaledVector(aim,36),normal:aim.clone().negate(),sky:true},aim);
    k.spent=true;h.charge=0;
  }
  jolt(kind,start,hit,dir){
    const strength=kind==='poke'?.78:kind==='punch'?5.6:4.45;
    if(hit.prop){
      const v=dir.clone().normalize().multiplyScalar(strength);
      v.y+=strength*.41;
      this.sim.kick(hit.prop,v,hit.point,kind);
    }
    this.fx.impact(kind,start,hit);
    this.sound.play(kind);
  }
  twoHands(dt,l,r,eye){
    const s=this.sky,w=this.rub;
    const separation=l.palm.distanceTo(r.palm);
    const raised=l.flat&&r.flat&&l.normal.y>.49&&r.normal.y>.49&&
      l.center.y>eye.y-.045&&r.center.y>eye.y-.045&&separation>.17;
    if(!w.ready&&!s.ready){
      s.raised=raised?s.raised+dt:0;
      if(s.raised>=.39){s.ready=true;this.rub=newRub();this.sound.play('summon');}
    }
    if(s.ready){
      s.time+=dt;
      if(s.time>14){this.sky=newSky();return;}
      const joined=separation<.192&&(l.raw[9].distanceTo(r.raw[9])<.16||
        l.raw[0].distanceTo(r.raw[0])<.152||separation<.118);
      if(!joined||raised){
        s.lock=s.hit=null;s.hold=0;return;
      }
      const origin=a.lerpVectors(l.palm,r.palm,.5);
      const line=b.subVectors(origin,eye);line.y+=.14;line.normalize();
      const fingers=c.setScalar(0);
      if(l.extended)fingers.add(l.index);
      if(r.extended)fingers.add(r.index);
      if(!l.extended&&!r.extended)fingers.addVectors(l.forward,r.forward);
      fingers.normalize();
      if(fingers.dot(line)<.22)fingers.copy(line);
      if(!s.hit)s.direction.copy(fingers);
      else s.direction.lerp(fingers,1-Math.exp(-dt*15)).normalize();
      const aim=this.sim.shot?this.sim.shot(origin,s.direction,45,.038):this.sim.ray(origin,s.direction,45);
      s.hit=aim;
      if(!aim){s.hold=0;s.lock=null;return;}
      const tolerance=Math.max(.115,.046*aim.distance);
      if(!s.lock||aim.prop!==s.lock.prop||(!aim.prop?.enemy&&aim.point.distanceTo(s.lock.point)>tolerance)){
        s.lock=aim;s.hold=0;
      }else s.hold+=dt;
      if(s.hold+1e-6>=AIM_SECONDS){
        this.strike(aim);
        this.sky=newSky();this.cooldown=.72;
      }
      return;
    }
    const together=separation<.167&&l.flat&&r.flat&&l.normal.dot(r.normal)<-.52&&
      a.subVectors(r.palm,l.palm).dot(l.normal)>-.016;
    if(together){
      const slide=b.subVectors(l.center,r.center);
      slide.addScaledVector(l.normal,-slide.dot(l.normal));
      if(w.contact){
        const delta=c.subVectors(slide,w.last),speed=delta.length()/dt;
        if(speed>.105&&speed<4.9){
          if(w.axis.lengthSq()<.1)w.axis.copy(delta).normalize();
          let part=delta.dot(w.axis);
          if(part<-.001&&w.travel>.025){
            w.strokes++;w.travel=0;w.axis.negate();part=-part;
          }
          w.travel=Math.max(0,w.travel+part);
          w.duration+=dt;w.pause=0;
          if(!w.ready&&w.duration+1e-5>=RUB_SECONDS&&w.strokes>=3){
            w.ready=true;this.sound.play('ready');
          }
        }else w.pause+=dt;
      }
      w.last.copy(slide);w.contact=true;
    }else{
      w.contact=false;w.pause+=dt;
    }
    if(w.pause>(w.ready?18:.48)){this.rub=newRub();return;}
    // A few centimetres above the tracked floor are sufficient. Never require
    // the user to hit a real surface. A raised threshold is available seated.
    const limit=this.settings.assist?Math.max(.35,eye.y-.4):.16;
    const grounding=w.ready&&l.flat&&r.flat&&l.normal.y<-.5&&r.normal.y<-.5&&
      l.palm.y<limit&&r.palm.y<limit&&separation<1.3;
    w.ground=grounding?w.ground+dt:0;
    if(w.ground>.095){
      const center=vec().lerpVectors(l.palm,r.palm,.5);center.y=.035;
      this.burst={center,radius:0,time:0,duration:w.duration,hit:new Set()};
      this.fx.impact('wave',center,{point:center,normal:vec().set(0,1,0)});
      this.sound.play('wave');
      this.rub=newRub();this.cooldown=.51;
    }
  }
  strike(hit){
    this.fx.impact('strike',hit.point,hit);this.sound.play('strike');
    for(const o of this.sim.targets()){
      const delta=vec().subVectors(o.pivot.position,hit.point);
      const dist=Math.max(0,delta.length()-o.radius*.66);
      if(dist>3.55)continue;
      const factor=1-dist/4.1;
      const v=delta.setY(0);
      if(v.lengthSq()<.024)v.copy(hit.normal).setY(0);
      if(v.lengthSq()<.024)v.set(.46,0,-1);
      v.normalize().multiplyScalar(6.4*factor);
      v.y=5.3*factor;
      this.sim.kick(o,v,hit.point,"strike");
      this.fx.electrify(o,1.06);
    }
  }
  wave(dt){
    const wave=this.burst;
    wave.time+=dt;wave.radius=wave.time*5.7;
    for(const o of this.sim.targets()){
      if(wave.hit.has(o)||o.pivot.position.y>2.35)continue;
      const v=vec().subVectors(o.pivot.position,wave.center).setY(0);
      if(v.length()>wave.radius+o.radius*.65)continue;
      wave.hit.add(o);
      v.normalize().multiplyScalar(3.85);v.y=2.95;
      this.sim.kick(o,v,wave.center,"wave");this.fx.electrify(o,.63);
    }
    if(wave.time>=wave.duration)this.burst=null;
  }
}
