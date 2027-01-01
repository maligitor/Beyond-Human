import * as T from 'three';
import {C,group,section,noShadow,animate,light,block,circleBlock,geometry,box,panel,flat,decal,floorMark,disc,lens,axis,cylinder,ring,band,link,beam,cable,sphere,shell,arcWall,glow,metal,rubber,glass,slab,gloss,satin,pi,tau,half,sides,rand,leaves} from './model.mjs';
import {desk,stool,podium,pipeBank,rack,crate} from './equipment.mjs';
const green=0x2d916f;
const wood=slab(0x674539),bark=slab(0x47362b);

function spray(x,y,z,h,species=1,n=7){
  for(let i=0;i<n;i++){
    const theta=i*2.399+rand(-.21,.21),t=i/n;
    const a=h*rand(.7,1.07),rise=a*(.47+.52*t),length=a*(.82-t*.62);
    const spread=species===2?.64:species===0?.718:.516;
    const tint=[0xcaffc7,0xbce1b2,0xeeffce,0xdaf8fa,0xffffff][Math.floor(rand(0,5))];
    group([x,y,z],theta,()=>{
      const sx=rand(-.098,.098)*h;
      leaves(species,[[0,-.038,0],[sx*.51,rise*.716,length*.29],[sx,rise,length*.676],[sx,rise-(1-t)*h*.34,length]],[a*spread,rand(-.084,.084),0],tint);
    });
  }
}
function maple(){
  const bough=(origin,tip,r1,r2,mat=wood)=>{
    link(origin,tip,r1,mat,r1>.091?10:6,r2);
  };
  const trunk=[[0,-.04,0],[-.166,.674,.015],[-.125,1.064,.117],[.148,1.594,-.041],[.133,2.01,-.013],[.39,2.528,.022],[.336,2.98,-.07]];
  for(let j=0;j<trunk.length-1;j++){
    const r=.192-j*.025;
    bough(trunk[j],trunk[j+1],r,r-.013,bark);
    sphere(...trunk[j+1],r*.969,r*.952,r*.969,bark,9,5);
  }
  for(let i=0;i<7;i++){
    const a=i*2.399;
    bough([-.048,.264,.019],[.537*Math.sin(a),-.028,.537*Math.cos(a)],.089,.03,bark);
  }
  // Individually connected branch forks, then leaf clusters pitched from each terminal twig.
  for(let j=0;j<13;j++){
    const start=trunk[2+Math.floor(j/3)],h=1.486+.104*j+rand(-.177,.216);
    const angle=j*2.399,rad=(j===12?.376:1.398-.049*j)*rand(.86,1.177);
    const pt=(a,h,r)=>[Math.sin(a)*r,h,Math.cos(a)*r];
    const p=pt(angle-.23,h-.14,rad*.442),q=pt(angle+.19,h+.083,rad*.745);
    bough(start,p,.078-.0028*j,.049,bark); bough(p,q,.055,.036,bark);
    for(let k=0;k<3;k++){
      const phi=angle+rand(-.511,.491),end=pt(phi,h+.236+rand(-.099,.274),rad*rand(.86,1.26));
      bough(q,end,.033,.011);
      for(let i=0;i<5;i++){
        const a=i*2.4+k*1.6+j,reach=rand(.48,.844),up=rand(.13,.721);
        const tint=[0xffcd88,0xffe9ba,0xf4966b,0xdf7b66,0xffaf76,0xfff0d4][(i+j+k)%6];
        group(end,a,()=>{
          const tip=rand(-.226,.227);
          leaves(3,[[0,0,0],[tip*.4,up*.75,reach*.34],[tip,up,reach*.702]],[reach,rand(-.322,.32),0],tint);
        });
      }
    }
  }
}
function arboretum(){
  const z=-15.389;
  circleBlock(0,z,1.843);
  group([0,0,z],0,()=>{
    disc(0,.117,0,1.756,.233,C.dark,48);
    cylinder(0,.38,0,1.622,1.693,.325,C.ivory,48);
    disc(0,.546,0,1.668,.147,C.plate,48);
    arcWall(0,.493,0,1.682,.059,C.lime,48);
    disc(0,.634,0,1.639,.049,rubber(0x302a24),44);
    band(0,.663,0,1.529,1.655,C.ivory,48);
    band(0,.007,0,1.919,1.982,green,56);
    band(0,.011,0,2.023,2.066,C.snow,56);
    for(let k=0;k<12;k++)group([0,0,0],tau*k/12,()=>{
      box(0,.338,1.662,.176,.316,.093,C.slate);
      if(k%3!==0)box(0,.333,1.715,.099,.109,.053,C.lime);
      if(k%3===0){
        box(0,.347,1.684,.813,.309,.112,C.dark);
        decal('logo',0,.354,1.745,.657,.182);
      }
      flat(0,.011,2.168,.053,.185,C.snow);
    });
    for(let k=0;k<23;k++){
      const theta=2.399*k,rad=rand(.771,1.399);
      const x=Math.cos(theta)*rad,a=Math.sin(theta)*rad;
      const r=rand(.066,.226);
      geometry(new T.DodecahedronGeometry(r),k%3?slab(0x807567):slab(0x9b9f95),[x,.649,a],[theta,theta,.852],[1,.993,1.3]);
      if(k%2===0)spray(.932*x,.665,.932*a,rand(.399,.699),k%3?1:2,7);
    }
    group([0,.666,0],.28,maple);
    for(const s of sides){
      light([s*.803,1.028,.085],0xfbe3a7,1.37,2.796);
      group([s*1.202,.635,-.361],-s*1.46,()=>{
        disc(0,.779,0,.046,1.545,C.steel,8);
        box(0,1.548,0,.103,.215,.131,C.ivory);
        lens(0,1.577,.072,.038,.053,C.black,8);
        box(0,1.491,.068,.038,.019,.023,C.lime);
      });
    }
  });
}
function hydroponics(type){
  block(0,0,4.895,1.097);
  for(let s of sides) {
    box(s*2.331,1.544,0,.158,3.073,.947,C.slate);
    box(s*2.331,1.548,.487,.079,2.974,.054,C.ivory);
    box(s*2.331,2.01,.515,.036,1.708,.041,C.light);
    box(s*2.331,.228,0,.307,.451,1.056,C.plate);
  }
  box(0,.283,0,4.729,.477,.967,C.plate);
  box(0,.271,0,4.508,.292,.997,green);
  decal('logo',0,.279,.505,.859,.231);
  for(let k=0;k<3;k++){
    const y=.678+k*1.171;
    box(0,y,0,4.605,.131,1.011,C.ivory);
    box(0,y-.074,0,4.525,.061,.919,C.slate);
    box(0,y-.116,.039,4.344,.053,.356,C.light);
    if(k>0)light([0,y-.211,.097],0xbaeeff,1.696,2.77);
    if(k===2)continue;
    for(let j=0;j<6;j++){
      const x=(j-2.5)*.713;
      cylinder(x,y+.196,0,.289,.226,.282,C.cool,12);
      disc(x,y+.352,0,.288,.039,C.slate,12);
      disc(x,y+.361,0,.251,.041,rubber(0x453b32),12);
      spray(x,y+.373,0,rand(.543,.854),(j+type+k)%3,6);
      box(x,y+.021,.503,.389,.109,.021,C.dark);
      decal('barcode',x,y+.026,.516,.322,.086);
      box(x+.228,y+.026,.514,.037,.037,.033,C.lime);
    }
  }
  cable([[-2.209,.241,.342],[-2.127,.566,.614],[-1.419,.61,.611],[-.839,.572,.521],[-.793,.691,.357]],.019,C.carbon,14,6);
}
function growTower(){
  circleBlock(0,0,.712);
  cylinder(0,.372,0,.617,.714,.707,C.ivory,24);
  disc(0,.681,0,.652,.118,C.slate,24);
  box(0,.436,.606,.456,.253,.093,C.dark);
  decal('lcd4',0,.443,.66,.441,.221,glow(0xe7fff2));
  disc(0,.768,0,.576,.057,rubber(0x383123),24);
  arcWall(0,1.836,0,.61,2.143,C.window,28);
  disc(0,2.918,0,.667,.127,C.slate,24);
  disc(0,2.986,0,.564,.135,C.cool,24);
  disc(0,2.857,0,.515,.023,C.lime,24);
  for(let i=0;i<3;i++){
    const x=.613*Math.sin(i*tau/3+pi),z=.613*Math.cos(i*tau/3+pi);
    disc(x,1.793,z,.039,2.137,C.plate,8);
  }
  spray(0,.799,0,1.774,0,7);spray(0,.799,0,.842,2,6);
  light([0,2.547,0],0xc4fdd6,1.839,2.821);
}
export function botany(){
  section(4,'maple',arboretum);
  section(4,'beds',()=>{
    for(let s of sides){
      group([s*4.978,0,-14.505],-s*half,()=>hydroponics(s+1));
      group([s*3.578,0,-18.633],-s*.44,growTower);
      group([s*5.481,0,-18.03],-s*half,()=>pipeBank(0,0,0,3.016,green));
      for(let k=0;k<3;k++){
        group([s*4.386,0,-10.027-k*.668],-.64,()=>{
          if(k===2)crate(0,0,0,0,C.cool,.73);
          else{
            circleBlock(0,0,.377);cylinder(0,.341,0,.365,.253,.639,C.cool,12);
            disc(0,.663,0,.38,.086,C.plate,12);disc(0,.694,0,.336,.044,C.carbon,12);
            spray(0,.711,0,k?.813:1.291,k?0:2,8);
          }
        });
      }
    }
    group([0,0,-18.977],0,()=>desk(3.684,4));
    podium(-1.817,-12.76,.57,4);
    floorMark('mark4',0,-12.402,2.217,.6,C.snow);
  });
}

export function atriumPlants(){
  section(0,'planters',()=>{
    for(let k=0;k<4;k++)group([0,0,0],-k*half,()=>{
      group([-6.39,0,-6.39],pi/4,()=>{
        for(let i=0;i<4;i++)spray((i-1.5)*.459,.806,.712,rand(.71,1.148),i%2?0:1,6);
        spray(0,.829,.668,.877,2,6);
      });
    });
  });
}
