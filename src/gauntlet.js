import * as T from '../vendor/three.js';

// The bracer is an indexed shell in palm coordinates, batched as a single
// mesh. Its inset, rim, cuff, wing plates and rivets share the hand transform.
const p=[],faces=[],colors=[],metal=[];
const gold=0xd8a455,highlight=0xffdd93,brass=0x915931,night=0x283947,blue=0x111c29;
function at(x,y,z,c,m=1){
  p.push(x*.001,y*.001,z*.001);
  colors.push((c>>16)/255,((c>>8)&255)/255,(c&255)/255);
  metal.push(m);return metal.length-1;
}
function sleeve(rows,color,m=1){
  const n=18;
  let start=metal.length;
  for(const [y,w,d] of rows){
    for(let i=0;i<n;i++){
      const t=i*Math.PI*2/n;
      at(Math.cos(t)*w,y,Math.sin(t)*d,color,m);
    }
    if(start<metal.length-n){
      const a=metal.length-n;
      for(let i=0;i<n;i++){
        const k=a+i,j=a+(i+1)%n;
        faces.push(k-n,k,j,j,j-n,k-n);
      }
    }
  }
}
function medallion(x,y,rings,color,m=1,n=16){
  let start=metal.length;
  for(const [z,radius] of rings){
    for(let i=0;i<n;i++){
      const t=i*Math.PI*2/n;
      at(x+Math.cos(t)*radius,y+Math.sin(t)*radius,z,color,m);
    }
    if(start<metal.length-n){
      const a=metal.length-n;
      for(let i=0;i<n;i++){
        const k=a+i,j=a+(i+1)%n;
        faces.push(k-n,k,j,j,j-n,k-n);
      }
    }
  }
}
function plate(coords,color,m=1,s=1){
  const i=metal.length;
  for(const [x,y,z] of coords)at(s*x,y,z,color,m);
  for(let k=1;k<coords.length-1;k++)faces.push(i,i+k,i+k+1);
}
sleeve([[-85,34,25],[-80,36,28],[-64,34,26],[-48,32,24],[-42,28,19]],night);
sleeve([[-68,35,28],[-66,37,29],[-56,36,28],[-53,34,27]],0x8e211c,0);
for(const y of [-81,-70,-54]){
  const w=y===-54?35:37;
  sleeve([[y-2,w-1,w-9],[y-1,w,w-8],[y+1,w,w-8],[y+2,w-2,w-10]],gold);
}
for(const s of [-1,1]){
  plate([[0,-43,-24],[31,-12,-16],[35,18,-12],[23,33,-15],[0,35,-19]],night,1,s);
  for(let i=0;i<3;i++){
    const y=-15+9*i,x=30+i*2;
    plate([[12,y,-26],[x-1,y+6,-17],[x,y+14,-15],[14,y+7,-25]],i===2?brass:blue,1,s);
    plate([[12,y,-26.6],[x-1,y+6,-17.6],[x,y+9,-17.3],[12,y+2,-26.6]],gold,1,s);
  }
  for(let j=0;j<3;j++)medallion(23*s,j*9-10,[[-18,1.75],[-22,1.4],[-22.5,0]],highlight,1,6);
}
medallion(0,0,[[-17,19],[-23,20],[-26,17],[-27,14]],gold);
medallion(0,0,[[-26,15.8],[-28,14],[-28,0]],blue);
medallion(0,0,[[-28,13.3],[-28.25,12.5]],brass);
plate([[4,11,-28.6],[-7,-1,-28.6],[-1,-1,-28.6]],0x73ecff,2);
plate([[4,11,-28.6],[-1,-1,-28.6],[1,1,-28.6]],0x73ecff,2);
plate([[-4,-11,-28.6],[7,1,-28.6],[1,1,-28.6]],0x73ecff,2);
plate([[-4,-11,-28.6],[1,1,-28.6],[-1,-1,-28.6]],0x73ecff,2);
const shell=new T.BufferGeometry();
shell.setAttribute('position',new T.Float32BufferAttribute(p,3));
shell.setAttribute('pigment',new T.Float32BufferAttribute(colors,3));
shell.setAttribute('metal',new T.Float32BufferAttribute(metal,1));
shell.setIndex(faces);shell.computeVertexNormals();
export function bracer(){
  const m=new T.Mesh(shell,new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{level:{value:0}},
    vertexShader:`attribute vec3 pigment;attribute float metal;
    varying vec3 n,p,c;varying float finish;
    void main(){
      p=(modelMatrix*vec4(position,1.)).xyz;
      n=mat3(modelMatrix)*normal;
      c=pigment;finish=metal;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`,
    fragmentShader:`varying vec3 n,p,c;varying float finish;uniform float level;
    void main(){
      vec3 v=normalize(cameraPosition-p),N=normalize(n);
      if(dot(N,v)<0.)N=-N;
      vec3 l=normalize(vec3(-.44,.79,.49));
      float rim=pow(1.-max(0.,dot(N,v)),2.);
      vec3 base=c*(.74+.42*max(0.,dot(l,N))+.18*N.y);
      vec3 col=base+vec3(1.,.87,.69)*(.61*pow(max(0.,dot(normalize(l+v),N)),25.)+.14*rim)*finish;
      col+=level*vec3(.04,.34,.77)*(.56+rim);
      if(finish>1.5)col=vec3(.24+.61*level,.97,1.);
      gl_FragColor=vec4(col,1.);
    }`
  }));
  m.visible=false;m.matrixAutoUpdate=false;m.frustumCulled=false;
  return m;
}
