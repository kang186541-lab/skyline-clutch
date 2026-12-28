// All times are milliseconds since GO. There is no DOM, timer or ambient RNG here.
export const DURATION = 45_000;
export const WAVE = 4_100;
export const DEFUSE_AT = 41_000;
export const ROUND = 9_000;
export const BAND = Object.freeze({ lower: 1700, ideal: 2000, upper: 2300, full: 3000 });
export const MODES = Object.freeze({ spike: 'Spike Clutch', smite: 'Baron Smite Race' });
const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));

export function parseSeed(value) {
  if (typeof value !== 'string' || !/^\d{1,10}$/.test(value)) return null;
  const n = Number(value);
  return n <= 0xffffffff ? n : null;
}
function randomStream(seed) {
  let a = seed >>> 0;
  return (min, max) => {
    a = (a + 0x6d2b79f5) >>> 0;
    let x = Math.imul(a ^ (a >>> 15), a | 1);
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
    return min + Math.floor((((x ^ (x >>> 14)) >>> 0) / 4294967296) * (max - min + 1));
  };
}
function planWave(index, roll) {
  const lanes = [0,1,2];
  const start = index * WAVE;
  const targets = [0,1,2].map(i => {
    const lane = lanes.splice(roll(0, lanes.length-1), 1)[0];
    return {
      born: start + [0, 960, 1900][i] + (i ? roll(-145, 185) : 0),
      x: [0.18, 0.5, 0.82][lane] + roll(-30,30)/1000,
      y: roll(220, 765)/1000,
      phase: roll(0,628)/100,
      drift: 0.008 + 0.0026 * index, hp: 2, first: null, killed: null,
    };
  });
  const impact = start + roll(2330, 2920);
  return {
    start, targets, cleared: false,
    flash: index % 2 ? { warn: impact-1240, open: impact-540, impact, decision:null } : null,
  };
}

// The last burst crossing the line and rival's finishing blow have exact scheduled
// times. Separate actor streams produce nonuniform DPS and a variable steal window.
function planRound(index, roll) {
  const start = index * ROUND;
  const threshold = index < 2 ? 900 : 1200;
  const max = 7900 + index * 1450;
  const cross = start + roll(5550, 6960);
  const close = cross + [800,645,505,395,310][index];
  const hits = [];
  for (let actor=0; actor<3; actor++) {
    const gap = [510, 375, 770][actor];
    for (let t=start+roll(180,525); t<cross-240; t+=gap+roll(-94,103)) {
      hits.push({at:t, actor, weight:roll(63,137) * [1.1,0.78,1.72][actor]});
    }
  }
  for (let i=0; i<2+index; i++) {
    hits.push({at: start+roll(1050, cross-start-320), actor:3, weight:roll(305,490)});
  }
  hits.sort((a,b)=>a.at-b.at);
  const before = threshold + roll(110,430);
  const total = hits.reduce((sum,h)=>sum+h.weight,0);
  let hp = max;
  const ticks = hits.map((h,i) => {
    const damage = i === hits.length-1 ? hp-before : Math.round((max-before)*h.weight/total);
    hp -= damage;
    return {at:h.at, actor:h.actor, damage, hp};
  });
  const after = threshold - roll(0, Math.floor(threshold*0.36));
  ticks.push({at:cross,actor:roll(0,2),damage:hp-after,hp:after});
  ticks.push({at:close,actor:3,damage:after,hp:0});
  return {start, threshold, max, cross, close, ticks, result:null};
}

