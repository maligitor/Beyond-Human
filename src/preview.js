import * as T from '../vendor/three.js';
import {rooms} from './rooms.js';

const $=id=>document.getElementById(id);
const clamp=T.MathUtils.clamp;

export class Preview {
  constructor({camera,canvas,render,sound,modal,showMenu}) {
    this.camera=camera;
    this.render=render;
    this.sound=sound;
    this.visible=false;
    this.index=0;this.point=0;
    this.drag=null;
    this.transitions=0;
    const enter=(i,p=0)=>this.change(i,p);
    $('prevRoom').onclick=()=>enter(this.index-1);
    $('nextRoom').onclick=()=>enter(this.index+1);
    $('resetView').onclick=()=>enter(this.index,this.point);
    $('viewpoint').onclick=()=>enter(this.index,this.point+1);
    $('leavePreview').onclick=()=>showMenu();
    $('mapButton').onclick=()=>modal('plan','Facility map');
    const locations=[[2,2],[2,1],[3,2],[2,3],[1,2]];
    this.chips=rooms.map(({name,code,color},i)=>{
      const el=document.createElement('button');
      el.innerHTML='<span>'+code+'</span>'+name;
      el.style.setProperty('--accent',color);
      el.style.gridColumn=locations[i][0];
      el.style.gridRow=locations[i][1];
      el.onclick=()=>{$('panel').close();enter(i);};
      $('floorPlan').append(el);
      return el;
    });
    canvas.addEventListener('pointerdown',e=>{
      if(!this.visible||e.button!==0||!e.isPrimary||this.transitioning)return;
      canvas.setPointerCapture(e.pointerId);
      this.drag={x:e.clientX,y:e.clientY,yaw:camera.rotation.y,pitch:camera.rotation.x,id:e.pointerId};
    });
    canvas.addEventListener('pointermove',e=>{
      const d=this.drag;
      if(!d||d.id!==e.pointerId||!this.visible)return;
      $('dragHint').hidden=true;
      const speed=this.camera.fov*Math.PI/180/innerHeight;
      this.camera.rotation.set(clamp(d.pitch+(e.clientY-d.y)*speed,-1.48,1.48),d.yaw+(e.clientX-d.x)*speed,0,'YXZ');
      this.render();
    });
    const stop=()=>{this.drag=null;};
    canvas.addEventListener('lostpointercapture',stop);
    canvas.addEventListener('pointercancel',stop);
    canvas.addEventListener('wheel',e=>{
      if(!this.visible||e.ctrlKey)return;
      e.preventDefault();
      this.zoom=clamp(this.zoom+e.deltaY*.046,-28,15);
      this.resize();this.render();
    },{passive:false});
    document.addEventListener('keydown',e=>{
      if(!this.visible||$('panel').open||e.altKey||e.metaKey||e.ctrlKey)return;
      if(e.key==='Escape')showMenu();
      else if(e.key==='ArrowLeft')enter(this.index-1);
      else if(e.key==='ArrowRight')enter(this.index+1);
      else if(e.key.toLowerCase()==='v')enter(this.index,this.point+1);
      else if(e.key.toLowerCase()==='m')$('mapButton').click();
      else return;
      e.preventDefault();
    });
  }
  open(){
    this.visible=true;
    $('dragHint').hidden=false;
    clearTimeout(this.hintTime);
    this.hintTime=setTimeout(()=>$('dragHint').hidden=true,5000);
    this.place(0,0);
  }
  hide(){
    this.visible=false;this.transitions++;this.transitioning=false;this.drag=null;
    $('viewFade').classList.remove('cover');
    clearTimeout(this.hintTime);
  }
  resize(){
    if(!this.visible)return;
    const base=[66,62,65,69,66][this.index]-(this.point===1?12:0);
    this.camera.fov=clamp(base+this.zoom+clamp((1.3-this.camera.aspect)*40,0,31),34,102);
    this.camera.updateProjectionMatrix();
  }
  change(i,p){
    if(this.transitioning)return;
    const current=++this.transitions;
    const next=(i+rooms.length)%rooms.length,view=p%rooms[next].views.length;
    this.transitioning=true;
    this.drag=null;
    $('dragHint').hidden=true;
    $('viewFade').classList.add('cover');
    this.sound.play('jump');
    setTimeout(()=>{
      if(this.transitions!==current||!this.visible)return;
      this.place(next,view);
      this.transitioning=false;
      requestAnimationFrame(()=>$('viewFade').classList.remove('cover'));
    },115);
  }
  place(i,p){
    this.index=i;this.point=p;this.zoom=0;
    const room=rooms[i],[eye,target]=room.views[p];
    this.camera.rotation.order='YXZ';
    this.camera.position.fromArray(eye);
    this.camera.lookAt(...target);
    this.resize();
    this.sound.room(i);
    $('zoneTitle').textContent=room.name;
    $('zoneCode').textContent=room.code;
    $('zoneSub').textContent=room.label;
    $('viewNumber').textContent=(p+1)+' / '+room.views.length;
    $('preview').style.setProperty('--accent',room.color);
    this.chips.forEach((el,k)=>k===i?el.setAttribute('aria-current','location'):el.removeAttribute('aria-current'));
    this.render(true);
  }
}
