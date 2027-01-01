// Floor coordinates in metres. All four doorways are open at floor height.
export function walkable(x,z,obstacles,r=.29){
  if(!Number.isFinite(x+z))return false;
  const a=Math.abs(x), b=Math.abs(z), d=Math.max(a,b), w=Math.min(a,b);
  const inside=d<7.16-r || (d<8.54+r && w<2.59-r)
    || (d>=8.54+r && d<19.54-r && w<5.59-r);
  if(!inside)return false;
  for(let i=0;i<obstacles.length;i++){
    const o=obstacles[i],dx=Math.abs(x-o[0]),dz=Math.abs(z-o[1]);
    if(o.length===3?dx*dx+dz*dz<(o[2]+r)**2:dx<o[2]/2+r&&dz<o[3]/2+r)return false;
  }
  return true;
}
export function clearPath(a,b,obs){
  const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz);
  if(d>8||d<.39||!walkable(b.x,b.z,obs))return false;
  // Conservative sweep through openings. It is fine to move away from a nearby prop.
  const n=Math.ceil(d/.12);
  for(let i=1;i<n;i++)if(!walkable(a.x+dx*i/n,a.z+dz*i/n,obs,.075))return false;
  return true;
}
export class Pinch {
  constructor(){this.reset();}
  reset(){this.ready=false;this.held=false;this.down=this.up=false;}
  sample(gap){
    this.down=this.up=false;
    if(gap>.034){
      this.ready=true;this.up=this.held;this.held=false;
    }else if(this.ready&&gap<.021&&!this.held){
      this.down=this.held=true;
    }
  }
}
