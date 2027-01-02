import * as T from '../vendor/three.js';
import {Fighter} from './fighters.js';
import {ArcBatch} from './arcs.js';
import {vec} from './pose.js';
import {ARCHETYPES,challenger} from './survival.js';
const tau=2*Math.PI;
const a=vec(),b=vec(),c=vec(),d=vec(),up=vec().set(0,1,0);
const yAxis=new T.Quaternion(),front=vec().set(0,0,1);

function board(w,h){
  const cv=document.createElement('canvas');cv.width=w;cv.height=h;
  const tex=new T.CanvasTexture(cv);
  tex.minFilter=T.LinearFilter;tex.generateMipmaps=false;tex.colorSpace=T.SRGBColorSpace;
  return {ctx:cv.getContext('2d'),tex};
}

export class FightHUD {
  constructor(parent){
    const {ctx,tex}=board(1060,192);
    this.ctx=ctx;this.map=tex;
    this.mesh=new T.Mesh(new T.PlaneGeometry(.893,.162),new T.MeshBasicMaterial({
      map:tex,transparent:true,depthTest:false,depthWrite:false
    }));
    this.mesh.visible=false;this.mesh.renderOrder=76;parent.add(this.mesh);
  }
  update(match,local,yaw,world,heading,tracked){
    const obj=this.mesh;
    obj.visible=true;
    obj.rotation.set(-.298,yaw,0,'YXZ');
    obj.position.set(0,-.425,-1.32).applyAxisAngle(up,yaw).add(local);
    const {hp,card,cleared,guardSide,guard,clock,phase}=match;
    const round=match.streak+1;
    let warning='',angle='',nearest=Infinity,source=null;
    for(const e of match.enemies){
      if(!e.hp)continue;
      const distance=e.pos.distanceTo(world);
      const rush=e.mode==='charge',winding=e.wind>0;
      const urgency=rush?distance/6.7:winding?(1-e.wind)*e.stats.wind:distance+10;
      if(urgency>=nearest)continue;
      source=e.pos;nearest=urgency;
      warning=winding||rush?(e.kind==='oracle'?'MOVE OUT':e.kind==='minotaur'?'DODGE RUSH':guard>0?'EVADE':guardSide>=0?'HOLD GUARD':'BLOCK'):'';
    }
    // The projectile remains a threat after its caster stops winding up.
    for(const shot of match.missiles){
      const toward=a.subVectors(world,shot.pos);toward.y-=.29;
      const along=toward.dot(shot.dir),eta=along/shot.speed;
      if(eta<0||eta>1.55||eta>nearest||toward.addScaledVector(shot.dir,-along).lengthSq()>.45)continue;
      nearest=eta;source=shot.pos;warning=guard>0?'EVADE':'BLOCK SHOT';
    }
    if(source){
      const diff=a.subVectors(source,world),rel=Math.atan2(diff.x,-diff.z)+heading;
      const radial=Math.atan2(Math.sin(rel),Math.cos(rel));
      angle=Math.abs(radial)<.58?'':Math.abs(radial)>2.64?'BEHIND':radial>0?'RIGHT  ›':'‹  LEFT';
    }
    const progress=warning?Math.floor(Math.min(1,Math.max(0,1-nearest/1.5))*12):0;
    let message=[warning,angle].filter(Boolean).join('    ');
    if(phase==='caged')message=clock<1.6?('FIRST UP   /   '+(card.elite?'ELITE ':'')+
      ARCHETYPES[challenger(card,0,match.streak)].name.toUpperCase()):'GATE OPENING';
    else if(phase==='won')message='VICTORY   +'+match.award+' XP';
    else if(phase==='lost')message='DEFEATED';
    else if(!message&&clock<7.2&&card.level===1)message='CHARGE A FIST   /   EXTEND TO FIRE';
    if(!tracked)message='SHOW YOUR HANDS TO RESUME';
    const guardState=guard>0?'COOLING':guardSide>=0?'BLOCKING':'READY';
    const key=[message,progress,hp,round,cleared,card.total,guardState,match.hurt>.52].join(':');
    if(this.key===key)return;this.key=key;
    const c=this.ctx;c.clearRect(0,0,1060,192);
    const text=(s,x,y,px,col='#fcf7eb',align='left')=>{
      c.font='700 '+px+'px Rajdhani, sans-serif';c.fillStyle=col;c.textAlign=align;c.fillText(s,x,y);
    };
    if(message){
      c.fillStyle=warning?'#852710f2':'#110e0dd6';
      const w=Math.min(1029,Math.max(306,message.length*22+66));
      c.fillRect(530-w/2,5,w,65);text(message,530,51,41,warning?'#fff':'#ffcc88','center');
      if(warning&&tracked){
        c.fillStyle='#ffc252';c.fillRect(530-w/2,67,w*progress/12,6);
      }
    }
    c.fillStyle=match.hurt>.52?'#8e260ff2':'#100e10e3';
    c.beginPath();c.moveTo(4,86);c.lineTo(1056,86);c.lineTo(1031,180);c.lineTo(29,180);c.closePath();c.fill();
    text('HP  '+hp,46,149,40);c.fillStyle='#5c413b';c.fillRect(192,123,243,20);
    c.fillStyle=hp<28?'#fc4022':'#ff854b';c.fillRect(192,123,243*hp/100,20);
    text('BOUT '+round,466,148,37);
    text(cleared+' / '+card.total,672,148,39,'#ffd88c');
    text(guardState,1006,148,37,guard>0?'#9a9591':'#8eeaff','right');
    this.map.needsUpdate=true;
  }
}

