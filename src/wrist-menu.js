import * as T from '../vendor/three.js';
import {rooms} from './rooms.js';
const orange='#ff712e',paper='#f1f5f2',ink='#0b151a',width=1.62,height=1.296;
const temp=new T.Vector3(),normal=new T.Vector3(),relative=new T.Vector3(),inv=new T.Quaternion();

// Canvas drawing is event driven. The panel stays fixed in the local floor space.
export class SpatialMenu {
  constructor(parent){
    const surface=document.createElement('canvas');surface.width=1200;surface.height=960;
    this.ctx=surface.getContext('2d');
    this.tex=new T.CanvasTexture(surface);
    this.tex.colorSpace=T.SRGBColorSpace;this.tex.minFilter=T.LinearFilter;this.tex.generateMipmaps=false;
    this.mesh=new T.Mesh(new T.PlaneGeometry(width,height),new T.MeshBasicMaterial({
      map:this.tex,transparent:true,depthTest:false,depthWrite:false,toneMapped:false
    }));
    this.mesh.renderOrder=84;parent.add(this.mesh);
    this.buttons=[];this.hover=[];this.tracked=false;this.started=false;this.zone=0;
    this.close();
  }
  close(){this.mesh.visible=false;this.page='';}
  show(page,eye,yaw){
    this.page=page;this.hover=[];
    this.mesh.visible=true;
    this.mesh.rotation.set(0,yaw,0);
    this.mesh.position.set(0,-.123,-1.68).applyQuaternion(this.mesh.quaternion).add(eye);
    this.draw();
  }
  hit(hand,point){
    normal.set(0,0,1).applyQuaternion(this.mesh.quaternion);
    const div=normal.dot(hand.dir);
    if(div>-.04)return null;
    const t=normal.dot(temp.subVectors(this.mesh.position,hand.origin))/div;
    if(t<.03||t>6)return null;
    point.copy(hand.origin).addScaledVector(hand.dir,t);
    relative.subVectors(point,this.mesh.position).applyQuaternion(inv.copy(this.mesh.quaternion).invert());
    const x=(.5+relative.x/width)*1200,y=(.5-relative.y/height)*960;
    if(x<0||x>1200||y<0||y>960)return null;
    const id=this.buttons.find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)?.id;
    hand.point(point,!!id);return id;
  }
  update(tracked,hovers){
    if(this.tracked===tracked&&this.hover[0]===hovers[0]&&this.hover[1]===hovers[1])return;
    this.tracked=tracked;this.hover=hovers.slice();this.draw();
  }
  draw(){
    const c=this.ctx;
    c.clearRect(0,0,1200,960);c.save();
    c.beginPath();c.moveTo(0,0);c.lineTo(1200,0);c.lineTo(1200,917);c.lineTo(1157,960);c.lineTo(0,960);c.closePath();c.clip();
    const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h);};
    rect(0,0,1200,960,'rgba(6,16,21,.965)');rect(0,0,1200,9,orange);
    const txt=(s,x,y,sz,col=paper,face='Rajdhani',align='left')=>{
      c.font=(face==='Rajdhani'?'700 ':'500 ')+sz+'px '+face+',sans-serif';
      c.fillStyle=col;c.textAlign=align;c.fillText(s,x,y);
    };
    txt('HELIX   /   RESEARCH',59,75,29,orange,'Plex');
    txt(rooms[this.zone].name.toUpperCase(),1140,75,29,paper,'Plex','right');
    this.buttons.length=0;
    const button=(id,name,x,y,w,h,primary=false,color=orange)=>{
      this.buttons.push({x,y,w,h,id});
      const selected=this.hover.includes(id),fg=selected||primary?ink:paper;
      rect(x,y,w,h,selected?paper:primary?orange:'#203139');
      if(!primary)rect(x,y,8,h,color);
      txt(name,x+w/2,y+h/2+16,48,fg,'Rajdhani','center');
    };
    if(this.page==='main'){
      const logo=document.getElementById('titleLogo');
      if(logo?.naturalWidth)c.drawImage(logo,373,106,454,125);
      else txt('BEYOND HUMAN',600,195,80,paper,'Rajdhani','center');
      button('enter',this.started?'RESUME':'ENTER LAB',115,274,970,124,true);
      button('map','FACILITY MAP',115,416,970,124);
      button('guide','HAND CONTROLS',115,558,970,124);
      button('exit','EXIT VR',115,700,970,121);
    }else if(this.page==='map'){
      txt('FACILITY MAP',600,171,66,paper,'Rajdhani','center');
      rect(578,250,44,444,'#36505a');rect(210,426,769,44,'#36505a');
      const cells=[[428,382],[428,211],[790,382],[428,553],[66,382]];
      for(let i=0;i<5;i++)button('room'+i,rooms[i].name.toUpperCase(),...cells[i],344,133,i===this.zone,rooms[i].color);
      button('back','BACK',115,723,970,104);
    }else{
      txt('HAND CONTROLS',600,181,66,paper,'Rajdhani','center');
      const rows=[['SELECT','Point, then pinch index finger and thumb.'],['TELEPORT','Pinch and hold over open floor. Release to move.'],['MENU','Hold middle finger and thumb together for ½ second.']];
      rows.forEach(([label,info],i)=>{
        txt(label,86,278+153*i,47,orange);
        txt(info,86,335+153*i,37,paper,'Space');
      });
      button('back','BACK',115,723,970,104);
    }
    txt(this.tracked?'Aim and pinch with either hand':'Set controllers aside and show your open hands',600,902,37,this.tracked?'#c9dde2':'#ffb889','Space','center');
    c.restore();this.tex.needsUpdate=true;
  }
}
