import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {
  createGame,advance,input,DURATION,WAVE,ROUND,DEFUSE_AT,BAND,average,accuracy,results,grade,
  healthAt,hitZone,smiteReady,flashStatus,current,pose,multiplier,parseSeed,
} from '../src/engine.js';
import {cleanTag,legalTag,sortBoard,createStore,place} from '../src/board.js';
import {playURL,qrMatrix} from '../src/qr.js';
const spike=()=>createGame('spike',2027);
const smite=()=>createGame('smite',2027);
function shoot(g,n,at,head=true,w=1000,h=560) {
  advance(g,at);
  const p=pose(current(g).targets[n],at,w,h);
  input(g,{type:'shoot',x:p.x,y:head?p.headY:p.bodyY,width:w,height:h},at);
}
function cast(g,t){input(g,{type:'smite'},t);}
function bestSpike(g,step=0) {
  let t=0;
  function jump(end){
    if(step)for(;t+step<end;)advance(g,t+=step);
    t=end;
  }
  for(const w of g.stages){
    const events=w.targets.map((bot,i)=>({at:bot.born+100,i}));
    if(w.flash)events.push({at:w.flash.open+44,i:-1});
    for(const e of events.sort((a,b)=>a.at-b.at)){
      jump(e.at);
      if(e.i<0)input(g,{type:'down'},t);
      else shoot(g,e.i,t);
    }
  }
  jump(DEFUSE_AT);input(g,{type:'down'},t);
  jump(43000);input(g,{type:'up'},t);jump(DURATION);advance(g,t);
  return g;
}

