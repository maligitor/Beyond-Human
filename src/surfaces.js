import * as T from '../vendor/three.js';

// Shared by all batches. W holds the instantaneous energy, or zero when idle.
export const arcLight=new T.Vector4(0,0,0,0);
export const handLights=[new T.Vector4(0,0,0,0),new T.Vector4(0,0,0,0)];

// Linear light is stored as sqrt(irradiance) / 2. The two colour passes share
// the same transfer curve. No full-screen compositor, live shadow map or HDR buffer.
const vertexShader = `
  attribute vec4 finish;
  attribute vec3 irradiance;
  varying vec3 vP, vN, vLight;
  varying vec4 vPaint;
  varying vec2 vUV;
  void main() {
    vec4 P=modelMatrix*vec4(position,1.);
    vP=P.xyz;
    vN=mat3(modelMatrix)*normal;
    vPaint=vec4(finish.xyz, floor(finish.w*255.+.5));
    vLight=irradiance*irradiance*4.;
    vUV=uv;
    gl_Position=projectionMatrix*viewMatrix*P;
  }
`;
const fragmentShader = `
  varying vec3 vP,vN,vLight;
  varying vec4 vPaint;
  varying vec2 vUV;
  uniform sampler2D lightAtlas, wear, deck, labels, probe, foliage;
  uniform vec3 probePosition, roomMin, roomMax;
  uniform vec4 flash, leftGlow, rightGlow;
  vec3 radiance(vec4 source,vec3 norm){
    vec3 d=source.xyz-vP;
    float dd=dot(d,d)+.009;
    float power=source.w*(.22+.78*max(0.,dot(norm,d)*inversesqrt(dd)))/dd;
    return vec3(.108,.48,1.35)*min(5.,power);
  }
  const vec3 SUN=vec3(-.549,.669,.499);
  #ifdef ARENA
    const vec3 HAZE=vec3(1.068,.695,.405);
  #else
    const vec3 HAZE=vec3(.57,.732,.866);
  #endif
  vec3 film(vec3 x) {
    x=max(x,vec3(0.));
    vec3 t=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14);
    return clamp(sqrt(t)*1.04-.04,0.,1.);
  }
  vec3 reflected(vec3 r,float lod) {
    vec3 box=mix(roomMin,roomMax,step(vec3(0),r));
    vec3 hit=(box-vP)/(r+vec3(.000001));
    r=normalize(vP+r*max(0.,min(hit.x,min(hit.y,hit.z)))-probePosition);
    vec2 t=vec2(.5+atan(r.z,r.x)*.159155,.5-asin(clamp(r.y,-1.,1.))*.31831);
    vec3 b=textureLod(probe,t,lod).rgb;
    return b*b*4.;
  }
  void main(){
    vec3 eye=cameraPosition-vP;
    float dist=max(.001,length(eye));
    vec3 V=eye/dist, N=normalize(vN);
    float grazing=1.-clamp(dot(N,V),0.,1.);
    float fresnel=grazing*grazing*grazing*grazing*grazing;
    float kind=floor(vPaint.a+.5);
    vec3 base=vPaint.rgb;
    vec3 irradiance=vLight;
    #ifdef MOBILE_PROP
      vec3 diffuse=vec3(.295,.38,.46)+.13*N.y+max(0.,dot(N,SUN))*vec3(.84,.757,.623);
      irradiance=mix(diffuse,clamp(vLight,.21,1.25),.29);
    #endif
    float alpha=1.;
    vec3 rgb;
    #ifdef GLASS
      vec3 env=reflected(reflect(-V,N),1.3);
      rgb=mix(vec3(.048,.142,.186),env,.58);
      alpha=.13+fresnel*.52;
    #elif defined(LEAF)
      vec4 leaf=texture2D(foliage,vUV);
      if(leaf.a<.47)discard;
      vec3 ink=leaf.rgb*base;
      vec3 transmitted=max(irradiance,vec3(.24,.31,.24))+.21*abs(dot(N,SUN));
      vec3 lit=ink*ink*transmitted;
      rgb=mix(lit,vec3(dot(lit,vec3(.27,.59,.14))),.14);
    #elif defined(LABEL)
      vec4 d=texture2D(labels,vUV);
      if(d.a<.46)discard;
      vec3 ink=d.rgb*base;
      #ifdef ARENA
        irradiance=vec3(.55,.46,.39)+max(.0,dot(N,SUN))*vec3(1.61,1.14,.76);
        if(vP.y<.05)irradiance*=.64;
      #endif
      rgb=ink*ink*(kind==4.?vec3(1.12):max(irradiance,vec3(.22,.27,.31)));
    #else
      if(vUV.x>0.){
        vec3 lm=texture2D(lightAtlas,vUV).rgb;
        irradiance=lm*lm*4.;
      }
      vec2 plane=abs(N.y)>.71?vP.xz:(abs(N.x)>.71?vP.zy:vP.xy);
      vec2 patina=texture2D(wear,plane*(kind==6.?.26:.53)).rg-.5;
      float speck=patina.x, marks=patina.y;
      float metalness=.0, rough=.62, refl=.057;
      float variation=speck*.16+marks*.115;
      if(kind==1.){
        metalness=.76;rough=.31;refl=.58;variation=marks*.46;
      }else if(kind==2.){
        refl=.012;rough=.9;
      }else if(kind==3.){
        refl=.218;rough=.145;variation=marks*.14;
      }else if(kind==5.){
        rough=.95;refl=.01;variation=speck*.98;
        #ifdef ARENA
          variation+=texture2D(wear,plane*.122).y*.69-.47+marks*.92;
          base*=mix(vec3(.56,.42,.31),vec3(1.),smoothstep(0.,.43,vP.y));
        #endif
      }else if(kind==6.){
        #ifdef ARENA
          vec3 sand=texture2D(deck,vP.xz*.31).rgb;
          float packedSand=texture2D(deck,vP.zx*.0725).g;
          float abrasion=texture2D(wear,vP.zx*.152).r;
          base=vec3(.32,.258,.185)+sand*vec3(.732,.619,.532);
          base*=.836+(packedSand-.5)*.59+abrasion*.21;
          rough=.94;refl=.012;variation=speck*.33;
          N=normalize(N+vec3(speck,0.,marks)*.143);
        #else
        float tile=texture2D(deck,vP.xz*.5).r;
        variation=speck*.44+marks*.23;
        base*=tile*1.545;
        rough=.285+marks*.44;refl=.13;
        N=normalize(N+vec3(speck,0.,marks)*.046);
        #endif
      }else if(kind==7.){
        refl=.05;rough=.47;variation=speck*.49;
        irradiance=max(irradiance,vec3(.38,.48,.36));
      }else if(kind==9.){rough=.43;refl=.125;}
      base*=max(.12,1.+variation);
      vec3 albedo=base*base;
      vec3 reflectedColor=reflected(reflect(-V,N),clamp(rough*6.+marks*2.,.75,6.));
      float strength=refl+(1.-refl)*fresnel*(1.-rough*.64);
      vec3 indirect=reflectedColor*strength*mix(vec3(1),base,metalness);
      vec3 H=normalize(SUN+V);
      float sunPower=clamp((irradiance.r-.43)*2.5,0.,1.);
      float s=pow(max(dot(H,N),.0),max(7.,(1.-rough)*(1.-rough)*290.));
      vec3 highlight=vec3(1.,.845,.646)*s*sunPower*((1.-rough)*.86+refl*4.);
      rgb=albedo*irradiance*(1.-metalness*.63)+indirect+highlight;
      if(kind==4.)rgb=vPaint.rgb*vPaint.rgb*2.29;
    #endif
    if(flash.w>0.)rgb+=radiance(flash,N);
    if(leftGlow.w>0.)rgb+=radiance(leftGlow,N);
    if(rightGlow.w>0.)rgb+=radiance(rightGlow,N);
    #ifdef ARENA
      rgb*=vec3(1.14,.951,.814);
      float haze=min(.263,dist*(.00162+.000090*dist));
    #else
      float haze=min(.53,dist*(.0022+.000152*dist));
    #endif
    vec3 result=film(mix(rgb,HAZE,haze)*.958);
    gl_FragColor=vec4(result,alpha);
  }
`;

