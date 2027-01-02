import R from '../vendor/rapier.js';
import {LabPhysics} from './physics.js';
import {vec} from './pose.js';

const v=vec(),closest=vec(),dir=vec();
export const bodyY=e=>e.kind==='bot'?1.25:e.height*.5;
export class ArenaPhysics extends LabPhysics {
  constructor(level,match){
    super(level);
    this.match=match;this.fighters=new Map();
    this.gate=level.motions.portcullis.pivot;
    this.gateBody=this.parts.find(part=>part.pivot===this.gate).body;
  }
  setGate(fraction){
    this.gate.position.y=3.995*fraction;
    const body=this.gateBody;
    body.setTranslation(this.gate.position,false);
    body.setNextKinematicTranslation(this.gate.position);
  }
  syncFoe(e){
    let o=this.fighters.get(e);
    if(!o){
      const body=this.world.createRigidBody(R.RigidBodyDesc.kinematicPositionBased());
      const half=Math.max(.018,e.height*.5-e.radius);
      const shape=R.ColliderDesc.capsule(half,e.radius);
      const collider=this.world.createCollider(shape,body);
      o={enemy:e,colliders:[collider],body,pivot:{position:vec()},radius:e.radius,grab:false};
      this.fighters.set(e,o);this.byCollider.set(collider.handle,o);
      e.proxy=o;
    }
    const p=o.pivot.position.copy(e.pos);p.y+=bodyY(e);
    if(!o.placed){
      o.placed=true;o.body.setTranslation(p,true);
    }
    o.body.setNextKinematicTranslation(p);
  }
  removeFoe(e){
    const o=this.fighters.get(e);if(!o)return;
    this.byCollider.delete(o.colliders[0].handle);
    this.world.removeRigidBody(o.body);this.fighters.delete(e);
  }
  clearFoes(){for(const e of this.fighters.keys())this.removeFoe(e);}
  targets(){return [...this.props,...this.fighters.values()];}
  kick(o,velocity,at,kind){
    if(o?.enemy){this.match.hit(o.enemy,kind,velocity,at);return;}
    super.kick(o,velocity,at);
  }
  release(h,toss=true){
    if(h.item&&toss)h.item.thrown=this.clock;
    super.release(h,toss);
  }
  step(dt,hands){
    // Check fast thrown bodies before Rapier has resolved their contact impulse.
    for(const o of this.props){
      if(o.owner||o.thrown===undefined||this.clock-o.thrown>1.25)continue;
      v.copy(o.body.linvel());
      const speed=v.length();if(speed<1.17)continue;
      dir.copy(v).normalize();
      const hit=this.ray(o.pivot.position,dir,o.radius+dt*speed+.046,o.body);
      if(!hit)continue;
      o.thrown=undefined;
      if(hit.prop?.enemy)this.match.hit(hit.prop.enemy,'throw',v,hit.point);
    }
    super.step(dt,hands);
  }
  blocked(p){
    for(const e of this.fighters.keys())if(Math.hypot(e.pos.x-p.x,e.pos.z-p.z)<e.radius+.424)return true;
    return super.blocked(p);
  }
  shot(from,aim,max,tolerance=.068){
    const hit=this.ray(from,aim,max);
    if(hit?.prop?.enemy)return hit;
    // Slight angular tolerance at range. A piece of scenery in front of a
    // fighter always wins, including the moving bars of the player's cage.
    let best=tolerance,result=hit;
    for(const o of this.fighters.values()){
      const p=o.pivot.position;
      const range=v.subVectors(p,from).dot(aim);
      if(range<=.24||range>max||range>(hit?.distance??Infinity)+o.radius)continue;
      const hh=o.enemy.height*.5-o.radius;
      closest.copy(p);closest.y+=Math.max(-hh,Math.min(hh,from.y+range*aim.y-p.y));
      const margin=(v.copy(from).addScaledVector(aim,range).distanceTo(closest)-o.radius)/range;
      if(margin>=best)continue;
      const toward=dir.subVectors(closest,from).normalize();
      const target=this.ray(from,toward,max);
      if(target?.prop!==o)continue;
      best=margin;result=target;
    }
    return result;
  }
}
