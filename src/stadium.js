import * as T from '../vendor/three.js';
import {Fighter} from './fighters.js';
import {ArcBatch} from './arcs.js';
import {handLights} from './surfaces.js';
import {vec} from './pose.js';

const axis=vec(),a=vec(),b=vec(),c=vec(),d=vec();
const seeds=[-2.49,2.49];
const up=vec().set(0,1,0);
export function stadium(level){
  const fire=new T.InstancedMesh(new T.PlaneGeometry(1.76,1.97),
    new T.ShaderMaterial({
      uniforms:{clock:{value:0},noise:{value:level.tex.wear}},
      transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
      vertexShader:`varying vec2 coord;
        varying float variant;
        void main(){
          coord=uv;
          vec3 origin=instanceMatrix[3].xyz;
          variant=origin.z+origin.x;
          vec3 side=normalize(cross(vec3(0.,1.,0.),cameraPosition-origin));
          vec3 here=origin+side*position.x+vec3(0.,position.y,0.);
          gl_Position=projectionMatrix*viewMatrix*vec4(here,1.);
        }`,
      fragmentShader:`varying vec2 coord;
        varying float variant;
        uniform sampler2D noise;
        uniform float clock;
        void main(){
          vec2 q=coord-.5;
          q.y+=.335;
          float t=clock+variant;
          vec2 flow=vec2(q.x*.24,(q.y-t*.63)*.16);
          float f=texture2D(noise,flow).r-.5;
          float k=texture2D(noise,flow*2.7+vec2(t*.097,0.)).r-.5;
          float r=length(vec2(q.x,q.y-.17));
          float g=max(.0,1.-2.11*r);
          float dist=abs(q.x+(k*.25+sin(13.*q.y+t*4.1)*.08+f*.42)*q.y);
          float field=(.217+.105*f+.064*k-dist)*2.28-q.y*(1.+f*1.94+k*.99);
          float alpha=smoothstep(-.076,.076,field)*smoothstep(-.025,.035,q.y);
          vec3 color=mix(vec3(1.,.178,.016),vec3(1.,.86,.23),smoothstep(-.06,.22,field));
          color+=vec3(.72,.27,.56)*smoothstep(.17,.411,field);
          gl_FragColor=vec4(color,min(1.,alpha+g*g*.57));
        }`
    }),8);
  let k=0;const m=new T.Matrix4();
  for(let j=0;j<4;j++)for(const s of seeds){
    const center=vec().set(s,2.525,-9.94).applyAxisAngle(up,j*Math.PI*.5);
    fire.setMatrixAt(k++,m.makeTranslation(center.x,center.y,center.z));
  }
  fire.frustumCulled=false;fire.renderOrder=6;
  const geo=new T.BufferGeometry(),p=[],uv=[];
  for(let i=0;i<167;i++){
    const x=(Math.random()-.5)*23,z=(Math.random()-.5)*23;
    p.push(x,Math.random()*5,z);uv.push(Math.random(),Math.random());
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const dust=new T.Points(geo,new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{clock:fire.material.uniforms.clock},
    vertexShader:`uniform float clock;varying float fade;
      void main(){
        float seed=uv.x+clock*(.048+.044*uv.y);
        vec3 p=position+vec3(sin(seed*6.28),fract(seed)*1.86,cos(seed*6.28));
        vec4 view=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*view;
        gl_PointSize=clamp(18./max(.1,-view.z),1.,6.);
        fade=sin(fract(seed)*3.14159)*.44;
      }`,
    fragmentShader:`varying float fade;void main(){gl_FragColor=vec4(1.,.73,.316,fade*(1.-smoothstep(.03,.5,length(gl_PointCoord-.5))));}`
  }));
  level.scene.add(fire,dust);
  return t=>{fire.material.uniforms.clock.value=t;};
}

