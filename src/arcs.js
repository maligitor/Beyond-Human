import * as T from '../vendor/three.js';
import {vec} from './pose.js';

const max=2304;
const segA=vec(),segB=vec();
const vertexShader=`
  attribute vec3 tangentLine;
  attribute vec3 style;
  varying vec2 coord;
  varying vec2 look;
  void main(){
    vec3 tangent=normalize(tangentLine);
    vec3 across=cross(tangent,normalize(cameraPosition-position));
    across=normalize(across+vec3(.000001));
    vec3 center=position+tangent*uv.x*min(style.x*.152,.48*length(tangentLine));
    vec3 p=center+across*style.x*uv.y;
    coord=uv;look=style.yz;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`;
const fragmentShader=`
  varying vec2 coord,look;
  void main(){
    float falloff=abs(coord.y);
    float edge=1.-falloff;
    float halo=edge*edge*edge;
    float core=1.-smoothstep(.026,.139,falloff);
    float hot=1.-smoothstep(.0,.069,falloff);
    float taper=1.-.23*smoothstep(.84,1.,abs(coord.x));
    vec3 dark=mix(vec3(.034,.15,1.),vec3(.52,.113,1.),look.y);
    vec3 blue=mix(vec3(.049,.74,1.),vec3(.59,.51,1.),look.y);
    if(look.y<0.){
      dark=vec3(.85,.012,.0);blue=vec3(1.,.39,.03);
      if(look.y< -1.5){dark=vec3(.12,.29,.21);blue=vec3(.19,1.,.58);}
    }
    vec3 col=mix(dark,blue,halo);
    col=mix(col,vec3(.944,1.,1.),core);
    col+=vec3(.41)*hot;
    float opacity=min(1.,(.29*halo+.5*halo*halo+core)*look.x*taper);
    gl_FragColor=vec4(col,opacity);
  }
`;

// One stereo-correct ribbon batch for all branching bolts, rings and sparks.
// Width is in metres. No full-screen bloom pass or per-particle draw calls.
export class ArcBatch {
  constructor(scene){
    const geo=this.geo=new T.BufferGeometry(),idx=[];
    this.buffer=new T.InterleavedBuffer(new Float32Array(max*4*9),9);
    this.buffer.setUsage(T.DynamicDrawUsage);
    const uv=[];
    for(let i=0;i<max*4;i+=4){
      idx.push(i,i+1,i+2,i+2,i+1,i+3);
      uv.push(-1,-1,-1,1,1,-1,1,1);
    }
    geo.setIndex(idx);
    geo.setAttribute('position',new T.InterleavedBufferAttribute(this.buffer,3,0));
    geo.setAttribute('tangentLine',new T.InterleavedBufferAttribute(this.buffer,3,3));
    geo.setAttribute('style',new T.InterleavedBufferAttribute(this.buffer,3,6));
    geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    this.mesh=new T.Mesh(geo,new T.ShaderMaterial({
      vertexShader,fragmentShader,transparent:true,side:T.DoubleSide,
      depthWrite:false,forceSinglePass:true
    }));
    this.mesh.renderOrder=17;this.mesh.frustumCulled=false;
    scene.add(this.mesh);this.mesh.visible=false;
    this.points=Array.from({length:129},vec);this.n=0;
  }
  start(seed){
    this.n=0;this.seed=seed|0;
  }
  rand(){this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;return this.seed/4294967296;}
  line(a,b,width,brightness=1,color=0){
    if(this.n>=max||a.distanceToSquared(b)<.00000001)return;
    const data=this.buffer.array,dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
    let n=this.n++*36;
    for(let i=0;i<4;i++){
      const p=i<2?a:b;
      data[n++]=p.x;data[n++]=p.y;data[n++]=p.z;
      data[n++]=dx;data[n++]=dy;data[n++]=dz;
      data[n++]=width;data[n++]=brightness;data[n++]=color;
    }
  }
  bolt(a,b,width,roughness=.18,depth=5,brightness=1,branches=0,tint=0){
    const count=1<<depth,pts=this.points;
    pts[0].copy(a);pts[count].copy(b);
    let delta=roughness*a.distanceTo(b);
    for(let step=count;step>1;step/=2){
      for(let i=step/2;i<count;i+=step){
        const p=pts[i].lerpVectors(pts[i-step/2],pts[i+step/2],.5);
        p.x+=delta*(this.rand()-.5);p.y+=delta*(this.rand()-.5);p.z+=delta*(this.rand()-.5);
      }
      delta*=.608;
    }
    for(let i=0;i<count;i++)this.line(pts[i],pts[i+1],width*(.84+.25*this.rand()),brightness,tint);
    for(let j=0;j<branches;j++){
      const index=1+Math.floor(this.rand()*(count-2));
      const length=a.distanceTo(b)*(.07+.21*this.rand());
      const axis=segA.subVectors(b,a).normalize();
      const dx=(axis.x+this.rand()*2-1)*length/8;
      const dy=(axis.y+this.rand()*2-1)*length/8;
      const dz=(axis.z+this.rand()*2-1)*length/8;
      segA.copy(pts[index]);
      for(let k=0;k<8;k++){
        segB.set(segA.x+dx+length*(this.rand()-.5)*.18,
          segA.y+dy+length*(this.rand()-.5)*.18,segA.z+dz+length*(this.rand()-.5)*.18);
        this.line(segA,segB,width*(.48-.038*k),brightness*(1-k*.088),.35);
        segA.copy(segB);
      }
    }
  }
  end(){
    this.geo.setDrawRange(0,this.n*6);
    this.mesh.visible=this.n>0;
    if(!this.n)return;
    this.buffer.clearUpdateRanges();
    this.buffer.addUpdateRange(0,this.n*36);
    this.buffer.needsUpdate=true;
  }
}
