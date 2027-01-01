import * as T from 'three';
import {C,group,section,noShadow,animate,light,block,circleBlock,geometry,box,panel,flat,decal,floorMark,disc,lens,axis,cylinder,ring,band,link,beam,cable,sphere,shell,arcWall,glow,metal,rubber,glass,slab,gloss,satin,pi,tau,half,sides,rand} from './model.mjs';
import {rack,desk,crate,stool,screen,podium,pipeBank,keepClear,safetyRail} from './equipment.mjs';

const blue=0x277f9f,alloy=metal(0xc7d0d4),anthracite=0x455561;
function samples(j){
  switch(j){
    case 0:
      // Turned and milled bore, nested rings and a toothed flank.
      group([0,.312,0],[.19,-.325,.02],()=>{
        ring(0,0,0,.217,.048,alloy,32,[0,0,0],8);
        ring(0,0,0,.122,.038,C.gold,24,[0,0,0],6);
        for(let i=0;i<12;i++)group([0,0,0],[0,0,i*tau/12],()=>{
          box(0,.258,0,.068,.097,.129,C.steel);
          if(i%2===0)box(0,.166,0,.045,.092,.059,C.plate);
        });
      });break;
    case 1:
      group([0,.241,0],.253,()=>{
        box(0,0,0,.465,.465,.465,satin(0xe8581f),.031);
        for(let s of sides){
          group([0,0,s*.234],s<0?pi:0,()=>{
            decal('logo',0,.029,0,.304,.089);
            decal('barcode',-.047,-.112,.002,.204,.052,C.snow);
          });
          box(.212*s,.128,0,.048,.027,.474,C.snow);
        }
      });break;
    case 2:
      sphere(0,.298,0,.296,.296,.296,metal(0xedf4ff),32,18);
      disc(0,.039,0,.167,.066,C.dark,20);
      break;
    case 3:
      geometry(new T.DodecahedronGeometry(.343,0),gloss(0x156176),[0,.312,0],[.37,.21,-.04]);
      break;
    case 4:
      group([0,.301,0],[.21,-.21,.34],()=>{
        ring(0,0,0,.222,.079,C.gold,28,0,10);
        ring(0,0,0,.226,.077,C.gold,28,[0,1.025,0],10);
      });
  }
}

