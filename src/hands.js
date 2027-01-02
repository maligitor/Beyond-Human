import * as T from '../vendor/three.js';
import {bracer} from './gauntlet.js';
import {HandPose} from './pose.js';
import {Pinch} from './navigation.js';

const names=['wrist','thumb-metacarpal','thumb-phalanx-proximal','thumb-phalanx-distal','thumb-tip'];
for(const finger of ['index','middle','ring','pinky'])for(const bone of ['metacarpal','phalanx-proximal','phalanx-intermediate','phalanx-distal','tip'])names.push(finger+'-finger-'+bone);
const up=new T.Vector3(0,1,0),mid=new T.Vector3(),delta=new T.Vector3(),rot=new T.Quaternion(),scale=new T.Vector3(),mat=new T.Matrix4();
const white=new T.Color(0xe4e9e8),dark=new T.Color(0x344653),orange=new T.Color(0xff6924),ice=new T.Color(0x6feaff);
const rubber=new T.Color(0x142632),silver=new T.Color(0x92abb3),charge=new T.Color(0x259eff);
const armor=new T.Color(0x365065),trim=new T.Color(0xe4ad61),lining=new T.Color(0x211d23);
function glove(){
  return new T.ShaderMaterial({
    vertexShader:`varying vec3 ink,N,P;
      void main(){
        ink=instanceColor;
        vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
        mat3 m=mat3(modelMatrix*instanceMatrix);
        N=normalize(m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
        P=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`varying vec3 ink,N,P;
      void main(){
        vec3 n=normalize(N),v=normalize(cameraPosition-P),l=normalize(vec3(-.56,.74,.49));
        float rim=pow(1.-max(dot(v,n),0.),3.);
        float spec=pow(max(dot(normalize(v+l),n),0.),46.);
        vec3 color=ink*(vec3(.46,.53,.63)+max(0.,dot(l,n))*vec3(.73,.66,.56)+n.y*.19);
        color+=rim*vec3(.21,.37,.52)+.41*spec+max(ink.b-ink.r,.0)*ink;
        gl_FragColor=vec4(sqrt(max(vec3(0.),color)),1.);
      }`
  });
}
const edges=[];
for(let i=1;i<25;i++)edges.push([[1,5,10,15,20].includes(i)?0:i-1,i]);
edges.push([2,6],[6,11],[11,16],[16,21],[0,11],[0,16]);
export class TrackedHand {
  constructor(parent,side){
    this.side=side;this.pose=new HandPose(side);
    this.group=new T.Group();parent.add(this.group);
    this.joints=Array.from({length:25},()=>new T.Vector3());
    this.buffer=new Float32Array(25*16);
    this.mesh=new T.InstancedMesh(new T.SphereGeometry(1,10,7),glove(),80);
    this.mesh.frustumCulled=false;this.mesh.matrixAutoUpdate=false;
    this.mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.cuff=bracer();this.group.add(this.mesh,this.cuff);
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
    this.pose.reset();this.gripLock=false;this.charge=0;
  }
  sample(frame,ref,src,dt,localEye,worldMatrix){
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
    if(!this.pose.read(pts,worldMatrix,dt)){this.lose();return false;}
    this.mesh.matrix.copy(worldMatrix).invert();this.mesh.matrixWorldNeedsUpdate=true;
    if(this.pose.pinchSign&&!this.item)this.pinch.sample(gap);
    else{this.pinch.reset();this.aiming=false;}
    if(this.pose.menuSign&&!this.item)this.hold+=dt;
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
    return true;
  }
  draw(){
    if(!this.tracked)return;
    const p=this.pose,pts=p.points,active=this.charge>0;
    // Opaque porcelain shells over dark articulated joints, one draw per hand.
    let n=0;
    const m=this.mesh,arena=this.cuff.visible;
    for(const [a,b] of edges){
      delta.subVectors(pts[b],pts[a]);const length=delta.length();
      if(length<.001)continue;
      const palm=a===0||[5,10,15,20].includes(a);
      const radius=palm?.014:b<=3?.0125:b%5===2?.0118:b%5===3?.0106:.0091;
      rot.setFromUnitVectors(up,delta.multiplyScalar(1/length));
      mid.lerpVectors(pts[a],pts[b],.5);
      mat.compose(mid,rot,scale.set(radius,length*.53+.002,radius));
      m.setMatrixAt(n,mat);m.setColorAt(n++,arena?(palm?lining:(b===3||b%5===2)?trim:armor):palm?dark:white);
    }
    for(let i=0;i<25;i++){
      const size=i===0?.024:i%5===4?.0087:i%5===1?.012:.0096;
      mat.makeScale(size,size,size).setPosition(pts[i]);
      m.setMatrixAt(n,mat);m.setColorAt(n++,i===4||i===9?(this.pinch.held||this.item?orange:ice):i===14&&this.hold>0?orange:active?charge:rubber);
    }
    const shell=(pos,w,h,d,col)=>{
      mat.compose(pos,p.rotation,scale.set(w,h,d));
      m.setMatrixAt(n,mat);m.setColorAt(n++,col);
    };
    const s=T.MathUtils.clamp(p.size/.096,.79,1.24);
    shell(p.palm,.039*s,.047*s,.016*s,arena?lining:dark);
    if(arena){
      this.cuff.matrix.compose(p.palm,p.rotation,scale.setScalar(s)).premultiply(m.matrix);
      this.cuff.matrixWorldNeedsUpdate=true;this.cuff.material.uniforms.level.value=this.charge;
      shell(mid.copy(p.palm).addScaledVector(p.normal,-.011*s),.037*s,.042*s,.012*s,armor);
      shell(pts[0],.033*s,.023*s,.025*s,lining);
    }else{
    shell(mid.copy(p.palm).addScaledVector(p.normal,-.011*s),.037*s,.042*s,.012*s,white);
    shell(mid.copy(p.palm).addScaledVector(p.normal,-.021*s),.021*s,.027*s,.005*s,silver);
    shell(mid.addScaledVector(p.normal,-.003*s),.018*s,.024*s,.005*s,rubber);
    shell(mid.addScaledVector(p.normal,-.004*s),.008*s,.012*s,.003*s,active?charge:this.item?ice:orange);
    shell(pts[0],.033*s,.023*s,.025*s,rubber);
    shell(mid.copy(pts[0]).addScaledVector(p.forward,-.011*s),.035*s,.014*s,.027*s,silver);
    shell(mid.addScaledVector(p.forward,-.006*s),.036*s,.008*s,.0275*s,active?ice:orange);
    }
    m.count=n;m.instanceMatrix.needsUpdate=m.instanceColor.needsUpdate=true;
  }
  point(end,valid=true){
    const start=mid.lerpVectors(this.pose.points[4],this.pose.points[9],.5).applyMatrix4(this.mesh.matrix);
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