test('numeric seed 0 and uint32 endpoints are preserved; malformed seeds are rejected',()=>{
  assert.equal(parseSeed('0'),0);assert.equal(parseSeed('4294967295'),4294967295);
  for(const v of [null,'','-1','1e4','12.3','4294967296','2027x'])assert.equal(parseSeed(v),null);
  assert.throws(()=>createGame('bogus',1),RangeError);
  assert.throws(()=>createGame('smite',-1),RangeError);
  assert.throws(()=>advance(spike(),NaN),TypeError);
});
test('seed 2027 repeats both schedules exactly and another seed changes them',()=>{
  for(const m of ['spike','smite']) {
    assert.deepEqual(createGame(m,2027),createGame(m,2027));
    assert.notDeepEqual(createGame(m,2027).stages,createGame(m,2028).stages);
  }
  assert.deepEqual(smite().stages.map(r=>r.cross),[6944,15772,24717,33862,41683]);
  assert.deepEqual(spike().stages[1].flash,{warn:5213,open:5913,impact:6453,decision:null});
});
test('both modes lock at exactly 45s and ignore all subsequent input',()=>{
  for(const g of [spike(),smite()]){
    advance(g,44999.99);assert.equal(g.finished,false);
    advance(g,45000);assert.equal(g.finished,true);
    const frozen=structuredClone(g);
    input(g,{type:'smite'},46000);advance(g,90000);input(g,{type:'down'},0);
    assert.deepEqual(g,frozen);
    assert.equal(g.effects.at(-1).type,'finish');
  }
});
test('ten waves carry three unique lanes each and five flash threats',()=>{
  const g=spike();
  assert.equal(g.stages.length,10);
  assert.equal(g.stages.filter(w=>w.flash).length,5);
  g.stages.forEach((w,i)=>{
    assert.equal(w.start,i*WAVE);assert.equal(w.targets.length,3);
    assert.equal(new Set(w.targets.map(t=>Math.floor(t.x*3))).size,3);
  });
  assert.equal(WAVE*10,DEFUSE_AT);assert.equal(DURATION-DEFUSE_AT,4000);
});
test('renderer pose and shot zones agree on desktop, portrait and landscape phones',()=>{
  for(const [w,h] of [[1340,540],[320,355],[390,535],[812,196],[1280,720]]) {
    for(const wave of spike().stages)for(const bot of wave.targets) {
      const p=pose(bot,bot.born+152,w,h);
      assert.equal(hitZone(p,p.x,p.headY),'head');assert.equal(hitZone(p,p.x,p.bodyY),'body');
      assert.equal(hitZone(p,p.x+p.r*.62,p.headY),null);
      assert.equal(hitZone(p,p.x+p.r*.9,p.bodyY),null);
      assert.ok(p.x-p.r>0 && p.x+p.r<w && p.headY-p.r*.61>0 && p.bodyY+p.r*.80<h);
    }
    const g=spike();shoot(g,0,163,true,w,h);assert.equal(g.headshots,1);
  }
});
test('a headshot kills in one hit and awards 240 plus the speed bonus',()=>{
  const g=spike();shoot(g,0,170);
  assert.equal(g.score,313);assert.equal(g.kills,1);assert.equal(g.headshots,1);
  assert.equal(average(g),170);assert.equal(accuracy(g),100);
  shoot(g,0,200);assert.equal(g.score,313);assert.equal(accuracy(g),50);assert.equal(g.streak,0);
});
test('two body hits kill, with one reaction sample and a lower score',()=>{
  const g=spike();shoot(g,0,303,false);
  assert.equal(current(g).targets[0].hp,1);assert.equal(g.score,65);
  shoot(g,0,405,false);
  assert.equal(g.kills,1);assert.equal(g.score,130);assert.equal(g.headshots,0);
  assert.deepEqual(g.times,[303]);assert.equal(g.attempts,2);
});
test('unspawned targets cannot be hit; invalid coordinates and stale timestamps are ignored',()=>{
  const g=spike();shoot(g,1,35);assert.equal(g.hits,0);assert.equal(g.attempts,1);
  input(g,{type:'shoot',x:NaN,y:50,width:500,height:300},40);
  input(g,{type:'shoot',x:-1,y:50,width:500,height:300},41);
  input(g,{type:'shoot',x:0,y:0,width:500,height:300},39);
  assert.equal(g.attempts,1);assert.equal(g.time,41);
});
test('clear bonus, 1.25x chain and missed-wave reset are exact',()=>{
  const g=spike();g.stages[0].targets.forEach((t,i)=>shoot(g,i,t.born+100));
  assert.equal(g.score,320*3+200);assert.equal(multiplier(g),1.25);
  shoot(g,0,WAVE+100);assert.equal(g.score,1560);
  input(g,{type:'down'},g.stages[1].flash.open);
  advance(g,2*WAVE);assert.equal(multiplier(g),1);
});
test('flash telegraph, perfect opening, single award and exclusive impact boundary',()=>{
  const g=spike(),f=g.stages[1].flash;
  advance(g,f.warn-1);assert.equal(flashStatus(g),'idle');
  advance(g,f.warn);assert.equal(flashStatus(g),'warning');
  advance(g,f.open);assert.equal(flashStatus(g),'open');
  input(g,{type:'down'},f.open);input(g,{type:'down'},f.open+20);
  assert.equal(g.dodges,1);assert.equal(g.score,160);
  advance(g,f.impact);assert.equal(g.blindUntil,0);
  const g2=spike();input(g2,{type:'down'},f.impact);assert.equal(g2.dodges,0);
  assert.equal(g2.blindUntil,f.impact+720);
});
test('turning too soon consumes the attempt; blind shots do not score',()=>{
  const g=spike(),f=g.stages[1].flash;
  input(g,{type:'down'},f.open-1);input(g,{type:'down'},f.open+1);
  assert.equal(flashStatus(g),'early');shoot(g,0,f.impact+55);
  assert.equal(g.attempts,0);shoot(g,0,f.impact+720);assert.equal(g.kills,1);
});
test('defuse requires a fresh hold, a green release and allows no second attempt',()=>{
  for(const [ms,expected] of [[1699,0],[1700,1200],[2000,1500],[2300,1200],[2301,0]]) {
    const g=spike();input(g,{type:'down'},40999);input(g,{type:'up'},41000);
    assert.equal(g.defuse.start,null);
    input(g,{type:'down'},41000);input(g,{type:'up'},41000+ms);
    input(g,{type:'down'},43500);assert.equal(g.defuse.start,41000);
    assert.equal(g.score,expected);assert.equal(g.defuse.result.ok,expected>0);
  }
});
test('cancellation, overshoot and release exactly on the final buzzer fail',()=>{
  const a=spike();input(a,{type:'down'},41000);input(a,{type:'cancel'},43000);assert.equal(a.score,0);
  const b=spike();input(b,{type:'down'},41000);advance(b,41000+BAND.full);assert.equal(b.defuse.result.ok,false);
  const c=spike();input(c,{type:'down'},43000);input(c,{type:'up'},45000);assert.equal(c.score,0);
});
test('a perfect run is identical at 60 Hz, 30 Hz and sparse input-only simulation',()=>{
  const g=bestSpike(spike());assert.equal(g.kills,30);assert.equal(g.clears,10);
  assert.equal(g.dodges,5);assert.equal(grade(g),'S+');assert.equal(multiplier(g),3);
  assert.deepEqual(bestSpike(spike(),1000/60),g);assert.deepEqual(bestSpike(spike(),1000/30),g);
});
test('Smite includes 900 and 1200 HP, excludes zero and threshold + 1',()=>{
  for(const hp of [900,1200]){
    assert.ok(smiteReady(hp,hp));assert.ok(smiteReady(1,hp));
    assert.ok(!smiteReady(hp+1,hp)&&!smiteReady(0,hp)&&!smiteReady(-1,hp));
  }
  assert.deepEqual(smite().stages.map(r=>r.threshold),[900,900,1200,1200,1200]);
});
test('500 seeded races have monotone HP, four sources, true crossing and tightening windows',()=>{
  for(let seed=0;seed<100;seed++){
    let last=1000;
    for(const r of createGame('smite',seed).stages) {
      assert.equal(new Set(r.ticks.map(t=>t.actor)).size,4);
      assert.ok(r.close-r.cross<last);last=r.close-r.cross;
      assert.ok(r.close+650<r.start+ROUND);
      let hp=r.max;
      for(const hit of r.ticks){assert.ok(hit.damage>0);assert.equal(hp-hit.damage,hit.hp);hp=hit.hp;}
      assert.equal(hp,0);
      assert.ok(healthAt(r,r.cross-.01)>r.threshold);
      assert.ok(smiteReady(healthAt(r,r.cross),r.threshold));
      assert.equal(healthAt(r,r.close),0);
    }
  }
});
test('early casts retain negative error and lock the round',()=>{
  const g=smite(),r=current(g);cast(g,r.cross-31);cast(g,r.cross);
  assert.equal(r.result.kind,'early');assert.equal(r.result.error,-31);
  assert.equal(g.steals,0);assert.equal(g.attempts,1);assert.equal(average(g),31);
});
test('exact threshold entry scores 1500, last instant works, enemy secure wins ties',()=>{
  const a=smite();cast(a,current(a).cross);assert.equal(a.score,1500);assert.equal(a.steals,1);
  const b=smite();cast(b,current(b).close-.1);assert.equal(b.steals,1);
  const c=smite();cast(c,current(c).close);assert.equal(current(c).result.kind,'late');
  assert.equal(current(c).result.error,800);assert.equal(c.score,0);
});
test('simultaneous frames and skipped rounds count timeouts once, without fake latency',()=>{
  const g=smite();advance(g,44000);advance(g,44000);advance(g,69000);
  assert.equal(g.attempts,5);assert.equal(g.times.length,0);assert.equal(average(g),null);
  assert.equal(g.effects.filter(e=>e.type==='timeout').length,5);
  assert.equal(grade(g),'B');assert.equal(g.score,0);
});
test('five steals use the pre-cast chain; exact perfect score is 11250',()=>{
  const g=smite();for(const r of g.stages)cast(g,r.cross);
  advance(g,DURATION);assert.equal(g.score,11250);assert.equal(grade(g),'S+');
  assert.equal(average(g),0);assert.equal(results(g).stealRate,100);assert.equal(accuracy(g),100);
});
test('Smite grades, signed feedback and mean absolute reaction error',()=>{
  for(const [hits,expected] of [[2,'B'],[3,'A'],[4,'S'],[5,'S']]){
    const g=smite();g.stages.forEach((r,i)=>cast(g,r.cross+(i<hits?215:-215)));
    assert.equal(average(g),215);assert.equal(grade(g),expected);
    assert.equal(results(g).stealRate,hits*20);
  }
});
test('damage progression and outcomes are frame-rate independent after a background gap',()=>{
  const a=smite(),b=smite();
  for(const [i,r] of a.stages.entries()){
    if(i===2)continue;
    const t=r.cross+[143,-60,0,62,340][i];
    cast(a,t);
    while(b.time+13<t)advance(b,b.time+13);
    cast(b,t);
  }
  advance(a,DURATION);advance(b,DURATION);assert.deepEqual(a,b);
});
const row=(tag,score,avg=110,accuracy=80)=>({tag,score,avg,accuracy,grade:'A'});
test('arcade tags accept three ASCII letters or digits only',()=>{
  assert.equal(cleanTag(' c9-a*'), 'C9A');assert.ok(legalTag('C9A'));
  for(const t of ['XX','<X>','XYZ1','한글','xxx',''])assert.equal(legalTag(t),false);
});
test('board sorts by score, accuracy, absolute latency and stable first arrival',()=>{
  const input=[row('AAA',7,110),row('BBB',6),row('CCC',7,60),row('DDD',7,999,90),row('EEE',7,60),null,{},row('!@#',100)];
  assert.deepEqual(sortBoard(input).map(r=>r.tag),['DDD','CCC','EEE','AAA','BBB']);
  assert.equal(place(input,row('FFF',7,60)).rank,4);
  assert.equal(input.length,8);
});
test('only ten rows persist and unranked players receive the top-ten cutoff',()=>{
  const list=Array.from({length:12},(_,i)=>row('T'+(10+i),100-i));
  const next=place(list,row('LOW',1));
  assert.equal(next.rank,11);assert.equal(next.board.length,10);
  assert.throws(()=>place([],row('?',-1)));
});
test('seeded scores, modes and normal play are isolated; malformed data recovers',()=>{
  const db=new Map(),s={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
  const local=createStore(s);local.record('spike',row('C9A',1200));
  assert.equal(local.read('smite').length,0);assert.equal(createStore(s,2027).read('spike').length,0);
  const persisted=createStore(s);assert.equal(persisted.read('spike')[0].tag,'C9A');
  db.set([...db.keys()][0],'{');assert.deepEqual(local.read('spike'),[]);
  assert.equal(local.record('spike',row('NEW',900)).rank,1);
});
test('blocked or full storage falls back to in-memory scores',()=>{
  for(const db of [null,{getItem(){throw Error();}},{getItem:()=>null,setItem(){throw Error();}}]){
    const s=createStore(db);s.record('spike',row('OFF',111));
    assert.equal(s.persistent,false);assert.equal(s.read('spike')[0].tag,'OFF');
  }
});
test('mobile link excludes unrelated parameters, fragments and loopback addresses',()=>{
  assert.equal(playURL({href:'https://example.org/play/?id=anon#test'},2027),'https://example.org/play/?seed=2027');
  for(const href of ['file:///game','http://127.0.0.1:9000','http://localhost/play','not a URL'])assert.equal(playURL({href},null),'');
  assert.equal(qrMatrix(''),null);assert.equal(qrMatrix('x'.repeat(135)),null);
});
test('QR modules match independent byte-mode, mask-0 reference vectors at both capacities',()=>{
  // SHA-256 checksums of row-major 0/1 bytes from a second, offline QR encoder.
  const refs={
    28:'adcbdc0d762fbd574bd74d76a51e12f6a3792663277d09126f01cf38d74cbdbd',
    106:'855c01efa21a3b3f1cf1a347e2978a5d59c449dac0c0497dd87b1830be0cbed8',
    107:'f35927dd9b0a0309c241162531958110674dbad911c942a2db1e88f7259f65f8',
    134:'7e6187db809fef4dd6773ec426c394f646a9f02dd3b388bca6e7570d69d15d4a',
  };
  for(const [n,hash] of Object.entries(refs)){
    const m=qrMatrix('https://example.org/'+'a'.repeat(n-20));
    assert.equal(m.length,n<=106?37:41);
    assert.equal(createHash('sha256').update(Buffer.from(m.flat().map(Number))).digest('hex'),hash);
  }
});

test('a one-hit headshot always outscores farming a body shot before a finisher',()=>{
  const clean=spike(),combo=spike();
  shoot(clean,0,1400);shoot(combo,0,40,false);shoot(combo,0,89);
  assert.equal(clean.score,240);assert.equal(combo.score,215);
  assert.equal(combo.kills,1);assert.equal(combo.headshots,1);
  assert.deepEqual(combo.times,[40]);
});
test('no stage timing can turn a timeout into a second Smite cast',()=>{
  const g=smite();
  for(const round of g.stages){
    cast(g,round.close+650);cast(g,round.start+8999);
    assert.equal(round.result.kind,'timeout');
  }
  assert.equal(g.attempts,5);assert.equal(g.steals,0);
});
test('pre-telegraph input cannot bank a dodge or trigger the final defuse',()=>{
  const g=spike(),flash=g.stages[1].flash;
  input(g,{type:'down'},flash.warn-1);
  advance(g,flash.impact);
  assert.equal(g.dodges,0);assert.equal(flash.decision,'missed');
  input(g,{type:'down'},40999.9);advance(g,42300);
  assert.equal(g.defuse.start,null);
});
