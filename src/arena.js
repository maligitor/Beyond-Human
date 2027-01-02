import {ArenaPhysics} from './arena-physics.js';
import {Career,Survival,rank,levelStart} from './survival.js';
import {ElectricFX} from './electric.js';
import {Abilities} from './abilities.js';
import {BattleView} from './battle-view.js';
import {stadium} from './stadium.js';
import {vec} from './pose.js';

const origin=vec(),axis=vec(),demoEye=vec().set(0,1.63,4.2);
export class Arena {
  constructor(level,library,sound,settings){
    this.level=level;this.sound=sound;this.settings=settings;
    let storage;
    try{storage=globalThis.localStorage;}catch{}
    this.profile=new Career(storage);
    this.match=new Survival(this.profile,(...args)=>this.event(...args));
    this.view=new BattleView(level.scene,library,level.tex);
    this.lights=stadium(level);
    this.sim=new ArenaPhysics(level,this.match);
    this.fx=new ElectricFX(level.scene,this.sim,sound,settings);
    this.abilities=new Abilities(this.sim,this.fx,sound,settings);
    this.demo=false;this.roundEnd=0;this.heading=0;
  }
  event(kind,e,pos){
    this.view.event(kind,e,pos);
    if(kind==='fall'||kind==='remove')this.sim.removeFoe(e);
    if(kind==='victory'||kind==='defeat')this.roundEnd=this.match.clock;
    if(kind==='spawn')this.sim.syncFoe(e);
    if(this.demo&&['lock','lift'].includes(kind))return;
    if(['victory','defeat','lock','lift','wind','block','hurt','armor','rush','slash','orb','hex','begin','fall'].includes(kind))this.sound.play(kind,e?.pos);
  }
  clear(hands){
    this.sim.clearFoes();
    this.view.reset();this.sim.setGate(0);
    this.abilities.reset(hands);
    for(const o of this.sim.props)o.thrown=undefined;
    this.roundEnd=0;
  }
  start(hands,next=false){
    this.clear(hands);
    this.match.begin(next);
  }
  stop(hands){
    this.clear(hands);
    this.demo=false;this.match.profile=this.profile;this.match.stop();
  }
  tick(dt,eye,hands){
    const {match:m}=this;
    // Small integration steps keep charges and projectiles stable on slow frames.
    const steps=Math.ceil(dt*60);
    for(let i=0;i<steps;i++)m.advance(dt/steps,eye,hands);
    if(m.gate<1||this.sim.gate.position.y<3.994)this.sim.setGate(m.gate);
    for(const e of m.enemies)if(e.hp)this.sim.syncFoe(e);
    if(m.phase==='fight'||m.phase==='caged'){
      this.abilities.update(dt,hands,eye);
    }else{
      this.sim.step(dt,hands);
      this.fx.frame(dt,hands,eye,this.abilities);
    }
    this.view.draw(dt,m,eye,hands);
    return this.roundEnd>0&&m.clock-this.roundEnd>1.17;
  }
  startPreview(){
    this.demo=true;this.sound.face(demoEye,0);
    // A separate in-memory career keeps the spectator view out of the XP ledger.
    this.match.profile=new Career(null);this.match.profile.xp=levelStart(5);
    this.match.profile.rank=rank(this.match.profile.xp);
    this.start([]);
    this.match.clock=3.505;this.time=0;this.nextShot=1.46;this.demoCount=0;this.heading=0;
  }
  watch(dt,champion){
    if(!this.demo)return;
    const {match:m}=this;
    this.time+=dt;
    if(this.tick(dt,demoEye,[])||this.time>25){this.startPreview();return;}
    let e=null,range=Infinity;
    for(const foe of m.enemies){
      const d=foe.pos.distanceToSquared(demoEye);
      if(foe.hp&&d<range){e=foe;range=d;}
    }
    const target=e?.proxy.pivot.position;
    if(target){
      const yaw=Math.atan2(target.x,target.z-demoEye.z)+.14-champion.mesh.rotation.y;
      const diff=Math.atan2(target.x,demoEye.z-target.z)-this.heading;
      this.heading+=Math.atan2(Math.sin(diff),Math.cos(diff))*(1-Math.exp(-dt*3.1));
      champion.mesh.rotation.y+=Math.atan2(Math.sin(yaw),Math.cos(yaw))*(1-Math.exp(-dt*7));
    }
    const until=this.nextShot-this.time;
    const swing=until<.2?Math.min(1,Math.max(0,1-until*5)):Math.max(0,1-(1.86-until)*2.33);
    champion.pose(this.time,0,0,Math.max(0,1-until*1.46)*.52,swing);
    if(until>0||!target||e.age<.52)return;
    champion.point(5,origin);
    axis.subVectors(target,origin).normalize();
    const hit=this.sim.ray(origin,axis,28);
    if(hit){
      if(this.demoCount%5===0)this.abilities.strike(hit);
      else this.abilities.jolt('bolt',origin,hit,axis);
      this.demoCount++;
    }
    this.nextShot=this.time+1.86;
  }
}
