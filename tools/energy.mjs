import {C,group,section,noShadow,animate,light,block,circleBlock,geometry,box,panel,flat,decal,floorMark,disc,lens,axis,cylinder,ring,band,link,beam,cable,sphere,shell,arcWall,glow,metal,rubber,glass,slab,gloss,satin,pi,tau,half,sides,rand} from './model.mjs';
import {rack,desk,crate,stool,screen,podium,pipeBank,keepClear,safetyRail} from './equipment.mjs';

const yellow=0xf4ac25, blue=glow(0x2bc5ff), hot=glow(0xa6fbff);
function coil(){
  // An open water-cooled induction column. The trusses support both magnet banks.
  circleBlock(0,0,1.816);
  keepClear(0,0,2.066,yellow,28);
  disc(0,.083,0,1.819,.166,C.dark,56);
  cylinder(0,.239,0,1.559,1.781,.168,C.steel,56);
  band(0,.328,0,1.281,1.521,yellow,48);
  disc(0,.43,0,1.293,.248,C.blackMetal,40);
  arcWall(0,.45,0,1.305,.073,blue,48);
  disc(0,.583,0,1.379,.095,C.steel,48);
  cylinder(0,.746,0,1.017,1.263,.257,C.slate,40);
  for(let k=0;k<12;k++)group([0,0,0],(k+.5)*tau/12,()=>{
    box(0,.192,1.681,.279,.243,.306,C.slate);
    box(0,.244,1.837,.14,.045,.031,hot);
    box(0,.706,1.138,.201,.218,.209,k%2?C.mid:yellow);
  });
  for(let k=0;k<4;k++)group([0,0,0],(k+.5)*half,()=>{
    box(0,2.084,1.391,.231,3.499,.278,C.plate);
    box(0,2.201,1.56,.156,2.733,.133,yellow);
    box(0,2.107,1.628,.059,1.897,.034,C.dark);
    box(0,2.16,1.651,.039,1.428,.033,hot);
    for(let s of sides){
      disc(s*.163,2.209,1.34,.057,3.548,C.steel,8);
      beam([s*.34,.366,1.44],[s*.121,1.18,1.433],.113,.183,C.slate);
    }
    for(let y of [1.024,3.217,3.924])box(0,y,1.459,.513,.196,.44,C.dark);
    beam([0,3.293,1.446],[0,3.866,.842],.189,.233,C.steel);
    cable([[.118,.291,1.319],[.284,.793,1.452],[.253,2.673,1.548],[.321,3.836,1.233],[.272,4.06,.804]],.068,C.carbon,14);
  });
  for(let k=0;k<2;k++)group([0,k?4.232:0,0],[k?pi:0,0,0],()=>{
    if(k){
      disc(0,.429,0,1.273,.336,C.dark,40);
      cylinder(0,.689,0,1.018,1.243,.209,C.steel,40);
      disc(0,.231,0,1.386,.121,C.plate,40);
      arcWall(0,.42,0,1.286,.1,yellow,44);
      disc(0,.157,0,.932,.069,C.dark,32);
    }
    for(let i=0;i<4;i++) {
      disc(0,.86+i*.102,0,.994-i*.083,.062,i%2?C.gold:C.plate,32);
      disc(0,.903+i*.102,0,.856-i*.085,.057,blue,32);
    }
    disc(0,1.272,0,.546,.151,C.dark,32);
    disc(0,1.351,0,.441,.067,hot,28);
    arcWall(0,.979,0,1.138,.497,C.window,40);
    ring(0,1.243,0,1.141,.032,C.steel,36,[half,0,0],5);
  });
  arcWall(0,2.092,0,.858,2.036,glass(0x81d7ff),40);
  disc(0,2.103,0,.122,1.523,hot,20);
  for(let i=0;i<4;i++){
    const a=i*half;
    const x=Math.sin(a),z=Math.cos(a);
    light([x*.957,2.09,z*.957],0x22cfff,6.18,4.24);
    light([x*1.37,.62,z*1.37],0x2dc9ff,1.866,2.871);
  }
  animate('induction',[0,2.119,0],'spin',.478,()=>{
    for(let j=0;j<3;j++) {
      const path=[];
      for(let i=0;i<=22;i++){
        const t=i/22,a=tau*(t+j*.333),r=.25+.121*Math.sin(t*pi);
        path.push([Math.cos(a)*r,(t-.5)*1.584,Math.sin(a)*r]);
      }
      cable(path,.021,blue,28,5);
    }
    for(let j=0;j<3;j++){
      ring(0,(j-1)*.376,0,.57,.032,j===1?C.ice:blue,32,[half,.21*j,0],6);
    }
  });
  animate('rotor',[0,2.122,0],'spin',-.344,()=>{
    for(let k=0;k<6;k++)group([0,0,0],tau*k/6,()=>{
      arcWall(0,0,0,.992,.163,C.slate,8,-.41,.82);
      arcWall(0,0,0,.996,.04,hot,8,-.323,.646);
      box(0,0,.946,.189,.32,.189,C.plate);
      box(0,0,1.05,.111,.19,.022,yellow);
    });
  });
}
function cell(){
  const h=3.096;
  circleBlock(0,0,.759);
  disc(0,.134,0,.717,.268,C.blackMetal,20);
  cylinder(0,.327,0,.505,.663,.138,C.steel,20);
  disc(0,1.585,0,.542,2.498,C.mid,24);
  for(let j=0;j<8;j++){
    disc(0,.556+j*.283,0,.588,.231,j%2?C.ivory:C.cool,20);
    arcWall(0,.698+j*.283,0,.551,.039,blue,20);
  }
  for(let s of sides){
    box(s*.377,1.527,.387,.097,2.547,.111,C.plate);
    box(s*.375,1.739,.458,.039,1.772,.033,yellow);
  }
  box(0,1.527,.575,.358,.696,.112,C.dark);
  decal('triangle',0,1.671,.638,.283,.247,glow(0xffc54f));
  for(let j=0;j<4;j++)box(0,1.254+.058*j,.631,.176,.029,.02,j<3?C.lime:C.mid);
  cylinder(0,2.827,0,.48,.599,.183,C.plate,20);
  disc(0,2.972,0,.487,.164,yellow,20);
  disc(0,h,0,.408,.093,C.carbon,16);
  disc(0,h+.123,0,.25,.216,C.steel,16);
}
export function energy(){
  const z=-15.443;
  section(3,'core',()=>{
    group([0,0,z],0,coil);
    for(let s of sides){
      cable([[s*.441,3.932,z],[s*.621,4.633,z-.45],[s*1.84,4.481,z-1.61],[s*2.748,4.787,-18.406],[s*3.029,5.845,-18.48]],.098,C.carbon,22,8);
      cable([[s*.319,3.862,z],[s*.199,4.747,z-.278],[s*1.345,4.634,z-1.49],[s*2.671,4.961,-18.48],[s*2.823,5.837,-18.489]],.051,C.plate,18);
      safetyRail(s*1.864,-13.426,1.867,s*.729,yellow);
      safetyRail(s*1.864,-17.46,1.867,-s*.729,yellow);
    }
  });
  section(3,'capacitors',()=>{
    for(let s of sides){
      for(let k=0;k<2;k++){
        const x=s*(2.671+1.745*k);
        group([x,0,-18.604],-s*.38,cell);
        cable([[x,3.3,-18.606],[x,3.736,-18.681],[x,3.844,-19.28],[x,3.802,-20]],.099,C.plate,13,7);
        cable([[s*.84,.185,z-1.473],[s*1.556,.093,z-1.764],[x,.083,-17.207],[x,.211,-18.443]],.074,C.carbon,13,7);
      }
      for(let k=0;k<2;k++)group([s*4.934,0,-14.004-k*1.352],-s*half,()=>rack(3,k===0));
      group([s*5.492,0,-16.745],-s*half,()=>pipeBank(0,0,0,4.307,yellow));
    }
    group([4.992,0,-11.38],-half,()=>desk(3.268,3));
    stool(3.919,-11.064);
    group([-4.937,0,-11.374],half,()=>{
      rack(3);
      group([-1.183,0,0],0,()=>rack(3,false));
    });
    podium(-1.985,-12.118,.413,3);
    floorMark('warning',0,-11.973,1.595,.557);
  });
}