const centres = [[0,3.5,0],[0,2.9,-14],[14,2.9,0],[0,2.9,14],[-14,2.9,0]];
const probes = [[-2.8,1.9,3.3],[0,1.9,-12.5],[12.5,1.9,0],[0,1.9,12.5],[-12.5,1.9,0]];
export function finishMaterial(tex, zone, pass, movable=false) {
  const middle = new T.Vector3(...centres[zone]);
  const extents=new T.Vector3(zone?6.1:8.1,zone?2.94:3.54,zone?6.1:8.1);
  if(tex.arena){middle.set(0,8,0);extents.set(18,8,18);}
  const glass=pass==='glass', decal=pass==='decal', leaf=pass==='foliage';
  return new T.ShaderMaterial({
    vertexShader,fragmentShader, name:'Helix '+pass,
    defines:{...(tex.arena?{ARENA:1}:{}),...(glass?{GLASS:1}:decal?{LABEL:1}:leaf?{LEAF:1}:{}),...(movable?{MOBILE_PROP:1}:{})},
    uniforms:{
      flash:{value:arcLight},leftGlow:{value:handLights[0]},rightGlow:{value:handLights[1]},
      lightAtlas:{value:tex.light},wear:{value:tex.wear},deck:{value:tex.deck},
      labels:{value:tex.labels},foliage:{value:tex.foliage},probe:{value:tex['env'+zone]},
      roomMin:{value:middle.clone().sub(extents)},roomMax:{value:middle.clone().add(extents)},
      probePosition:{value:new T.Vector3(...probes[zone])}
    },
    transparent:glass,depthWrite:!glass,
    polygonOffset:decal,polygonOffsetFactor:decal?-1:0,polygonOffsetUnits:decal?-1:0,
    side:(glass||leaf)?T.DoubleSide:T.FrontSide,forceSinglePass:true
  });
}

