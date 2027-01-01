import * as T from 'three';
import {C,group,section,noShadow,animate,light,block,circleBlock,geometry,box,panel,flat,decal,floorMark,disc,lens,axis,cylinder,ring,band,link,beam,cable,sphere,shell,arcWall,glow,metal,rubber,glass,slab,gloss,pi,tau,half,sides,rand} from './model.mjs';

export const trim=[C.orange,C.orange,0x2288af,0xe79c23,0x309875];
export const indicators=[C.ice,C.alert,C.led,C.sun,C.lime];
const upright=(x,y,z,w,h,d,mat)=>box(x,y,z,w,h,d,mat,0,.48);
const tiny=(x,y,z,w,h,d,mat)=>box(x,y,z,w,h,d,mat,0,0);

// The handrails and their shadows set the scale of the open roof.
function rail(x,y,z,w,n=5) {
  for(let k=0;k<=n;k++){
    const a=x-w/2+w*k/n;
    upright(a,y+.47,z,.05,.94,.05,C.plate);
    tiny(a,y+.14,z,.09,.28,.085,C.mid);
  }
  tiny(x,y+.935,z,w+.04,.055,.075,C.steel);
  tiny(x,y+.47,z,w,.037,.037,C.steel);
  upright(x,y+.08,z,w,.14,.06,C.dark);
}
function serviceLight(x,y,z,w,color=C.light) {
  upright(x,y,z,w,.128,.23,C.dark);
  tiny(x,y-.063,z,w-.16,.035,.165,color);
  tiny(x,y-.03,z+.117,w-.16,.045,.012,color);
  light([x,y-.15,z+.07],0xafebff,1.18,2.75);
}
function wireLoop(x,y,z,length,sag,r,mat=C.carbon) {
  cable([[x,y,z],[x+length*.13,y-sag*.66,z+.15],[x+length*.4,y-sag,z+.23],[x+length*.78,y-sag*.78,z+.11],[x+length,y-.02,z]],r,mat,14,5);
}
function mast(x,y,z,h){
  disc(x,y+h*.42,z,.075,h*.84,C.plate,8);
  disc(x,y+h*.89,z,.025,h*.22,C.plate,6);
  disc(x,y+h*.82,z,.109,.145,C.alert,8);
  for(const a of [.24,.34,.55])box(x+.17,y+h*a,z,.45,.045,.06,C.mid);
  box(x+.41,y+h*.4,z,.13,h*.39,.23,C.ivory);
}
function serviceBox(x,y,z,w,h){
  box(x,y,z,w,h,.44,C.slate,0,.6);
  panel(x,y,z+.223,w-.075,h-.075,C.cool,.6);
  decal('vent',x,y+h*.18,z+.226,w-.145,h*.45);
  tiny(x,y-h*.25,z+.24,.08,.033,.02,C.lime);
}
// One structural elevation, looking from the middle of the atrium.
export function gateway(id){
  const accent=trim[id],lit=indicators[id];
  for(const s of sides) {
    const x=s*5.36;
    // A layered wall with a cut-out for the doorway and a recessed viewing gallery.
    box(x,2.35,-8,5.28,4.7,.36,C.concrete,0,.85,51);
    box(s*3.21,1.89,-7.7,.79,3.78,.4,C.dark);
    upright(s*3.2,.13,-7.39,.9,.26,.26,C.blackMetal);
    upright(s*3.32,1.92,-7.39,.59,3.13,.25,C.ivory);
    upright(s*2.93,1.92,-7.46,.095,3.62,.08,accent);
    upright(s*2.795,1.86,-7.73,.125,3.72,.83,C.plate);
    tiny(s*2.728,1.79,-7.63,.016,2.71,.06,C.light);
    tiny(s*2.793,2.05,-7.303,.06,2.52,.018,C.ice);
    tiny(s*3.37,1.44,-7.251,.245,.39,.07,C.black);
    tiny(s*3.37,1.57,-7.21,.165,.048,.01,C.lime);
    decal('barcode',s*3.32,2.96,-7.259,.34,.104,C.mid);
    // Wide sill level and dark glass ribbon behind mullions.
    upright(s*5.46,1.8,-7.765,3.57,3.53,.1,C.slate);
    for(let j=0;j<3;j++){
      const a=s*(4.275+j*1.161);
      panel(a,.91,-7.697,1.14,1.62,j===1?C.cool:C.ivory);
      panel(a,2.67,-7.696,1.14,1.866,C.ivory);
      if(j===2)decal('vent',a,.42,-7.687,.88,.32);
    }
    upright(s*5.42,.117,-7.635,3.7,.234,.28,C.slate);
    upright(s*5.42,3.71,-7.76,3.72,.18,.32,C.dark);
    upright(s*5.42,4.22,-7.74,3.72,.88,.22,C.slate);
    for(let k=0;k<2;k++){
      const a=s*(4.47+k*1.83);
      panel(a,4.22,-7.622,1.76,.808,gloss(0x17343f),.55);
      tiny(a,4.55,-7.613,1.33,.025,.015,C.ice);
    }
    // Wing identifier, the repeated compass icon and room entrance.
    upright(s*4.54,1.96,-7.63,1.59,3.46,.14,accent);
    decal(s===-1?'num'+id:'bay'+id,s*4.54,2.45,-7.553,1.31,1.19,glow(0xd1dde3));
    decal('barcode',s*4.54,.57,-7.554,.77,.23,C.snow);
    tiny(s*4.54,1.63,-7.553,1.03,.028,.018,C.snow);
    upright(s*7.48,2.5,-7.55,.56,5.04,.58,C.steel);
    upright(s*7.48,2.2,-7.23,.36,4.21,.12,C.dark);
    for(const j of [1.01,2.81,4.11])tiny(s*7.48,j,-7.156,.25,.21,.04,accent);
    // Splayed frame legs at the upper corners.
    beam([s*2.72,2.96,-7.53],[s*2.12,3.63,-7.53],.23,.84,C.dark);
    beam([s*2.69,2.89,-7.105],[s*2.07,3.586,-7.105],.085,.034,C.steel);
    upright(s*2.95,1.76,-8.19,.47,3.51,.3,C.steel);
    tiny(s*2.79,1.7,-8.354,.06,2.78,.03,C.ice);
    block(s*3.15,-7.91,.88,1.22);
  }
  box(0,4.15,-8,5.5,1.22,.38,C.slate,0,.9);
  box(0,4.084,-7.67,7.25,1.13,.7,C.dark,0,.9);
  decal('gate'+id,0,4.09,-7.312,5.29,.99,glow(0xebf2ff));
  for(const s of sides){
    tiny(s*3.13,4.06,-7.306,.51,.72,.018,C.mid);
    decal('vent',s*3.13,4.06,-7.291,.445,.633);
    tiny(s*3.13,4.521,-7.286,.43,.035,.026,lit);
  }
  upright(0,3.54,-7.7,5.6,.188,.8,C.blackMetal);
  serviceLight(0,3.428,-7.57,4.42);
  // Top of doorway as seen from inside the room.
  upright(0,4.08,-8.27,5.9,1.1,.2,C.dark);
  group([0,4,-8.38],pi,()=>decal('atrium',0,.08,0,3.09,.68,glow(0xf0f4fd)));
  // Upper service balcony with alternating open conduit and ribbed cladding.
  box(0,4.796,-7.48,16,.24,1.85,C.slate,0,.58);
  upright(0,4.823,-6.53,16,.313,.12,C.plate);
  upright(0,4.894,-6.458,15.8,.05,.021,accent);
  rail(0,4.975,-6.584,13.13,10);
  for(const s of sides){
    upright(s*5.44,5.92,-8.19,5.11,2,.38,C.concrete);
    for(let k=0;k<4;k++){
      const u=s*(3.57+1.119*k);
      upright(u,5.9,-7.83,1.08,1.94,.3,k===2?C.cool:C.ivory);
      if(k===1||k===2)decal('vent',u,6.46,-7.668,.86,.36);
    }
    upright(s*2.76,5.83,-7.8,.33,1.96,.56,C.plate);
    beam([s*2.75,5.1,-7.5],[s*3.67,6.725,-6.52],.203,.278,C.mid);
    serviceBox(s*5.91,5.48,-7.25,1.51,.93);
    serviceLight(s*4.84,4.58,-6.96,2.99);
    for(const j of [0,1]){
      axis(s*4.53,6.14+j*.195,-7.38,.072,3.16,j?C.steel:accent,8);
    }
  }
  upright(0,6.98,-7.29,15.7,.28,1.84,C.mid);
  upright(0,6.97,-6.29,15.96,.49,.27,C.dark);
  upright(0,7.21,-6.27,15.98,.107,.37,C.cool);
  for(let j=0;j<5;j++)upright((j-2)*3.02,6.886,-6.13,2.958,.238,.14,C.ivory);
  for(const s of sides)if(id%2===0||s>0){
    wireLoop(s*1.45,6.79,-6.46,3.5*s,.76,.039);
    wireLoop(s*1.31,6.79,-6.57,3.42*s,1.05,.023);
  }
  if(id%2) mast(-5.8,7.09,-7.54,3.13);
  // Flush threshold, stripes and stencils.
  flat(0,.006,-8,5.46,1.16,C.plate,1.15);
  for(const s of sides){
    flat(0,.011,-8+s*.511,5.409,.059,C.seal);
    flat(0,.014,-8+s*.434,5.409,.05,accent);
    for(let k=0;k<4;k++)floorMark('hazard',s*(1.23+k*.377),-8,.378,.25,C.snow,0,.016);
    flat(s*2.01,.008,-5.607,.072,3.585,accent,.6);
    flat(s*2.128,.007,-5.755,.021,3.29,C.snow);
    flat(s*2.011,.007,-10.94,.065,4.718,accent);
    flat(s*2.11,.007,-10.04,.021,2.93,C.snow);
    floorMark('arrow',s*1.58,-6.82,.382,.414,C.snow);
  }
  floorMark('mark'+id,0,-5.9,2.31,.63,C.snow);
  floorMark('arrow',0,-4.91,.58,.53,C.snow);
  flat(0,.006,-3.69,4.1,.076,accent);
  for(let j=-2;j<=2;j++)flat(3.38+j*.231,.008,-6.869,.157,.49,C.smoke);
}

