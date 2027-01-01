// Offline geometry compiler. Dimensions are metres, Y is up, the front of a prop faces +Z.
import * as T from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';

export const pi=Math.PI, tau=pi*2, half=pi/2, sides=[-1,1], v=(...a)=>new T.Vector3(...a);
let seed=37;
export function rand(min=0,max=1) { seed=(1664525*seed+1013904223)>>>0;return min+(max-min)*(seed/4294967296); }
export const metal=(color)=>[color,1], rubber=(color)=>[color,2], gloss=(color)=>[color,3],
  glow=(color)=>[color,4], slab=(color)=>[color,5], floor=(color)=>[color,6],
  plant=(color)=>[color,7], glass=(color)=>[color,8], satin=(color)=>[color,9];
export const C={
  snow:0xeaece7, ivory:0xd7dad4, cool:0xb3bfc4, smoke:0x79888f, mid:0x63727b,
  grey:0x475664, plate:metal(0x70818b), steel:metal(0x9eaaad), chrome:metal(0xdddedb),
  navy:0x263743, slate:0x354550, dark:0x202e37, carbon:rubber(0x192127), seal:rubber(0x0e161c),
  black:gloss(0x0c161d), blackMetal:metal(0x24333b), light:glow(0xeaffff), ice:glow(0x95e6ff), led:glow(0x62e4ff),
  lime:glow(0x83ffc2), alert:glow(0xff6623), sun:glow(0xffb55d), gold:metal(0xe3a85b), orange:0xfa6020,
  amber:0xf2a82b, red:0xcd452b, blue:0x298799, teal:0x229287, window:glass(0x6594a4),
  concrete:slab(0x9aa6a7), whiteWall:slab(0xd3d6cf), deck:floor(0x88939b)
};
export const batches=new Map(), charts=[], lights=[], blockers=[], animations={}, landmarks=[];
let m=new T.Matrix4(), zone=0, cluster='shell', dynamic='', shadows=true;
let regions={};
export function setDecals(rects){regions=rects;}
export function group(position,rotation,build,scale=[1,1,1]){
  const keep=m;
  const q=rotation?.isQuaternion?rotation:new T.Quaternion().setFromEuler(new T.Euler(...(Array.isArray(rotation)?rotation:[0,rotation||0,0]),'YXZ'));
  m=keep.clone().multiply(new T.Matrix4().compose(v(...position),q,v(...scale)));
  build();m=keep;
}
export function section(wing,name,fn) {
  const z=zone,k=cluster;zone=wing;cluster=name;fn();zone=z;cluster=k;
}
export function animate(name,position,type,rate,fn,extra={}) {
  group(position,0,()=>{
    const prev=dynamic;dynamic=name;
    animations[name]={origin:v().applyMatrix4(m).toArray(),type,rate,zone,...extra};
    fn();dynamic=prev;
  });
}
export function noShadow(fn) {const was=shadows;shadows=false;fn();shadows=was;}
export function light(pos,hex,power,range=3) {
  const p=v(...pos).applyMatrix4(m),color=new T.Color(hex).multiplyScalar(power);
  lights.push([...p.toArray(),...color.toArray(),range]);
}
export function block(x,z,w,d=w) {
  const a=v(x,0,z).applyMatrix4(m),e=m.elements;
  blockers.push([a.x,a.z,Math.abs(w*e[0])+Math.abs(d*e[8]),Math.abs(w*e[2])+Math.abs(d*e[10])].map(n=>+n.toFixed(3)));
}
export function circleBlock(x,z,r) {
  const a=v(x,0,z).applyMatrix4(m);blockers.push([+a.x.toFixed(3),+a.z.toFixed(3),r]);
}
export function marker(name,pos) { landmarks.push({name,point:v(...pos).applyMatrix4(m).toArray()}); }
function getBatch(mat,pass) {
  let [color,kind]=Array.isArray(mat)?mat:[mat,0];
  pass??=kind===8?'glass':'solid';
  if(!Number.isInteger(color))throw Error('No surface '+String(mat));
  const key=[zone,cluster,dynamic,pass].join('/');
  if(!batches.has(key))batches.set(key,{zone,cluster,dynamic,pass,pos:[],norm:[],paint:[],uv:[],index:[],casts:[]});
  const b=batches.get(key);
  return {b,paint:[(color>>16)&255,(color>>8)&255,color&255,kind],cast:shadows&&pass==='solid'&&!dynamic&&kind!==4};
}

