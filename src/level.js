import * as T from '../vendor/three.js';
import {finishMaterial, skyDome} from './surfaces.js';

// All URLs are page-relative, including when hosted under a repository path.
function asset(name) {
  return globalThis.BEYOND_ASSETS?.[name] ?? './assets/map/'+name;
}
export async function unpack(name="facility.bin") {
  const response=await fetch(asset(name));
  if(!response.ok)throw new Error('Facility data could not be read ('+response.status+').');
  const compressed=await response.arrayBuffer();
  const raw=new Uint8Array(compressed,0,2);
  // Some hosts automatically apply Content-Encoding to already compressed files.
  if(raw[0]!==31 ||raw[1]!==139)return compressed;
  const stream=new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(stream).arrayBuffer();
}
const textureCache=new Map();
function imageMap(name){
  if(!textureCache.has(name))textureCache.set(name,readMap(name));
  return textureCache.get(name);
}
async function readMap(name){
  const image=new Image();
  image.src=asset(name+(name==='wear'?'.jpg':'.webp'));
  await image.decode();
  const texture=new T.Texture(image);
  texture.flipY=false;texture.name=name;
  if(!['labels','light','arena-light','heraldry'].includes(name))texture.wrapS=T.RepeatWrapping;
  if(name==='wear'||name==='deck'||name==='sand')texture.wrapT=T.RepeatWrapping;
  if(name==='light'||name==='arena-light'){
    texture.minFilter=T.LinearFilter;
    texture.generateMipmaps=false;
  }
  if(['deck','labels','sand','heraldry'].includes(name))texture.anisotropy=4;
  texture.needsUpdate=true;
  return texture;
}

export function deserialize(raw,tex){
  const headerLength=new Uint32Array(raw,0,1)[0];
  const data=JSON.parse(new TextDecoder().decode(new Uint8Array(raw,4,headerLength)));
  if(data.version!==1)throw Error('Please refresh the page to update the facility.');
  let offset=(headerLength+7)&~3;
  function read(type,n) {
    const result=new type(raw,offset,n);
    offset=(offset+result.byteLength+3)&~3;
    return result;
  }
  const scene=new T.Scene(),materials={},motions={}, meshes=[];
  for(const part of data.meta){
    const {zone,group,motion,pass,count,indices}=part;
    const g=new T.BufferGeometry();
    g.setIndex(new T.BufferAttribute(read(count<65536?Uint16Array:Uint32Array,indices),1));
    g.setAttribute('position',new T.BufferAttribute(read(Float32Array,3*count),3));
    g.setAttribute('uv',new T.BufferAttribute(read(Uint16Array,2*count),2,true));
    g.setAttribute('normal',new T.BufferAttribute(read(Int8Array,3*count),3,true));
    g.setAttribute('finish',new T.BufferAttribute(read(Uint8Array,4*count),4,true));
    g.setAttribute('irradiance',new T.BufferAttribute(read(Uint8Array,3*count),3,true));
    const movable=Boolean(data.animations[motion]?.shape||motion==='a07');
    const mat=materials[zone+pass+movable]??=finishMaterial(tex,zone,pass,movable);
    const mesh=new T.Mesh(g,mat);
    mesh.name=zone+' / '+group+' / '+(motion||pass);
    mesh.renderOrder=pass==='decal'?2:pass==='glass'?3:0;
    if(motion){
      const m=data.animations[motion];
      if(!motions[motion]){
        const pivot=new T.Group();
        pivot.position.fromArray(m.origin);
        motions[motion]={...m,pivot};
        scene.add(pivot);
      }
      mesh.position.fromArray(m.origin).negate();
      motions[motion].pivot.add(mesh);
    }else{
      mesh.matrixAutoUpdate=false;
      scene.add(mesh);
    }
    g.computeBoundingSphere();
    meshes.push({mesh,zone,group,pass,motion,movable});
  }
  if(offset!==raw.byteLength)throw Error('Incomplete facility mesh.');
  scene.add(skyDome(tex.alpine,!!tex.arena));
  if(motions.sentinel&&motions.a07){
    const head=motions.a07.pivot;
    head.position.sub(motions.sentinel.pivot.position);
    motions.sentinel.pivot.add(head);
  }
  const animations=Object.values(motions);
  const timeAxis=new T.Vector3();
  function update(seconds,eyes,moving=true) {
    const t=moving?seconds:0;
    for(const item of animations) {
      const {pivot,type,rate,origin,axis}=item;
      if(item.detached)continue;
      switch(type){
        case 'prism':
          pivot.rotation.set(.31+t*.11,t*rate,.24);
          pivot.position.y=origin[1]+.047*Math.sin(1.37*t);
          break;
        case 'precess':
          pivot.rotation.set(Math.sin(t*.34)*.18,t*rate,Math.cos(t*.41)*.21);
          break;
        case 'spin': pivot.rotation.y=t*rate;break;
        case 'swivel':pivot.rotation.y=Math.sin(t*rate)*.237;break;
        case 'fan':pivot.quaternion.setFromAxisAngle(timeAxis.fromArray(axis),rate*t);break;
        case 'hover':pivot.position.y=origin[1]+.078*Math.sin(t*rate);pivot.rotation.y=t*.25;break;
        case 'pendulum':pivot.rotation.x=-.003-.433*(.5+.5*Math.cos(t*rate));break;
        case 'nod':
          pivot.rotation.y=Math.sin(t*rate)*.145;
          pivot.rotation.x=.07+.049*Math.sin(t*rate*.65);
          break;
      }
    }
    if(eyes)for(const item of meshes){
      if(item.movable||!item.zone||item.group==='architecture')continue;
      const {x,z}=eyes;
      // A wing can only be seen through its door. Cull the exhibits once the view
      // from another wing no longer intersects both door openings.
      const dx=item.zone===2?x:item.zone===4?-x:item.zone===1?-z:z;
      const dz=item.zone%2===0?z:x;
      item.mesh.visible=eyes.y>3.6 || Math.abs(dz)<11.2 || dx>2.3 || Math.abs(dz)*.35+Math.abs(dx)<8.5;
    }
  }
  return {scene,blockers:data.blockers,update,meshes,motions,tex};
}

export async function loadLevel(report=()=>{}) {
  const tex={},names=['alpine','light','wear','deck','labels','foliage','env0','env1','env2','env3','env4'];
  let done=0;
  const add=(n)=>{done+=n;report(done);};
  const [raw]=await Promise.all([
    unpack().then(a=>{add(.35);return a;}),
    ...names.map(async name=>{tex[name]=await imageMap(name);add(['alpine','wear','light'].includes(name)?.14:name==='labels'?.08:.021);})
  ]);
  const level=deserialize(raw,tex);
  report(1);return level;
}

export async function loadArena(){
  const [raw,alpine,light,wear,deck,labels,env0]=await Promise.all([
    unpack('arena.bin'),...['alpine','arena-light','wear','sand','heraldry','arena-env'].map(imageMap)
  ]);
  return deserialize(raw,{arena:true,alpine,light,wear,deck,labels,env0});
}