export function atrium(){
  section(0,'plaza',()=>{
    flat(0,0,0,16,16,C.deck,1.37);
    for(let i=0;i<4;i++){
      group([0,0,0],-i*half,()=>{
        gateway(i+1);
        // The diagonal buttress and a low planter/utility station fill the corner.
        group([-6.39,0,-6.39],pi/4,()=>{
          box(0,2.38,-.31,2.23,4.765,.79,C.dark,0,.84);
          box(0,2.31,.14,1.54,4.62,.23,C.cool);
          box(0,2.31,.281,.89,4.62,.077,C.slate);
          for(let s of sides){
            upright(s*.593,2.65,.294,.109,3.63,.14,C.plate);
            tiny(s*.593,2.83,.382,.056,2.87,.039,C.light);
          }
          decal('logo',0,3.71,.325,.862,.241);
          for(let j=0;j<6;j++)upright(0,.55+j*.4,.36,.828,.28,.114,C.mid);
          light([0,2.73,.8],0xbfe9ff,1.8,2.91);
          box(0,.343,.62,2.21,.685,.799,C.slate,.068);
          box(0,.39,1.018,2.08,.423,.06,C.cool);
          decal('vent',0,.393,1.052,1.41,.267);
          box(0,.709,.659,2.327,.107,.871,C.ivory);
          box(0,.767,.676,2.147,.07,.68,C.seal);
          block(0,.168,2.38,1.92);
          // Corner struts leave an unobstructed view of the sky.
          upright(0,5.87,.05,.925,2.077,.94,C.mid);
          beam([-3.31,6.985,2.153],[3.31,6.985,2.153],.382,.428,C.slate);
          upright(0,7.202,2.153,6.6,.092,.529,C.steel);
          upright(0,6.939,2.378,6.064,.212,.111,C.ivory);
          upright(0,6.801,2.401,4.682,.034,.062,C.light);
          for(const s of sides)beam([s*.34,4.91,.14],[s*1.947,6.977,2.17],.222,.273,C.plate);
        });
      });
    }
  });
  section(0,'gyroscope',()=>{
    circleBlock(0,0,2.42);
    disc(0,.065,0,2.26,.13,C.carbon,72);
    cylinder(0,.171,0,2.08,2.24,.144,C.steel,72);
    disc(0,.272,0,2.06,.09,C.dark,72);
    disc(0,.34,0,2.02,.06,C.ivory,64);
    disc(0,.383,0,1.64,.055,C.blackMetal,64);
    disc(0,.423,0,1.141,.071,C.slate,64);
    disc(0,.474,0,.79,.062,C.black,48);
    band(0,.012,0,2.39,2.435,C.snow,80);
    band(0,.014,0,2.72,2.75,C.dark,80);
    band(0,.372,0,1.892,1.976,C.orange,80);
    band(0,.418,0,1.35,1.39,C.ice,64);
    band(0,.514,0,.58,.614,C.led,64);
    arcWall(0,.278,0,2.073,.032,C.ice,72);
    for(let i=0;i<24;i++){
      group([0,0,0],i*tau/24,()=>{
        const even=i%3===0;
        flat(0,.017,2.568,even?.078:.027,even?.161:.096,C.snow);
        tiny(0,.384,1.75,.103,.028,.171,C.plate);
        if(even){
          box(0,.201,2.109,.391,.183,.344,C.dark);
          tiny(0,.188,2.285,.232,.029,.019,C.light);
          box(0,.479,.959,.206,.056,.197,C.plate);
          floorMark('ring',0,3.133,1.12,.492,C.snow);
        }
      });
    }
    // Two precision forks carry the moving induction rings.
    group([0,0,0],-.34,()=>{
      for(const s of sides){
        const x=s*1.797;
        shell([[.39,.284,.41,0,x],[.64,.215,.31,0,x],[1.88,.131,.181,0,x],[2.113,.169,.249,0,x]],C.ivory,8);
        beam([x,.53,.269],[x,1.93,.161],.118,.064,C.dark);
        beam([x,.774,.288],[x,1.81,.211],.036,.048,C.led);
        axis(x,2.13,0,.284,.453,C.plate,20);
        axis(s*2.041,2.13,0,.246,.077,C.orange,20);
        axis(s*2.088,2.13,0,.152,.068,C.blackMetal,20);
        axis(s*2.132,2.13,0,.085,.029,C.ice,16);
      }
      // Fixed ceramic outer race. Free rings are separate GPU batches.
      ring(0,2.13,0,1.512,.122,C.ivory,64,[-.29,0,0],8);
      ring(0,2.13,0,1.391,.032,C.dark,60,[-.29,0,0]);
      ring(0,2.13,0,1.385,.013,C.ice,60,[-.29,0,0]);
    });
    animate('precession',[0,2.13,0],'precess',.31,()=>{
      ring(0,0,0,1.178,.071,C.steel,56,[.65,0,0],8);
      ring(0,0,0,1.1,.025,C.alert,56,[.65,0,0],5);
      ring(0,0,0,.919,.058,C.dark,48,[-.52,1,0],8);
      ring(0,0,0,.862,.017,C.light,48,[-.52,1,0],5);
    });
    animate('prism',[0,2.13,0],'prism',.51,()=>{
      const geo=new T.IcosahedronGeometry(.507,0);
      geometry(geo,gloss(0x1f4254));
      const wire=new T.EdgesGeometry(geo);
      for(let i=0;i<wire.attributes.position.count;i+=2){
        const a=new T.Vector3().fromBufferAttribute(wire.attributes.position,i);
        const b=new T.Vector3().fromBufferAttribute(wire.attributes.position,i+1);
        link(a.toArray(),b.toArray(),.009,C.led,5);
      }
    });
    light([0,2,0],0x7ddcff,3.8,4);
    for(let i=0;i<4;i++)light([Math.cos(i*half)*1.7,.7,Math.sin(i*half)*1.7],0x9ee8ff,.68,2);
  });
}

