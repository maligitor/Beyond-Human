import * as T from '../vendor/three.js';
import {shadow} from './battle-view.js';

const $=id=>document.getElementById(id);
// This view has camera and playback controls only. No desktop combat input.
export class Spectator {
  constructor(arena,title,settings){
    this.arena=arena;this.title=title;this.settings=settings;this.hero=title.champion;
    this.camera=new T.PerspectiveCamera(51,1,.04,76);
    this.shade=shadow();
    this.shade.position.set(.59,.021,3.67);this.shade.scale.set(2,1,2.79);
    $('watchAngle').onclick=()=>{this.index=(this.index+1)%3;this.updateView();};
    $('watchPlay').onclick=()=>this.pause(!this.paused);
  }
  resize(aspect){
    this.camera.aspect=aspect;
    this.updateView();
  }
  pause(value){
    this.paused=value;this.last=0;this.dirty=true;
    $('watchPlay').setAttribute('aria-label',value?'Play preview':'Pause preview');
    $('watchPlay').querySelector('use').setAttribute('href',value?'#play':'#pause');
  }
  open(){
    this.index=0;
    this.pause(!this.settings.motion);
    this.arena.level.scene.add(this.hero.mesh,this.shade);
    this.hero.mesh.position.set(0,0,4.2);this.hero.mesh.rotation.y=Math.PI;
    this.arena.startPreview();
    for(let i=0;i<14;i++)this.arena.watch(.05,this.hero);
    this.updateView();
  }
  close(){
    if(!this.arena.demo)return;
    this.arena.stop([]);
    this.shade.removeFromParent();
    this.hero.mesh.position.set(0,0,0);
    this.title.scene.add(this.hero.mesh);
  }
  updateView(){
    const c=this.camera,portrait=c.aspect<1;
    $('watchNumber').textContent=(this.index+1)+' / 3';
    c.fov=(this.index===2?45:51)+(portrait?Math.min(37,19/c.aspect):0);
    if(!this.index){
      this.focus();
    }else if(this.index===1){
      c.position.set(5.17,4.01,7.57);
      c.lookAt(.45,.669,.826);
    }else{
      c.position.set(-3.81,1.3,-5.73);
      c.lookAt(-.54,1.27,3.6);
    }
    c.updateProjectionMatrix();this.dirty=true;
  }
  focus(){
    const c=this.camera,portrait=c.aspect<1;
    const angle=this.arena.heading,x=Math.cos(angle),z=Math.sin(angle);
    const step=portrait?.66:1.16,back=portrait?2.64:1.81;
    c.position.set(x*step-z*back,1.71,4.2+x*back+z*step);
    c.lookAt(5.32*z-.35*x,1.32,4.2-5.32*x-.35*z);
  }
  draw(renderer,now,redraw){
    if(this.paused&&!this.dirty&&!redraw)return;
    const dt=this.last?Math.min(.077,(now-this.last)*.001):1/48;
    this.last=now;this.dirty=false;
    if(!this.paused)this.arena.watch(dt,this.hero);
    if(!this.index&&this.settings.motion)this.focus();
    this.arena.lights(this.arena.time);
    renderer.render(this.arena.level.scene,this.camera);
  }
}
