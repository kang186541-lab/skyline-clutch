import {
  advance, average, accuracy, BAND, createGame, current, DEFUSE_AT, DURATION,
  flashStatus, grade, healthAt, input, MODES, multiplier, parseSeed, results, smiteReady,
} from './engine.js';
import {cleanTag,createStore,legalTag,place} from './board.js';
import {Renderer,signed} from './renderer.js';
import {drawCard,statPairs,rankLabel} from './card.js';
import {Synth} from './audio.js';
import {drawQR,playURL,qrMatrix} from './qr.js';

const $=id=>document.getElementById(id);
const set=(id,value)=>{
  const node=$(id),t=String(value);
  if(node.textContent!==t)node.textContent=t;
};
const show=(id,on)=>{$(id).hidden=!on;};
const icon=(id,name)=>$(id).querySelector('use').setAttribute('href','#'+name);
const seed=parseSeed(new URLSearchParams(location.search).get('seed'));
const playLink=playURL(location,seed),qr=qrMatrix(playLink);
let storage=null;
try{storage=window.localStorage;}catch{ /* Sandboxed kiosk can still play. */ }
const store=createStore(storage,seed);
const renderer=new Renderer($('game'));
const audio=new Synth();
const body=document.body;
let screen='home',game=null,run=null,mode='spike';
let startAt=0,frame=0,lastTick=0,held=null,savedRank=null;
let idleAt=0,boardMode='spike',nextReset=0;
const button=$('ability');
const actionLabel=button.querySelector('span'),shortcut=button.querySelector('kbd');
const modal=$('modal');
const scoreText=score=>score.toLocaleString('en-US');
const modeName=()=>MODES[mode];
const now=()=>performance.now();
const freshSeed=()=>seed??Math.floor(Math.random()*4294967296);
function switchScreen(next) {
  screen=next;
  for (const id of ['home','play','finish'])show(id,next===id);
  body.classList.toggle('in-game',next==='play');
  body.dataset.mode=next==='home'?'home':mode;
  show('quit',next==='play');
  $('phone').hidden=$('scores').hidden=next==='play';
  if(modal.open)modal.close();
  window.scrollTo(0,0);
}
function home() {
  cancelAnimationFrame(frame);
  held=null;game=null;run=null;nextReset=0;
  switchScreen('home');
  set('scope',seed===null?(store.persistent?'LOCAL SCORES · THIS DEVICE':'SESSION SCORES · MEMORY ONLY'):'PRACTICE · SEED '+seed);
  for(const el of document.querySelectorAll('[data-show]')){
    const best=store.read(el.dataset.show)[0];
    el.querySelector('b').textContent=best?best.tag+' · '+scoreText(best.score):'Set the record';
  }
}
function start(choice) {
  cancelAnimationFrame(frame);
  audio.unlock();mode=choice;
  game=createGame(mode,freshSeed());run=null;savedRank=null;held=null;
  switchScreen('play');
  const spike=mode==='spike';
  set('readyMode',modeName()+'  /  45 SEC');
  set('guide',spike?'Aim for the red visor':'Smite at or below the threshold');
  set('guide2',spike?'1 head or 2 body hits. Dodge on gold with Space or the shield.':'D, F or tap Smite. One cast per round, five rounds.');
  set('avgLabel',spike?'Avg react.':'Avg |error|');
  show('countdown',true);
  button.disabled=true;
  renderer.resize(mode);
  startAt=now()+3000;lastTick=4;
  renderer.draw(game);
  refresh();loop();
}
function ability(name,key,glyph,state=''){
  if(actionLabel.textContent!==name)actionLabel.textContent=name;
  if(shortcut.textContent!==key)shortcut.textContent=key;
  if(button.dataset.glyph!==glyph){icon('ability',glyph);button.dataset.glyph=glyph;}
  if(button.dataset.state!==state) {
    button.className='primary '+state;
    button.dataset.state=state;
  }
}
function refresh(){
  const g=game, count=g.index+1;
  set('points',scoreText(g.score));
  set('streak',multiplier(g)+'×');
  set('accuracy',g.attempts?accuracy(g)+'%':'—');
  set('reaction',g.times.length?average(g)+'ms':'—');
  set('grade',grade(g));
  set('time',((DURATION-g.time)/1000).toFixed(1));
  $('time').classList.toggle('urgent',g.time>=40000);
  $('progress').style.transform='scaleX('+(1-g.time/DURATION)+')';
  const r=current(g);
  if(g.mode==='smite') {
    const ready=smiteReady(healthAt(r,g.time),r.threshold);
    set('stage','ROUND '+count+' / 5');
    set('status',g.steals+' steals · '+r.threshold+' Smite');
    set('hint',r.result?'Cast resolved':ready?'Smite now!':'Watch the HP bar');
    set('tip',r.result?'One cast per round.': 'Reach '+r.threshold+' HP before the rival strikes.');
    ability(r.result?'Locked':ready?'Smite now!':'Smite','D / F','bolt',r.result?'wait':ready?'hot':'');
  } else if(g.time<DEFUSE_AT) {
    const status=flashStatus(g);
    const open=status==='open', warning=status==='warning';
    set('stage','1v3   /   WAVE '+count+' OF 10');
    set('status',g.kills+' KOs · '+g.headshots+' headshots');
    set('hint',warning?'Wait for gold':open?'Turn away now!':status==='dodged'?'Flash dodged':status==='early'?'Too soon':g.index===9?'Defuse coming up':'Tap or click the targets');
    set('tip',warning||open?'One turn per flash. Watch the shrinking ring.':g.index===9?'Hold, then release in the green zone.':'One visor hit or two body hits.');
    ability(warning?'Wait…':open?'Dodge!':status==='dodged'?'Dodged':'Turn away','Space','shield',open?'danger':'wait');
  } else {
    const d=g.defuse;
    const elapsed=d.start===null?0:g.time-d.start;
    const zone=elapsed>=BAND.lower&&elapsed<=BAND.upper;
    set('stage','FINAL   /   DEFUSE');set('status',g.clears+'/10 waves cleared');
    set('hint',d.result?(d.result.ok?'Defused!':'Defuse failed'):'Hold for two seconds');
    set('tip',d.result?'Score card incoming.':'Release while the marker is in green.');
    ability(d.result?(d.result.ok?'Defused':'Time up'):d.start===null?'Hold to defuse':zone?'Release!':'Hold…','Space','shield',d.result?'wait':zone?'hot':'');
  }
}
function drive(event) {
  if(screen!=='play')return;
  const ms=now()-startAt;
  if(ms<0)return;
  if(lastTick>0) {
    lastTick=0;button.disabled=false;show('countdown',false);audio.play('go');
  }
  const last=game.effects.at(-1);
  if(event)input(game,event,ms);else advance(game,ms);
  const from=last?game.effects.lastIndexOf(last)+1:0;
  for(let i=from;i<game.effects.length;i++) {
    const e=game.effects[i];
    if(ms-e.at<250)audio.play(e.type);
  }
  if (game.finished)finish();
}
function loop() {
  if(screen!=='play')return;
  const remain=startAt-now();
  if(remain>0) {
    const tick=Math.ceil(remain/1000);
    if(tick!==lastTick){set('count',tick);lastTick=tick;audio.play('tick');}
  } else {
    drive(null);
    if(screen!=='play')return;
    refresh();renderer.draw(game);
  }
  frame=requestAnimationFrame(loop);
}
function press(id) {
  if(held!==null||screen!=='play'||now()<startAt)return;
  held=id;
  drive({type:mode==='smite'?'smite':'down'});
}
function release(id,cancel=false) {
  if(held!==id)return;
  held=null;
  if(mode==='spike')drive({type:cancel?'cancel':'up'});
}
const canvas=$('game');
function position(event) {
  const r=canvas.getBoundingClientRect();
  return {x:event.clientX-r.left,y:event.clientY-r.top,width:r.width,height:r.height};
}
canvas.addEventListener('pointerdown',event=>{
  if(event.button!==0||mode!=='spike')return;
  event.preventDefault();
  drive({type:'shoot',...position(event)});
});
canvas.addEventListener('pointermove',event=>{
  if(event.pointerType==='mouse')renderer.pointer=position(event);
});
canvas.addEventListener('pointerleave',()=>{renderer.pointer=null;});
canvas.addEventListener('contextmenu',event=>event.preventDefault());
button.addEventListener('contextmenu',event=>event.preventDefault());
button.addEventListener('pointerdown',e=>{
  if(e.button!==0||held!==null)return;
  e.preventDefault();button.setPointerCapture(e.pointerId);
  press(e.pointerId);
});
button.addEventListener('pointerup',e=>release(e.pointerId));
for(const type of ['pointercancel','lostpointercapture'])button.addEventListener(type,e=>release(e.pointerId,true));
button.addEventListener('click',e=>{
  if(e.detail===0 && held===null) {press('assist');release('assist');}
});
window.addEventListener('keydown',e=>{
  if(modal.open||e.ctrlKey||e.metaKey||e.altKey)return;
  if(screen==='play') {
    if(e.code==='Escape'){home();return;}
    const used=mode==='spike'?e.code==='Space':['KeyD','KeyF'].includes(e.code);
    if(used){e.preventDefault();if(!e.repeat)press(e.code);}
  } else if(screen==='home' && !e.repeat) {
    if(e.code==='Digit1')start('spike');
    if(e.code==='Digit2')start('smite');
  } else if(screen==='finish' && e.code==='Escape')home();
});
window.addEventListener('keyup',e=>release(e.code));
window.addEventListener('blur',()=>{if(held!==null)release(held,true);});
function resize(){
  if(screen==='play'){renderer.resize(mode);renderer.draw(game);}
}
window.addEventListener('resize',resize);
if(typeof ResizeObserver!=='undefined')new ResizeObserver(resize).observe($('arena'));