function sideWall(id,side) {
  const accent=trim[id];
  // A window strip above modular utility panels.
  box(0,1.476,-.238,12.09,2.952,.48,C.concrete,0,.8,51);
  upright(0,.18,.042,11.98,.36,.142,C.slate);
  for(let k=0;k<8;k++){
    const x=-5.25+1.5*k;
    panel(x,1.647,.018,1.478,2.558,k===3||k===6?C.cool:C.ivory,.884);
    tiny(x,2.606,.022,1.482,.053,.056,accent);
    if(k%3===1)decal('vent',x,2.29,.036,1.11,.409);
    if(k%4===2)decal('barcode',x,1.862,.037,.456,.158,C.mid);
  }
  upright(0,2.988,.064,12.18,.154,.496,C.plate);
  upright(0,4.83,.064,12.18,.308,.437,C.slate);
  upright(0,5.37,-.15,12.11,.905,.528,C.concrete);
  upright(0,5.797,.095,12.12,.129,.654,C.plate);
  for(let k=0;k<4;k++){
    const x=(k-1.5)*2.991;
    panel(x,3.847,-.092,2.956,1.648,C.window,0);
    upright(x,3.867,.012,.059,1.753,.123,C.plate);
    upright(x,5.366,.131,2.946,.735,.128,k===2?accent:C.cool);
    if(k===2)decal('logo',x,5.368,.203,1.738,.468);
    // Metal brackets project over the worktops. They carry the task lights.
    if(k!==1){
      beam([x-.991,4.77,.124],[x-.991,3.849,1.463],.069,.086,C.steel);
      beam([x+.991,4.77,.124],[x+.991,3.849,1.463],.069,.086,C.steel);
      serviceLight(x,3.818,1.473,2.585);
    }
  }
  for(let i=-1;i<=1;i++){
    const x=i*3;
    upright(x,2.637,.117,.209,5.274,.269,C.plate);
    upright(x,1.367,.245,.254,2.73,.177,C.mid);
    upright(x,4.095,.257,.191,2.41,.084,C.cool);
    tiny(x,1.937,.345,.058,.739,.02,C.ice);
    tiny(x,.546,.339,.254,.093,.047,accent);
    beam([x,4.536,.173],[x,5.675,1.352],.182,.212,C.plate);
  }
  for(let p=0;p<2;p++){
    const y=4.897+p*.192;
    axis(0,y,.391,.076,11.792,p?C.plate:C.dark,10);
    for(let k=-1;k<=1;k++)axis(3.984*k,y,.391,.103,.078,accent,10);
  }
  if(id!==4||side===1)wireLoop(-3.41,4.741,.552,5.618,.7,.038);
  if(id===1||id===3)wireLoop(-3.23,4.745,.65,5.216,1.137,.023,C.orange);
}

