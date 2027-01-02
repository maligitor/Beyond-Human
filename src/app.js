import * as T from '../vendor/three.js';
import {loadLevel,loadArena} from './level.js';
import {loadFighters} from './fighters.js';
import {Arena} from './arena.js';
import {TitleStage} from './stadium.js';
import {Spectator} from './spectator.js';
import {LabSound} from './audio.js';
import {preparePhysics} from './physics.js';
import {Showcase} from './showcase.js';
import {Preview} from './preview.js';
import {LabSession} from './xr.js';

const $=id=>document.getElementById(id),canvas=$('world'),dialog=$('panel');
const defaults={power:'electricity',assist:false,volume:65,muted:false,quality:'balanced',motion:!matchMedia('(prefers-reduced-motion: reduce)').matches,fade:'normal'};
const preferences={...defaults};
try {
  const saved=JSON.parse(localStorage.getItem('beyond-human:preferences')||'{}');
  if(Number.isFinite(saved.volume))preferences.volume=T.MathUtils.clamp(saved.volume,0,100);
  if(['balanced','sharp','light'].includes(saved.quality))preferences.quality=saved.quality;
  if(['normal','long'].includes(saved.fade))preferences.fade=saved.fade;
  if(['electricity','none'].includes(saved.power))preferences.power=saved.power;
  for(const key of ['muted','motion','assist'])if(typeof saved[key]==='boolean')preferences[key]=saved[key];
}catch{ /* A private browsing window can keep all preferences in memory. */ }
const sound=new LabSound(preferences);
let level,arena,titleStage,spectator,renderer,preview,xr,showcase,canImmerse=false,loadError='',busy=false,redraw=true;
const camera=new T.PerspectiveCamera(66,innerWidth/innerHeight,.045,78);
const player=new T.Group();player.name='Gladiator';player.add(camera);
const body=document.body;
let view='boot',feedbackTimer;
function display(mode){
  view=mode;body.dataset.view=mode;
  $('menu').hidden=mode!=='menu';
  $('preview').hidden=mode!=='preview';
  $('spectator').hidden=mode!=='arena';
  $('hud').hidden=mode==='xr'||mode==='boot';
  $('poster').hidden=mode==='xr'||mode==='preview'||mode==='arena';
  canvas.setAttribute('aria-hidden',String(mode!=='preview'&&mode!=='arena'));
  $('feedback').textContent='';
}
function modal(type,title){
  dialog.dataset.panel=type;
  $('panelName').textContent=title;
  for(const item of dialog.querySelectorAll('[data-sheet]'))item.hidden=item.dataset.sheet!==type;
  if(!dialog.open)dialog.showModal();
  dialog.scrollTop=0;
}
function message(text){
  clearTimeout(feedbackTimer);$('feedback').textContent=text;
  feedbackTimer=setTimeout(()=>$('feedback').textContent='',3400);
}
function showMenu(){
  const wasPreview=view==='preview'||view==='arena';
  spectator?.close();preview?.hide();display('menu');sound.room(-1);
  if(wasPreview)$('watch').focus({preventScroll:true});
  if(arena){
    const p=arena.profile.rank;
    $('playerLevel').textContent='LV '+String(p.level).padStart(2,'0');
    $('playerXP').textContent=p.value+' / '+p.goal+' XP';
    $('playerProgress').style.width=p.fraction*100+'%';
  }
  if(renderer&&!renderer.xr.isPresenting){
    player.position.set(0,0,0);player.rotation.set(0,0,0);player.updateMatrixWorld(true);
    resize();
  }
  if(loadError){$('issue').textContent=loadError;modal('problem','Game unavailable');}
}
function needLevel(){
  if(level&&renderer&&!renderer.getContext().isContextLost())return true;
  $('issue').textContent=loadError||'The graphics context was interrupted. Reload to reconnect.';
  modal('problem','Game unavailable');return false;
}
function launchTour(){
  if(dialog.open)dialog.close();
  if(!needLevel())return;
  spectator.close();display('preview');resize();preview.open();
  canvas.focus({preventScroll:true});sound.play('jump');
}
function launchWatch(){
  if(dialog.open)dialog.close();
  if(!needLevel())return;
  display('arena');spectator.open();resize();
  canvas.focus({preventScroll:true});sound.play('jump');
}
function questHelp(note){
  $('vrNote').textContent=note;
  $('copy').textContent='Copy link';
  $('copy').hidden=!navigator.clipboard||location.protocol==='file:'||/^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  modal('vr','Meta Quest 3');
}
async function detectXR(){
  try{
    const supported=window.isSecureContext&&await navigator.xr?.isSessionSupported('immersive-vr');
    // Device targeting is separate from capability checks. Quest 3S may also report "Quest 3".
    canImmerse=Boolean(supported&&/\bQuest\s*3\b/i.test(navigator.userAgent));
  }catch{canImmerse=false;}
}
async function enterVR(){
  if(busy)return;
  if(!window.isSecureContext||location.protocol==='file:')return questHelp('For VR, open the HTTPS version of this game on your headset.');
  if(!canImmerse)return questHelp('You can watch a Colosseum bout here. Immersive play requires Quest 3 hand tracking.');
  if(!needLevel())return;
  busy=true;
  $('launch').disabled=true;
  $('launch').querySelector('span').textContent='Connecting';
  try{
    // requestSession must be called on the activation stack, with no asynchronous preflight.
    await xr.start();
    if(renderer.xr.isPresenting)display('xr');
  }catch(error){
    const note=error?.name==='NotAllowedError'||error?.name==='SecurityError'
      ?'VR permission was declined. You can grant access when you try again.'
      :error?.name==='NotSupportedError'?'This session needs floor tracking and tracked hands. Check your headset settings.'
      :'The headset could not start a VR session. Close any other VR experience and try again.';
    showMenu();questHelp(note);
    console.warn('VR session did not start.',error?.name,error?.message);
  }finally{
    busy=false;
    $('launch').disabled=false;
    $('launch').querySelector('span').textContent='Enter VR';
  }
}