function currentEntry() {
  const tag=cleanTag($('tag').value);
  return {...run,tag:legalTag(tag)?tag:'C9A'};
}
function projectedRank() {
  return savedRank??place(store.read(mode),currentEntry()).rank;
}
function finish() {
  run=results(game);
  held=null;nextReset=now()+60000;
  switchScreen('finish');
  set('resultMode',modeName()+'   /   '+(seed===null?'45 SEC':'SEED '+seed));
  set('resultTitle',mode==='spike'?(run.defused?'SPIKE DEFUSED':'RUN COMPLETE'):(run.steals===5?'PERFECT SWEEP':'RACE COMPLETE'));
  set('total',scoreText(run.score));set('rating',run.grade);
  const stats=$('stats'),recap=$('recap');
  stats.replaceChildren();recap.replaceChildren();
  for(const [label,value] of statPairs(run)){
    const stat=document.createElement('span'),n=document.createElement('b');
    stat.textContent=label;n.textContent=value;stat.append(n);stats.append(stat);
  }
  if(mode==='spike')set('recap',run.dodges+'/5 dodges · '+run.clears+'/10 waves · '+run.streak+' best streak');
  else game.stages.forEach((r,i)=>{
    const mark=document.createElement('i');
    mark.className=r.result.ok?'good':'bad';
    mark.textContent=signed(r.result.error);
    mark.title='Round '+(i+1)+' · '+r.result.kind;
    recap.append(mark);
  });
  $('tag').value='C9A';$('tag').disabled=false;$('saveTag').disabled=false;
  set('saved','');set('saveTag','Save score');set('cardStatus','');
  set('rank','Local rank · '+rankLabel(projectedRank()));idle();
}
$('tag').addEventListener('focus',e=>e.target.select());
$('tag').addEventListener('input',e=>{e.target.value=cleanTag(e.target.value);});
$('entry').addEventListener('submit',e=>{
  e.preventDefault();
  if(screen!=='finish'||savedRank!==null)return;
  const tag=cleanTag($('tag').value);
  if(!legalTag(tag)){set('saved','Use three letters or digits.');return;}
  savedRank=store.record(mode,{...run,tag}).rank;
  $('tag').disabled=true;$('saveTag').disabled=true;
  set('saveTag',savedRank>10?'Finished':'Saved');
  set('rank','Local rank · '+rankLabel(savedRank));
  set('saved',savedRank>10?'Only the top ten appear on this board.':store.persistent?'Saved on this device.':'Stored in memory for this visit.');
});
$('export').addEventListener('click',()=>{
  if(screen!=='finish')return;
  const entry=currentEntry();
  try {
    const output=drawCard(document.createElement('canvas'),run,entry.tag,projectedRank(),qr,seed);
    const link=document.createElement('a');
    link.download='skyline-'+run.mode+'-'+entry.tag+'-'+run.score+'.png';
    link.href=output.toDataURL('image/png');
    document.body.append(link);link.click();link.remove();
    set('cardStatus','PNG ready · '+entry.tag+' · 1080 × 1350');
  } catch {set('cardStatus','Download unavailable. Take a screenshot of your result.');}
});
function renderBoard(tab) {
  boardMode=tab;
  const rows=$('boardRows');rows.replaceChildren();
  for(const b of document.querySelectorAll('[data-tab]'))b.setAttribute('aria-pressed',String(b.dataset.tab===tab));
  const list=store.read(tab);
  if(!list.length) {
    const blank=document.createElement('li');blank.className='empty';blank.textContent='No scores yet. Claim the first spot!';rows.append(blank);
  }
  list.forEach((r,i)=>{
    const row=document.createElement('li');
    row.className='boardrow';
    for(const value of ['#'+(i+1),r.tag,r.grade,scoreText(r.score)]){
      const cell=document.createElement('span');cell.textContent=value;row.append(cell);
    }
    rows.append(row);
  });
  set('boardNote',(seed===null?'Top 10':'Practice seed '+seed)+' · '+(store.persistent?'This device only':'Session only')+' · Score, accuracy, then reaction time.');
}
function openPanel(board,tab) {
  if(screen==='play')return;
  show('phonePanel',!board);show('boardPanel',board);
  set('modalTitle',board?'Leaderboard':'Play on phone');
  if(board)renderBoard(tab);
  else {
    show('qrImage',!!qr);
    if(qr)drawQR($('qrImage').getContext('2d'),qr,0,0,392);
    set('qrMessage',qr?'Scan to play on your phone. Each device has its own leaderboard.':
      playLink?'Share this address directly. It is too long for this QR badge.':
      'Open the game at a hosted HTTPS or reachable LAN address to show a phone QR code.');
    set('playUrl',playLink);
  }
  modal.setAttribute('aria-labelledby','modalTitle');
  modal.showModal();idleAt=now();
}
for(const b of document.querySelectorAll('.mode'))b.addEventListener('click',()=>start(b.dataset.mode));
for(const b of document.querySelectorAll('[data-tab]'))b.addEventListener('click',()=>renderBoard(b.dataset.tab));
for(const b of document.querySelectorAll('[data-show]'))b.addEventListener('click',()=>openPanel(true,b.dataset.show));
$('closeDialog').addEventListener('click',()=>modal.close());
modal.addEventListener('click',e=>{if(e.target===modal){
  const r=modal.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)modal.close();
}});
$('phone').addEventListener('click',()=>openPanel(false));
$('scores').addEventListener('click',()=>openPanel(true,screen==='finish'?mode:boardMode));
$('seeRanks').addEventListener('click',()=>openPanel(true,mode));
$('mute').addEventListener('click',()=>{
  audio.mute(!audio.muted);
  icon('mute',audio.muted?'silence':'volume');
  $('mute').setAttribute('aria-pressed',String(audio.muted));
  $('mute').title=audio.muted?'Enable sound':'Mute sound';
  $('mute').setAttribute('aria-label',$('mute').title);
  if(!audio.muted)audio.play('tick');
});
if(!document.fullscreenEnabled)show('fullscreen',false);
$('fullscreen').addEventListener('click',async()=>{
  try {
    if(document.fullscreenElement)await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {show('fullscreen',false);}
});
$('quit').addEventListener('click',home);
$('homeBtn').addEventListener('click',home);
$('retry').addEventListener('click',()=>start(mode));
function idle(){
  const t=now();
  if(modal.open&&t-idleAt>=45000)modal.close();
  if(screen!=='finish')return;
  if(t>=nextReset){home();return;}
  set('resetTime','Back to arcade in '+Math.ceil((nextReset-t)/1000)+'s');
}
for(const name of ['pointerdown','keydown','input'])document.addEventListener(name,()=>{
  idleAt=now();
  if(screen==='finish')nextReset=idleAt+60000;
},{capture:true});
window.setInterval(idle,500);
home();
