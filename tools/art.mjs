// Shared atlas for the wayfinding system, floor stencils and diagnostic screens.
import {createCanvas, GlobalFonts} from '@napi-rs/canvas';
import fs from 'node:fs';
import sharp from 'sharp';
const root=process.argv[2]||'../outputs/beyond-human/';
const {rooms}=await import(new URL('src/rooms.js', 'file://'+process.cwd()+'/'+root+'/'));
const fontDir=root+'/assets/fonts/';
GlobalFonts.registerFromPath(fontDir+'rajdhani.woff2','Rajdhani');
GlobalFonts.registerFromPath(fontDir+'plex.woff2','Plex');
const size=2048,cvs=createCanvas(size,size),g=cvs.getContext('2d');
const white='#f0f6f7',ink='#182932',dim='#8fa9b1',amber='#ff6c27',led='#9af4ff',grey='#4e6269';
const rects={};
function section(n,x,y,w,h,draw){
  g.save();g.translate(x,y);g.beginPath();g.rect(1,1,w-2,h-2);g.clip();
  rects[n]=[(x+1)/size,(y+1)/size,(x+w-1)/size,(y+h-1)/size];
  draw();g.restore();
}
function rect(x,y,w,h,c){g.fillStyle=c;g.fillRect(x,y,w,h);}
function line(pts,c,w=2,close=false){
  g.beginPath();g.moveTo(...pts[0]);for(const p of pts.slice(1))g.lineTo(...p);
  if(close)g.closePath();g.strokeStyle=c;g.lineWidth=w;g.stroke();
}
function polygon(pts,c){g.beginPath();g.moveTo(...pts[0]);for(const p of pts.slice(1))g.lineTo(...p);g.closePath();g.fillStyle=c;g.fill();}
function text(s,x,y,h,c=white,mono=false,align='left',max=800){
  g.font=(mono?'500 ':'700 ')+h+'px '+(mono?'Plex':'Rajdhani');g.textAlign=align;g.fillStyle=c;g.fillText(s,x,y,max);
}
function ring(x,y,r,c,w=2,a=0,b=Math.PI*2){g.beginPath();g.arc(x,y,r,a,b);g.strokeStyle=c;g.lineWidth=w;g.stroke();}
function icon(id,x,y,k,c=white) {
  g.save();g.translate(x,y);g.scale(k,k);g.lineJoin='round';g.lineCap='round';
  switch(id){
    case 1:
      line([[-35,-10],[-25,-24],[25,-24],[35,-10],[35,18],[25,28],[-25,28],[-35,18]],c,6,true);
      line([[0,-24],[0,-40]],c,5);ring(0,-42,4,c,5);
      line([[-17,-2],[17,-2]],c,6);line([[-9,14],[9,14]],c,4);line([[-44,-4],[-44,10]],c,6);line([[44,-4],[44,10]],c,6);break;
    case 2:
      line([[0,-41],[36,-21],[36,21],[0,41],[-36,21],[-36,-21]],c,6,true);
      line([[-36,-21],[0,0],[36,-21]],c,6);line([[0,0],[0,41]],c,6);break;
    case 3:
      polygon([[7,-45],[-29,6],[-6,6],[-15,45],[29,-8],[6,-8],[18,-45]],c);break;
    case 4:
      g.beginPath();g.moveTo(32,-37);g.bezierCurveTo(41,23,10,40,-19,22);g.bezierCurveTo(-38,-14,-12,-32,32,-37);g.strokeStyle=c;g.lineWidth=6;g.stroke();
      line([[-33,38],[11,-9]],c,6);break;
    default:
      polygon([[-40,34],[-2,-36],[13,-36],[-24,34]],c);
      polygon([[-15,34],[10,-13],[18,2],[1,34]],c);
      polygon([[11,34],[23,11],[36,34]],c);
  }g.restore();
}
for(let i=1;i<5;i++){
  const {code,name,color,label}=rooms[i],y=(i-1)*180;
  section('gate'+i,0,y,960,180,()=>{
    rect(0,0,960,180,ink);rect(0,0,174,180,color);
    text(code,85,136,142,white,false,'center');text(name.toUpperCase(),214,112,105,white);
    text('WING   /   '+label.toUpperCase(),218,149,20,dim,true);
    rect(779,33,2,114,grey);icon(i,866,93,1.1,color);
    for(let j=0;j<5;j++)rect(216+j*12,21,7,5,color);
  });
  section('num'+i,960,y,208,180,()=>text(code,104,154,208,white,false,'center',198));
  section('bay'+i,1168,y,256,180,()=>{icon(i,128,93,1.8);});
  section('mark'+i,1424,y,624,180,()=>{
    text(name.toUpperCase(),318,119,116,white,false,'center',584);
    for(let j=0;j<2;j++)line([[28,15+j*141],[596,15+j*141]],white,5);
  });
}
// Displays use different schematics for each lab. They are emissive in the renderer.
for(let i=0;i<6;i++)section('lcd'+i,(i%3)*680,720+Math.floor(i/3)*360,680,360,()=>{
  const r=rooms[i%5],accent=i===5?amber:r.color;
  rect(0,0,680,360,'#0b1b24');rect(4,4,672,42,'#1c3441');rect(4,4,9,42,accent);
  text('HELIX  /  '+r.name.toUpperCase(),30,34,26);text('SYS. 0'+i+'      LIVE',646,31,16,led,true,'right');
  for(let j=0;j<14;j++)rect(j*26+24,65,1,230,'#233742');
  for(let j=0;j<10;j++)rect(24,j*26+65,340,1,'#233742');
  const cx=193,cy=178;
  if(i===1){
    for(const d of [-1,1]){
      line([[cx,cy-100],[cx+20*d,cy-97],[cx+26*d,cy-78],[cx+18*d,cy-58],[cx+9*d,cy-51],[cx+12*d,cy-41],[cx+52*d,cy-38],[cx+68*d,cy+1],[cx+80*d,cy+57],[cx+74*d,cy+73],[cx+57*d,cy+31],[cx+40*d,cy-11],[cx+23*d,cy+17],[cx+31*d,cy+54],[cx+25*d,cy+108]],led,3);
      for(const [x,y] of [[0,-82],[40,-26],[59,12],[72,52],[18,53]])ring(cx+x*d,cy+y,9,accent,3);
      line([[cx,cy-3],[cx+31*d,cy-17],[cx+34*d,cy-36],[cx,cy-40]],led,2);
    }
    for(let k=0;k<4;k++)rect(cx-21,cy+6+8*k,42,3,led);
  }else if(i===4){
    icon(i,cx,cy,1.9,led);for(let j=0;j<11;j++)ring(cx,cy,98,accent,5,j*.57,j*.57+.38);
  }else if(i===5){
    for(let k=0;k<3;k++)line(Array.from({length:100},(_,j)=>[j*3.41+25,119+k*67+Math.sin(j*.2)*9+Math.sin(j*1.41+k)*6+(j%24===0?-22:0)]),k===1?accent:led,2);
  }else{
    for(let k=0;k<4;k++)ring(cx,cy,92+6*k,k===3?accent:dim,k===3?4:1,.47*k,.47*k+4.7);
    for(let k=0;k<24;k++){let a=k*Math.PI/12;line([74,82].map(d=>[cx+d*Math.cos(a),cy+d*Math.sin(a)]),dim,2);}
    icon(i,cx,cy,1.36,led);
  }
  text('CHANNEL   /   '+String(i+13),397,86,20,white,true);
  text(['98.72','A–07','4.290','882.5','24.8','74.02'][i],394,146,68,led);
  for(let k=0;k<4;k++){
    text(['OUTPUT','LOAD','RANGE','SYNC'][k],397,181+k*29,15,dim,true);
    rect(487,171+k*29,165,9,'#29414d');rect(487,171+k*29,57+(46*k+23*i)%105,9,k===1?accent:led);
  }
  rect(22,309,631,2,grey);text('H / 07    '+r.label.toUpperCase(),24,338,16,dim,true);
  for(let k=0;k<15;k++)rect(470+k*12,326,7,10,k<11?accent:grey);
});
section('logo',0,1440,600,148,()=>{
  icon(0,85,75,1.74,white);text('HELIX',170,94,108,white);text('R E S E A R C H',177,124,23,white,true);
});
section('atrium',600,1440,670,148,()=>{
  text('ATRIUM',41,111,132);line([[483,103],[537,49],[592,103]],white,16);
});
section('barcode',1270,1440,480,148,()=>{
  for(let j=0;j<47;j++)rect(20+j*9,18,2+j*17%7,60,white);text('HX   04-810     N° 07',23,123,30,white,true);
});
section('hazard',1750,1440,298,148,()=>{
  rect(0,0,298,148,ink);
  for(let k=-1;k<4;k++)polygon([[98*k+67,0],[98*k+116,0],[98*k+48,148],[98*k,148]],'#ffb331');
});
section('arrow',0,1588,256,224,()=>{
  for(let i=0;i<2;i++)polygon([[18,87+i*76],[128,15+i*76],[238,87+i*76],[238,130+i*76],[128,61+i*76],[18,130+i*76]],white);
});
section('triangle',256,1588,256,224,()=>{
  g.lineJoin='round';line([[128,18],[238,204],[18,204]],white,14,true);rect(119,85,18,63,white);rect(119,161,18,18,white);
});
section('warning',512,1588,512,224,()=>{
  rect(0,0,512,224,ink);rect(10,10,492,83,'#ffaf32');text('CAUTION',32,75,75,ink);
  text('AUTOMATIC EQUIPMENT',26,149,44,white);text('KEEP CLEAR OF MOVING PARTS',26,190,24,dim,true);
});
section('vent',1024,1588,512,224,()=>{
  rect(0,0,512,224,'#37434b');
  for(let j=0;j<12;j++)for(let i=0;i<4;i++){
    const x=12+i*124,y=9+j*17;
    rect(x,y,110,13,'#111920');rect(x+1,y+11,109,3,'#63727b');
  }
});
section('keyboard',1536,1588,512,224,()=>{
  rect(0,0,512,224,'#15232c');
  for(let j=0;j<5;j++)for(let i=0;i<14;i++){
    if(j===4&&i>=4&&i<9)continue;
    const x=11+i*35,y=17+j*39;rect(x,y,j===4&&i===3?204:31,32,'#415462');rect(x+5,y+5,9,4,'#adc4cf');
  }
});
section('ring',0,1812,400,236,()=>{
  for(let j=0;j<31;j++)rect(j*12+15,30,5,j%5===0?77:38,white);
  text('CLEAR ZONE',202,184,59,white,false,'center');
});
section('bin',400,1812,544,236,()=>{
  rect(0,0,544,236,white);rect(0,0,544,54,ink);text('H E L I X    /    LOGISTICS',16,40,28,white,true);
  text('HX–07',19,147,101,ink);icon(0,450,125,1.22,ink);text('SERIES   5280   /   EQUIPMENT',20,207,24,ink,true);
});
section('terminal',944,1812,600,236,()=>{
  rect(0,0,600,236,ink);for(let i=0;i<5;i++){
    rect(20,20+i*41,32,31,rooms[i].color);text(rooms[i].code+'   '+rooms[i].name.toUpperCase(),68,45+i*41,31);
    text(rooms[i].label.toUpperCase(),573,42+i*41,17,dim,true,'right');
  }
});
section('ticks',1544,1812,504,236,()=>{
  for(let i=0;i<50;i++)rect(4+i*10,20,4,i%5===0?100:54,white);
  for(let j=0;j<10;j++)text('0'+j,4+j*50,171,24,white,true);
});
await sharp(cvs.toBuffer('image/png')).webp({quality:95,alphaQuality:95}).toFile(root+'/assets/map/labels.webp');
fs.writeFileSync(process.argv[3]||'rects.json',JSON.stringify(rects));


const deck=createCanvas(768,768),d=deck.getContext('2d');
function tile(x,y,w,h,r,n){
  d.fillStyle='rgb('+n+','+n+','+n+')';
  d.beginPath();d.roundRect(x,y,w,h,r);d.fill();
}
tile(0,0,768,768,0,58);tile(1,1,766,766,12,83);tile(2,2,764,764,12,203);tile(3.5,3.5,761,761,11,165);
for(let i=0;i<4;i++){
  d.save();d.translate(384,384);d.rotate(i*Math.PI*.5);d.translate(-384,-384);
  tile(22,22,13,13,6,226);tile(22,21,13,13,6,74);tile(24,23,9,9,4.5,155);tile(26,25,5,5,2,75);
  tile(343,1,82,9,2,207);tile(343,1,82,8,1,63);tile(350,0,68,6,0,137);
  for(let j=0;j<4;j++)tile(49+8*j,24,4,7,0,123);
  d.restore();
}
await sharp(deck.toBuffer('image/png')).webp({quality:96}).toFile(root+'/assets/map/deck.webp');