export function roomShell(id) {
  const accent=trim[id];
  section(id,'architecture',()=>{
    flat(0,0,-14,12,12,C.deck,1.37);
    for(const s of sides){
      group([s*6,0,-14],-s*half,()=>sideWall(id,s));
      // Structural columns and setback for equipment at the two far corners.
      upright(s*5.696,2.93,-19.677,.622,5.861,.664,C.slate);
      upright(s*5.679,2.41,-19.307,.34,4.806,.131,C.ivory);
      upright(s*5.681,2.16,-19.233,.083,3.557,.037,C.ice);
      block(s*5.65,-19.584,.762,.927);
      upright(s*5.714,2.931,-8.382,.637,5.862,.518,C.plate);
      upright(s*4.441,2.248,-8.214,2.956,4.49,.114,C.whiteWall);
      upright(s*4.77,2.287,-8.296,.877,4.571,.057,accent);
      group([s*4.77,2.6,-8.335],pi,()=>decal('num'+id,0,0,0,.747,.692));
      box(s*5.315,5.809,-14,1.475,.158,12.124,C.steel,0,.876);
      upright(s*4.59,5.79,-14,.182,.311,12.029,C.dark);
      for(const z of [-12.18,-15.81]){
        beam([s*4.705,5.762,z+1.672],[s*3.274,5.602,z],.129,.126,C.plate);
        beam([s*4.705,5.762,z-1.672],[s*3.274,5.602,z],.129,.126,C.plate);
      }
      upright(s*3.321,5.583,-14,.138,.167,10.913,C.plate);
      tiny(s*3.321,5.504,-14,.065,.029,10.14,C.light);
      for(let k=0;k<5;k++)upright(s*3.32,5.59,-9.53-k*2.252,.252,.264,.209,accent);
      // Floor perimeter and service channel.
      flat(s*4.529,.006,-14,.501,11.665,C.slate,.73);
      flat(s*4.29,.009,-14,.051,11.663,C.steel);
      for(let k=0;k<8;k++)floorMark('vent',s*4.531,-8.821-k*1.461,1.406,.331,C.snow,half,.014);
      flat(s*3.938,.005,-14,.048,10.922,C.snow);
      flat(s*3.849,.006,-14,.086,10.922,accent);
    }
    // Alpine clerestory across the back of the room.
    box(0,.713,-20.14,12,1.426,.331,C.concrete);
    box(0,4.937,-20.103,12,1.837,.391,C.concrete);
    upright(0,4.027,-19.857,12,.22,.379,C.slate);
    upright(0,5.82,-19.814,12.41,.217,.56,C.plate);
    upright(0,1.382,-19.906,11.735,.186,.45,C.steel);
    upright(0,.147,-19.905,11.966,.296,.243,C.dark);
    for(let i=0;i<6;i++){
      const x=-5+i*2;
      panel(x,.787,-19.946,1.968,.966,C.cool);
      panel(x,2.681,-19.946,1.968,2.463,C.window,0);
      panel(x,4.94,-19.889,1.965,1.608,C.ivory,.78);
      if(i===0||i===5)decal('vent',x,5.022,-19.873,1.476,.774);
      if(i<5)upright(x+1,2.701,-19.892,.079,2.565,.177,C.plate);
    }
    upright(0,4.958,-19.703,6.595,1.297,.391,C.dark);
    decal('gate'+id,0,4.973,-19.497,6.403,1.188,glow(0xe9f1ff));
    for(const s of sides){
      upright(s*3.841,2.919,-19.571,.261,5.762,.545,C.ivory);
      upright(s*3.841,2.619,-19.279,.124,4.788,.047,C.plate);
      tiny(s*3.841,2.778,-19.245,.069,2.639,.032,C.light);
      beam([s*3.843,3.428,-19.259],[s*3.843,5.818,-17.589],.227,.24,C.plate);
      light([s*3.848,2.5,-19.111],0xc0ebff,.983,2.5);
    }
    upright(0,5.723,-18.482,12.101,.329,.386,C.dark);
    upright(0,5.929,-18.482,12.14,.121,.444,C.cool);
    upright(0,5.726,-9.578,12.054,.254,.391,C.mid);
    for(let j=0;j<3;j++)serviceLight((j-1)*3.462,5.495,-18.47,3.168);
    wireLoop(-5.4,5.661,-18.747,3.938,.83,.033);
    if(id===1||id===4)mast(4.392,5.791,-19.932,3.46);
    if(id===3)mast(-3.887,5.758,-19.896,4.93);
    floorMark('atrium',0,-9,2.256,.497,C.snow,pi);
  });
}