function carousel(){
  group([0,0,-14.7],0,()=>{
    block(0,0,5.917,1.829);
    for(let s of sides){
      flat(0,.009,s*1.128,6.443,.041,C.snow);
      flat(0,.009,s*1.228,6.443,.082,blue);
      flat(s*3.2,.009,0,.04,2.31,C.snow);
      flat(s*3.29,.009,0,.075,2.531,blue);
      for(let u of sides)floorMark('hazard',s*2.833,u*1.403,.759,.107);
    }
    box(0,.108,0,5.76,.208,1.423,C.dark,.068);
    box(0,.477,0,5.366,.609,1.233,C.plate);
    box(0,.476,0,5.219,.52,1.277,C.slate);
    for(let i=0;i<5;i++){
      const x=(i-2)*1.058;
      box(x,.476,0,.994,.502,1.307,i===2?blue:C.cool);
      for(let s of sides)group([x,.469,s*.66],s===1?0:pi,()=>{
        if(i===2)decal('logo',0,0,0,.827,.219);
        else{
          decal('vent',0,0,0,.578,.237);
          box(.379,.11,0,.067,.019,.02,C.lime);
        }
      });
    }
    box(0,.809,0,5.88,.211,1.538,C.dark,.036);
    box(0,.94,0,5.937,.087,1.582,C.ivory,.034);
    for(let s of sides){
      box(0,.842,.774*s,5.618,.056,.029,C.led);
      box(2.88*s,.813,0,.224,.119,1.556,blue);
    }
    for(let j=0;j<5;j++) {
      const x=(j-2)*1.142;
      group([x,.978,0],0,()=>{
        cylinder(0,.069,0,.414,.473,.126,anthracite,24);
        disc(0,.134,0,.413,.038,C.plate,24);
        disc(0,.165,0,.37,.032,C.carbon,24);
        band(0,.184,0,.31,.34,C.ice,24);
        group([0,.183,0],0,()=>samples(j));
        light([0,.31,.27],0x87deff,.45,.91);
        group([0,.109,.613],[-.944,0,0],()=>{
          box(0,0,0,.49,.232,.057,C.dark);
          decal('lcd'+(j===1?2:j),0,0,.034,.456,.201,glow(0xafedff));
        });
        floorMark('ticks',0,-.641,.818,.194,C.slate,pi,.011);
      });
    }
  });
}
function pendulum(){
  // The far weight is lifted, with twin suspension lines on each ball.
  box(0,.032,0,1.346,.064,.763,C.black);
  for(const s of sides) {
    cable([[-.598,.062,s*.306],[-.598,.924,s*.306],[-.544,1.019,s*.306],[.544,1.019,s*.306],[.598,.924,s*.306],[.598,.062,s*.306]],.027,C.steel,18);
  }
  for(let k=0;k<5;k++){
    const x=.202*(k-2);
    const bob=()=>{
      for(let s of sides)link([0,0,.296*s],[0,-.629,0],.004,C.plate,5);
      sphere(0,-.703,0,.101,.101,.101,C.chrome,16,10);
    };
    if(k===4)animate('bob',[x,1.054,0],'pendulum',2.8,bob);
    else group([x,1.054,0],0,bob);
  }
}
function press() {
  block(0,0,2.731,1.385);
  box(0,.332,0,2.669,.662,1.347,C.slate);
  for(let s of sides){
    box(.71*s,.346,.68,1.168,.535,.062,C.cool);
    decal('vent',.727*s,.335,.724,.856,.313);
    box(s*1.128,1.523,0,.282,2.223,.994,C.ivory);
    box(s*1.131,1.697,.518,.171,1.833,.079,C.plate);
    box(s*1.131,1.697,.562,.042,1.48,.023,C.light);
    disc(s*.850,1.691,-.294,.053,1.932,C.chrome,12);
  }
  box(0,.691,.029,2.074,.099,1.292,C.plate);
  box(0,.828,.055,1.48,.169,1.083,C.blackMetal);
  decal('hazard',0,.831,.601,1.462,.099);
  disc(0,.958,0,.471,.123,C.steel,24);
  disc(0,1.128,0,.275,.251,C.orange,12);
  box(0,2.656,0,2.723,.498,1.274,blue);
  decal('logo',0,2.656,.645,1.219,.341);
  box(0,2.893,0,2.734,.141,1.359,C.plate);
  disc(0,2.317,0,.46,.224,C.dark,20);
  disc(0,1.97,0,.242,.568,C.chrome,16);
  disc(0,1.687,0,.391,.141,C.plate,20);
  arcWall(0,1.691,0,.397,.073,C.ice,20);
  box(0,1.69,-.517,1.932,1.982,.041,C.slate);
  panel(0,1.561,.585,1.954,1.793,C.window);
  light([0,1.729,.359],0xb4f2ff,1.351,2.12);
  cable([[-.890,2.953,0],[-1.234,3.234,0],[-1.354,2.956,-.401],[-1.01,2,-.541]],.049,C.carbon,16,6);
}
function shelves(){
  block(0,0,3.612,1.041);
  for(let s of sides){
    box(s*1.707,1.426,0,.146,2.852,.959,C.slate);
    box(s*1.707,1.393,.481,.088,2.777,.088,blue);
  }
  box(0,1.329,-.444,3.299,2.631,.066,C.dark);
  for(let k=0;k<4;k++){
    box(0,.134+.829*k,0,3.472,.088,.986,C.plate);
    box(0,.125+.829*k,.492,3.356,.053,.028,C.cool);
    if(k!==0)box(0,.088+.829*k,.33,3.201,.043,.146,C.ice);
  }
  for(let i=-1;i<=1;i++){
    crate(i*1.078,.188,0,0,[C.steel,C.ivory,blue][i+1],.997);
    for(let k=-1;k<=1;k++){
      const a=i*1.046+k*.291,h=.433+.08*k;
      disc(a,1.009+h/2,0,.133,h,C.steel,10);
      disc(a,1.019+h,0,.118,.072,i===0?C.orange:blue,10);
    }
    group([i*1.08,1.847,0],.451*i,()=>{
      box(0,.306,0,.635,.587,.566,i?C.ivory:C.orange,.035);
      decal('bin',0,.313,.294,.453,.184);
    });
  }
}
export function objectLab(){
  section(2,'specimens',carousel);
  section(2,'benches',()=>{
    group([-2.459,0,-19.074],0,shelves);
    group([1.589,0,-18.868],0,press);
    group([3.966,0,-18.696],-.421,()=>rack(2));
    group([-4.986,0,-13.484],half,()=>{
      desk(3.084,2,false);
      group([-.398,.965,.012],0,pendulum);
      screen(1.015,.964,-.222,.698,2);
    });
    group([4.997,0,-13.835],-half,()=>desk(3.673,2));
    stool(3.898,-13.781);
    podium(2.698,-17.531,-.589,2);
    crate(-4.807,0,-10.137,.311,C.cool,1.252);
    crate(-4.761,.801,-10.109,.113,blue,1.04);
    crate(4.883,0,-10.405,-.738,C.dark,1.249);
    group([0,0,-16.644],pi,()=>{
      floorMark('mark2',0,0,2.3,.631,C.snow);
    });
    floorMark('mark2',0,-12.671,2.3,.631,C.snow);
    group([4.831,0,-16.79],-half,()=>pipeBank(0,0,-.419,3.073,blue,5));
  });
}