export function skyDome(map,warm=false){
  const sky=new T.Mesh(new T.SphereGeometry(52,64,32),new T.ShaderMaterial({
    uniforms:{panorama:{value:map}},defines:warm?{ARENA:1}:{},
    side:T.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 dir;
      void main(){
        dir=position;
        gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
        gl_Position.z=gl_Position.w;
      }
    `,
    fragmentShader:`
      varying vec3 dir;
      uniform sampler2D panorama;
      void main(){
        vec3 d=normalize(dir);
        float u=atan(d.z,d.x)*.15915494+.217552;
        float e=asin(clamp(d.y,-1.,1.));
        // Slightly elevate the distant mountain line, fading to no offset at the sun.
        float v=.5-e*.31831-.052*(1.-smoothstep(.08,.72,e));
        vec3 sky=texture2D(panorama,vec2(u,clamp(v*1.560976,.0,.999))).rgb;
        sky=mix(sky,vec3(.735,.819,.854),.18*(1.-smoothstep(-.1,.39,e)));
        #ifdef ARENA
          float toward=max(0.,dot(d,normalize(vec3(-.55,.67,.5))));
          sky=mix(vec3(.991,.672,.41),sky*vec3(1.05,.998,.92),smoothstep(.025,.79,d.y));
          sky+=vec3(1.,.76,.38)*(.44*pow(toward,16.)+2.5*pow(toward,340.));
        #endif
        gl_FragColor=vec4(sky,1.);
      }
    `
  }));
  sky.name='Alpine sky';sky.renderOrder=8;sky.frustumCulled=false;
  return sky;
}
