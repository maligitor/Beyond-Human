import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
import {gzipSync} from 'node:zlib';
import path from 'node:path';
import sharp from 'sharp';
import {animations,batches,charts,lights,blockers,setDecals} from './model.mjs';
import {facility} from './facility.mjs';

const root=path.resolve(process.argv[2]||'../outputs/beyond-human'),out=root+'/assets/map/';
const quality=Number(process.argv[3]||0), K=[1280,2048,3072][quality];
const cache=path.resolve(process.argv[4]||'.bake');
fs.mkdirSync(cache,{recursive:true});fs.mkdirSync(out,{recursive:true});
const leaves=JSON.parse(fs.readFileSync(new URL('flora.json',import.meta.url),'utf8'));
setDecals({...JSON.parse(fs.readFileSync(process.argv[5]||'rects.json','utf8')),...leaves});
const mask=await sharp(out+'foliage.webp').resize(512,512,{fit:'fill'}).ensureAlpha().extractChannel(3).raw().toBuffer();
facility();
const zones=[...batches.values()];
const vertCount=zones.reduce((n,b)=>n+b.pos.length/3,0),triCount=zones.reduce((n,b)=>n+b.index.length/3,0);
console.table(zones.map(b=>[b.zone,b.cluster,b.dynamic||b.pass,b.index.length/3,b.pos.length/3]));
console.log({vertCount,triCount,charts:charts.length,batches:zones.length,blockers:blockers.length});
const patches=charts.slice().sort((a,b)=>b.height-a.height||b.width-a.width);
function layout(r) {
  let x=0,y=0,row=0;
  for(const c of patches){
    const w=Math.max(3,Math.ceil(c.width*r)+1),h=Math.max(3,Math.ceil(c.height*r)+1);
    if(x+w+2>K){x=0;y+=row;row=0;}
    if(y+h+2>K||w+2>K)return false;
    c.x=x+1;c.y=y+1;c.w=w;c.h=h;row=Math.max(row,h+2);x+=w+2;
  }
  return true;
}
let l=1,h=130;
for(let i=0;i<15;i++){const mid=(l+h)/2;if(layout(mid))l=mid;else h=mid;}
if(!layout(l))throw Error('Texture budget exceeded');
console.log('Lighting atlas',K, l.toFixed(2),'texels per metre');
for(const c of patches){
  const x=(c.x+.5)/K,y=(c.y+.5)/K,x2=x+(c.w-1)/K,y2=y+(c.h-1)/K;
  const u=[x,y,x2,y,x2,y2,x,y2];
  for(let k=0;k<8;k++)c.b.uv[2*c.i+k]=u[k];
}
const vp=new Float32Array(vertCount*12),f=new Uint32Array(triCount*4),rectB=new ArrayBuffer(patches.length*52);
const rects=new Float32Array(rectB),sizes=new Uint32Array(rectB);
let j=0,k=0;
for(const b of zones){
  b.start=j;
  for(let i=0;i<b.pos.length/3;i++,j++){
    for(let m=0;m<3;m++){
      vp[12*j+m]=b.pos[3*i+m];vp[12*j+3+m]=b.norm[3*i+m];
      vp[12*j+6+m]=Math.pow(b.paint[4*i+m]/255,2.2);
    }
    vp[12*j+9]=b.paint[4*i+3];
    if(b.pass==='solid'||b.pass==='foliage'){vp[12*j+10]=b.uv[i*2]*(b.pass==='foliage'?-1:1);vp[12*j+11]=b.uv[i*2+1];}
  }
  for(let i=0;i<b.index.length/3;i++,k++){
    for(let m=0;m<3;m++)f[k*4+m]=b.index[i*3+m]+b.start;
    f[k*4+3]=b.casts[i];
  }
}
for(let i=0;i<patches.length;i++){
  const c=patches[i];rects.set([...c.p,...c.u,...c.v],13*i);sizes.set([c.x,c.y,c.w,c.h],13*i+9);
}
const raw=cache+'/mesh.bin',baked=cache+'/light.bin';
const hdr=new Uint32Array([vertCount,triCount,patches.length,lights.length,K]);
fs.writeFileSync(raw,Buffer.concat([hdr,vp,f,rects,new Float32Array(lights.flat())].map(a=>Buffer.from(a.buffer)).concat([mask])));
if(!fs.existsSync(cache+'/bake')||fs.statSync(new URL('bake.cpp',import.meta.url)).mtimeMs>fs.statSync(cache+'/bake').mtimeMs){
  const src=new URL('bake.cpp',import.meta.url).pathname;
  let r=spawnSync('g++',['-std=c++17','-O3','-ffast-math','-march=native','-fopenmp',decodeURIComponent(src),'-o',cache+'/bake'],{stdio:'inherit'});
  if(r.status!==0)throw Error('Install g++ with OpenMP support to build light maps.');
}
const result=spawnSync(cache+'/bake',[raw,baked,String(quality)],{stdio:'inherit'});
if(result.status)throw Error('Bake failed');
const all=fs.readFileSync(baked), lmStart=vertCount*3,envStart=lmStart+K*K*3;
const map=sharp(all.subarray(lmStart,envStart),{raw:{width:K,height:K,channels:3}});
await map.webp({quality:quality===2?95:91,effort:4}).toFile(out+'light.webp');
for(let i=0;i<5;i++){
  const bytes=512*256*3,offset=envStart+bytes*i;
  await sharp(all.subarray(offset,offset+bytes),{raw:{width:512,height:256,channels:3}}).blur(1.3).webp({quality:89}).toFile(out+'env'+i+'.webp');
}