// Draw the static stadium at reduced resolution behind the real articulated
// model. This gives the title a shallow depth of field without blurring the suit.
export class TitleStage{
  constructor(arena,library){
    this.arena=arena;
    this.scene=new T.Scene();this.clock=0;
    this.camera=new T.PerspectiveCamera(46,1,.026,76);
    this.champion=new Fighter('hero',library,arena.tex);
    this.scene.add(this.champion.mesh);
    this.arcs=new ArcBatch(this.scene);
    // Restrict glow to the four light sources in this shot, leaving the
    // background and interface crisp without a full-screen bloom pass.
    this.halos=[
      [2,.067,.023,.185,.235,.095,.57],[2,.191,.017,.051,.111,.111,.36],
      [1,0,.35,.229,.307,.32,.43],[5,0,-.05,.104,.42,.42,.68]
    ].map(([joint,x,y,z,w,h,intensity])=>{
      const plane=new T.Mesh(new T.PlaneGeometry(w,h),new T.ShaderMaterial({
        transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending,
        uniforms:{brightness:{value:intensity}},vertexShader:`varying vec2 coord;
          void main(){coord=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
        fragmentShader:`varying vec2 coord;uniform float brightness;
          void main(){
            float energy=pow(max(0.,1.-2.*length(coord)),2.8);
            gl_FragColor=vec4(.052,.56,1.,energy*brightness);
          }`
      }));
      plane.renderOrder=19;this.scene.add(plane);
      return {joint,origin:vec().set(x,y,z),plane,intensity};
    });
    this.rt=new T.WebGLRenderTarget(672,384,{depthBuffer:true});
    this.back=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      uniforms:{map:{value:this.rt.texture},delta:{value:new T.Vector2()}},
      depthWrite:false,depthTest:false,
      vertexShader:`varying vec2 st;void main(){st=uv;gl_Position=vec4(position.xy,1.,1.);}`,
      fragmentShader:`varying vec2 st;uniform sampler2D map;uniform vec2 delta;
        void main(){
          vec3 b=texture2D(map,st).rgb*2.;
          for(int i=0;i<10;i++){
            float rad=6.28318*float(i)/10.;
            b+=texture2D(map,st+delta*vec2(cos(rad),sin(rad))).rgb;
          }
          b/=12.;
          b=mix(vec3(dot(b,vec3(.27,.56,.17))),b,.9);
          vec2 d=st-vec2(.72,.68);
          float light=clamp(1.06-length(d)*.969,.23,.97);
          vec3 color=b*b*vec3(1.,.85,.72)*light+vec3(.028,.039,.055);
          color+=vec3(.92,.46,.121)*pow(max(0.,1.-length(st-vec2(1.06,.88))),3.);
          gl_FragColor=vec4(color,1.);
        }`
    }));
    this.back.frustumCulled=false;this.back.renderOrder=-20;this.scene.add(this.back);
  }
  resize(width,height){
    const ratio=width/height;
    this.camera.aspect=ratio;
    this.camera.fov=ratio<1?55:44;
    this.camera.setViewOffset(width,height,-width*(ratio<1?.126:.208),ratio<1?height*.156:0,width,height);
    const distance=ratio<1?Math.max(1.68,.705/ratio):1.504;
    this.camera.position.set(.078,1.393,distance);this.camera.lookAt(0,ratio<1?1.512:1.614,0);
    this.camera.updateProjectionMatrix();
    const w=Math.round(Math.min(width,820)),h=Math.round(w/ratio);
    this.rt.setSize(w,h);
    this.back.material.uniforms.delta.value.set(1.48/w,1.48/h);
    this.rebuild=true;
  }
  draw(renderer,now,moving){
    if(this.rebuild){
      this.rebuild=false;
      handLights[0].w=handLights[1].w=0;
      const camera=new T.PerspectiveCamera(54,this.camera.aspect,.1,80);
      camera.position.set(1.64,1.45,5.6);camera.lookAt(-7.2,6.187,-7);
      renderer.setRenderTarget(this.rt);
      renderer.render(this.arena.scene,camera);
      renderer.setRenderTarget(null);
    }
    const t=moving?now*.001:.782;
    this.champion.pose(t);
    this.champion.mesh.rotation.y=-.13+Math.sin(t*.46)*.042;
    this.champion.point(5,a);this.champion.point(4,b);
    a.addScaledVector(axis.subVectors(a,b),.228);
    const flash=.018+.005*Math.sin(9*t)+.002*Math.cos(31*t);
    for(const {joint,origin,plane,intensity} of this.halos){
      plane.position.copy(origin).applyMatrix4(this.champion.bones[joint]).applyMatrix4(this.champion.mesh.matrixWorld);
      plane.quaternion.copy(this.camera.quaternion);
      plane.material.uniforms.brightness.value=intensity*(joint===5?flash*55:1);
    }
    handLights[0].set(a.x-.041,a.y+.03,a.z+.073,flash);
    const arcs=this.arcs;
    arcs.start(9826+Math.floor(t*17.5));
    for(let i=0;i<6;i++){
      const k=t*3.3+i*1.047;
      c.set(Math.cos(k)*.107,.055*Math.sin(k*3),.073+.045*Math.sin(k)).add(a);
      d.set(Math.cos(k+1.35)*.106,.084*Math.sin(k+1.18),.081+.037*Math.cos(k)).add(a);
      arcs.bolt(c,d,.014,.37,4,1.25,1,.31);
    }
    for(let j of [-1,1]){
      c.copy(b);c.x+=j*.082;c.z+=.048;
      d.copy(a);d.x+=j*.063;d.z+=.052;
      arcs.bolt(c,d,.016,.197,5,1.26,2);
    }
    arcs.end();renderer.render(this.scene,this.camera);
    handLights[0].w=0;
  }
}