export function geometry(geo,mat,position=[0,0,0],rotation=[0,0,0],scale=[1,1,1],double=false){
  group(position,rotation,()=>{
    const {b,paint,cast}=getBatch(mat),base=b.pos.length/3;
    const p=geo.attributes.position,n=geo.attributes.normal;
    const normal=new T.Matrix3().getNormalMatrix(m);
    const pt=v(),nv=v();
    for(let i=0;i<p.count;i++){
      pt.fromBufferAttribute(p,i).applyMatrix4(m);nv.fromBufferAttribute(n,i).applyNormalMatrix(normal);
      b.pos.push(pt.x,pt.y,pt.z);b.norm.push(nv.x,nv.y,nv.z);b.paint.push(...paint);b.uv.push(0,0);
    }
    const ind=geo.index?.array;
    for(let i=0;i<(ind?.length??p.count);i+=3){
      const a=(ind?ind[i]:i)+base,f=(ind?ind[i+1]:i+1)+base,c=(ind?ind[i+2]:i+2)+base;
      b.index.push(a,f,c);b.casts.push(+cast);
      if(double){b.index.push(c,f,a);b.casts.push(0);}
    }
  },scale);
}

const faceAxes=[
  [[0,0,-1],[0,1,0],[1,0,0]], [[0,0,1],[0,1,0],[-1,0,0]],
  [[1,0,0],[0,0,-1],[0,1,0]], [[1,0,0],[0,0,1],[0,-1,0]],
  [[1,0,0],[0,1,0],[0,0,1]], [[-1,0,0],[0,1,0],[0,0,-1]]
];
function quad(p,u,w,mat,density,rect,pass){
  const {b,paint,cast}=getBatch(mat,pass),i=b.pos.length/3;
  const n=v().crossVectors(u,w).normalize();
  const points=[p,p.clone().add(u),p.clone().add(u).add(w),p.clone().add(w)];
  for(const a of points){b.pos.push(a.x,a.y,a.z);b.norm.push(n.x,n.y,n.z);b.paint.push(...paint);}
  b.index.push(i,i+1,i+2,i,i+2,i+3);b.casts.push(+cast,+cast);
  if(rect){
    const [x,y,r,t]=rect;
    b.uv.push(x,t,r,t,r,y,x,y);
  }else{
    b.uv.push(0,0,0,0,0,0,0,0);
    if(!dynamic&&cast&&density&&u.length()*w.length()>.16&&Math.min(u.length(),w.length())>.082){
      charts.push({p:p.toArray(),u:u.toArray(),v:w.toArray(),b,i,
        area:u.length()*w.length(),width:u.length()*density,height:w.length()*density});
    }
  }
}
// Faces are ordered +X, -X, +Y, -Y, +Z, -Z. Omitting invisible faces saves fill and bake space.
export function box(x,y,z,W,H,D,mat=C.ivory,bevel=0,density=1,mask=63){
  if(bevel>0){
    geometry(new RoundedBoxGeometry(W,H,D,1,bevel),mat,[x,y,z]);return;
  }
  const s=v(W,H,D),c=v(x,y,z);
  for(let k=0;k<6;k++){
    if(!(mask&(1<<k)))continue;
    const [a,b,n]=faceAxes[k],u=v(...a).multiply(s),w=v(...b).multiply(s);
    const p=v(...n).multiply(s).sub(u).sub(w).multiplyScalar(.5).add(c).applyMatrix4(m);
    const basis=new T.Matrix3().setFromMatrix4(m);u.applyMatrix3(basis);w.applyMatrix3(basis);
    quad(p,u,w,mat,density);
  }
}
export function panel(x,y,z,W,H,mat=C.ivory,density=1) {box(x,y,z,W,H,0,mat,0,density,16);}
export function flat(x,y,z,W,D,mat=C.ivory,density=1) {box(x,y,z,W,0,D,mat,0,density,4);}
export function decal(name,x,y,z,W,H,mat=0xffffff,rot=0){
  if(!regions[name])throw Error('Missing decal '+name);
  group([x,y,z],rot,()=>{
    const basis=new T.Matrix3().setFromMatrix4(m);
    quad(v(-W/2,-H/2,0).applyMatrix4(m),v(W,0,0).applyMatrix3(basis),v(0,H,0).applyMatrix3(basis),mat,0,regions[name],'decal');
  });
}
export function floorMark(name,x,z,W,D,mat=0xffffff,yaw=0,y=.007){decal(name,x,y,z,W,D,mat,[-half,yaw,0]);}
export function cylinder(x,y,z,top,bottom,height,mat=C.steel,n=16,rotation=0,open=false) {
  geometry(new T.CylinderGeometry(top,bottom,height,n,1,open),mat,[x,y,z],rotation);
}
export function disc(x,y,z,r,height,mat=C.steel,n=20,rot=0){cylinder(x,y,z,r,r,height,mat,n,rot);}
export function axis(x,y,z,r,width,mat=C.steel,n=16){disc(x,y,z,r,width,mat,n,[0,0,half]);}
export function lens(x,y,z,r,width,mat=C.steel,n=16){disc(x,y,z,r,width,mat,n,[half,0,0]);}
export function sphere(x,y,z,rx,ry,rz,mat=C.steel,n=12,l=8,rotation=0){
  geometry(new T.SphereGeometry(1,n,l),mat,[x,y,z],rotation,[rx,ry,rz]);
}
export function ring(x,y,z,r,tube,mat=C.steel,n=36,rotation=[half,0,0],s=6,arc=tau){
  geometry(new T.TorusGeometry(r,tube,s,n,arc),mat,[x,y,z],rotation);
}
export function band(x,y,z,inner,outer,mat=C.steel,n=48,rot=[-half,0,0],start=0,arc=tau) {
  geometry(new T.RingGeometry(inner,outer,n,1,start,arc),mat,[x,y,z],rot);
}
export function link(p1,p2,r,mat=C.steel,n=10,r2=r){
  const a=v(...p1),b=v(...p2),ab=b.clone().sub(a);
  const q=new T.Quaternion().setFromUnitVectors(v(0,1,0),ab.clone().normalize());
  geometry(new T.CylinderGeometry(r2,r,ab.length(),n),mat,a.lerp(b,.5).toArray(),q);
}
export function beam(p1,p2,w,d,mat=C.ivory,bevel=0,density=1) {
  const a=v(...p1),b=v(...p2),ab=b.clone().sub(a);
  const q=new T.Quaternion().setFromUnitVectors(v(0,1,0),ab.clone().normalize());
  group(a.lerp(b,.5).toArray(),q,()=>box(0,0,0,w,ab.length(),d,mat,bevel,density));
}
export function cable(points,r,mat=C.carbon,n=12,s=6){
  const curve=new T.CatmullRomCurve3(points.map(a=>v(...a)));
  geometry(new T.TubeGeometry(curve,n,r,s,false),mat);
}
// Profiled shells allow a controlled number of polygons for armour, housings and furniture.
// A row is [height, half-width, half-depth, centre-z, centre-x, superellipse exponent].
export function shell(rows,mat,n=12,cap=true,arc=tau,start=0) {
  const pts=[],index=[];
  for(const [y,w,d,z=0,x=0,k=.72] of rows){
    for(let j=0;j<=n;j++){
      const a=start+arc*j/n,s=Math.sin(a),c=Math.cos(a);
      pts.push(x+w*Math.sign(s)*Math.pow(Math.abs(s),k),y,z+d*Math.sign(c)*Math.pow(Math.abs(c),k));
    }
  }
  for(let j=0;j<rows.length-1;j++)for(let k=0;k<n;k++){
    const a=j*(n+1)+k,b=a+n+1;
    index.push(a,a+1,b,b,a+1,b+1);
  }
  if(cap)for(const j of [0,rows.length-1]){
    const s=pts.length/3,a=j*(n+1)*3;
    pts.push(...pts.slice(a,a+3*(n+1)));
    for(let k=1;k<n;k++)index.push(...(j?[s,s+k,s+k+1]:[s,s+k+1,s+k]));
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));geo.setIndex(index);geo.computeVertexNormals();
  if(arc===tau){
    const normals=geo.attributes.normal;
    for(let j=0;j<rows.length;j++){
      const a=j*(n+1),avg=v().fromBufferAttribute(normals,a).add(v().fromBufferAttribute(normals,a+n)).normalize();
      normals.setXYZ(a,...avg.toArray());normals.setXYZ(a+n,...avg.toArray());
    }
  }
  geometry(geo,mat);
}
export function arcWall(x,y,z,r,height,mat,n=32,start=0,arc=tau){
  geometry(new T.CylinderGeometry(r,r,height,n,1,true,start,arc),mat,[x,y,z]);
}
export function mesh(points,indices,mat,double=false){
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));g.setIndex(indices);g.computeVertexNormals();
  geometry(g,mat,[0,0,0],0,[1,1,1],double);
}

