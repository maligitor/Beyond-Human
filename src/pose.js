import * as T from '../vendor/three.js';

export const vec=()=>new T.Vector3();
const bones=[6,11,16,21],a=vec(),b=vec(),across=vec(),frame=new T.Matrix4();
const points=()=>Array.from({length:25},vec);

// Measure pose from the unmodified joint samples. Contact correction is visual and
// physical only. Pushing a fingertip into a wall must never turn a point into a fist.
export class HandPose {
  constructor(side){
    this.side=side;this.raw=points();this.points=points();
    this.curl=new Float32Array(4);
    this.forward=vec();this.normal=vec();this.index=vec();
    this.center=vec();this.palm=vec();this.velocity=vec();this.tipVelocity=vec();
    this.rotation=new T.Quaternion();
    this.offset=vec();this.last=vec();this.lastTip=vec();
    this.reset();
  }
  reset(){
    this.live=this.constrained=this.grip=this.fist=false;
    this.contact=this.touch=this.punch=null;
    this.velocity.setScalar(0);this.tipVelocity.setScalar(0);
    this.offset.setScalar(0);
    this.age=0;
  }
  read(joints,matrix,dt){
    const p=this.raw;
    for(let i=0;i<25;i++){
      p[i].copy(joints[i]).applyMatrix4(matrix);
      if(!Number.isFinite(p[i].x+p[i].y+p[i].z))return false;
    }
    const size=p[0].distanceTo(p[11]);
    if(size<.038||size>.17||p[6].distanceTo(p[21])<.022)return false;
    this.size=size;
    this.age+=dt;
    const f=this.forward.subVectors(p[11],p[0]).normalize();
    // The thumb is on opposite sides of the two hands. Derive one right-handed
    // frame in both cases, with +Y toward the fingers and +Z out through the palm.
    across.subVectors(p[6],p[21]);
    this.normal.crossVectors(across,f).normalize().multiplyScalar(this.side==='right'?1:-1);
    across.crossVectors(f,this.normal).normalize();
    this.rotation.setFromRotationMatrix(frame.makeBasis(across,f,this.normal));
    this.center.lerpVectors(p[0],p[11],.63);
    this.index.subVectors(p[9],p[6]).normalize();
    if(this.live){
      const k=1-Math.exp(-dt*28);
      this.velocity.lerp(a.subVectors(this.center,this.last).multiplyScalar(1/dt).clampLength(0,6),k);
      this.tipVelocity.lerp(a.subVectors(p[9],this.lastTip).multiplyScalar(1/dt).clampLength(0,6),k);
    }
    this.last.copy(this.center);this.lastTip.copy(p[9]);
    this.live=true;
    let bent=0,closed=0,open=0,sum=0;
    for(let k=0;k<4;k++){
      const j=bones[k];
      const tip=a.subVectors(p[j+3],p[j+1]).normalize();
      const total=b.subVectors(p[j+3],p[j]).normalize();
      // Folding the distal phalanges and wrapping the entire finger both count.
      const curl=this.curl[k]=1-.62*tip.dot(f)-.38*total.dot(f);
      if(k>0&&curl>(this.grip?.23:.37)&&total.dot(this.normal)>-.12)bent++;
      if(curl>(this.fist?1.15:1.35)&&p[j+3].distanceTo(this.center)<size*(this.fist?.75:.61))closed++;
      if(curl<.27)open++;
      sum+=curl;
    }
    const gap=p[4].distanceTo(p[9]),menuGap=p[4].distanceTo(p[14]);
    this.menuSign=gap>.034&&menuGap<.024&&this.curl[0]<1.16;
    const curled=bent>=2&&this.curl[0]>(this.grip?.16:.31)&&sum>(this.grip?1.06:1.58);
    this.grip=curled&&!this.menuSign&&p[4].distanceTo(this.center)<size*1.19;
    this.fist=this.grip&&closed>=3&&this.curl[0]>1.19&&p[4].distanceTo(this.center)<size*1.03;
    this.flat=open>=3&&sum<.76&&gap>.029;
    this.extended=this.curl[0]<.23&&gap>.03&&p[9].distanceTo(p[6])>size*.48;
    this.point=this.extended&&bent>=2;
    this.pinchSign=bent<2&&!this.grip&&!this.menuSign;
    return true;
  }
  unblocked(){
    for(let j=0;j<25;j++)this.points[j].copy(this.raw[j]);
    this.offset.setScalar(0);this.palm.copy(this.center);this.constrained=false;
    this.contact=this.touch=this.punch=null;
  }
}
