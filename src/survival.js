// Deterministic single-player rules, independent of rendering and headset APIs.
// Distances are metres and all time values are seconds.
import {vec} from './pose.js';

export const ARCHETYPES={
  soldier:{name:'Legionary',hp:76,damage:12,speed:1.86,radius:.335,height:1.84,range:1.26,wind:.92,rest:1.53,color:0xff7136},
  knight:{name:'Iron knight',hp:125,damage:18,speed:1.48,radius:.405,height:2.06,range:1.58,wind:1.12,rest:1.84,color:0xffad40},
  bot:{name:'Arc drone',hp:68,damage:13,speed:1.94,radius:.43,height:1.27,range:7.6,wind:1.19,rest:2.49,color:0xc868ff},
  minotaur:{name:'Minotaur',hp:178,damage:23,speed:1.38,radius:.477,height:2.32,range:5.24,wind:1.49,rest:2.23,color:0xff4218},
  oracle:{name:'Oracle',hp:101,damage:19,speed:1.59,radius:.341,height:1.94,range:8.8,wind:1.69,rest:2.78,color:0x36f9b1}
};
const roster=Object.keys(ARCHETYPES);
const gates=[[0,-8.77],[-8.77,0],[8.77,0],[0,8.77]];
const maxLive=5;
const key='beyond-human:colosseum:1';
const integer=v=>Number.isSafeInteger(v)&&v>=0?Math.min(1e9,v):0;
const limit=(v,min,max)=>Math.max(min,Math.min(max,v));
const dist=(u,v)=>Math.hypot(u.x-v.x,u.z-v.z);
const V=(x=0,y=0,z=0)=>vec().set(x,y,z);
const direction=vec(),point=vec(),away=vec();
export const levelStart=n=>100*(n-1)+9*(n-1)*(n-2);
export function rank(xp){
  const n=Math.floor((Math.sqrt(91*91+36*xp)-91)/18)+1;
  const value=xp-levelStart(n),goal=levelStart(n+1)-levelStart(n);
  return {level:n,value,goal,fraction:value/goal};
}
export class Career {
  constructor(store){
    this.store=store;
    this.xp=this.wins=this.best=0;
    try{
      const data=JSON.parse(store?.getItem(key)||'{}');
      for(const k of ['xp','wins','best'])this[k]=integer(data[k]);
    }catch{}
    this.rank=rank(this.xp);
  }
  credit(amount,streak){
    this.xp+=amount;this.rank=rank(this.xp);this.wins++;this.best=Math.max(this.best,streak);
    const {xp,wins,best}=this;
    try{this.store?.setItem(key,JSON.stringify({xp,wins,best}));}catch{}
  }
}
export function plan(level,streak){
  const total=level+Math.floor(streak/3);
  const slots=Math.min(total,maxLive,1+Math.ceil(level/2));
  const types=Math.min(roster.length,level);
  return {level,total,slots,types,elite:level>=5&&(streak+1)%3===0};
}
export function challenger(card,index,streak){
  if(card.elite&&index===0)return 'minotaur';
  if(index===0)return roster[(card.level-1)%card.types];
  if(index<card.types)return roster[(card.level-1-index+card.types)%card.types];
  return roster[(index*3+card.level+streak)%card.types];
}
// The southern recess is accessible only when its portcullis has cleared.
export function inside(x,z,open=true,pad=0){
  if(!Number.isFinite(x+z))return false;
  const wide=Math.max(Math.abs(x),Math.abs(z)),short=Math.min(Math.abs(x),Math.abs(z));
  if(open&&Math.abs(x)<1.28-pad&&z>8.62&&z<12.66-pad){
    if(Math.abs(x)>.535-pad&&Math.abs(z-11.56)<.673+pad)return false;
    return true;
  }
  if(Math.hypot(x,z)>12.82-pad)return false;
  if(short<3.92+pad&&wide>9.27-pad+Math.max(0,short-3.27)*1.49)return false;
  return true;
}
export function arenaPath(from,to){
  if(!inside(to.x,to.z))return false;
  const len=dist(from,to);
  if(len<.37||len>8.18)return false;
  // The first part may be outside after physical room-scale movement.
  let entered=false;
  const steps=Math.ceil(len/.097);
  for(let j=1;j<=steps;j++){
    const f=j/steps;
    if(inside(from.x+(to.x-from.x)*f,from.z+(to.z-from.z)*f))entered=true;
    else if(entered)return false;
  }
  return true;
}