// Separate packed channels make decompression cheap. Merge duplicate vertices after shading.
const data=[],meta=[];let total=0;
for(const b of zones){
  const size=b.pos.length/3;
  const positions=new Float32Array(b.pos),norms=new Int8Array(b.norm.map(n=>Math.round(n*127))),colors=new Uint8Array(b.paint),
    uv=new Uint16Array(b.uv.map(n=>Math.round(n*65535))),irradiance=all.subarray(b.start*3,(b.start+size)*3);
  const map=new Map(),remap=[],ids=[];
  for(let i=0;i<size;i++){
    const key=[...positions.subarray(i*3,i*3+3),...norms.subarray(i*3,i*3+3),...colors.subarray(i*4,i*4+4),uv[i*2],uv[i*2+1]].join(',');
    if(!map.has(key)){map.set(key,ids.length);ids.push(i);}
    remap.push(map.get(key));
  }
  const n=ids.length;
  const idx=n<65536?new Uint16Array(b.index.map(i=>remap[i])):new Uint32Array(b.index.map(i=>remap[i]));
  const arr=[idx];
  for(const [src,w] of [[positions,3],[uv,2],[norms,3],[colors,4],[irradiance,3]]){
    const a=Buffer.isBuffer(src)?new Uint8Array(n*w):new src.constructor(n*w);
    for(let i=0;i<n;i++)for(let j=0;j<w;j++)a[i*w+j]=src[ids[i]*w+j];
    arr.push(a);
  }
  for(const a of arr){const len=a.byteLength;data.push(Buffer.from(a.buffer,a.byteOffset,len),Buffer.alloc((4-len%4)%4));}
  meta.push({zone:b.zone,group:b.cluster,motion:b.dynamic,pass:b.pass,indices:idx.length,count:n});
  total+=n;
}
const header=Buffer.from(JSON.stringify({version:1,meta,animations,blockers,quality}));
const packed=Buffer.concat([Buffer.from(new Uint32Array([header.length]).buffer),header,Buffer.alloc((4-header.length%4)%4),...data]);
fs.writeFileSync(out+'facility.bin',gzipSync(packed,{level:9}));
console.log('Packed vertices',total,'bytes',packed.length,'gzip',fs.statSync(out+'facility.bin').size);

