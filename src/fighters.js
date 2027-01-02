import * as T from '../vendor/three.js';
import {unpack} from './level.js';
import {arcLight,handLights} from './surfaces.js';

export async function loadFighters(){
  const raw=await unpack('fighters.bin'),len=new Uint32Array(raw,0,1)[0];
  const packs=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,len)));
  let cursor=(len+7)&~3;
  function take(type,n){
    const a=new type(raw,cursor,n);cursor=(cursor+a.byteLength+3)&~3;return a;
  }
  const library={};
  for(const [name,n,indices] of packs){
    const geo=new T.BufferGeometry();
    geo.setAttribute('position',new T.BufferAttribute(take(Int16Array,3*n),3));
    geo.setAttribute('normal',new T.BufferAttribute(take(Int8Array,3*n),3,true));
    geo.setAttribute('finish',new T.BufferAttribute(take(Uint8Array,4*n),4,true));
    geo.setAttribute('bone',new T.BufferAttribute(take(Uint8Array,n),1));
    geo.setIndex(new T.BufferAttribute(take(Uint16Array,indices),1));
    // Coordinates are decoded and articulated on GPU. Use a conservative bound.
    geo.boundingSphere=new T.Sphere(new T.Vector3(0,1,0),1.87);
    library[name]=geo;
  }
  if(cursor!==raw.byteLength)throw new Error('Incomplete armor mesh');
  return library;
}

const vertexShader=`
  attribute float bone;
  attribute vec4 finish;
  uniform mat4 bones[16];
  varying vec3 P,N,localP,relative;
  varying vec4 paint;
  varying float height,occlusion;
  void main(){
    mat4 joint=bones[int(mod(bone,16.)+.5)];
    occlusion=floor(bone/16.)/15.;
    localP=position/24000.;
    vec4 a=joint*vec4(localP,1.);
    height=a.y;
    vec4 p=modelMatrix*a;
    P=p.xyz;relative=p.xyz-modelMatrix[3].xyz;
    N=mat3(modelMatrix)*mat3(joint)*normal;
    paint=vec4(finish.xyz,floor(finish.w*255.+.5));
    gl_Position=projectionMatrix*viewMatrix*p;
  }
`;
const fragmentShader=`
  varying vec3 P,N,localP,relative;
  varying vec4 paint;
  varying float height,occlusion;
  uniform sampler2D wear,probe;
  uniform vec4 arc,leftGlow,rightGlow,scar;
  uniform vec3 tint;
  uniform float flash,windup,dissolve;
  vec3 fire(vec4 source,vec3 n){
    vec3 r=source.xyz-P;
    float rr=dot(r,r)+.012;
    return vec3(.106,.51,1.64)*min(4.,source.w/rr)*(.16+.84*max(0.,dot(n,r)*inversesqrt(rr)));
  }
  vec3 film(vec3 x) {
    x=max(x,vec3(.0));
    return clamp(sqrt((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14))*1.04-.04,0.,1.);
  }
  void main(){
    vec3 v=normalize(cameraPosition-P),n=normalize(N);
    if(dot(n,v)<0.)n=-n;
    vec2 plane=localP.xy+localP.z*vec2(.73,-.71);
    vec2 wearTex=texture2D(wear,plane*2.14).rg;
    float cut=height+wearTex.r*.25-2.89*dissolve;
    if(dissolve>.0&&cut<0.)discard;
    float metallic=step(.5,paint.w)*(1.-step(1.5,paint.w));
    float patina=wearTex.g-.5;
    vec3 base=paint.rgb*paint.rgb*max(.16,1.+patina*(1.53*metallic+.48)+.5*(wearTex.r-.5));
    n=normalize(n+.063*(wearTex.r-.5)*vec3(.8,.2,-.7));
    vec3 light=normalize(vec3(-.64,.59,.48));
    vec3 back=normalize(vec3(.58,.43,-.52));
    float rim=pow(1.-max(0.,dot(v,n)),3.);
    float face=max(0.,dot(n,light));
    float edge=pow(max(0.,dot(normalize(v+light),n)),max(14.,71.+patina*68.));
    float skim=pow(max(0.,dot(normalize(v+back),n)),32.);
    vec3 r=reflect(-v,n);
    vec3 env=textureLod(probe,vec2(.5+atan(r.z,r.x)*.159155,.5-asin(clamp(r.y,-1.,1.))*.31831),1.95+patina*3.).rgb;
    vec3 amb=mix(vec3(.19,.094,.065),vec3(.43,.54,.75),n.y*.5+.5);
    vec3 color=base*(amb+vec3(1.96,1.42,.8)*face);
    color+=metallic*(env*env*3.17)*(base*.88+vec3(.042))*max(.2,1.+1.46*patina);
    color+=edge*vec3(1.,.83,.56)*(.082+metallic*2.16);
    color+=vec3(.89,.43,.125)*(skim*(.046+.98*metallic)+rim*(.043+.26*metallic+(.18+1.44*metallic)*max(0.,dot(back,n))));
    color+=rim*vec3(.058,.108,.159)*max(0.,-n.x);
    #ifdef PORTRAIT
      color*=.46+.17*wearTex.g;
      color*=mix(.49,.96,smoothstep(1.488,1.73,height)+.28*max(0.,-n.z));
      color*=mix(.61,1.22,smoothstep(.006,.79,face));
      color+=vec3(.015,.13,.23)*max(0.,dot(n,normalize(vec3(-.42,-.51,.67))))*metallic*.49;
      color+=vec3(1.,.54,.14)*max(0.,dot(back,n))*rim*(.09+1.6*metallic);
      color+=vec3(.012,.018,.026)*(.86+.32*n.y);
      color+=vec3(.048,.064,.112)*metallic*pow(max(0.,n.z*.88+n.x*.31),3.);
      if(paint.r>.3&&paint.g<.18)color*=vec3(.65,.42,.39);
    #else
      color*=.74;
    #endif
    color*=max(.106,1.-occlusion*.96);
    #ifdef PORTRAIT
      if(paint.w>8.5){
        vec2 delta=localP.zy-vec2(-.006,.058);
        float strand=atan(delta.x,delta.y)*188.;
        float f=smoothstep(.173,.35,length(delta));
        float k=.19+.15*sin(strand)+.12*cos(2.49*strand)+.61*f;
        color=color*.14+base*vec3(.82,.42,.5)*k*(1.-.21*occlusion);
        color+=vec3(.146,.036,.011)*f*f*(.72+.28*n.x);
      }
    #endif
    if(paint.w>3.5&&paint.w<4.5)color=paint.rgb*paint.rgb*3.5+paint.rgb*.76;
    if(scar.w>0.)color*=.19+.81*smoothstep(.0,scar.w,length(relative-scar.xyz)+patina*.04);
    if(arc.w>0.)color+=fire(arc,n);
    if(leftGlow.w>0.)color+=fire(leftGlow,n)*(.074+.5*metallic);
    if(rightGlow.w>0.)color+=fire(rightGlow,n);
    color+=tint*(windup*(.146+1.932*rim)+flash*.76);
    if(dissolve>.0&&cut<.094)color+=vec3(.3,1.49,3.1);
    color*=mix(.48,1.,smoothstep(-.1,.5,height));
    vec3 rgb=film(color);
    gl_FragColor=vec4(clamp((rgb-.27)*1.07+.259,0.,1.),1.);
  }
`;

