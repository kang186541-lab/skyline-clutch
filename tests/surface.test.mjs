// Offline wiring tests: no real DOM, audio output, image encoding or frame-rate measurement.
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createGame,advance,pose,input} from '../src/engine.js';
import {Renderer} from '../src/renderer.js';
import {drawCard} from '../src/card.js';
import {Synth} from '../src/audio.js';
import {qrMatrix} from '../src/qr.js';

const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
function fakeContext() {
  const metrics={calls:0,depth:0,words:[]};
  const c={metrics};
  for(const name of ['beginPath','closePath','fill','stroke','moveTo','lineTo','arc','ellipse',
    'translate','scale','setTransform','fillRect','fillText','drawImage','createLinearGradient','createRadialGradient']){
    c[name]=(...args)=>{
      metrics.calls++;
      for(const a of args)if(typeof a==='number')assert.ok(Number.isFinite(a),name);
      if(name==='fillText')metrics.words.push(String(args[0]));
      if(name==='arc')assert.ok(args[2]>0);
      if(name.startsWith('create'))return {addColorStop(k,v){assert.ok(k>=0&&k<=1&&v);}};
    };
  }
  c.save=()=>metrics.depth++;
  c.restore=()=>assert.ok(--metrics.depth>=0);
  return c;
}
class Element {
  constructor(id=''){
    this.id=id;this.handlers={};this.dataset={};this.style={};this.hidden=false;this.open=false;
    this.attrs={};this.children=[];this.parts={};this.textContent='';this.value='';this.disabled=false;
    this.classList={toggle:(cls,on)=>{this[cls]=on;}};
    this.dim={left:10,top:20,width:1000,height:560};
  }
  getBoundingClientRect(){return this.dim;}
  getContext(){return this.ctx??=fakeContext();}
  setAttribute(name,v){this.attrs[name]=v;}
  querySelector(name){return this.parts[name]??=new Element();}
  setPointerCapture(id){this.pointerId=id;}
  addEventListener(k,fn){(this.handlers[k]??=[]).push(fn);}
  emit(type,details={}){
    for(const fn of this.handlers[type]||[])fn({type,button:0,target:this,preventDefault(){},...details});
  }
  append(...args){this.children.push(...args);}
  replaceChildren(){this.children=[];}
  remove(){this.removed=true;}
  click(){this.clicked=true;this.emit('click',{detail:1});}
  select(){}
  showModal(){this.open=true;}
  close(){this.open=false;}
  toDataURL(t){assert.equal(t,'image/png');return 'data:image/png;base64,mock';}
}
function fakeApp(){
  const nodes=Object.fromEntries([...html.matchAll(/\bid="([^"]+)"/g)].map(m=>[m[1],new Element(m[1])]));
  const win=new Element(),doc=new Element();
  const mem=new Map();
  const tabs=['spike','smite'].map(tab=>Object.assign(new Element(),{dataset:{tab}}));
  const modes=['spike','smite'].map(mode=>Object.assign(nodes[mode],{dataset:{mode}}));
  const records=['spike','smite'].map((show,i)=>Object.assign(i?nodes.bestSmite:nodes.bestSpike,{dataset:{show}}));
  const generated=[];
  Object.assign(doc,{body:new Element(),fullscreenEnabled:false,
    getElementById(id){assert.ok(nodes[id],id);return nodes[id];},
    createElement(type){const el=new Element(type);generated.push(el);return el;},
    querySelectorAll(selector){return ({'.mode':modes,'[data-show]':records,'[data-tab]':tabs})[selector];},
  });
  Object.assign(win,{devicePixelRatio:2,localStorage:{getItem:k=>mem.get(k),setItem:(k,v)=>mem.set(k,v)},
    setInterval(fn){this.interval=fn;},scrollTo(){}});
  let clock=0,frame;
  Object.assign(globalThis,{window:win,document:doc,location:new URL('https://example.org/booth/?seed=2027'),
    requestAnimationFrame(fn){frame=fn;return 1;},cancelAnimationFrame(){frame=null;}});
  Object.defineProperty(globalThis,'performance',{value:{now:()=>clock},configurable:true});
  return {nodes,win,mem,generated,tabs,at(t){clock=t;},step(t){clock=t;const fn=frame;frame=null;assert.ok(fn);fn();}};
}

test('HTML controls, local paths, modules and styles are wired without an external fetch',()=>{
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(new Set(ids).size,ids.length);
  for(const m of html.matchAll(/(?:href|src)="([^"]+)"/g)){
    if(m[1].startsWith('#'))assert.ok(ids.includes(m[1].slice(1)));
    else{assert.match(m[1],/^\.\/[a-z./]+$/i);assert.ok(readFileSync(new URL('../'+m[1],import.meta.url)).length);}
  }
  const js=readFileSync(new URL('../src/main.js',import.meta.url),'utf8');
  const css=readFileSync(new URL('../styles.css',import.meta.url),'utf8');
  for(const m of js.matchAll(/(?:\$|set|show|icon)\('([A-Za-z]+)'/g))assert.ok(ids.includes(m[1]),m[1]);
  assert.doesNotMatch(css,/@import|url\s*\(/i);
  let balance=0;
  for(const ch of css){if(ch==='{')balance++;if(ch==='}')balance--;assert.ok(balance>=0);}
  assert.equal(balance,0);
});
test('canvas render paths accept phone, landscape and kiosk dimensions, flash, defuse and burst frames',()=>{
  const {nodes}=fakeApp(),el=nodes.game,ren=new Renderer(el);
  for(const [width,height] of [[320,360],[393,521],[812,161],[1536,627]]){
    for(const mode of ['spike','smite']){
      el.dim={left:0,top:0,width,height};ren.resize(mode);
      const g=createGame(mode,2027);ren.pointer={x:145,y:113};
      for(const ms of [0,50,711,1255,2051,5311,6123,6521,7010,7120,8001,14500,17800,40000,41000,42200,43600,44800]){
        advance(g,ms);
        if(ms===50&&mode==='spike'){
          const p=pose(g.stages[0].targets[0],ms,width,height);
          input(g,{type:'shoot',width,height,x:p.x,y:p.headY});
        }
        if(ms===7120&&mode==='smite')input(g,{type:'smite'});
        if(ms===41000)input(g,{type:'down'});
        ren.draw(g);
        assert.equal(ren.ctx.metrics.depth,0);
      }
      assert.ok(ren.ctx.metrics.calls>300);
    }
  }
});
test('both score card layouts render rank and stats with QR or fallback pass',()=>{
  for(const mode of ['spike','smite']) {
    const can=new Element(),qr=mode==='spike'?qrMatrix('https://example.org/'):null;
    drawCard(can,{mode,grade:'S+',avg:0,score:11250,errors:[1,-2,null,3,0],steals:4,stealRate:80,streak:4,
      headshots:20,kills:25,dodges:4,defused:true,clears:7,accuracy:93},'C9A',3,qr,null);
    assert.equal(can.width,1080);assert.equal(can.height,1350);
    const words=can.ctx.metrics.words.join(' ');
    assert.match(words,/C9A.*LOCAL RANK   #3/);assert.doesNotMatch(words,/NaN|undefined/);
    assert.match(words,qr?/SCAN TO PLAY/:/EVENT PASS/);
  }
});
test('audio mock covers every effect, bounded node lifetimes and mute',()=>{
  const {win}=fakeApp();
  let starts=0,stops=0;
  const param=()=>({setValueAtTime(){},exponentialRampToValueAtTime(v){assert.ok(v>0);}});
  const source=()=>({frequency:param(),connect(){},start(){starts++;},stop(t){assert.ok(t>0&&t<2);stops++;}});
  win.AudioContext=class{
    state='running';sampleRate=44100;currentTime=0;
    createGain(){return {gain:param(),connect(){}};}
    createBuffer(){return {getChannelData:()=>new Float32Array(44100)};}
    createOscillator(){return source();}
    createBufferSource(){return source();}
    createBiquadFilter(){return {frequency:param(),Q:{},connect(){}};}
  };
  const synth=new Synth();synth.unlock();
  for(const type of ['tick','go','head','body','miss','warning','blinded','clear','dodge','ready',
    'defuse','steal','defused','early','late','timeout','failed','turnEarly','finish'])synth.play(type);
  assert.equal(starts,stops);assert.ok(starts>24);
  const before=starts;synth.mute(true);synth.play('head');assert.equal(starts,before);
});
test('main controller runs both actual input paths, saves once, exports, opens QR, and resets for next player',async()=>{
  const app=fakeApp(),{nodes:n,win,mem}=app;
  await import('../src/main.js');
  assert.equal(n.home.hidden,false);
  n.phone.click();assert.ok(n.modal.open);assert.ok(n.qrImage.ctx.metrics.calls>100);
  n.closeDialog.click();
  n.spike.click();
  assert.ok(n.countdown.hidden===false && n.ability.disabled);
  app.step(3000);
  const first=createGame('spike',2027).stages[0].targets[0];
  const pos=pose(first,100,1000,560);
  app.at(3100);
  n.game.emit('pointerdown',{clientX:10+pos.x,clientY:20+pos.headY});
  app.step(3110);assert.equal(n.points.textContent,'320');
  app.step(44000);
  n.ability.emit('pointerdown',{pointerId:11});
  app.at(46000);n.ability.emit('pointerup',{pointerId:11});
  app.step(48000);assert.equal(n.resultTitle.textContent,'SPIKE DEFUSED');
  n.tag.value='hi3';n.tag.emit('input');n.entry.emit('submit');n.entry.emit('submit');
  assert.equal(n.tag.value,'HI3');assert.equal(JSON.parse([...mem.values()][0]).length,1);
  n.export.click();const link=app.generated.find(el=>el.id==='a');
  assert.ok(link.clicked&&link.removed);assert.match(link.download,/HI3-1820\.png/);
  n.seeRanks.click();assert.ok(n.modal.open);assert.equal(n.boardRows.children.length,1);
  app.tabs[1].click();n.closeDialog.click();n.homeBtn.click();assert.equal(n.home.hidden,false);
  win.emit('keydown',{code:'Digit2'});app.step(51000);
  const schedule=createGame('smite',2027).stages;
  for(const [i,r] of schedule.entries()){
    const code=i%2?'KeyD':'KeyF';
    app.at(51000+r.cross);
    win.emit('keydown',{code});win.emit('keyup',{code});app.step(51000+r.cross+10);
  }
  app.step(96000);assert.equal(n.rating.textContent,'S+');assert.equal(n.resultTitle.textContent,'PERFECT SWEEP');
  app.at(156001);win.interval();assert.equal(n.home.hidden,false);
  n.retry.click();n.quit.click();assert.equal(n.home.hidden,false);
});