// A curved set of two-sided botanical cards. The leaf opacity also enters the baked shadows.
export function leaves(type,centres,right,color=0xffffff,shade=true){
  const {b,paint}=getBatch(plant(color),'foliage'),base=b.pos.length/3;
  const vec=v(...right),matrix=new T.Matrix3().getNormalMatrix(m);
  const [x,y,w,h]=regions['foliage'+type];
  for(let k=0;k<centres.length;k++){
    const a=v(...centres[k]),d=v(...centres[Math.min(centres.length-1,k+1)]).sub(v(...centres[Math.max(0,k-1)]));
    const n=v().crossVectors(vec,d).normalize().applyNormalMatrix(matrix);
    if(n.y<0)n.multiplyScalar(-1);
    for(let j=0;j<=1;j++){
      const p=a.clone().addScaledVector(vec,j-.5).applyMatrix4(m);
      b.pos.push(p.x,p.y,p.z);b.norm.push(n.x,n.y,n.z);b.paint.push(...paint);
      b.uv.push(j?w:x,h+(y-h)*k/(centres.length-1));
    }
    if(k>0){
      const i=base+2*k-2;
      b.index.push(i,i+1,i+2,i+2,i+1,i+3);
      b.casts.push(shade?2:0,shade?2:0);
    }
  }
}