function setIcon(id,ref,label){
  $(id).querySelector('use').setAttribute('href','#'+ref);
  $(id).title=label;$(id).setAttribute('aria-label',label);
}
function sync(save=true){
  const active=preferences.power==='electricity';
  $('loadout').textContent=active?'Electricity':'None';
  $('loadout').classList.toggle('inactive',!active);
  $('equipped').textContent=active?'Equipped':'Unequipped';
  $('equip').textContent=active?'Unequip':'Equip';
  $('assist').setAttribute('aria-checked',String(preferences.assist));
  const quiet=preferences.muted||preferences.volume===0;
  setIcon('audioToggle',quiet?'mute':'sound',quiet?'Enable sound':'Mute sound');
  $('volume').value=quiet?0:preferences.volume;
  $('gain').textContent=$('volume').value+'%';
  $('motion').setAttribute('aria-checked',String(preferences.motion));
  $('dust').hidden=!preferences.motion;
  $('fade').value=preferences.fade;
  $('quality').value=preferences.quality;
  if(save)try{localStorage.setItem('beyond-human:preferences',JSON.stringify(preferences));}catch{}
  if(!quiet&&save)sound.unlock();
  sound.volume();
  redraw=true;
}
function ui(){
  for(let i=0;i<23;i++){
    const p=document.createElement('i');
    const size=.85+Math.random()*1.64;
    p.style.cssText=`left:${Math.random()*93}%;top:${13+Math.random()*100}%;width:${size}px;height:${size}px;--duration:${9+Math.random()*13}s;--start:${-Math.random()*17}s`;
    $('dust').append(p);
  }
  sync(false);
  document.addEventListener('pointerdown',()=>sound.unlock(),{capture:true});
  document.addEventListener('keydown',()=>sound.unlock(),{once:true});
  document.addEventListener('click',e=>{if(e.target.closest('button'))sound.play();},{capture:true});
  document.addEventListener('pointerover',e=>{
    const b=e.target.closest('button');
    if(b&&!b.contains(e.relatedTarget)&&e.pointerType==='mouse')sound.play('hover');
  });
  $('assist').onclick=()=>{preferences.assist=!preferences.assist;sync();};
  $('equip').onclick=()=>{preferences.power=preferences.power==='none'?'electricity':'none';sync();};
  $('powers').onclick=()=>{
    if(!needLevel())return;
    modal('powers','Electricity');showcase.open();
  };
  dialog.addEventListener('close',()=>{if(showcase?.active){showcase.close();resize();}});
  $('controls').onclick=()=>modal('guide','Hand controls');
  $('options').onclick=()=>modal('preferences','Settings');
  $('dismiss').onclick=()=>dialog.close();
  for(const b of document.querySelectorAll('.done'))b.onclick=()=>dialog.close();
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close();});
  $('audioToggle').onclick=()=>{
    if(preferences.volume===0){preferences.volume=defaults.volume;preferences.muted=false;}
    else preferences.muted=!preferences.muted;
    sync();if(!preferences.muted)sound.play();
  };
  $('volume').oninput=e=>{preferences.volume=Number(e.target.value);preferences.muted=false;sync();};
  $('volume').onchange=()=>sound.play();
  $('quality').onchange=e=>{preferences.quality=e.target.value;sync();};
  $('fade').onchange=e=>{preferences.fade=e.target.value;sync();};
  $('motion').onclick=()=>{preferences.motion=!preferences.motion;sync();};
  $('defaults').onclick=()=>{Object.assign(preferences,defaults);sync();};
  $('tour').onclick=launchTour;
  $('watch').onclick=$('dialogTour').onclick=launchWatch;
  $('copy').onclick=async()=>{
    try{await navigator.clipboard.writeText(location.href);$('copy').textContent='Link copied';}
    catch{$('copy').textContent='Copy from address bar';}
  };
  $('launch').onclick=enterVR;
  $('fullscreen').hidden=!document.fullscreenEnabled;
  $('fullscreen').onclick=async()=>{
    try{
      if(document.fullscreenElement)await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    }catch{message('Full screen is unavailable in this window.');}
  };
  document.addEventListener('fullscreenchange',()=>{
    const active=!!document.fullscreenElement;
    setIcon('fullscreen',active?'shrink':'expand',active?'Exit full screen':'Full screen');
  });
  $('retry').onclick=$('reload').onclick=()=>location.reload();
  document.addEventListener('keydown',e=>{
    if(view==='arena'&&e.key==='Escape'){showMenu();return;}
    if(view!=='menu'||dialog.open||busy||e.ctrlKey||e.metaKey||e.altKey)return;
    if(!['ArrowDown','ArrowUp'].includes(e.key))return;
    e.preventDefault();
    const buttons=Array.from(document.querySelectorAll('.main-options button'));
    let i=buttons.indexOf(document.activeElement);
    if(i===-1)i=e.key==='ArrowUp'?0:-1;
    buttons[(i+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length].focus();
  });
  window.addEventListener('resize',resize);
  navigator.xr?.addEventListener?.('devicechange',detectXR);
  canvas.addEventListener('webglcontextlost',e=>{
    e.preventDefault();
    if(view==='preview'||view==='arena')showMenu();
    if(view==='xr')renderer?.xr.getSession()?.end().catch(()=>{});
    message('Graphics paused. Waiting for the display.');
  });
  canvas.addEventListener('webglcontextrestored',()=>{resize();message('Graphics restored.');});
}
function resize(){
  if(!renderer||renderer.xr.isPresenting||showcase?.active)return;
  camera.aspect=innerWidth/innerHeight;
  if(view==='preview'||view==='menu'||view==='arena'){
    renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.7,Math.sqrt(3000000/(innerWidth*innerHeight))));
    renderer.setSize(innerWidth,innerHeight,false);
    if(view==='preview')preview?.resize();
    if(view==='menu')titleStage?.resize(innerWidth,innerHeight);
    if(view==='arena')spectator?.resize(innerWidth/innerHeight);
  }
  camera.updateProjectionMatrix();
  redraw=true;
}
let lastFrame=0;
function frame(now,xrFrame){
  if(xrFrame&&renderer.xr.isPresenting){
    xr.tick(now,xrFrame);
    renderer.render(xr.activeLevel.scene,camera);
  }else if(document.hidden||renderer.xr.isPresenting)return;
  else if(view==='menu'&&showcase?.active){
    showcase.tick(now);
  }else if(view==='menu'){
    if(!redraw&&(!preferences.motion||dialog.open||now-lastFrame<32))return;
    lastFrame=now;redraw=false;
    titleStage.draw(renderer,now,preferences.motion);
  }else if(view==='arena'){
    if(!redraw&&now-lastFrame<22)return;
    lastFrame=now;
    spectator.draw(renderer,now,redraw);redraw=false;
  }else if(view==='preview'&&!document.hidden&&!renderer.xr.isPresenting){
    if(!redraw&&(!preferences.motion||dialog.open||now-lastFrame<31))return;
    lastFrame=now;redraw=false;
    level.update(now*.001,camera.position,preferences.motion);
    renderer.render(level.scene,camera);
  }
}

