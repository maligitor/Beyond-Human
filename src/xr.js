import * as T from '../vendor/three.js';
import {rooms,roomFor} from './rooms.js';
import {clearPath} from './navigation.js';
import {SpatialMenu} from './wrist-menu.js';
import {Abilities} from './abilities.js';
import {ElectricFX} from './electric.js';
import {LabPhysics} from './physics.js';
import {TrackedHand} from './hands.js';
import {arenaPath} from './survival.js';
import {FightHUD} from './battle-view.js';

const local=new T.Vector3(),world=new T.Vector3(),dir=new T.Vector3(),target=new T.Vector3(),hit=new T.Vector3();
const settings={balanced:[.9,.6],sharp:[1,.4],light:[.77,.83]};
export class LabSession {
  constructor({renderer,camera,player,level,arena,preferences,sound,onEnd,sync}){
    Object.assign(this,{renderer,camera,player,level,arena,preferences,sound,onEnd,sync});
    this.rig=new T.Group();player.add(this.rig);
    this.hands=['left','right'].map(side=>new TrackedHand(this.rig,side));
    this.sim=new LabPhysics(level);
    this.fx=new ElectricFX(level.scene,this.sim,sound,preferences);
    this.abilities=new Abilities(this.sim,this.fx,sound,preferences);
    this.lab={sim:this.sim,fx:this.fx,abilities:this.abilities};
    this.inArena=false;this.hud=new FightHUD(this.rig);
    this.menu=new SpatialMenu(this.rig,preferences);
    this.menu.match=arena.match;
    this.ring=new T.Mesh(new T.RingGeometry(.215,.249,44),new T.MeshBasicMaterial({color:0x70efff,side:T.DoubleSide}));
    this.ring.rotation.x=-Math.PI/2;this.rig.add(this.ring);
    this.blackout=new T.Mesh(new T.SphereGeometry(.28,12,8),new T.MeshBasicMaterial({
      color:0x050b0e,side:T.BackSide,depthWrite:false,depthTest:false,transparent:true
    }));
    this.blackout.renderOrder=120;this.rig.add(this.blackout);
    this.rig.visible=this.blackout.visible=this.ring.visible=false;
    this.actions=[null,null];
    this.reset=()=>{this.placeOnNextPose=true;this.cancel();};
    renderer.xr.addEventListener('sessionend',()=>{
      this.reference?.removeEventListener('reset',this.reset);
      this.session=null;this.reference=null;
      this.rig.visible=false;this.cancel();this.menu.close();this.abilities.reset(this.hands);
      if(this.inArena){this.arena.stop(this.hands);this.switchMode(false);}
      this.onEnd();
    });
  }
  get activeLevel(){return this.inArena?this.arena.level:this.level;}
  switchMode(arena){
    this.abilities.pause(this.hands);
    this.hud.mesh.visible=false;
    this.inArena=this.menu.arena=arena;
    for(const h of this.hands)h.cuff.visible=arena;
    const mode=arena?this.arena:this.lab;
    this.abilities=mode.abilities;this.fx=mode.fx;this.sim=mode.sim;
    this.activeLevel.scene.add(this.player);
    this.activeLevel.scene.updateMatrixWorld(true);
    this.menu.started=false;
    this.untracked=0;
  }
  cancel(){
    this.abilities.pause(this.hands);
    this.hud.mesh.visible=false;
    this.jump=null;this.blackout.visible=this.ring.visible=false;
    for(const h of this.hands)h.lose();
  }
  async start(){
    const [scale,foveation]=settings[this.preferences.quality];
    const xr=this.renderer.xr;
    xr.setFramebufferScaleFactor(scale);xr.setFoveation(foveation);
    this.session=await navigator.xr.requestSession('immersive-vr',{
      requiredFeatures:['local-floor','hand-tracking']
    });
    try{
      this.cancel();this.switchMode(true);this.rig.visible=true;
      this.menu.started=false;this.menu.zone=0;this.menu.tracked=false;
      this.zone=0;this.placeOnNextPose=true;this.last=0;
      this.camera.position.set(0,0,0);this.camera.rotation.set(0,0,0);
      this.session.addEventListener('visibilitychange',()=>{
        if(this.session?.visibilityState!=='visible')this.cancel();
      });
      await xr.setSession(this.session);
      this.reference=xr.getReferenceSpace();
      this.reference?.addEventListener('reset',this.reset);
    }catch(error){
      try{await this.session?.end();}catch{}
      if(this.inArena)this.switchMode(false);
      this.rig.visible=false;throw error;
    }
  }
  move(x,z,heading){
    const p=this.player;
    if(heading!==undefined)p.rotation.y=heading-this.yaw;
    // Subtract the user's actual tracked head offset. Preserve floor height and room scale.
    const shift=dir.copy(local).applyQuaternion(p.quaternion);
    p.position.set(x-shift.x,0,z-shift.z);
    p.updateMatrixWorld(true);
    this.zone=this.inArena?0:roomFor(x,z);
    this.sound.room(this.zone);
  }
  goToRoom(i){
    const {spawn:[x,z],facing:[tx,tz]}=rooms[i];
    this.move(x,z,Math.atan2(x-tx,z-tz));
  }
  show(page){
    this.abilities.pause(this.hands);
    this.hud.mesh.visible=false;
    const phase=this.arena.match.phase;
    if(this.inArena&&page==='main'&&(phase==='lost'||phase==='won'))page='result';
    this.menu.zone=this.zone;this.menu.show(page,local,this.yaw);
    this.ring.visible=false;
    for(const h of this.hands)h.aiming=false;
  }
  transition(now,callback){
    if(this.jump)return;
    this.abilities.pause(this.hands);
    this.jump={start:now,done:false,callback,duration:this.preferences.fade==='long'?570:330};
    this.sound.play('jump');
  }
  choose(id,now){
    this.sound.play();
    if(id==='exit'){this.session.end().catch(()=>{});return;}
    if(id==='back')this.show('main');
    else if(id==='arena'){
      this.transition(now,()=>{this.switchMode(true);this.move(0,11.96,0);this.show('main');});
    }
    else if(id==='practice'){
      this.transition(now,()=>{
        this.arena.stop(this.hands);this.switchMode(false);
        this.goToRoom(0);this.show('main');
      });
    }
    else if(id==='fight'||id==='next'||id==='retryFight'){
      if(!this.inArena)return;
      this.preferences.power='electricity';this.sync();
      this.transition(now,()=>{
        this.move(0,11.96,0);this.arena.start(this.hands,id==='next');
        this.menu.started=true;this.menu.close();
      });
    }
    else if(id==='guide'||id==='map'||id==='powers'||id==='rules'||id==='retire')this.show(id);
    else if(id==='lobby')this.transition(now,()=>{
      this.arena.stop(this.hands);this.menu.started=false;
      this.move(0,11.96,0);this.show('main');
    });
    else if(id==='equip'||id==='assist'){
      if(id==='equip'&&this.inArena&&this.menu.started)return;
      if(id==='equip')this.preferences.power=this.preferences.power==='none'?'electricity':'none';
      else this.preferences.assist=!this.preferences.assist;
      this.sync();this.menu.draw();
    }
    else if(id==='reset'){
      this.transition(now,()=>{
        this.abilities.reset(this.hands);
        this.menu.close();this.menu.started=true;
      });
    }
    else if(id==='bench'){
      this.transition(now,()=>{
        this.move(-3.74,5.327,0);this.menu.close();this.menu.started=true;
      });
    }
    else if(id==='enter'){this.menu.started=true;this.menu.close();}
    else if(id.startsWith('room')){
      this.transition(now,()=>{this.goToRoom(Number(id.slice(4)));this.menu.started=true;this.menu.close();});
    }
  }
  tick(now,frame){
    const ref=this.renderer.xr.getReferenceSpace(),pose=ref&&frame.getViewerPose(ref);
    if(!pose||!this.session||this.session.visibilityState!=='visible'){this.cancel();return;}
    const dt=Math.min(.09,Math.max(.001,(now-this.last)*.001));this.last=now;
    local.copy(pose.transform.position);
    dir.set(0,0,-1).applyQuaternion(pose.transform.orientation);
    this.yaw=Math.atan2(-dir.x,-dir.z);
    if(this.placeOnNextPose){
      if(this.inArena)this.move(0,11.96,0);
      else this.goToRoom(this.zone);
      this.show('main');this.placeOnNextPose=false;
    }
    world.copy(local).applyMatrix4(this.player.matrixWorld);
    this.activeLevel.update(now*.001,world,this.preferences.motion);
    if(this.inArena)this.arena.lights(this.preferences.motion?now*.001:0);
    if(this.jump){
      const jump=this.jump,f=(now-jump.start)/jump.duration;
      this.blackout.visible=true;this.blackout.position.copy(local);
      this.blackout.material.opacity=Math.min(1,Math.max(0,Math.min(f,1-f)*2.8));
      if(f>=.45&&!jump.done){
        jump.callback();jump.done=true;
        this.blackout.material.opacity=1;
      }else if(f>=1){this.jump=null;this.blackout.visible=false;}
      this.ring.visible=false;
      for(const h of this.hands)h.lose();
      return;
    }
    let left=null,right=null;
    if(this.session.visibilityState==='visible'){
      for(const source of this.session.inputSources){
        if(!source.hand)continue;
        if(source.handedness==='left')left=source;
        if(source.handedness==='right')right=source;
      }
    }
    let count=0,hold=false;
    for(let i=0;i<2;i++){
      const h=this.hands[i];
      if(!h.sample(frame,ref,i===0?left:right,dt,local,this.player.matrixWorld))continue;
      count++;
      if(h.hold>=.5&&!h.latched){hold=true;h.latched=true;}
    }
    if(hold){
      this.show('main');this.sound.play();
      for(const h of this.hands)h.pinch.reset();
    }
    this.ring.visible=false;
    if(this.menu.page){
      let clicked=null;
      for(let i=0;i<2;i++){
        const h=this.hands[i];
        if(h.tracked){
          this.sim.constrain(h,world);h.draw();
        }
        this.actions[i]=h.tracked?this.menu.hit(h,hit):null;
        if(this.actions[i]&&h.pinch.down)clicked=this.actions[i];
      }
      this.menu.update(count>0,this.actions);
      if(clicked)this.choose(clicked,now);
      return;
    }
    if(this.inArena){
      const match=this.arena.match;
      if(!count){
        this.untracked+=dt;
        if(this.untracked>.63){
          if(this.untracked-dt<=.63)this.abilities.pause(this.hands);
          this.hud.update(match,local,this.yaw,world,this.yaw+this.player.rotation.y,false);
          return;
        }
      }else this.untracked=0;
      this.sound.face(world,this.yaw+this.player.rotation.y);
      if(this.arena.tick(dt,world,this.hands)){
        this.show('result');return;
      }
      this.hud.update(match,local,this.yaw,world,this.yaw+this.player.rotation.y,true);
    }else this.abilities.update(dt,this.hands,world);
    for(const h of this.hands)if(h.tracked)h.draw();
    if(this.inArena&&this.arena.match.phase!=='fight')return;
    // A pinch started on a menu button must be released before it can start a move.
    for(const h of this.hands){
      if(!h.tracked)continue;
      if(this.abilities.busy||h.item||h.pose.grip||h.pose.menuSign){
        h.aiming=false;continue;
      }
      if(h.pinch.down)h.aiming=true;
      if(!h.aiming)continue;
      const t=h.dir.y<-.05?-h.origin.y/h.dir.y:-1;
      let valid=false;
      if(t>0&&t<8.6){
        hit.copy(h.origin).addScaledVector(h.dir,t);hit.y=.032;
        target.copy(hit).applyMatrix4(this.player.matrixWorld);
        valid=(this.inArena?arenaPath(world,target):clearPath(world,target,this.level.blockers))&&!this.sim.blocked(target);
        h.point(hit,valid);
        this.ring.visible=true;this.ring.position.copy(hit);
        this.ring.material.color.setHex(valid?0x62f2ff:0xff6927);
      }
      if(h.pinch.up){
        h.aiming=false;
        if(valid){
          const x=target.x,z=target.z;
          this.transition(now,()=>this.move(x,z));break;
        }
      }
    }
  }
}