function nameplate(){
  const {ctx,tex}=board(416,79);
  const sprite=new T.Sprite(new T.SpriteMaterial({map:tex,transparent:true,depthWrite:false}));
  sprite.renderOrder=16;
  return {sprite,ctx,tex};
}
function updatePlate(plate,e,eye){
  const {ctx:c,sprite,tex}=plate;
  sprite.visible=e.hp>0&&e.age>.33;
  if(!sprite.visible)return;
  const w=Math.max(.684,eye.distanceTo(e.pos)*.152);
  sprite.scale.set(w,w*.19,1);
  sprite.position.copy(e.pos);sprite.position.y+=(e.kind==='bot'?2.16:e.height+.224);
  const key=[e.hp,e.wind>0,e.shield].join(':');
  if(plate.key===key)return;
  plate.key=key;
  c.clearRect(0,0,416,79);
  c.fillStyle=e.wind>0?'#8f2608f4':'#110f11d6';
  c.fillRect(0,0,416,74);
  c.fillStyle=e.shield?'#9ae9ff':'#fff2d8';
  c.font='700 39px Rajdhani,sans-serif';c.textAlign='center';
  const label=(e.elite?'ELITE   ':'')+e.stats.name.toUpperCase()+(e.shield?'  /  GUARD':'');
  c.fillText(label,208,44,384);
  c.fillStyle='#754633';c.fillRect(8,58,400,11);
  c.fillStyle=e.elite?'#ffb54b':'#ff5a38';c.fillRect(8,58,400*e.hp/e.max,11);tex.needsUpdate=true;
}
const footprint=new T.PlaneGeometry(1,1);
footprint.rotateX(-Math.PI/2);
export function shadow(){
  const m=new T.Mesh(footprint,new T.ShaderMaterial({
    vertexShader:`varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 p;void main(){
      float body=1.-smoothstep(.088,.33,length((p-vec2(.5,.49))*vec2(1.41,.82)));
      float contact=1.-smoothstep(.02,.238,length((p-vec2(.5,.17))*vec2(1.0,1.72)));
      gl_FragColor=vec4(.067,.029,.013,clamp(body*.41+contact*.68,0.,.78));}`,
    depthWrite:false,transparent:true
  }));
  m.rotation.y=-.838;m.renderOrder=1;
  return m;
}
function circle(batch,center,r,w,tint,frac=1,amount=1){
  for(let i=0;i<=44*frac;i++){
    const angle=i/44*tau;
    a.set(center.x+Math.sin(angle)*r,.048,center.z+Math.cos(angle)*r);
    if(i)batch.line(b,a,w,amount,tint);
    b.copy(a);
  }
}
export class BattleView {
  constructor(scene,assets,tex){
    this.scene=scene;this.assets=assets;this.tex=tex;
    this.foes=new Map();this.bursts=[];this.arcs=new ArcBatch(scene);
    this.guard=new T.Mesh(new T.RingGeometry(.14,.15,28),new T.MeshBasicMaterial({
      color:0x91efff,side:T.DoubleSide,transparent:true,opacity:.81,depthWrite:false
    }));
    this.guard.visible=false;scene.add(this.guard);
  }
  add(e){
    const model=new Fighter(e.kind,this.assets,this.tex),plate=nameplate(),shade=shadow();
    if(e.elite)model.mesh.scale.multiplyScalar(1.19);
    this.foes.set(e,{model,plate,shade});
    this.scene.add(model.mesh,plate.sprite,shade);
  }
  remove(e){
    const item=this.foes.get(e);if(!item)return;
    const {model,plate,shade}=item;
    model.dispose();shade.removeFromParent();shade.material.dispose();
    plate.sprite.removeFromParent();plate.tex.dispose();plate.sprite.material.dispose();this.foes.delete(e);
  }
  reset(){
    for(const e of this.foes.keys())this.remove(e);
    this.arcs.mesh.visible=this.guard.visible=false;this.bursts.length=0;
  }
  event(kind,e,pos){
    if(kind==='spawn')this.add(e);
    if(kind==='remove'){this.remove(e);return;}
    if(kind==='hit'||kind==='armor'){
      const f=this.foes.get(e);
      if(f&&pos){
        const mark=f.model.uni.scar.value;
        mark.set(pos.x-e.pos.x,pos.y-e.pos.y,pos.z-e.pos.z,.132);
      }
    }
    if(['hex','block','fall','armor','slash','spawn','hit'].includes(kind)){
      const p=kind==='slash'?e.target.clone().setY(1.245):kind==='spawn'?e.pos.clone().setY(.01):
        kind==='fall'?e.pos.clone().setY(1.09):pos.clone();
      this.bursts.push({kind,p,t:0});
    }
  }
  draw(dt,match,eye,hands){
    const lines=this.arcs;lines.start(318+Math.floor(match.clock*18));
    for(const [e,{model,plate,shade}] of this.foes){
      const {pos,kind,wind}=e;
      const mesh=model.mesh;
      mesh.position.copy(pos);mesh.rotation.y=e.yaw;
      // Materialise out of the sparks. The visible body always aligns with
      // the capsule, including during the entrance.
      model.pose(e.age+e.id*.356,e.gait,e.walk,wind,e.swing,e.flash,e.death);
      if(e.mode==='enter')model.uni.dissolve.value=Math.max(0,.9-e.age*2.15);
      const distance=kind==='bot'?.232:.59;
      shade.position.set(pos.x+distance,.021,pos.z-distance*.9);
      shade.scale.set(kind==='minotaur'?2.8:2,1,kind==='bot'?1.6:2.79);
      shade.visible=e.death<.74;
      updatePlate(plate,e,eye);
      if(!(wind>0))continue;
      const hex=kind==='oracle',r=hex?1.32:.784,col=hex?-2:-1;
      if(kind==='minotaur'){
        for(const s of [-1,1]){
          c.set(pos.x+s*e.dir.z*.63,.066,pos.z-s*e.dir.x*.63);
          d.copy(c).addScaledVector(e.dir,5.58);
          lines.line(c,d,.061,.97,-1);
        }
      }else if(kind==='bot'){
        model.point(2,c);c.addScaledVector(e.dir,.29);
        lines.line(c,e.aim,.032,.56,.95);
      }else{
        circle(lines,e.target,r,.056,col,1,.72);
        circle(lines,e.target,r*.885,.067,col,wind,1.35);
      }
      if(hex||kind==='bot'){
        model.point(kind==='bot'?2:5,c);
        for(let j=0;j<4;j++){
          d.set(lines.rand()-.5,lines.rand()-.5,lines.rand()-.5).multiplyScalar(.64).add(c);
          lines.bolt(c,d,.027,.53,3,1,0,hex?-2:.96);
        }
      }
    }
    for(const shot of match.missiles){
      for(let i=0;i<6;i++){
        a.copy(shot.pos);
        b.set(lines.rand()-.5,lines.rand()-.5,lines.rand()-.5).multiplyScalar(.43).add(a);
        lines.bolt(a,b,.066,.21,2,1.4,0,1);
      }
      b.copy(shot.pos).addScaledVector(shot.dir,-.85);lines.line(shot.pos,b,.133,.83,1);
    }
    for(let j=this.bursts.length-1;j>=0;j--){
      const effect=this.bursts[j],{kind,p,t}=effect;
      effect.t+=dt;
      const f=t/(kind==='fall'||kind==='spawn'?.61:.365);
      if(f>=1){this.bursts.splice(j,1);continue;}
      if(kind==='hex'){
        c.copy(p);c.y=8.45;lines.bolt(c,p,.173,.12,5,1-f,3,-2);
        circle(lines,p,1.26,.088,-2,1,1-f);
      }else if(kind==='spawn'||kind==='fall'){
        for(let i=0;i<19;i++){
          const angle=i*2.3999,r=(kind==='spawn'?.63:.94)*(.21+.79*f);
          a.set(Math.sin(angle)*r,(i%5+1)*.51*f,Math.cos(angle)*r).add(p);
          b.copy(a);b.y+=.168*(1-f);lines.line(a,b,.031,1-f,kind==='spawn'?-1:.37);
        }
        circle(lines,p,.32+f*.486,.078,-1,1,1-f);
      }else if(kind==='slash'){
        a.copy(p).addScalar(.35);b.copy(p).subScalar(.36);lines.line(a,b,.07,1-f,-1);
      }else{
        for(let i=0;i<8;i++){
          b.set(Math.sin(i*1.36),Math.cos(i*2.01),Math.sin(i*1.79)).multiplyScalar(.27).add(p);
          lines.bolt(p,b,.022,.28,3,1-f,0,kind==='armor'?-1:.06);
        }
      }
    }
    const h=hands[match.guardSide];
    this.guard.visible=!!h?.tracked&&match.guard<=0&&match.phase==='fight';
    if(this.guard.visible){
      const p=h.pose;
      this.guard.position.copy(p.palm).addScaledVector(p.normal,.039);
      this.guard.quaternion.setFromUnitVectors(front,p.normal);
    }
    lines.end();
  }
}
