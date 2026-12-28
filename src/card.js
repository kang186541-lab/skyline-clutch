import {MODES} from './engine.js';
import {drawQR} from './qr.js';

export function statPairs(run) {
  return run.mode==='spike' ? [
    ['Headshots',String(run.headshots)],['Eliminations',run.kills+'/30'],
    ['Accuracy',run.accuracy+'%'],['Avg reaction',run.avg===null?'—':run.avg+' ms'],
  ] : [
    ['Steals',run.steals+'/5'],['Steal rate',run.stealRate+'%'],
    ['Best streak',String(run.streak)],['Avg |error|',run.avg===null?'—':run.avg+' ms'],
  ];
}
export function rankLabel(rank){return rank>10?'Outside top 10':'#'+rank;}
export function drawCard(canvas,run,tag,rank,qr,seed) {
  canvas.width=1080;canvas.height=1350;
  const c=canvas.getContext('2d',{alpha:false});
  const spike=run.mode==='spike';
  const accent=spike?'#58dafe':'#d1adff';
  const white='#F8FAFC', slate='#B0C6DC';
  const bg=c.createLinearGradient(0,0,1080,1350);
  bg.addColorStop(0,spike?'#123957':'#352552');bg.addColorStop(.7,'#081426');
  c.fillStyle=bg;c.fillRect(0,0,1080,1350);
  function box(x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h);}
  function print(t,x,y,s,col,limit,align='left',weight=850,italic=false){
    c.fillStyle=col;c.textAlign=align;c.textBaseline='middle';
    c.font=(italic?'italic ':'')+weight+' '+s+'px "Segoe UI",Arial,sans-serif';
    c.fillText(t,x,y,limit);
  }
  for(let i=0;i<1080;i+=54)box(i,0,1,1350,'#ffffff0a');
  for(let i=0;i<1350;i+=54)box(0,i,1080,1,'#ffffff0a');
  box(0,0,1080,21,accent);
  for(let k=0;k<3;k++){
    c.fillStyle=accent;c.beginPath();c.moveTo(79+32*k,67);
    c.lineTo(99+32*k,67);c.lineTo(80+32*k,111);c.lineTo(60+32*k,111);c.fill();
  }
  print('SKYLINE CLUTCH',187,89,47,white,622,'left',950,true);
  print('BOOTH  /  '+(spike?'01':'02'),1016,91,26,slate,196,'right');
  box(64,148,952,2,'#426387');
  print(MODES[run.mode].toUpperCase(),62,248,80,accent,958,'left',980,true);
  print(tag,62,364,59,white,280);
  print('LOCAL RANK   '+rankLabel(rank),1014,360,36,white,655,'right');
  box(64,421,952,217,'#071223');
  print(run.score.toLocaleString('en-US'),92,521,131,white,601,'left',950,true);
  print('POINTS',100,604,23,slate,400);
  print(run.grade,973,529,148,accent,240,'right',950,true);
  statPairs(run).forEach(([t,v],i)=>{
    const x=73+(i%2)*489,y=716+147*Math.floor(i/2);
    print(t.toUpperCase(),x,y,27,slate,423);
    print(v,x,y+64,68,white,429);
  });
  box(64,1003,952,2,'#426387');
  print(spike?(run.defused?'SPIKE DEFUSED':'SPIKE NOT DEFUSED'):'OBJECTIVE REPORT',65,1087,41,accent,648);
  print(spike?run.dodges+'/5 flashes dodged   ·   '+run.clears+'/10 waves cleared':
    run.errors.map(t=>t===null?'—':(t>0?'+':'')+Math.round(t)).join('  /  ')+' ms',65,1150,30,white,653);
  print(seed===null?'EVENT ARCADE   /   LOCAL RUN':'PRACTICE   /   SEED '+seed,65,1241,25,slate,660);
  print(qr?'SCAN TO PLAY  →':'SKYLINE CLUTCH   /   EVENT PASS',65,1291,25,white,670);
  if(qr)drawQR(c,qr,759,1043,255);
  else {
    box(766,1054,250,228,accent);
    print('EVENT',891,1131,37,'#081426',217,'center',900);
    print('PASS',891,1205,59,'#081426',225,'center',950,true);
  }
  return canvas;
}