const parent=[-1,0,1,1,3,4,1,6,7,0,9,10,0,12,13,1];
const xyz=[
  [0,.968,0],[0,.124,0],[0,.646,0],
  [-.294,.412,0],[0,-.333,0],[0,-.269,0],
  [.294,.412,0],[0,-.333,0],[0,-.269,0],
  [-.121,-.014,0],[0,-.425,0],[0,-.431,0],
  [.121,-.014,0],[0,-.425,0],[0,-.431,0],[0,.477,-.139]
];
const scratch=new T.Matrix4(),rot=new T.Quaternion(),one=new T.Vector3(1,1,1);
const offset=new T.Vector3(),euler=new T.Euler();
const tone={minotaur:0xff5310,bot:0xc561ff,oracle:0x62ffcf,knight:0xff8623,soldier:0xff561a,hero:0x56d8ff};
export class Fighter {
  constructor(kind,library,tex){
    this.kind=kind;
    this.bones=parent.map(()=>new T.Matrix4());
    this.uni={
      bones:{value:this.bones},wear:{value:tex.wear},probe:{value:tex.env0},
      arc:{value:arcLight},leftGlow:{value:handLights[0]},rightGlow:{value:handLights[1]},
      flash:{value:0},windup:{value:0},dissolve:{value:0},tint:{value:new T.Color(tone[kind])},
      scar:{value:new T.Vector4(0,0,0,0)}
    };
    this.mesh=new T.Mesh(library[kind],new T.ShaderMaterial({
      vertexShader,fragmentShader,uniforms:this.uni,defines:kind==='hero'?{PORTRAIT:1}:{}
    }));
    this.mesh.name=kind;
    this.mesh.scale.setScalar(kind==='minotaur'?1.23:kind==='soldier'?.924:kind==='knight'?1.048:1);
    this.pose(0);
  }
  bone(i,x=0,y=0,z=0,dx=0,dy=0,dz=0){
    const origin=xyz[i];
    offset.set(origin[0]+dx,origin[1]+dy,origin[2]+dz);
    rot.setFromEuler(euler.set(x,y,z,'YXZ'));
    scratch.compose(offset,rot,one);
    if(i)this.bones[i].multiplyMatrices(this.bones[parent[i]],scratch);
    else this.bones[0].copy(scratch);
  }
  point(i,target){
    this.mesh.updateWorldMatrix(true,false);
    return target.setFromMatrixPosition(this.bones[i]).applyMatrix4(this.mesh.matrixWorld);
  }
  pose(t,step=0,walk=0,ready=0,attack=0,stagger=0,death=0){
    const hero=this.kind==='hero',monster=this.kind==='minotaur',oracle=this.kind==='oracle';
    const breath=Math.sin(t*2.29),stride=Math.sin(step)*walk;
    const bob=(.5-.5*Math.cos(step*2))*.046*walk;
    this.uni.dissolve.value=Math.max(0,death*1.29-.22);
    this.uni.flash.value=stagger;this.uni.windup.value=ready;
    if(this.kind==='bot'){
      this.bone(0,.06*breath+ready*.17,0,.067*Math.cos(t*2.8),0,.266+.093*Math.sin(t*3.65),-.14*attack);
      this.bone(1);this.bone(2,-.07*breath,.1*Math.cos(t*2),0,0,-.677,0);
      this.bone(3,0,.14,-.24-ready*.4,.06,-.45);
      this.bone(6,0,-.14,.24+ready*.4,-.06,-.45);
      this.bone(15,0,0,t*.92,0,-.61,-.097);
      return;
    }
    const low=monster?.13:oracle?-.065:0;
    this.bone(0,-.087*stagger-death*.76,.098*stride,death*.64,0,-bob-low+.009*breath+(oracle?.064*Math.sin(2.5*t):0),0);
    this.bone(1,(hero?.035:monster?.251:.097)+.016*breath+.148*ready+.253*attack-.24*stagger,
      hero?-.267+breath*.014:-.173*stride-.613*ready+.589*attack,.049*stride,0,.012*breath);
    this.bone(2,hero?.122+.025*breath:-.046-.062*stride-.081*attack,hero?-.289+.057*Math.sin(t*.72):.104*stride+.283*ready,0,0,0,monster?.061:0);
    this.bone(15,.128+.044*breath+.26*walk,0,.033*Math.sin(1.27*t));
    for(const s of [-1,1]){
      const j=s<0?3:6,l=s<0?9:12;
      const sweep=stride*s;
      if(hero){
        if(s===-1){
          this.bone(j,-.347+.04*breath-1.17*attack,.219+.25*attack,-.447+.271*attack);
          this.bone(j+1,-2.02+.04*breath+1.805*attack,-.25,.067);
          this.bone(j+2,.096,.31,-.04);
        }else{
          this.bone(j,-.046,.184,.273);
          this.bone(j+1,-.38,.2,.041);
          this.bone(j+2);
        }
      }else if(oracle){
        this.bone(j,-.477-ready,.26*s,(.68+ready*.31)*s);
        this.bone(j+1,-.738-.47*ready+.49*attack);
        this.bone(j+2,.38);
      }else{
        const strike=s<0||monster;
        const raise=strike?ready*1.96+.948*attack:0;
        this.bone(j,(monster?-.234:-.34)+.316*sweep-.73*raise,.1*s,(monster?.495:.312)*s-.22*raise,monster?.065*s:0);
        this.bone(j+1,strike?-.516-.818*ready+.377*attack:-.887+attack*.461,.027*s);
        this.bone(j+2,strike?.123-.616*ready:.98);
      }
      const bent=Math.max(0,-Math.cos(step)*s)*walk;
      const bend=monster?.43:0;
      this.bone(l,-.137-.526*sweep-bend,0,(.138+.048*walk)*s);
      this.bone(l+1,.224+.692*bent+bend*1.73);
      this.bone(l+2,-.089+.36*sweep-.26*bent-bend*.77,s*.097,-.112*s);
    }
  }
  dispose(){this.mesh.material.dispose();this.mesh.removeFromParent();}
}
