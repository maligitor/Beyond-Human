import * as T from '../vendor/three.js';
import R from '../vendor/rapier.js';
import {vec} from './pose.js';

const zero=vec(),down=new T.Vector3(0,-1,0),id=new T.Quaternion(),C=R.ColliderDesc;
const a=vec(),b=vec(),c=vec(),q=new T.Quaternion(),q2=new T.Quaternion();
const staticFlags=R.TriMeshFlags.DELETE_DEGENERATE_TRIANGLES|R.TriMeshFlags.MERGE_DUPLICATE_VERTICES;
const ball=r=>new R.Ball(r);
const sizes=[.028,.014,.014,.012,.01,.014,.014,.013,.011,.01,.014,.015,.013,.011,.01,.014,.014,.012,.011,.01,.013,.013,.012,.011,.009];
const probes=sizes.map(ball);
// Additional samples cover the palm plate, the cuff and the long proximal
// phalanges. In free space one broad query replaces the individual casts.
const links=[[6,7],[11,12],[16,17],[21,22],[0,6],[0,21],[6,11],[16,21]];
for(let i=0;i<links.length;i++)probes.push(ball(i<4?.012:.016));
probes.push(ball(.024));
const near=ball(.2),from=vec(),to=vec();

let ready;
export function preparePhysics(){return ready??=R.init();}

function shapeSet(m,mesh){
  const [type,w,h,d]=m.shape,s=m.scale||1;
  const rot=m.orientation?new T.Quaternion().fromArray(m.orientation):id;
  switch(type){
    case 'box':return [C.cuboid(w*s/2,h*s/2,d*s/2).setRotation(rot)];
    case 'ball':return [C.ball(w*s)];
    case 'cylinder':{
      const body=[C.cylinder(h*s/2,w*s).setRotation(rot)];
      if(m.handle){
        a.set(.074,0,0).applyQuaternion(rot);
        body.push(C.cuboid(.018,.036,.008).setRotation(rot).setTranslation(a.x,a.y,a.z));
      }
      return body;
    }
    case 'android':{
      const parts=[C.cuboid(.231,.345,.148).setTranslation(0,.275,0),
        C.ball(.156).setTranslation(0,.866,.021),
        C.cylinder(.098,.072).setTranslation(0,.669,0)];
      for(const s of [-1,1]){
        parts.push(C.capsule(.397,.109).setTranslation(s*.145,-.502,0),
          C.cuboid(.1,.086,.182).setTranslation(.18*s,-.993,.053),
          C.capsule(.34,.101).setTranslation(.331*s,.147,.013));
      }
      return parts;
    }
    case 'hull':{
      const pts=mesh.geometry.attributes.position.array.slice();
      for(let i=0;i<pts.length;i++)pts[i]-=m.origin[i%3];
      return [C.convexHull(pts)];
    }
    default:throw Error('Unknown shape '+type);
  }
}