// The open ring is convex except at gatehouses and the two orb stands.
// Rebuild the distance field only when the player's half-metre cell changes.
const span=55,mid=(span-1)/2;
const cells=new Uint8Array(span*span),neighbors=[1,-1,span,-span,span+1,span-1,-span+1,-span-1];
const gridIndex=(x,z)=>limit(Math.round(z*2)+mid,0,span-1)*span+limit(Math.round(x*2)+mid,0,span-1);
const worldX=i=>(i%span-mid)*.5,worldZ=i=>(Math.floor(i/span)-mid)*.5;
for(let i=0;i<cells.length;i++)cells[i]=+inside(worldX(i),worldZ(i),true,.156);
function passage(a,b,pad){
  const n=Math.ceil(dist(a,b)*3.3);
  for(let j=1;j<n;j++)if(!inside(a.x+(b.x-a.x)*j/n,a.z+(b.z-a.z)*j/n,true,pad))return false;
  return true;
}
class Routes {
  constructor(){this.cost=new Int16Array(cells.length);this.list=new Int16Array(cells.length);this.at=-1;}
  refresh(eye){
    const cell=gridIndex(eye.x,eye.z);
    if(this.at===cell)return;
    this.at=cell;
    let start=cell;
    if(!cells[start]){
      let best=Infinity;
      for(let i=0;i<cells.length;i++)if(cells[i]){
        const d=(worldX(i)-eye.x)**2+(worldZ(i)-eye.z)**2;
        if(d<best){best=d;start=i;}
      }
    }
    this.cost.fill(32767);this.cost[start]=0;
    this.list[0]=start;
    let end=1;
    for(let i=0;i<end;i++){
      const k=this.list[i];
      for(const step of neighbors){
        const next=k+step;
        if(!cells[next]||this.cost[next]!==32767)continue;
        this.cost[next]=this.cost[k]+1;this.list[end++]=next;
      }
    }
  }
  waypoint(pos,eye){
    this.refresh(eye);
    const k=gridIndex(pos.x,pos.z);
    let best=1e6,index=k;
    for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){
      const cell=k+i*span+j;
      if(!cells[cell])continue;
      point.set(worldX(cell),0,worldZ(cell));
      const score=this.cost[cell]+dist(point,eye)*.31+dist(point,pos)*.06;
      if(score<best&&passage(pos,point,.128)){best=score;index=cell;}
    }
    return point.set(worldX(index),0,worldZ(index));
  }
}

