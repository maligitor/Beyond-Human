import {C,group,section,noShadow,animate,light,block,circleBlock,geometry,box,panel,flat,decal,floorMark,disc,lens,axis,cylinder,ring,band,link,beam,cable,sphere,shell,arcWall,glow,metal,rubber,glass,slab,gloss,pi,tau,half,sides,rand} from './model.mjs';
import {trim,indicators} from './architecture.mjs';

export function screen(x,y,z,w,id=0,tilt=-.106,arm=true){
  const h=w*.543;
  if(arm){
    box(x,y+.029,z-.029,w*.339,.054,w*.267,C.slate);
    box(x,y+.229,z-.089,.079,.436,.078,C.steel);
    box(x,y+.291,z-.088,.098,.271,.091,C.dark);
  }
  group([x,y+(arm?h/2+.136:0),z], [tilt,0,0],()=>{
    box(0,0,0,w+.056,h+.071,.074,C.carbon);
    box(0,0,.036,w+.024,h+.029,.019,C.black);
    decal('lcd'+id,0,0,.047,w,h,glow(0xf9fcff));
    box(w*.449,-h/2-.022,.04,.027,.008,.011,C.lime);
    box(0,0,-.051,w*.745,h*.647,.041,C.slate);
  });
}

export function desk(w,id=0,equipment=true) {
  // The work surface is at 0.94 m. The longitudinal axis is X.
  block(0,0,w+.13,1.09);
  for(const s of sides){
    box(s*(w/2-.149),.452,0,.154,.89,.793,C.slate);
    box(s*(w/2-.149),.05,0,.267,.1,.92,C.plate);
    box(s*(w/2-.149),.477,.413,.103,.7,.051,C.cool);
    box(s*(w/2-.149),.617,.438,.104,.098,.014,trim[id]);
  }
  box(0,.546,-.356,w-.291,.491,.093,C.dark);
  box(0,.846,0,w,.089,.902,C.plate);
  box(0,.916,0,w+.034,.067,.955,C.ivory);
  box(0,.851,.465,w-.384,.022,.035,indicators[id]);
  box(0,.956,-.423,w,.071,.074,C.slate);
  const nx=w/2-.673;
  if(w>2){
    box(-nx,.489,-.038,.788,.693,.79,C.mid);
    for(let j=0;j<3;j++){
      const y=.254+j*.223;
      box(-nx,y,.38,.768,.21,.061,j<2?C.cool:C.ivory);
      box(-nx,y+.058,.417,.243,.034,.027,C.dark);
    }
    decal('barcode',-nx,.435,.415,.24,.056,C.dark);
  }
  if(!equipment)return;
  screen(.124,.955,-.174,.951,id);
  box(.146,.974,.211,.584,.028,.212,C.dark);
  floorMark('keyboard',.146,.211,.579,.206,C.snow,0,.991);
  sphere(.567,.989,.219,.047,.029,.071,C.slate,8,4);
  if(w>2.3){
    group([w*.339,.952,-.016],-.12,()=>{
      box(0,.17,0,.564,.338,.586,C.mid);
      box(0,.174,.3,.541,.299,.035,C.cool);
      decal('lcd5',-.072,.187,.322,.323,.185,glow(0xcef7ff));
      for(let j=0;j<2;j++)lens(.173,.126+j*.121,.045+.284,.042,.035,C.plate,10);
      box(0,.343,0,.544,.035,.555,C.steel);
    });
    group([-w*.341,.963,.064],.29,()=>box(0,.038,0,.377,.055,.294,trim[id]));
    group([-w*.348,1.019,.063],.09,()=>{box(0,.026,0,.393,.044,.313,C.dark);floorMark('warning',0,0,.311,.156,C.snow,0,.049);});
  }
  light([.1,1.405,.15],0x76d6ff,.31,1.16);
}
export function stool(x,z){
  circleBlock(x,z,.346);
  disc(x,.266,z,.052,.47,C.steel,10);
  disc(x,.097,z,.086,.134,C.dark,10);
  disc(x,.52,z,.268,.117,C.carbon,16);
  disc(x,.464,z,.257,.044,C.steel,16);
  ring(x,.196,z,.213,.015,C.plate,16,[half,0,0],4);
  for(let i=0;i<4;i++) group([x,0,z],i*half,()=>{
    beam([0,.106,0],[0,.069,.27],.045,.057,C.plate);
    axis(0,.045,.27,.047,.048,C.carbon,8);
  });
}
export function crate(x,y,z,angle=0,color=C.cool,scale=1){
  group([x,y,z],angle,()=>{
    if(y<.11)block(0,0,.94,.686);
    box(0,.313,0,.879,.523,.617,color);
    box(0,.571,0,.924,.082,.657,C.slate);
    box(0,.61,0,.824,.062,.569,color);
    box(0,.321,.313,.594,.263,.059,C.dark);
    decal('bin',0,.333,.348,.465,.186);
    for(const s of sides){
      box(s*.345,.336,0,.067,.624,.681,C.plate);
      box(s*.345,.521,.351,.099,.144,.042,C.carbon);
      box(s*.345,.545,.377,.074,.052,.031,C.steel);
      box(s*.345,.04,0,.19,.08,.661,C.dark);
      box(s*.453,.353,0,.035,.087,.313,C.dark);
    }
    floorMark('barcode',0,0,.323,.106,C.navy,0,.645);
  },[scale,scale,scale]);
}
export function rack(id=0,face=true){
  block(0,0,1.07,.976);
  box(0,1.295,0,.989,2.59,.897,C.slate);
  for(let s of sides){
    box(s*.481,1.298,0,.067,2.599,.957,C.cool);
    box(s*.481,2.168,.481,.027,.522,.049,indicators[id]);
  }
  box(0,2.54,0,1.052,.114,1.004,C.steel);
  for(const s of sides){
    box(.504*s,1.3,0,.022,2.423,.778,C.mid);
    box(.52*s,1.45,0,.016,.145,.778,trim[id]);
  }
  box(0,.141,.449,.934,.23,.066,C.dark);
  box(0,2.267,.468,.877,.341,.074,trim[id]);
  decal('logo',0,2.272,.51,.627,.176);
  for(let j=0;j<7;j++){
    const y=.371+j*.244;
    if(face&&j>4)continue;
    box(0,y,.457,.863,.22,.081,C.carbon);
    decal('vent',-.06,y,.503,.616,.164);
    for(let p=0;p<2;p++)box(.328+p*.042,y+.029,.506,.024,.051,.024,(p+j)%3?C.lime:C.alert);
  }
  if(face)screen(0,1.706,.511,.748,id,0,false);
  for(let i=0;i<2;i++)cable([[-.28+i*.5,2.582,.24],[-.28+i*.5,2.794,.16],[.28-i*.4,2.789,-.28],[.28-i*.4,2.581,-.28]],.037,i?C.carbon:C.plate,8,5);
}
export function podium(x,z,yaw=0,id=0){
  group([x,0,z],yaw,()=>{
    block(0,0,.849,.668);
    box(0,.065,0,.742,.129,.582,C.dark);
    box(0,.132,0,.66,.068,.514,C.steel);
    beam([0,.144,.072],[0,1.103,-.167],.4,.254,C.cool);
    beam([0,.19,.195],[0,1.08,-.042],.159,.021,C.dark);
    beam([0,.598,.118],[0,.887,.046],.052,.026,indicators[id]);
    screen(0,1.096,.018,.773,id,-.79,false);
    light([0,1.227,.196],0x6de2ff,.27,1.14);
  });
}
export function pipeBank(x,y,z,h,colour=C.steel,count=3) {
  for(let k=0;k<count;k++){
    const u=x+.241*(k-(count-1)/2);
    disc(u,y+h/2,z,.097,h,k!==1?C.plate:colour,10);
    for(const j of [.097,.626,.953])disc(u,y+h*j,z,.118,.113,C.blackMetal,10);
  }
}
export function keepClear(x,z,r,mat,n=16){
  band(x,.012,z,r,r+.049,mat,48);
  band(x,.013,z,r+.308,r+.333,C.snow,48);
  for(let k=0;k<n;k++){
    group([x,0,z],k*tau/n,()=>{
      flat(0,.012,r+.175,k%4?.026:.063,k%4?.119:.213,C.snow);
      if(k%4===0)floorMark('ring',0,r+.565,1.01,.373,C.snow);
    });
  }
}
export function safetyRail(x,z,w,rotation=0,accent=C.orange){
  group([x,0,z],rotation,()=>{
    block(0,0,w+.158,.2);
    for(let s of sides){
      const a=s*w*.5;
      disc(a,.494,0,.046,.988,C.plate,10);disc(a,.077,0,.088,.154,C.dark,10);
      disc(a,.87,0,.053,.193,accent,10);
      sphere(a,.996,0,.047,.047,.047,C.steel,8,4);
    }
    axis(0,.999,0,.046,w,C.steel,10);
    axis(0,.455,0,.031,w,C.plate,8);
    box(0,.717,0,.681,.297,.043,C.slate);
    decal('warning',0,.717,.027,.66,.281);
  });
}

