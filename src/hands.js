import * as T from '../vendor/three.js';
import {Pinch} from './navigation.js';

const names=['wrist','thumb-metacarpal','thumb-phalanx-proximal','thumb-phalanx-distal','thumb-tip'];
for(const finger of ['index','middle','ring','pinky'])for(const bone of ['metacarpal','phalanx-proximal','phalanx-intermediate','phalanx-distal','tip'])names.push(finger+'-finger-'+bone);
const up=new T.Vector3(0,1,0),mid=new T.Vector3(),delta=new T.Vector3(),rot=new T.Quaternion(),scale=new T.Vector3(),mat=new T.Matrix4();
const white=new T.Color(0xe0eae9),dark=new T.Color(0x27404b),orange=new T.Color(0xff712a),ice=new T.Color(0x89f2ff);
const edges=[];
for(let i=1;i<25;i++)edges.push([[1,5,10,15,20].includes(i)?0:i-1,i]);
edges.push([2,6],[6,11],[11,16],[16,21],[0,11],[0,16]);
export class TrackedHand {
  constructor(parent,side){
    this.side=side;
    this.group=new T.Group();parent.add(this.group);
    this.joints=Array.from({length:25},()=>new T.Vector3());
    this.buffer=new Float32Array(25*16);
    this.mesh=new T.InstancedMesh(new T.SphereGeometry(1,8,5),new T.MeshBasicMaterial(),60);
    this.mesh.frustumCulled=false;
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.group.add(this.mesh);
    this.origin=new T.Vector3();this.dir=new T.Vector3();
    this.pointer=new T.Mesh(new T.CylinderGeometry(.0018,.0011,1,6),new T.MeshBasicMaterial({color:0x94eeff,transparent:true,opacity:.7,depthTest:false,depthWrite:false}));
    this.dot=new T.Mesh(new T.SphereGeometry(.011,10,7),new T.MeshBasicMaterial({color:0xff7636,transparent:true,depthTest:false,depthWrite:false}));
    this.pointer.renderOrder=95;this.dot.renderOrder=96;
    this.group.add(this.pointer,this.dot);
    this.pinch=new Pinch();this.lose();
  }
  lose(){
    this.group.visible=false;this.source=null;this.tracked=false;
    this.pinch.reset();this.hold=0;this.latched=false;this.aiming=false;
    this.action=null;
  }
  sample(frame,ref,src,dt,localEye){
    if(!src?.hand){this.lose();return false;}
    if(this.source!==src){
      this.lose();this.source=src;
      this.spaces=names.map(n=>src.hand.get(n));
    }
    const pts=this.joints;
    if(this.spaces.some(s=>!s)){this.lose();return false;}
    if(frame.fillPoses){
      if(!frame.fillPoses(this.spaces,ref,this.buffer)){this.lose();return false;}
      for(let i=0;i<25;i++)pts[i].fromArray(this.buffer,i*16+12);
    }else{
      for(let i=0;i<25;i++){
        const p=frame.getJointPose(this.spaces[i],ref);
        if(!p){this.lose();return false;}
        pts[i].copy(p.transform.position);
      }
    }
    const gap=pts[4].distanceTo(pts[9]),middle=pts[4].distanceTo(pts[14]);
    if(!Number.isFinite(gap+middle+pts[0].y)){this.lose();return false;}
    this.pinch.sample(gap);
    if(middle<.024&&gap>.034)this.hold+=dt;
    else{this.hold=0;if(middle>.037)this.latched=false;}
    const ray=src.targetRaySpace&&frame.getPose(src.targetRaySpace,ref);
    if(ray){
      mid.copy(ray.transform.position);
      delta.set(0,0,-1).applyQuaternion(rot.copy(ray.transform.orientation));
    }else{
      mid.copy(pts[6]);
      delta.copy(localEye);delta.y-=.26;
      delta.subVectors(mid,delta).normalize();
    }
    const k=this.tracked?1-Math.exp(-dt*30):1;
    this.origin.lerp(mid,k);this.dir.lerp(delta,k).normalize();
    this.group.visible=this.tracked=true;
    this.pointer.visible=this.dot.visible=false;
    // One dynamic instance buffer per hand, including the palm, cuffs and joint caps.
    let n=0;
    const m=this.mesh;
    for(const [a,b] of edges){
      delta.subVectors(pts[b],pts[a]);const length=delta.length();
      if(length<.001)continue;
      const palm=a===0||[5,10,15,20].includes(a);
      const radius=palm?.014:b===2?.012:.009;
      rot.setFromUnitVectors(up,delta.multiplyScalar(1/length));
      mid.lerpVectors(pts[a],pts[b],.5);
      mat.compose(mid,rot,scale.set(radius,length*.58+.002,radius));
      m.setMatrixAt(n,mat);m.setColorAt(n++,white);
    }
    for(let i=0;i<25;i++){
      const size=i===0?.028:i%5===4?.0085:.0095;
      mat.makeScale(size,size,size).setPosition(pts[i]);
      m.setMatrixAt(n,mat);m.setColorAt(n++,i===4||i===9?(this.pinch.held?orange:ice):i===14&&this.hold>0?orange:dark);
    }
    m.count=n;m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
    return true;
  }
  point(end,valid=true){
    const start=mid.lerpVectors(this.joints[4],this.joints[9],.5);
    delta.subVectors(end,start);
    const length=delta.length();if(length<.03)return;
    const line=this.pointer;
    line.visible=this.dot.visible=true;
    line.position.lerpVectors(start,end,.5);
    line.quaternion.setFromUnitVectors(up,delta.multiplyScalar(1/length));
    line.scale.y=length;
    line.material.color.copy(valid?ice:orange);
    this.dot.position.copy(end);
    this.dot.material.color.copy(valid?white:orange);
  }
}