export class Survival {
  constructor(profile,events=()=>{}){
    this.profile=profile;
    this.emit=events;this.routes=new Routes();
    this.enemies=[];this.missiles=[];this.serial=0;
    this.stop();
  }
  stop(){
    this.phase='idle';this.enemies.length=this.missiles.length=0;
    this.clock=this.gate=this.streak=this.cleared=0;
    this.card=plan(this.profile.rank.level,0);
    this.gateOpened=false;this.hp=100;this.award=0;this.guard=0;this.hurt=0;this.invulnerable=0;
  }
  begin(next=false){
    if(next&&this.phase!=='won')return false;
    const streak=next?this.streak:0;
    this.stop();
    this.streak=streak;this.card=plan(this.profile.rank.level,streak);
    this.phase='caged';this.spawned=0;this.nextSpawn=0;
    this.award=0;this.telegraph=0;this.guardSide=-1;this.levelUp=false;
    this.emit('lock');return true;
  }
  spawn(eye){
    const index=this.spawned++,kind=challenger(this.card,index,this.streak);
    const stats=ARCHETYPES[kind],elite=index===0&&this.card.elite;
    const growth=1+Math.min(.72,.039*(this.card.level-1));
    const max=Math.round(stats.hp*growth*(elite?1.45:1));
    let start=null,score=-Infinity;
    for(let i=0;i<gates.length;i++){
      const [x,z]=gates[(i+index)%4];
      const pos=V(x,0,z);
      const free=this.enemies.filter(o=>o.hp>0).every(o=>dist(o.pos,pos)>1.2);
      const s=(free?0:-44)+Math.min(dist(pos,eye),7)-i*.72-(z>8?2:0);
      if(s>score){score=s;start=pos;}
    }
    const e={
      id:++this.serial,kind,stats,elite,max,hp:max,pos:start,vel:V(),age:0,gait:0,walk:0,
      yaw:Math.atan2(eye.x-start.x,eye.z-start.z),wait:.54,mode:'enter',t:0,
      target:V(),aim:V(),dir:V(),flash:0,stun:0,death:0,wind:0,swing:0,shield:false,
      speed:stats.speed*(1+Math.min(.43,.031*(this.card.level-1))),
      radius:stats.radius*(elite?1.19:1),height:stats.height*(elite?1.19:1)
    };
    this.enemies.push(e);this.emit('spawn',e);
    return e;
  }
  hit(e,kind,impulse,at){
    if(this.phase!=='fight'||e.hp<=0)return false;
    const amount={poke:34,punch:85,bolt:52,strike:154,wave:88,throw:45}[kind];
    if(!amount)return false;
    const parried=e.shield&&kind==='bolt'&&impulse.x*Math.sin(e.yaw)+impulse.z*Math.cos(e.yaw)<0;
    const damage=Math.round(amount*(parried?.39:1));
    e.hp=Math.max(0,e.hp-damage);
    e.flash=1;
    const force=parried?.105:kind==='strike'?1:kind==='wave'?.79:kind==='poke'?.29:.41;
    e.vel.copy(impulse).multiplyScalar(force/(e.elite?1.46:1)).clampLength(0,10);
    e.vel.y=Math.max(0,e.vel.y);
    if(kind!=='strike'&&kind!=='wave')e.vel.y*=.39;
    e.stun=parried?.06:kind==='strike'?.91:kind==='wave'?.63:kind==='punch'?.47:.205;
    if(!parried||!e.hp){
      e.mode='recover';e.wait=e.stun+.19;e.wind=e.swing=0;e.shield=false;
    }
    this.emit(parried?'armor':'hit',e,at);
    if(e.hp===0){
      e.mode='fallen';e.death=.001;
      this.cleared++;this.emit('fall',e);
      if(this.cleared>=this.card.total)this.win();
    }
    return true;
  }
  win(){
    if(this.phase!=='fight')return;
    this.phase='won';this.streak++;this.missiles.length=0;
    // The first four victories unlock a new opponent each. After that,
    // the XP cost gradually outpaces the reward, even during a streak.
    this.award=100+Math.min(4,this.card.level-1)*10+(this.card.total-1)*8+(this.card.elite?48:0);
    this.profile.credit(this.award,this.streak);
    this.levelUp=this.profile.rank.level>this.card.level;this.emit('victory');
  }
  defend(hands,eye,source){
    if(this.guard>0)return -1;
    for(let i=0;i<hands.length;i++){
      const h=hands[i],p=h.pose;
      if(!h.tracked||!p.flat||h.item||h.aiming||h.charge>0||p.palm.y<eye.y-.52)continue;
      const reach=away.subVectors(p.palm,eye);reach.y+=.18;
      if(reach.length()<.174)continue;
      if(!source){
        if(reach.normalize().dot(p.normal)>.54)return i;
        continue;
      }
      direction.subVectors(source,eye).setY(0).normalize();
      if(direction.dot(p.normal)>.41&&direction.dot(reach.normalize())>.23)return i;
    }
    return -1;
  }
  damage(e,eye,hands,origin=e.pos){
    if(this.phase!=='fight'||this.invulnerable>0)return;
    const block=this.defend(hands,eye,origin);
    if(block!==-1){
      this.guard=1.35;this.invulnerable=.46;this.emit('block',e,hands[block].pose.palm);
      return;
    }
    const loss=Math.round(e.stats.damage*(e.elite?1.42:1)*(1+Math.min(.56,(this.card.level-1)*.024)));
    this.hp=Math.max(0,this.hp-loss);
    this.invulnerable=.69;this.hurt=1;
    this.emit('hurt',e,origin);
    if(this.hp===0){this.phase='lost';this.missiles.length=0;this.emit('defeat');}
  }
  advance(dt,eye,hands){
    if(this.phase==='idle')return;
    this.clock+=dt;
    for(const k of ['invulnerable','guard','telegraph'])this[k]=Math.max(0,this[k]-dt);
    this.hurt=Math.max(0,this.hurt-dt*2.84);
    if(this.phase==='caged'){
      const x=limit((this.clock-1.6)/1.93,0,1);
      this.gate=x*x*(3-2*x);
      if(this.gate>0&&this.gate<1&&!this.gateOpened){
        this.emit('lift');this.gateOpened=true;
      }
      if(x>=1){this.phase='fight';this.emit('begin');}
    }
    if(this.phase==='fight'){
      this.guardSide=this.defend(hands,eye);
      this.nextSpawn-=dt;
      if(this.nextSpawn<=0&&this.spawned<this.card.total&&this.spawned-this.cleared<this.card.slots){
        this.spawn(eye);this.nextSpawn=Math.max(1.45,3.12-this.card.level*.115);
      }
      for(const e of this.enemies){
        if(e.hp&&this.phase==='fight')this.enemyStep(e,dt,eye,hands);
      }
      for(let i=this.missiles.length-1;i>=0;i--){
        const shot=this.missiles[i];
        shot.life-=dt;
        point.subVectors(eye,shot.pos);point.y-=.29;
        const along=limit(point.dot(shot.dir),0,shot.speed*dt);
        const struck=point.addScaledVector(shot.dir,-along).lengthSq()<.195;
        shot.pos.addScaledVector(shot.dir,shot.speed*dt);
        if(struck||shot.life<=0||!inside(shot.pos.x,shot.pos.z,true,-.3)){
          this.missiles.splice(i,1);
          if(struck)this.damage(shot.owner,eye,hands,shot.from);
          if(this.phase!=='fight')break;
        }
      }
    }
    for(let i=this.enemies.length-1;i>=0;i--){
      const e=this.enemies[i];
      if(e.hp)continue;
      e.death+=dt/1.05;e.flash=Math.max(0,e.flash-dt*3.04);
      this.impulse(e,dt);
      if(e.death>=1){this.enemies.splice(i,1);this.emit('remove',e);}
    }
  }
  move(e,x,z){
    const pos=e.pos,pad=e.radius*.28;
    if(inside(pos.x+x,pos.z+z,true,pad)){pos.x+=x;pos.z+=z;return;}
    if(inside(pos.x+x,pos.z,true,pad))pos.x+=x;
    if(inside(pos.x,pos.z+z,true,pad))pos.z+=z;
  }
  impulse(e,dt){
    const v=e.vel;
    this.move(e,v.x*dt,v.z*dt);
    e.pos.y=Math.max(0,e.pos.y+v.y*dt);
    v.y=e.pos.y>0?v.y-12.2*dt:0;
    const drag=Math.exp(-(e.pos.y>.01?1.63:5.06)*dt);
    v.x*=drag;v.z*=drag;
  }
  enemyStep(e,dt,eye,hands){
    const {pos,stats,kind}=e;
    const ranged=kind==='bot'||kind==='oracle';
    e.age+=dt;e.t+=dt;e.wait-=dt;e.stun=Math.max(0,e.stun-dt);
    e.flash=Math.max(0,e.flash-3.9*dt);e.swing=Math.max(0,e.swing-2.5*dt);
    this.impulse(e,dt);
    e.walk=0;
    if(e.stun>0||pos.y>.08)return;
    const distance=dist(pos,eye),toward=Math.atan2(eye.x-pos.x,eye.z-pos.z);
    const inPassage=pos.z>9.1&&Math.abs(pos.x)<1.7;
    const toPassage=eye.z>9.1&&Math.abs(eye.x)<1.7;
    const bent=distance>1.24&&!passage(pos,eye,.136);
    const charging=kind==='minotaur';
    if(e.mode==='charge'){
      e.swing=.97;e.walk=1;e.gait+=dt*14;
      this.move(e,e.dir.x*dt*6.7,e.dir.z*dt*6.7);
      if(dist(pos,eye)<.94){
        this.damage(e,eye,hands);e.wait=0;
      }
      if(e.wait<=0){e.mode='recover';e.wait=stats.rest;}
      return;
    }
    if(e.mode==='wind'){
      e.wind=limit(e.t/stats.wind,0,1);
      // Step into reach of a human hand during a swing. Keep the original
      // attack direction so a sidestep can still evade the blow.
      if(!ranged&&!charging&&distance>.78){
        const step=Math.min(distance-.78,dt*.79);
        this.move(e,e.dir.x*step,e.dir.z*step);
        e.walk=.6;e.gait+=dt*5;
      }
      if(e.t<stats.wind)return;
      e.wind=0;e.swing=1;e.mode='recover';e.wait=stats.rest;
      if(kind==='bot'){
        const source=pos.clone().setY(1.29);
        this.missiles.push({pos:source,from:source.clone(),dir:e.aim.clone().sub(source).normalize(),owner:e,speed:4.8,life:3.77});
        this.emit('orb',e);
      }else if(kind==='oracle'){
        this.emit('hex',e,e.target);
        if(dist(e.target,eye)<1.32)this.damage(e,eye,hands);
      }else if(charging){
        e.mode='charge';e.wait=.849;this.emit('rush',e);
      }else{
        this.emit('slash',e);
        if(distance<stats.range+.31&&dist(eye,e.target)<1.22)this.damage(e,eye,hands);
      }
      return;
    }
    if(e.mode==='recover'&&e.wait>0){
      if(!ranged&&distance<.88)this.move(e,-Math.sin(toward)*dt*.62,-Math.cos(toward)*dt*.62);
      return;
    }
    if(e.mode==='enter'&&e.wait>0)return;
    e.shield=kind==='knight'&&distance>1.96;
    if(distance<stats.range&&!bent&&this.telegraph<=0&&e.wait<=0){
      e.mode='wind';e.t=0;e.yaw=toward;e.shield=false;
      e.target.copy(eye).setY(.024);e.aim.copy(eye);e.aim.y-=.29;
      e.dir.set(Math.sin(toward),0,Math.cos(toward));
      this.telegraph=Math.max(.63,1.27-this.card.level*.064);
      this.emit('wind',e);
      return;
    }
    e.mode='seek';
    // Funnel enemies through the cage doorway, with separation between bodies.
    let goal=eye;
    if(bent)goal=this.routes.waypoint(pos,eye);
    const v=direction.subVectors(goal,pos).setY(0).normalize();
    if(ranged&&!bent&&distance<4.17)v.negate();
    else if(!ranged&&!bent&&distance<Math.min(.89,stats.range-.12))v.setScalar(0);
    for(const other of this.enemies){
      if(other===e||!other.hp)continue;
      away.subVectors(pos,other.pos).setY(0);
      const d=away.length();
      if(d<e.radius+other.radius+.5)v.addScaledVector(away.normalize(),(e.radius+other.radius+.5-d)*1.64);
    }
    v.clampLength(0,1);
    const d=e.speed*dt;
    if(!inside(pos.x+v.x*d,pos.z+v.z*d,true,e.radius*.28)&&!inPassage&&!toPassage&&!bent){
      v.set(-pos.x,0,-pos.z).normalize();
    }
    e.walk=Math.min(1,v.length());
    if(e.walk>.07){
      this.move(e,v.x*d,v.z*d);e.gait+=d*4.16;
    }
    const heading=ranged||e.walk<.1?toward:Math.atan2(v.x,v.z);
    e.yaw+=Math.atan2(Math.sin(heading-e.yaw),Math.cos(heading-e.yaw))*Math.min(1,dt*8.52);
  }
}
