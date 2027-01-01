import * as T from '../vendor/three.js';
import {vec} from './pose.js';
import {TrackedHand} from './hands.js';

const descriptions={
  poke:'Extend either index finger and gently touch a surface. A spark jumps through the object and leaves a small scorch mark.',
  strike:'Raise both open palms toward the sky. When they light up, bring your hands together and point. Hold the target steady for two seconds.',
  bolt:'Close one or both fists away from an object. Once charged, extend your arm to fire a bolt or make light contact for a charged punch.',
  wave:'Rub your flat palms together for at least two seconds. Lower both palms face down near the floor. The wave lasts as long as the charge.'
};
const forward=vec().set(0,0,-1),down=vec().set(0,-1,0);
const axis=vec(),right=vec(),up=vec(),point=vec(),m=new T.Matrix4(),start=vec();

// Read-only illustrations in the power menu. The four clips share the lab,
// physical props and effects with VR. No browser input is converted to a hand.
function keyframe(h,pos,f,n,curl,extended,charge){
  const sign=h.side==='left'?-1:1;
  right.crossVectors(f,n).normalize();up.crossVectors(right,f).normalize();
  m.makeBasis(right,f,up).setPosition(pos);
  const p=h.pose,J=p.points;
  p.rotation.setFromRotationMatrix(m);
  p.palm.copy(pos);p.size=.095;p.normal.copy(up);
  const joint=(i,x,y,z)=>J[i].set(x*sign,y,z).applyMatrix4(m);
  joint(0,0,-.062,0);
  joint(1,.021,-.046,.003);joint(2,.043,-.02,.013);
  joint(3,.049-.018*curl,.005,.031);joint(4,.041-.04*curl,.026,.048);
  for(let i=0;i<4;i++){
    const x=.031-i*.021,k=i*5+5,base=.028+.007*Math.sin((i+1)*.98);
    joint(k,x*.79,-.031,.001);joint(k+1,x,base,0);
    let y=base,z=0;
    for(let j=0;j<3;j++){
      const theta=i===0&&extended?0:(curl*[1.33,2.81,4.15][j]+.04);
      const len=[.041,.027,.021][j]*(i===3?.77:i===1?1.06:1);
      y+=Math.cos(theta)*len;z+=Math.sin(theta)*len;
      joint(k+2+j,x,y,z);
    }
  }
  h.tracked=h.group.visible=true;h.pointer.visible=h.dot.visible=false;h.charge=charge;h.draw();
}