// Outer shells, communication towers and ventilation stacks beyond the roofline.
export function horizon(){
  section(0,'exterior',()=>{
    for(let i=0;i<4;i++){
      group([0,0,0],-half*i,()=>{
        group([-11.45,0,-12.32],.03,()=>{
          box(0,3.335,0,7.854,6.67,7.813,C.concrete,0,.21);
          box(0,6.71,0,8.012,.279,7.913,C.plate,0,.25);
          box(-1.81,7.685,.29,2.6,1.832,3.742,C.cool,0,.32);
          decal('vent',-1.811,7.726,2.174,2.22,1.266);
          if(i%2===0)mast(-1.911,8.595,.414,5.23);
          for(let j=0;j<3;j++){
            const h=[1.23,2.1,1.66][j];
            disc(.801+j,6.833+h*.5,1.517,.379,h,C.mid,12);
            disc(.801+j,6.833+h,1.517,.431,.198,C.steel,12);
          }
        });
        // Vertical service towers stand away from the lab so the sky stays open.
        if(i!==2){
          const x=i===1?-14.2:13.1,h=i===0?15.18:11.793;
          box(x,h/2,-24,4.15,h,4.32,C.whiteWall,0,.334);
          upright(x+1.319,h*.56,-21.764,.81,h*.885,.321,C.dark);
          upright(x-1.219,h*.57,-21.78,.29,h*.78,.323,C.orange);
          decal('num'+(i+1),x-.213,h-1.925,-21.807,1.688,1.57,C.mid);
          mast(x+1,h,-24.5,3.533);
          box(x,h-.374,-24,4.394,.491,4.554,C.slate,0,.288);
        }
      });
    }
  });
}

