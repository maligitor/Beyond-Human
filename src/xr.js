import * as T from '../vendor/three.js';
import {rooms,roomFor} from './rooms.js';
import {clearPath} from './navigation.js';
import {SpatialMenu} from './wrist-menu.js';
import {TrackedHand} from './hands.js';

const local=new T.Vector3(),world=new T.Vector3(),dir=new T.Vector3(),target=new T.Vector3(),hit=new T.Vector3();
const settings={balanced:[.9,.6],sharp:[1,.4],light:[.77,.83]};
export class LabSession {
  constructor({renderer,camera,player,level,preferences,sound,onEnd}){
    Object.assign(this,{renderer,camera,player,level,preferences,sound,onEnd});
    this.rig=new T.Group();player.add(this.rig);
    this.hands=['left','right'].map(side=>new TrackedHand(this.rig,side));
    this.menu=new SpatialMenu(this.rig);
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
      this.rig.visible=false;this.cancel();this.menu.close();
      this.onEnd();
    });
  }
  cancel(){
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
      this.cancel();this.rig.visible=true;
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
    this.zone=roomFor(x,z);
    this.sound.room(this.zone);
  }
  goToRoom(i){
    const {spawn:[x,z],facing:[tx,tz]}=rooms[i];
    this.move(x,z,Math.atan2(x-tx,z-tz));
  }
  show(page){
    this.menu.zone=this.zone;this.menu.show(page,local,this.yaw);
    this.ring.visible=false;
    for(const h of this.hands)h.aiming=false;
  }
  transition(now,callback){
    if(this.jump)return;
    this.jump={start:now,done:false,callback,duration:this.preferences.fade==='long'?570:330};
    this.sound.play('jump');
  }
  choose(id,now){
    this.sound.play();
    if(id==='exit'){this.session.end().catch(()=>{});return;}
    if(id==='back')this.show('main');
    else if(id==='guide'||id==='map')this.show(id);
    else if(id==='enter'){this.menu.started=true;this.menu.close();}
    else if(id.startsWith('room')){
      this.transition(now,()=>{this.goToRoom(Number(id.slice(4)));this.menu.started=true;this.menu.close();});
    }
  }
  tick(now,frame){
    const ref=this.renderer.xr.getReferenceSpace(),pose=ref&&frame.getViewerPose(ref);
    if(!pose||!this.session||this.session.visibilityState==='hidden'){this.cancel();return;}
    const dt=Math.min(.09,Math.max(.001,(now-this.last)*.001));this.last=now;
    local.copy(pose.transform.position);
    dir.set(0,0,-1).applyQuaternion(pose.transform.orientation);
    this.yaw=Math.atan2(-dir.x,-dir.z);
    if(this.placeOnNextPose){
      this.goToRoom(this.zone);this.show('main');this.placeOnNextPose=false;
    }
    world.copy(local).applyMatrix4(this.player.matrixWorld);
    this.level.update(now*.001,world,this.preferences.motion);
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
      if(!h.sample(frame,ref,i===0?left:right,dt,local))continue;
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
        this.actions[i]=h.tracked?this.menu.hit(h,hit):null;
        if(this.actions[i]&&h.pinch.down)clicked=this.actions[i];
      }
      this.menu.update(count>0,this.actions);
      if(clicked)this.choose(clicked,now);
      return;
    }
    // A pinch started on a menu button must be released before it can start a move.
    for(const h of this.hands){
      if(!h.tracked)continue;
      if(h.pinch.down)h.aiming=true;
      if(!h.aiming)continue;
      const t=h.dir.y<-.05?-h.origin.y/h.dir.y:-1;
      let valid=false;
      if(t>0&&t<8.6){
        hit.copy(h.origin).addScaledVector(h.dir,t);hit.y=.032;
        target.copy(hit).applyMatrix4(this.player.matrixWorld);
        valid=clearPath(world,target,this.level.blockers);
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
