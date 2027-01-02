import * as T from '../vendor/three.js';
import {rooms} from './rooms.js';
import {ARCHETYPES} from './survival.js';
const orange='#ff712e',paper='#f1f5f2',ink='#0b151a',width=1.62,height=1.296;
const temp=new T.Vector3(),normal=new T.Vector3(),relative=new T.Vector3(),inv=new T.Quaternion();

// Canvas drawing is event driven. The panel stays fixed in the local floor space.
export class SpatialMenu {
  constructor(parent,preferences){
    this.settings=preferences;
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
    const match=this.match,profile=match.profile,rank=profile.rank;
    const active=this.arena&&['caged','fight'].includes(match.phase);
    txt(this.arena?'COLOSSEUM   /   SURVIVAL':'PRACTICE   /   LAB',59,75,29,orange,'Plex');
    txt(this.arena?'LEVEL '+rank.level+'   /   '+rank.value+' OF '+rank.goal+' XP':rooms[this.zone].name.toUpperCase(),1140,75,29,paper,'Plex','right');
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
      if(this.arena){
        button(active?'enter':this.settings.power==='electricity'?'fight':'powers',
          active?'RESUME BOUT':this.settings.power==='electricity'?'ENTER ARENA':'CHOOSE POWER',115,274,970,124,true);
        button('powers',active?'ELECTRICITY   /   TECHNIQUES':this.settings.power==='electricity'?'ELECTRICITY   /   EQUIPPED':'ELECTRICITY',115,415,970,105,false,'#75deff');
        button('guide','HAND CONTROLS',115,539,476,100);
        button('rules','SURVIVAL GUIDE',609,539,476,100);
        button(active?'retire':'practice',active?'LEAVE BOUT':'PRACTICE LAB',115,658,476,96);
        button('exit','EXIT VR',609,658,476,96);
        txt(active?'Health '+match.hp+'     /     Defeated '+match.cleared+' of '+match.card.total:
          'Keep your play area clear. Use small hand movements.',600,826,34,'#e4daca','Space','center');
      }else{
      button('enter',this.started?'RESUME':'ENTER LAB',115,274,970,124,true);
      button('powers',this.settings.power==='electricity'?'ELECTRICITY   /   EQUIPPED':'CHOOSE POWER',115,415,970,113,false,'#58daff');
      button('guide','HAND CONTROLS',115,546,474,108);
      button('map','FACILITY MAP',607,546,478,108);
      button('bench','GRIP BENCH',115,672,474,96);
      button('arena','COLOSSEUM',607,672,478,96);
      txt('Keep your play area clear. Small movements are enough.',600,826,31,'#b4c9d1','Space','center');
      }
    }else if(this.page==='result'){
      const won=match.phase==='won';
      txt(won?'VICTORY':'DEFEAT',600,214,114,won?'#ffc676':'#ff8051','Rajdhani','center');
      txt(won?('+'+match.award+' XP     /     '+(match.levelUp?'LEVEL UP':'BOUT CLEARED')):'Earned XP is safe',600,290,46,paper,'Rajdhani','center');
      rect(146,343,908,16,'#594c3d');rect(146,343,908*rank.fraction,16,orange);
      txt('Level '+rank.level+'     /     Streak '+match.streak+'     /     Best '+profile.best,600,419,38,paper,'Space','center');
      const unlocked=won&&match.levelUp&&Object.values(ARCHETYPES)[rank.level-1];
      txt(unlocked?'New opponent   /   '+unlocked.name:'Opponents defeated   '+match.cleared+' of '+match.card.total,600,478,34,unlocked?'#80edff':'#ccbda7','Space','center');
      button(won?'next':'retryFight',won?'NEXT BOUT':'TRY AGAIN',115,536,970,121,true);
      button('lobby','MAIN MENU',115,681,476,103);
      button('exit','EXIT VR',609,681,476,103);
    }else if(this.page==='retire'){
      txt('LEAVE THIS BOUT?',600,266,73,orange,'Rajdhani','center');
      txt('Your streak will end. You keep all banked XP.',600,356,39,paper,'Space','center');
      button('back','KEEP FIGHTING',115,467,970,124,true);
      button('lobby','LEAVE BOUT',115,615,970,118);
    }else if(this.page==='rules'){
      txt('SURVIVAL GUIDE',600,176,61,paper,'Rajdhani','center');
      const rules=[
        ['ATTACK','Charge a fist and reach out, or touch up close.'],
        ['GUARD','Show an open palm to the attacker. Let it recharge.'],
        ['EVADE','Pinch to teleport clear of attack rings and charges.'],
        ['ADVANCE','Survive to bank XP. New levels bring more opponents.']
      ];
      rules.forEach(([title,detail],i)=>{
        txt(title,85,252+i*115,38,orange);
        txt(detail,85,297+i*115,34,paper,'Space');
      });
      button('back','BACK',115,717,970,108);
    }else if(this.page==='powers'){
      txt('ELECTRICITY',77,173,64,'#89edff');
      const enabled=this.settings.power==='electricity';
      if(this.arena&&!active)button('fight',enabled?'ENTER ARENA':'EQUIP & FIGHT',674,105,452,88,true);
      else if(!this.arena)button('equip',enabled?'UNEQUIP':'EQUIP',723,105,402,88,!enabled,'#62edff');
      else txt('EQUIPPED',1108,165,37,'#7de6ff','Plex','right');
      const moves=[
        ['CONTACT','Extend your index finger and touch a surface.'],
        ['SKY STRIKE','Raise both palms up. Join hands and aim for 2 s.'],
        ['ARC FIST','Close either fist. Charge, then reach or tap.'],
        ['GROUND WAVE','Rub flat palms for 2 s or more, then face them down.']
      ];
      moves.forEach(([title,info],i)=>{
        txt(title,78,251+i*108,38,'#7de6ff');
        txt(info,78,293+i*108,34,paper,'Space');
      });
      txt(this.settings.assist?'Seated mode accepts palms below your chest.':'Lower both palms near the floor. No impact needed.',78,661,32,'#bdcbd0','Space');
      button('assist',this.settings.assist?'SEATED':'FLOOR',75,709,318,108);
      if(this.arena)button('rules','SURVIVAL',410,709,385,108);
      else button('reset','RESET LAB',410,709,385,108);
      button('back','BACK',812,709,315,108);
    }else if(this.page==='map'){
      txt('FACILITY MAP',600,171,66,paper,'Rajdhani','center');
      rect(578,250,44,444,'#36505a');rect(210,426,769,44,'#36505a');
      const cells=[[428,382],[428,211],[790,382],[428,553],[66,382]];
      for(let i=0;i<5;i++)button('room'+i,rooms[i].name.toUpperCase(),...cells[i],344,133,i===this.zone,rooms[i].color);
      button('back','BACK',115,723,970,104);
    }else{
      txt('HAND CONTROLS',600,181,66,paper,'Rajdhani','center');
      const rows=[['GRAB','Cup your fingers around an object. Open to drop.'],['SELECT','Point, then pinch index finger and thumb.'],['TELEPORT','Hold a pinch over open floor. Release to move.'],['MENU','Hold middle finger and thumb together for ½ second.']];
      rows.forEach(([label,info],i)=>{
        txt(label,86,252+119*i,40,orange);
        txt(info,86,300+119*i,34,paper,'Space');
      });
      button('back','BACK',115,723,970,104);
    }
    txt(this.tracked?'Aim and pinch with either hand':'Set controllers aside and show your open hands',600,902,37,this.tracked?'#c9dde2':'#ffb889','Space','center');
    c.restore();this.tex.needsUpdate=true;
  }
}