async function boot(){
  ui();
  const xrCheck=detectXR(),start=performance.now();
  let progress=.06,shown=0,finished;
  const smooth=new Promise(resolve=>{finished=resolve;});
  function meter(now){
    const max=Math.min(progress,(now-start)/1230);
    shown=Math.min(.9999,shown+Math.max(0,max-shown)*.19);
    if(progress===1&&shown>.994)shown=1;
    const percentage=Math.round(shown*100);
    $('progressBar').style.width=percentage+'%';
    $('percent').textContent=percentage+'%';
    $('step').textContent=shown<.17?'Starting systems':shown<.67?'Building Colosseum':shown<.92?'Preparing display':'Systems ready';
    if(shown===1)finished();else requestAnimationFrame(meter);
  }
  requestAnimationFrame(meter);
  try{
    renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,stencil:false,powerPreference:'high-performance'});
    renderer.setSize(256,144,false);
    renderer.xr.enabled=true;renderer.xr.setReferenceSpaceType('local-floor');
    progress=.16;
    const [lab,ring,models]=await Promise.all([
      loadLevel(r=>{progress=.16+r*.58;}),loadArena(),loadFighters(),preparePhysics()
    ]);
    level=lab;
    arena=new Arena(ring,models,sound,preferences);
    titleStage=new TitleStage(ring,models);
    spectator=new Spectator(arena,titleStage,preferences);
    level.scene.add(player);
    preview=new Preview({camera,canvas,render:()=>{redraw=true;},sound,modal,showMenu});
    xr=new LabSession({renderer,camera,player,level,arena,preferences,sound,onEnd:showMenu,sync});
    showcase=new Showcase(xr,$('powerFilm'));
    camera.position.set(-3.35,1.66,5.47);camera.lookAt(.38,2.05,-1.05);
    camera.updateProjectionMatrix();
    progress=.88;
    level.update(0,camera.position);
    titleStage.resize(innerWidth,innerHeight);
    await Promise.all([renderer.compileAsync(titleStage.scene,titleStage.camera),
      renderer.compileAsync(ring.scene,titleStage.camera)]);
    progress=.96;
    titleStage.draw(renderer,0,false);
    renderer.setAnimationLoop(frame);
  }catch(err){
    console.error(err);
    loadError=renderer?'The game files could not be loaded. Check your connection and reload the page.':'This map needs WebGL 2. Enable hardware acceleration in your browser, then reload.';
    level=null;
  }
  await Promise.allSettled([$('titleLogo').decode(),document.fonts.ready,xrCheck]);
  progress=1;
  await smooth;
  showMenu();
  $('boot').classList.add('finished');
  setTimeout(()=>$('boot').hidden=true,445);
}
boot().catch(error=>{
  console.error(error);$('step').textContent='Unable to start';$('retry').hidden=false;
});