// Cheap contact shadows are batched and re-projected only while the object moves.
class ContactShadows {
  constructor(scene,count){
    const geo=new T.PlaneGeometry(1,1);
    geo.rotateX(-Math.PI/2);
    const mat=new T.ShaderMaterial({
      vertexShader:`varying vec2 vUV;
        void main(){vUV=uv;gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader:`varying vec2 vUV;
        void main(){float x=max(0.,1.-4.*dot(vUV-.5,vUV-.5));gl_FragColor=vec4(.02,.046,.069,.49*x*x);}`,
      transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2
    });
    this.mesh=new T.InstancedMesh(geo,mat,count);
    this.mesh.frustumCulled=false;this.mesh.renderOrder=1;scene.add(this.mesh);
  }
  update(sim){
    let n=0;
    for(const o of sim.props){
      const p=o.pivot.position;
      if(!o.shadow||!o.body.isSleeping()){
        const hit=sim.ray(p,down,o.radius+1.05,o.body);
        o.shadow??=new T.Matrix4();
        const width=hit&&hit.normal.y>.78?Math.min(o.radius*3.6,1.84)*Math.min(1,1.35-hit.distance+o.radius*.59):0;
        o.shadow.makeScale(width,1,width).setPosition(p.x,(hit?.point.y??0)+.002,p.z);
      }
      this.mesh.setMatrixAt(n++,o.shadow);
    }
    this.mesh.instanceMatrix.needsUpdate=true;
  }
}

export class LabPhysics {
  constructor(level){
    this.level=level;
    const w=this.world=new R.World({x:0,y:-9.81,z:0});
    w.maxCcdSubsteps=3;
    this.props=[];this.parts=[];this.byCollider=new Map();this.surfaces=new Map();
    this.rayQuery=new R.Ray(zero,down);
    this.clock=0;
    level.scene.updateMatrixWorld(true);
    // Closed shapes for dynamic props. The same triangles the player sees are the
    // surface for the lab, including transparent panes, pipes and the open roof.
    w.createCollider(C.cuboid(21,.08,21).setTranslation(0,-.079,0).setFriction(.78));
    for(const {mesh,pass,motion,movable,group} of level.meshes){
      if(pass!=='solid'&&pass!=='glass'||group==='exterior'||motion==='a07'||group.startsWith('grandstand'))continue;
      const m=level.motions[motion],geo=mesh.geometry;
      if(movable){
        if(pass==='solid')this.makeProp(m,mesh);
        continue;
      }
      const p=geo.attributes.position.array;
      const shape=C.trimesh(p,new Uint32Array(geo.index.array),staticFlags).setFriction(.7);
      if(!m){this.surfaces.set(w.createCollider(shape).handle,mesh);continue;}
      const body=w.createRigidBody(R.RigidBodyDesc.kinematicPositionBased().setTranslation(...m.origin));
      shape.setTranslation(-m.origin[0],-m.origin[1],-m.origin[2]);
      const collider=w.createCollider(shape,body);
      const part={motion:m,body,pivot:m.pivot,collider};this.surfaces.set(collider.handle,mesh);
      this.parts.push(part);this.byCollider.set(collider.handle,part);
    }
    this.shadows=new ContactShadows(level.scene,this.props.length);
    this.reset();
  }
  makeProp(m,mesh){
    const w=this.world;
    const desc=m.anchored?R.RigidBodyDesc.kinematicPositionBased():R.RigidBodyDesc.dynamic();
    const body=w.createRigidBody(desc.setTranslation(...m.origin).setCcdEnabled(true)
      .setLinearDamping(.095).setAngularDamping(.58));
    const shapes=shapeSet(m,mesh);
    const o={motion:m,body,pivot:m.pivot,colliders:[],owner:null,label:m.label,
      radius:mesh.geometry.boundingSphere.radius,grab:!m.anchored||m.label==='scout',mass:m.mass};
    for(const s of shapes){
      const collider=w.createCollider(s.setMass(m.mass/shapes.length)
        .setRestitution(m.shape[0]==='ball'?.42:.105).setFriction(.74),body);
      this.byCollider.set(collider.handle,o);this.surfaces.set(collider.handle,mesh);
      o.colliders.push(collider);
    }
    this.props.push(o);
  }
  resetOne(o){
    const {body,motion:m,pivot}=o;
    if(o.owner)this.release(o.owner,false);
    body.setBodyType(m.anchored?R.RigidBodyType.KinematicPositionBased:R.RigidBodyType.Dynamic,true);
    body.setTranslation(pivot.position.fromArray(m.origin),true);
    body.setRotation(pivot.quaternion.identity(),true);
    body.setLinvel(zero,true);body.setAngvel(zero,true);
    body.setGravityScale(1,true);
    m.detached=false;
    if(!m.anchored)body.sleep();
    o.shadow=null;
  }
  reset(){
    for(const o of this.props)this.resetOne(o);
    this.world.step();
    for(const o of this.props)if(!o.motion.anchored)o.body.sleep();
    this.shadows.update(this);
  }
  ray(p,d,max=50,exclude){
    const r=this.rayQuery;r.origin=p;r.dir=d;
    const h=this.world.castRayAndGetNormal(r,max,false,undefined,undefined,undefined,exclude);
    if(!h)return null;
    return this.hit(h.collider,p.clone().addScaledVector(d,h.timeOfImpact),h.normal,d,h.timeOfImpact);
  }
  hit(collider,point,normal,dir,distance=0){
    const n=vec().copy(normal).normalize();
    if(n.lengthSq()<.1)n.copy(dir).normalize().negate();
    if(n.dot(dir)>0)n.negate();
    const part=this.byCollider.get(collider.handle);
    return {point,normal:n,collider,mesh:this.surfaces.get(collider.handle),distance,prop:part?.colliders?part:null,anchor:part?.pivot};
  }
  attachable(pose){
    // The virtual grasp centre is just in front of the palm, between the four
    // folded fingertips and the thumb. Large pieces can be held by an edge.
    const center=a.copy(pose.palm).addScaledVector(pose.normal,.05).addScaledVector(pose.forward,.021);
    let best=null,min=.061;
    for(const o of this.props){
      if(!o.grab||o.owner||o.pivot.position.distanceToSquared(center)>(o.radius+.145)**2)continue;
      for(const collider of o.colliders){
        const proj=collider.projectPoint(center,true);
        if(!proj)continue;
        const dist=b.copy(proj.point).distanceTo(center);
        if(dist>=min)continue;
        // Never pull an item through the opposite side of a window or table.
        c.subVectors(b,pose.palm);
        const gap=c.length();
        if(gap>.008&&this.ray(pose.palm,c.normalize(),gap-.005,o.body))continue;
        min=dist;best=o;
      }
    }
    return best;
  }
  detach(o){
    if(o.motion.anchored&&!o.motion.detached){
      o.motion.detached=true;o.body.setBodyType(R.RigidBodyType.Dynamic,true);
      o.body.setLinvel(zero,true);o.body.setAngvel(zero,true);
    }
  }
  grab(h,o){
    this.detach(o);
    const {pose:p}=h,inv=q.copy(p.rotation).invert();
    o.owner=h;h.item=o;
    h.grabOffset=vec().subVectors(o.pivot.position,p.palm).applyQuaternion(inv);
    h.grabRot=new T.Quaternion().multiplyQuaternions(inv,o.pivot.quaternion);
    h.gripGrace=0;h.aiming=false;h.pinch?.reset();
    o.body.setGravityScale(0,true);
  }
  release(h,toss=true){
    const o=h.item;if(!o)return;
    const body=o.body;
    if(toss){
      a.copy(body.linvel()).lerp(h.pose.velocity,.54).clampLength(0,5.8);
      body.setLinvel(a,true);
    }else{body.setLinvel(zero,true);body.setAngvel(zero,true);}
    body.setGravityScale(1,true);o.owner=h.item=null;
    h.gripLock=true;
  }
  drive(h,dt){
    const {body}=h.item,p=h.pose;
    a.copy(h.grabOffset).applyQuaternion(p.rotation).add(p.palm);
    a.sub(body.translation());
    if(a.lengthSq()>.44){this.release(h,false);return;}
    // Velocity drive with continuous collision detection. Never teleport a held
    // body through a surface, even when the tracking data jumps.
    body.setLinvel(a.multiplyScalar(Math.min(1/dt,38)).clampLength(0,6.2),true);
    q.multiplyQuaternions(p.rotation,h.grabRot).multiply(q2.copy(body.rotation()).invert());
    if(q.w<0)q.set(-q.x,-q.y,-q.z,-q.w);
    const axis=a.set(q.x,q.y,q.z);
    axis.multiplyScalar(2*Math.atan2(axis.length(),q.w)*Math.min(32,1/dt)/Math.max(.00001,axis.length()));
    body.setAngvel(axis.clampLength(0,17),true);
  }
  targets(){return this.props;}
  kick(o,velocity,at){
    if(!o)return;
    if(o.owner)this.release(o.owner,false);
    this.detach(o);
    o.body.applyImpulse(a.copy(velocity).multiplyScalar(o.mass),true);
    if(at){
      b.subVectors(at,o.pivot.position).cross(velocity).multiplyScalar(1.15/Math.max(.1,o.radius));
      o.body.setAngvel(b.clampLength(0,13),true);
    }
  }
  blocked(target){
    for(const o of this.props){
      const p=o.pivot.position;
      if(o.radius<.22||p.y-o.radius>2.08)continue;
      if(Math.hypot(target.x-p.x,target.z-p.z)<.21+o.radius*.78)return true;
    }
    return false;
  }
  step(dt,hands){
    const steps=Math.min(5,Math.max(1,Math.ceil(dt*60)));
    const w=this.world;w.timestep=Math.min(dt/steps,1/54);
    for(let i=0;i<steps;i++){
      for(const o of this.parts)this.follow(o);
      for(const o of this.props)if(o.motion.anchored&&!o.motion.detached)this.follow(o);
      for(const h of hands)if(h.item)this.drive(h,w.timestep);
      w.step();
    }
    for(const o of this.props){
      if(o.motion.anchored&&!o.motion.detached)continue;
      const p=o.pivot.position.copy(o.body.translation());
      o.pivot.quaternion.copy(o.body.rotation());
      if(p.y<-.9||Math.max(Math.abs(p.x),Math.abs(p.z))>21.5)this.resetOne(o);
    }
    this.shadows.update(this);
    this.clock+=dt;
  }
  follow(o){
    o.body.setNextKinematicTranslation(o.pivot.position);
    o.body.setNextKinematicRotation(o.pivot.quaternion);
  }


  constrain(h,eye){
    const p=h.pose,{raw,points,offset}=p;
    p.touch=p.punch=p.contact=null;
    offset.setScalar(0);
    // The tracked hand remains articulated. Sweep every joint from its previous
    // accepted position, then slide the whole hand along the strongest plane.
    // On reacquisition start on the player's side of any intervening wall.
    const held=h.item?.body;
    near.radius=Math.max(.165,p.size*1.91)+p.center.distanceTo(p.constrained?p.palm:eye);
    if(!this.world.intersectionWithShape(p.center,id,near,undefined,undefined,undefined,held)){
      p.unblocked();p.constrained=true;return;
    }
    if(p.constrained){
      // An incoming prop or rotor can reach an otherwise stationary hand.
      // Resolve overlaps left by that motion before sweeping the next pose.
      let depth=0;
      this.world.intersectionsWithShape(p.palm,id,near,shape=>{
        for(let j=0;j<25;j++){
          const hit=shape.contactShape(probes[j],points[j],id,0);
          if(hit&&-hit.distance>depth){
            depth=-hit.distance;
            offset.copy(hit.normal1).multiplyScalar(depth+.001);
          }
        }
        return true;
      },R.QueryFilterFlags.EXCLUDE_FIXED,undefined,undefined,held);
    }
    for(let pass=0;pass<4;pass++){
      let depth=.00001,chosen=null;
      for(let j=0;j<probes.length;j++){
        let start=points[j],end=raw[j];
        if(j===probes.length-1){
          start=p.palm;end=p.center;
        }else if(j>=25){
          const [i,k]=links[j-25];
          start=from.lerpVectors(points[i],points[k],.5);
          end=to.lerpVectors(raw[i],raw[k],.5);
        }
        if(!p.constrained)start=eye;
        const v=a.copy(end).add(offset).sub(start);
        if(v.lengthSq()<1e-11)continue;
        const r=this.world.castShape(start,id,v,probes[j],.0006,1,false,undefined,undefined,undefined,held);
        if(!r)continue;
        const n=b.copy(r.normal1).normalize(),push=-(1-r.time_of_impact)*v.dot(n);
        if(!Number.isFinite(push)||push<=.000001)continue;
        if(push>depth){
          c.copy(n);depth=push;
          chosen=this.hit(r.collider,vec().copy(r.witness1),n,v);
        }
        if(j===9&&!p.touch)p.touch=this.hit(r.collider,vec().copy(r.witness1),n,v);
        if(j>4&&j%5!==0&&!p.punch)p.punch=this.hit(r.collider,vec().copy(r.witness1),n,v);
      }
      if(!chosen)break;
      p.contact??=chosen;
      offset.addScaledVector(c,depth+.00075);
    }
    for(let j=0;j<25;j++)points[j].copy(raw[j]).add(offset);
    p.palm.copy(p.center).add(offset);p.constrained=true;
    if(!p.touch&&p.extended){
      const hit=this.ray(points[9],p.index,.014);
      if(hit)p.touch=hit;
    }
  }
  fitGrip(h){
    if(!h.item)return;
    const p=h.pose,o=h.item;
    // Keep the grip point with the body when it meets a wall. Project folded
    // joints back to the hull rather than drawing fingers through the payload.
    a.copy(h.grabOffset).applyQuaternion(p.rotation).add(p.palm);
    a.subVectors(o.pivot.position,a);
    const length=a.length();
    if(length>.012)a.multiplyScalar(1-.012/length);else a.setScalar(0);
    p.palm.add(a);
    for(let j=0;j<25;j++){
      const pos=p.points[j].add(a);
      for(const shape of o.colliders){
        const proj=shape.projectPoint(pos,false);
        if(!proj)continue;
        const n=b.subVectors(pos,proj.point),d=n.length();
        if(!proj.isInside&&d>=sizes[j])continue;
        if(d<.00001)n.copy(p.normal).negate();
        else n.multiplyScalar((proj.isInside?-1:1)/d);
        pos.copy(proj.point).addScaledVector(n,sizes[j]);
      }
    }
  }
}