export function createGame(mode, seed=2027) {
  if (!Object.hasOwn(MODES, mode)) throw new RangeError('Unknown mode');
  if (!Number.isInteger(seed) || seed<0 || seed>0xffffffff) throw new RangeError('Invalid seed');
  const roll = randomStream(seed);
  return {
    mode,seed,time:0,finished:false,index:0,score:0,streak:0,bestStreak:0,
    attempts:0,hits:0,headshots:0,kills:0,dodges:0,clears:0,steals:0,
    times:[], blindUntil:0,defuse:{start:null,result:null},
    stages:Array.from({length:mode==='spike'?10:5},(_,i)=>mode==='spike'?planWave(i,roll):planRound(i,roll)),
    effects:[],
  };
}
export const current = g => g.stages[g.index];
export const multiplier = g => 1 + Math.min(8, Math.floor(g.streak/(g.mode==='spike'?3:1)))*.25;
export const average = g => g.times.length ? Math.round(g.times.reduce((sum,n)=>sum+Math.abs(n),0)/g.times.length) : null;
export const accuracy = g => g.attempts ? Math.round(g.hits/g.attempts*100) : 0;
export const smiteReady = (hp, threshold) => Number.isFinite(hp) && hp>0 && hp<=threshold;
export function healthAt(round, time) {
  let hp=round.max;
  for (const tick of round.ticks) {
    if (time<tick.at) break;
    hp=tick.hp;
  }
  return hp;
}
export function grade(g) {
  if (g.mode==='smite') {
    if (g.steals===5 && average(g)<=180) return 'S+';
    return g.steals>=4 ? 'S' : g.steals===3 ? 'A' : 'B';
  }
  const quality = .5*g.kills/30 + .15*g.headshots/30 + .10*accuracy(g)/100 +
    .1*g.dodges/5 + (g.defuse.result?.ok ? .15 : 0);
  return quality>=.92 ? 'S+' : quality>=.78 ? 'S' : quality>=.60 ? 'A' : 'B';
}

function event(g,type,at,fields={}) {
  g.effects.push({type,at,...fields});
  if (g.effects.length>40) g.effects.shift();
}
function chain(g) {
  g.streak++;
  g.bestStreak=Math.max(g.bestStreak,g.streak);
}
function reward(g,base) {
  const amount=Math.round(base*multiplier(g));
  g.score+=amount;
  return amount;
}

export function flashStatus(g) {
  if (g.mode!=='spike' || g.time>=DEFUSE_AT) return 'idle';
  const f=current(g).flash;
  if (!f || g.time<f.warn || g.time>=f.impact) return 'idle';
  if (f.decision) return f.decision;
  return g.time>=f.open ? 'open' : 'warning';
}
function failFlash(g,f) {
  f.decision='missed';
  g.blindUntil=f.impact+720;
  g.streak=0;
  event(g,'blinded',f.impact);
}
function resolveSmite(g,r,at,pressed) {
  const error=pressed ? at-r.cross : null;
  const hp=healthAt(r,at);
  const ok=pressed && smiteReady(hp,r.threshold);
  g.attempts++;
  if (pressed) g.times.push(error);
  let points=0;
  if (ok) {
    points=reward(g,1000+Math.max(0,500-Math.round(error)));
    g.steals++; g.hits++; chain(g);
  } else g.streak=0;
  const kind=ok?'steal':!pressed?'timeout':error<0?'early':'late';
  r.result={ok,kind,at,hp,error,points};
  event(g,kind,at,{points,error});
}
function resolveDefuse(g,at,release) {
  const d=g.defuse;
  const elapsed=d.start===null?0:at-d.start;
  const ok=release && elapsed>=BAND.lower && elapsed<=BAND.upper;
  const points=ok?1500-Math.round(Math.abs(elapsed-BAND.ideal)):0;
  d.result={ok,elapsed,at,points};
  g.score+=points;
  event(g,ok?'defused':'failed',at,{points});
}

// Advance directly to an absolute clock value. Every crossed deadline is resolved
// exactly once, even after a delayed frame. Endpoints use [start, end).
export function advance(g,to) {
  if (!Number.isFinite(to)) throw new TypeError('Finite game clock required');
  if (g.finished || to<g.time) return g;
  const t=Math.min(to,DURATION), old=g.time;
  if (g.mode==='spike') {
    for (let i=g.index;i<10;i++) {
      const w=g.stages[i];
      if (w.start>t) break;
      const f=w.flash;
      if (f && old<f.warn && t>=f.warn) event(g,'warning',f.warn);
      if (f && old<f.impact && t>=f.impact && f.decision!=='dodged') failFlash(g,f);
      if (old<w.start+WAVE && t>=w.start+WAVE && !w.cleared) g.streak=0;
    }
    g.index=Math.min(9,Math.floor(t/WAVE));
    if (old<DEFUSE_AT && t>=DEFUSE_AT) event(g,'defuse',DEFUSE_AT);
    const d=g.defuse;
    if (!d.result && d.start!==null && t>=d.start+BAND.full) resolveDefuse(g,d.start+BAND.full,false);
    if (t===DURATION && !d.result) resolveDefuse(g,t,false);
  } else {
    for (let i=g.index;i<5;i++) {
      const r=g.stages[i];
      if (r.start>t) break;
      if (!r.result && old<r.cross && t>=r.cross) event(g,'ready',r.cross);
      // A late key can still be measured briefly after the enemy secure.
      if (!r.result && t>=r.close+650) resolveSmite(g,r,r.close+650,false);
    }
    g.index=Math.min(4,Math.floor(t/ROUND));
  }
  g.time=t;
  if (t===DURATION) {
    g.finished=true;
    event(g,'finish',DURATION);
  }
  return g;
}