export class Showcase {
  constructor(xr,output){
    this.xr=xr;this.sim=xr.sim;this.fx=xr.fx;
    this.renderer=xr.renderer;
    this.output=output.getContext('2d',{alpha:false});
    this.group=new T.Group();xr.level.scene.add(this.group);this.group.visible=false;
    this.hands=['left','right'].map(side=>new TrackedHand(this.group,side));
    this.camera=new T.PerspectiveCamera(39,960/414,.014,68);
    this.active=false;
    this.buttons=Array.from(document.querySelectorAll('[data-ability]'));
    for(const btn of this.buttons)btn.onclick=()=>this.pick(btn.dataset.ability);
    this.toggle=document.getElementById('freeze');
    this.toggle.onclick=()=>{this.pause(!this.paused);this.last=performance.now();};
  }
  pause(pause){
    if(pause)this.xr.sound.hum(0);
    this.paused=pause;this.toggle.textContent=pause?'▶':'Ⅱ';
    this.toggle.setAttribute('aria-label',pause?'Play demonstration':'Pause demonstration');
  }
  open(){
    if(this.active)return;
    this.active=true;this.group.visible=true;
    this.renderer.setPixelRatio(1);this.renderer.setSize(960,414,false);
    this.pause(!this.xr.preferences.motion);
    this.pick(this.kind||'strike');
  }
  close(){
    if(!this.active)return;
    this.active=this.group.visible=false;
    this.xr.abilities.reset(this.xr.hands);
    this.renderer.setSize(240,135,false);
  }
  pick(kind){
    this.kind=kind;
    document.getElementById('moveText').textContent=descriptions[kind];
    for(const btn of this.buttons)btn.setAttribute('aria-pressed',String(btn.dataset.ability===kind));
    this.restart();this.last=performance.now();
    this.time=this.paused?1.06:0;
    this.draw(.012);
  }
  restart(){
    this.xr.abilities.reset(this.xr.hands);
    this.time=0;this.fired=false;this.state={busy:false};
    for(const h of this.hands){h.tracked=h.group.visible=false;h.charge=0;}
  }
  tick(now){
    if(!this.active||this.paused||now-this.last<32)return;
    const dt=Math.min(.083,(now-this.last)/1000);this.last=now;
    this.time+=dt;
    if(this.time>3.62)this.restart();
    this.draw(dt);
  }
  draw(dt){
    const {camera:cam,sim,fx,xr,kind,hands,state}=this,t=this.time;
    const ease=Math.min(1,Math.max(0,(t-.52)*2.12));
    const easeIn=ease*ease*(3-2*ease);
    const fade=Math.min(1,Math.max(0,1-(t-1)*1.7));
    const movieDt=t>=1&&t<2.38?dt*(kind==='wave'?.31:.24):dt;
    const view=(x,y,z,tx,ty,tz,fov)=>{
      cam.position.set(x,y,z);cam.lookAt(tx,ty,tz);cam.fov=fov;cam.updateProjectionMatrix();
    };
    if(kind==='poke'){
      view(-3.939+.018*t,1.186,5.203,-3.698,1.046,4.876,33);
      axis.set(-.73,-.19,-.658).normalize();
      const dest=point.set(-3.74,1.03,4.794);
      start.copy(dest).addScaledVector(axis,-.299+.122*easeIn-.055*(1-fade));
      keyframe(hands[1],start,axis,down,.95,true,t>=1?.22*fade:0);
      if(!this.fired&&t>=1){
        const hit=sim.ray(start,axis,1);
        if(hit)xr.abilities.jolt('poke',hands[1].pose.points[9],hit,axis);
      }
    }else if(kind==='wave'){
      view(-2.48-.09*t,1.68,6.494,-3.74,.54,4.909,48);
      for(let i=0;i<2;i++){
        start.set(-3.64+(i?1:-1)*(.067+.14*easeIn),.17+.41*(1-easeIn)+.16*(1-fade),5.656);
        axis.set(i?-1:1,-.22-easeIn*7,0).normalize();
        keyframe(hands[i],start,forward,axis,.035,false,fade);
      }
      if(!this.fired&&t>=1){
        const center=vec().set(-3.64,.038,5.64);
        state.burst={center,radius:0,time:0,duration:2.4,hit:new Set()};
        fx.impact('wave',center,{point:center,normal:vec().set(0,1,0)});
        xr.sound.play('wave');
      }
      if(state.burst){
        xr.abilities.burst=state.burst;xr.abilities.wave(movieDt);state.burst=xr.abilities.burst;
      }
    }else if(kind==='bolt'){
      view(0,1.58,-12.503,0,1.391,-16.44,42);
      for(let i=0;i<2;i++){
        start.set((i?-1:1)*-.218,1.469+.037*easeIn-.09*(1-fade),-12.774-easeIn*.194);
        axis.set(i?-.027:.027,.008,-1).normalize();
        keyframe(hands[i],start,axis,down,.99,false,t<1?.45+.55*easeIn:.63*fade);
        if(!this.fired&&t>=1){
          const hit=sim.ray(start,axis,26);
          if(hit)xr.abilities.jolt('bolt',hands[i].pose.points[11],hit,axis);
        }
      }
    }else{
      view(-1.01+.135*t,1.47,-11.989,0,1.6,-16.32,38);
      const aim=point.set(0,1.379,-16.442);
      const dir=axis.subVectors(aim,cam.position).normalize();
      const hit=sim.ray(cam.position,dir,13);
      if(t<1&&hit){
        const center=hit.point.clone().addScaledVector(hit.normal,.024);
        fx.glows.forEach(g=>g.visible=false);
        state.aim={center,hit};
      }
      if(!this.fired&&t>=1&&hit)xr.abilities.strike(hit);
    }
    if(t>=1)this.fired=true;
    sim.step(movieDt,[]);
    xr.level.update(t,cam.position,true);
    fx.frame(movieDt,hands,cam.position,state);
    if(kind==='strike'&&t<1&&state.aim){
      const {center,hit}=state.aim;
      fx.ring(center,hit.normal,.292,.037,1,.67);
      fx.ring(center,hit.normal,.352,.081,t,1.5);
      fx.glow(center,.39,.7);fx.arcs.end();
    }
    this.renderer.render(xr.level.scene,cam);
    this.output.drawImage(this.renderer.domElement,0,0);
    if(this.paused)this.xr.sound.hum(0);
  }
}
