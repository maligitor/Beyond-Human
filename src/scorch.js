import * as T from '../vendor/three.js';
import {vec} from './pose.js';

function burnMap(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d');ctx.translate(256,256);
  let seed=7333;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const g=ctx.createRadialGradient(0,0,0,0,0,214);
  for(const [stop,col] of [[0,'#161012'],[.18,'#170f0c'],[.48,'#2e1a10c2'],[.8,'#452f2027'],[1,'#68472300']])g.addColorStop(stop,col);
  ctx.fillStyle=g;ctx.fillRect(-256,-256,512,512);
  function fork(x,y,angle,length,width,depth){
    let tally=0;
    while(tally<length){
      const step=(5+rand()*8)*(depth+1)*.38;
      const dx=x+step*Math.cos(angle),dy=y+step*Math.sin(angle);
      ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(dx,dy);
      ctx.lineWidth=Math.max(.65,width*(1-tally/length));
      ctx.strokeStyle='#120d0ac9';ctx.stroke();
      if(depth>1&&rand()<.48){
        ctx.lineWidth*=.35;ctx.strokeStyle='#bc4a1a9e';ctx.stroke();
      }
      if(depth&&rand()<.21)fork(x,y,angle+(rand()>.5?1:-1)*(.38+rand()),(length-tally)*.52,width*.55,depth-1);
      x=dx;y=dy;tally+=step;angle+=(rand()-.5)*1.13;
    }
  }
  ctx.lineCap='round';
  for(let i=0;i<41;i++)fork(0,0,i*.74,99+132*rand(),2+8*rand(),2);
  for(let i=0;i<4000;i++){
    const a=rand()*6.284,r=rand()**.7*210,s=rand()*3+.36;
    ctx.fillStyle=rand()<.16?'#f0854628':'#100b0ba6';ctx.fillRect(r*Math.cos(a),r*Math.sin(a),s,s);
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return map;
}

// Project a scorch onto the actual rendered triangles. UVs outside the projector
// fade to zero at the texture border. This also works on a curved, moving shell.
const ray=new T.Raycaster(),front=vec().set(0,0,1),M=new T.Matrix4(),inv=new T.Matrix4();
function project(hit,diameter){
  const {mesh,normal,anchor}=hit;
  const n=normal.clone().normalize(),spot=hit.point.clone();
  const turn=new T.Quaternion().setFromUnitVectors(front,n);
  turn.multiply(new T.Quaternion().setFromAxisAngle(front,Math.random()*6.28));
  if(mesh){
    mesh.updateWorldMatrix(true,false);
    if(hit.prop){
      ray.set(spot.clone().addScaledVector(n,.13),n.clone().negate());
      ray.far=.35;
      const struck=ray.intersectObject(mesh,false)[0];
      if(struck)spot.copy(struck.point);
    }
    M.compose(spot,turn,vec().setScalar(1)).invert().multiply(mesh.matrixWorld);
    const g=mesh.geometry,idx=g.index.array,p=g.attributes.position;
    const pts=[],uv=[],s=diameter*.5,depth=Math.max(.018,s*.45);
    const a=vec(),b=vec(),c=vec(),ab=vec(),ac=vec();
    for(let i=0;i<idx.length;i+=3){
      a.fromBufferAttribute(p,idx[i]).applyMatrix4(M);
      b.fromBufferAttribute(p,idx[i+1]).applyMatrix4(M);
      c.fromBufferAttribute(p,idx[i+2]).applyMatrix4(M);
      if(Math.min(a.x,b.x,c.x)>s||Math.max(a.x,b.x,c.x)<-s||
        Math.min(a.y,b.y,c.y)>s||Math.max(a.y,b.y,c.y)<-s||
        Math.min(a.z,b.z,c.z)>depth||Math.max(a.z,b.z,c.z)<-depth)continue;
      const face=ab.subVectors(b,a).cross(ac.subVectors(c,a)).normalize();
      if(face.z<.08)continue;
      for(const pt of [a,b,c]){pts.push(pt.x,pt.y,pt.z);uv.push(.5+pt.x/diameter,.5+pt.y/diameter);}
    }
    if(pts.length){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(pts,3));
      geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
      return {geo,spot,turn,anchor};
    }
  }
  if(hit.prop)diameter=Math.min(diameter,hit.prop.radius*1.6);
  return {geo:new T.PlaneGeometry(diameter,diameter),spot,turn,anchor};
}
export class ScorchMarks {
  constructor(scene){
    this.scene=scene;
    this.material=new T.MeshBasicMaterial({
      map:burnMap(),transparent:true,depthWrite:false,alphaTest:.037,
      polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-4
    });
    this.marks=[];
  }
  add(hit,diameter){
    const {geo,spot,turn,anchor}=project(hit,diameter);
    const mesh=new T.Mesh(geo,this.material);
    mesh.position.copy(spot).addScaledVector(hit.normal,hit.normal.y>.95&&spot.y<.015?.012:.0007);
    mesh.quaternion.copy(turn);
    mesh.renderOrder=4;
    if(anchor){
      anchor.updateWorldMatrix(true,false);
      mesh.applyMatrix4(inv.copy(anchor.matrixWorld).invert());
    }
    (anchor||this.scene).add(mesh);
    this.marks.push(mesh);
    if(this.marks.length>30)this.remove();
    return mesh;
  }
  remove(){
    const item=this.marks.shift();item.removeFromParent();item.geometry.dispose();
  }
  clear(){while(this.marks.length)this.remove();}
}