// The renderer and hit-test share this exact pose in CSS pixels.
export function pose(target,time,width,height) {
  const r=Math.min(width*.105,height*.129,clamp(Math.min(width,height)*.101,31,56));
  const dt=Math.max(0,time-target.born);
  const x=clamp(width*(target.x+target.drift*Math.sin(dt*.0024+target.phase)),r*1.22,width-r*1.22);
  const y=clamp(height*target.y + Math.sin(dt*.003+target.phase)*r*.08,1.58*r,height-1.52*r);
  return {x,y,r,headY:y-.72*r,bodyY:y+.56*r};
}
export function hitZone(p,x,y) {
  if (Math.hypot(x-p.x,y-p.headY)<=p.r*.61) return 'head';
  if (((x-p.x)/(.89*p.r))**2+((y-p.bodyY)/(.80*p.r))**2<=1) return 'body';
  return null;
}
function shoot(g,a) {
  if (g.time>=DEFUSE_AT || g.time<g.blindUntil ||
      ![a.x,a.y,a.width,a.height].every(Number.isFinite) ||
      a.width<=0 || a.height<=0 || a.x<0 || a.y<0 || a.x>a.width || a.y>a.height) return;
  const w=current(g);
  if (w.cleared) return;
  g.attempts++;
  const point={x:a.x/a.width,y:a.y/a.height};
  for (const t of w.targets) {
    if (!t.hp || t.born>g.time) continue;
    const zone=hitZone(pose(t,g.time,a.width,a.height),a.x,a.y);
    if (!zone) continue;
    const response=g.time-t.born;
    if (t.first===null) {t.first=g.time;g.times.push(response);}
    g.hits++;
    const head=zone==='head';
    if (head) g.headshots++;
    // A player should never profit by landing an extra body shot before a headshot.
    const base=t.hp===2?240+Math.max(0,90-Math.floor(response/10)):150;
    t.hp=head?0:t.hp-1;
    const points=reward(g,head?base:65);
    event(g,zone,g.time,{...point,points,lethal:!t.hp});
    if (!t.hp) {
      t.killed=g.time;g.kills++;chain(g);
      if (w.targets.every(t=>!t.hp)) {
        w.cleared=true;g.clears++;g.score+=200;
        event(g,'clear',g.time,{points:200});
      }
    }
    return;
  }
  g.streak=0;event(g,'miss',g.time,point);
}
export function input(g,action,at=g.time) {
  if (g.finished || at<g.time) return g;
  advance(g,at);
  if (g.finished) return g;
  if (g.mode==='smite') {
    const r=current(g);
    if (action.type==='smite' && !r.result) resolveSmite(g,r,g.time,true);
  } else if (action.type==='shoot') shoot(g,action);
  else if (action.type==='down') {
    if (g.time>=DEFUSE_AT) {
      if (g.defuse.start===null && !g.defuse.result) g.defuse.start=g.time;
    } else {
      const f=current(g).flash;
      const status=flashStatus(g);
      if (status==='open') {
        f.decision='dodged';g.dodges++;g.score+=160;
        event(g,'dodge',g.time,{points:160});
      } else if (status==='warning') {
        f.decision='early';event(g,'turnEarly',g.time);
      }
    }
  } else if ((action.type==='up'||action.type==='cancel') && g.defuse.start!==null && !g.defuse.result) {
    resolveDefuse(g,g.time,action.type==='up');
  }
  return g;
}
export function results(g) {
  return {mode:g.mode, score:g.score, grade:grade(g), avg:average(g), accuracy:accuracy(g),
    streak:g.bestStreak, kills:g.kills,headshots:g.headshots,dodges:g.dodges,clears:g.clears,
    defused:g.defuse.result?.ok===true, steals:g.steals,stealRate:g.steals*20,
    errors:g.mode==='smite'?g.stages.map(r=>r.result?.error??null):[]};
}
