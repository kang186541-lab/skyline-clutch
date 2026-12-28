import {current,pose,flashStatus,DEFUSE_AT,BAND,ROUND,WAVE,healthAt,smiteReady} from './engine.js';

const cyan='#4ce0ff', white='#f4faff', red='#ff5364', mint='#81ffd6', violet='#d7acff', gold='#ffd084';
const tau=Math.PI*2;
const cut=(v,a,b)=>Math.max(a,Math.min(b,v));
export const signed = n => n===null?'—':(n>0?'+':'')+Math.round(n)+'ms';
function poly(c,xy,fill,stroke,width=1) {
  c.beginPath();c.moveTo(xy[0],xy[1]);
  for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);
  c.closePath();
  if(fill){c.fillStyle=fill;c.fill();}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
}
function line(c,x,y,X,Y,color,w=1) {
  c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.lineWidth=w;c.strokeStyle=color;c.stroke();
}
function rect(c,x,y,w,h,color) {c.fillStyle=color;c.fillRect(x,y,w,h);}
function circle(c,x,y,r,color,weight=0,a=0,b=tau) {
  if(r<=0)return;
  c.beginPath();c.arc(x,y,r,a,b);
  if (weight) {c.strokeStyle=color;c.lineWidth=weight;c.stroke();}
  else {c.fillStyle=color;c.fill();}
}
function ellipse(c,x,y,w,h,color,lw) {
  c.beginPath();c.ellipse(x,y,w,h,0,0,tau);
  c.strokeStyle=color;c.lineWidth=lw;c.stroke();
}
function label(c,t,x,y,size,color=white,limit=2000,weight=800) {
  c.font=weight+' '+size+'px "Segoe UI",Arial,sans-serif';c.fillStyle=color;
  c.textAlign='center';c.textBaseline='middle';c.fillText(t,x,y,limit);
}
function halo(c,x,y,r,color) {
  const glow=c.createRadialGradient(x,y,0,x,y,r);
  glow.addColorStop(0,color);glow.addColorStop(1,'rgba(0,0,0,0)');
  rect(c,x-r,y-r,r*2,r*2,glow);
}
function flecks(c,w,h,time,color) {
  c.fillStyle=color;
  for(let i=0;i<38;i++) {
    const t=(i*.179+time*.000046)%1;
    const x=(.5+.45*Math.sin(i*1.7)+.04*Math.cos(t*4+i))*w;
    c.globalAlpha=Math.sin(t*Math.PI)*.44;
    c.fillRect(x,h*(.97-.94*t),i%3+1,1+i%3);
  }
  c.globalAlpha=1;
}
function background(c,w,h,mode) {
  const sm=mode==='smite';
  const g=c.createLinearGradient(0,0,0,h);
  g.addColorStop(0,sm?'#13152e':'#081b32');
  g.addColorStop(.58,sm?'#3e2768':'#115181');
  g.addColorStop(1,'#081126');rect(c,0,0,w,h,g);
  halo(c,w*.5,h*.6,Math.min(w,h)*.7,sm?'#9751ed88':'#2ed9ff4a');
  if(sm) {
    for(const d of [-1,1]){
      c.save();c.translate(d<0?0:w,h*.83);c.scale(-d,1);
      for(let j=0;j<6;j++){
        const x=w*j*.066,l=w*.092,top=-h*(.25+.19*Math.cos(j*2.7)+.33*(1-j/6));
        poly(c,[x,0,x+.2*l,top*.71,x+l*.85,top,x+l*.93,top*.35,x+1.3*l,h*.2,x,h*.2],
          j%2?'#121634':'#1e2045','#483b78',1.4);
        line(c,x+l*.85,top,x+.38*l,top*.67,'#9565f089',2);
      }
      c.restore();
    }
  } else {
    for(let j=0;j<2;j++){
      const step=Math.max(21,w/(j?25:35));
      for(let i=0;i*step<w;i++){
        const x=step*i,top=h*(.16+j*.21+.17*(1+Math.sin(1.7*i+3*j)));
        rect(c,x,top,step*.87,h*.84-top,j?'#0d2444':'#112f53');
        line(c,x,top,x+step*.85,top,'#48b6fa45',2);
        if(i%3===0)line(c,x+6,top,x+6,top-h*.075,'#41719a',1.3);
        if(!(i%4))rect(c,x+5,top-h*.078,3,3,red);
        for(let k=0;k<6;k++) if((i+k)%3) rect(c,x+step*.22,top+9+k*9,step*.42,2,'#50dfff29');
      }
    }
    rect(c,0,h*.66,w,h*.17,'#0c203c');
    for(let x=0;x<w;x+=81){
      line(c,x,h*.66,x+18,h*.81,'#1b4063',3);
      rect(c,x+6,h*.68,64,2,'#45c6fc5a');
    }
    for(const d of [-1,1]){
      c.save();c.translate(d<0?0:w,0);c.scale(-d,1);
      poly(c,[0,0,w*.14,0,w*.064,h*.46,w*.07,h*.77,0,h*.92],'#0a1931');
      line(c,w*.14,0,w*.075,h*.39,cyan,2);
      line(c,0,h*.70,w*.09,h*.73,'#34d9ff99',3);
      for(let i=0;i<5;i++)line(c,w*.026+i*5,h*.50,w*.026+i*5-4,h*.54,'#5786b7',2);
      c.restore();
    }
  }
  const floor=sm ? .82 : .78;
  rect(c,0,h*floor,w,h*(1-floor),sm?'#13132a':'#09172c');
  const tone=sm?'#8154d644':'#21bdff45';
  for(let i=-10;i<=10;i++)line(c,w*(.5+i/16),h*floor,w*(.5+i/7),h,tone);
  for(let j=0;j<6;j++){
    const y=h*(floor+(1-floor)*(j/6)**2);
    line(c,0,y,w,y,tone);
  }
  const vignette=c.createRadialGradient(w/2,h/2,0,w/2,h/2,Math.hypot(w,h)*.56);
  vignette.addColorStop(.44,'#02071000');vignette.addColorStop(1,'#01091fb0');
  rect(c,0,0,w,h,vignette);
}
function sentry(c,p,weak,time) {
  const {x,y,r}=p;
  c.save();c.translate(x,y);c.scale(r/50,r/50);
  const trim=weak?gold:cyan;
  halo(c,0,0,93,weak?'#ff952649':'#3df2ff55');
  const metal=c.createLinearGradient(-43,-33,49,51);
  metal.addColorStop(0,'#f4fbff');metal.addColorStop(.43,'#a3c7e4');metal.addColorStop(1,'#396ba7');
  const dark='#091831';
  // Body, weak point, head disc. The bounding shapes share the engine's radii.
  c.save();c.translate(0,28);c.scale(1,.9);circle(c,0,0,44.5,'#0b203b');circle(c,0,0,44.5,trim,1.8);c.restore();
  poly(c,[-43,14,-24,-1,0,13,24,-1,43,14,36,42,13,64,-13,64,-36,42],metal,dark,2.5);
  poly(c,[-36,20,-23,12,0,29,23,12,36,20,28,38,0,56,-28,38],dark);
  poly(c,[-10,34,0,24,10,34,0,44],trim);
  for(const k of [-1,1]){
    line(c,k*12,51,k*32,38,'#4577a8',2);
    line(c,k*13,19,k*25,10,'#f5ffff',2);
  }
  c.translate(0,-36);
  circle(c,0,0,30.5,red);
  circle(c,0,0,27,'#3d1431');
  poly(c,[-23,-9,-16,-20,13,-22,24,-12,24,11,12,22,-14,21,-24,6],metal);
  poly(c,[-26,-8,-12,-13,24,-9,19,9,-20,10],dark);
  line(c,-18,-1,17,-1,'#ff415c',7);
  line(c,-12,-1,13,-1,'#ffd4c5',2);
  for(let i=0;i<4;i++) {
    const a=i*Math.PI/2+time*.001;
    circle(c,0,0,36,'#ffabb8',2,a,a+.6);
  }
  c.restore();
}
function feedback(c,g,w,h) {
  for (let i=g.effects.length-1;i>=0;i--) {
    const e=g.effects[i],t=g.time-e.at;
    if(t>610)break;
    if(e.x===undefined)continue;
    const x=e.x*w,y=e.y*h,k=t/610;
    c.globalAlpha=1-k;
    const color=e.type==='miss'?red:e.type==='head'?gold:mint;
    for(let j=0;j<8;j++){
      const u=Math.cos(j*Math.PI/4),v=Math.sin(j*Math.PI/4),r=9+48*k;
      line(c,x+u*r,y+v*r,x+u*(r+9),y+v*(r+9),color,2);
    }
    if(e.points)label(c,(e.type==='head'?'HEAD ':'')+'+'+e.points,cut(x,59,w-59),cut(y-32-56*k,16,h-20),17,color,116);
  }
  c.globalAlpha=1;
}
function defuse(c,g,w,h) {
  const {start,result}=g.defuse;
  const a=start===null?0:g.time-start;
  const inside=a>=BAND.lower&&a<=BAND.upper;
  const x=w/2,y=h*.53,bw=Math.min(w*.81,660),bh=cut(h*.075,17,39);
  rect(c,0,0,w,h,'#030911aa');
  const caption=result?(result.ok?'DEFUSED':'MISSED DEFUSE'):start===null?'HOLD TO DEFUSE':inside?'RELEASE NOW':a<BAND.lower?'KEEP HOLDING':'TOO FAR';
  const color=result?(result.ok?mint:red):inside?mint:white;
  label(c,caption,x,h*.27,cut(h*.102,22,62),color,w*.87,950);
  rect(c,x-bw/2,y-bh/2,bw,bh,'#334666');
  rect(c,x-bw/2+bw*BAND.lower/BAND.full,y-bh/2,bw*(BAND.upper-BAND.lower)/BAND.full,bh,mint);
  const cursor=x-bw/2+Math.min(1,(result?.elapsed??a)/BAND.full)*bw;
  line(c,cursor,y-bh/2-10,cursor,y+bh/2+10,white,5);
  line(c,x-bw/2+bw*BAND.ideal/BAND.full,y-bh/2,x-bw/2+bw*BAND.ideal/BAND.full,y+bh/2,'#096555',2);
  label(c,result?(result.ok?'+'+result.points+' POINTS':'Run complete'):'Release inside the green zone',x,h*.77,cut(h*.05,14,23),white,w-32);
}
function spike(c,g,w,h,pointer) {
  if(g.time>=DEFUSE_AT){defuse(c,g,w,h);return;}
  const wave=current(g),f=wave.flash;
  flecks(c,w,h,g.time,cyan);
  for (const t of wave.targets) {
    if(t.born>g.time || t.killed!==null) continue;
    const p=pose(t,g.time,w,h);
    if(g.time-t.born<180)circle(c,p.x,p.y,p.r*(1.8+(g.time-t.born)/160),cyan,1.2);
    sentry(c,p,t.hp===1,g.time);
  }
  const state=flashStatus(g);
  if(state!=='idle') {
    const center=w/2,y=h*.49;
    const r=Math.min(w,h)*.22;
    const tint=state==='dodged'?mint:state==='open'?gold:red;
    const fraction=cut((f.impact-g.time)/(f.impact-f.warn),0,1);
    circle(c,center,y,r,tint,2);
    circle(c,center,y,r*(.67+fraction*.76),tint,4);
    rect(c,0,0,w,5,tint);
    const msg=({dodged:'FLASH EVADED   +160',early:'TURNED TOO SOON',open:'DODGE NOW',warning:'FLASH INCOMING'})[state];
    const bh=cut(h*.105,23,40),bw=Math.min(254,w*.85);
    rect(c,center-bw/2,h-bh-8,bw,bh,'#061227ed');
    label(c,msg,center,h-bh/2-8,bh*.51,tint,bw-10);
  } else if(wave.cleared){
    label(c,'1v3 CLEAR  +200',w/2,h*.47,cut(h*.09,23,50),mint,w*.87,950);
    label(c,g.index===9?'DEFUSE NEXT':'NEXT WAVE  '+((wave.start+WAVE-g.time)/1000).toFixed(1),w/2,h*.63,16,white);
  }
  feedback(c,g,w,h);
  if (g.time<g.blindUntil) {
    c.globalAlpha=cut((g.blindUntil-g.time)/260,0,1);
    rect(c,0,0,w,h,'#132c4ff2');
    label(c,'VISION LOST',w/2,h/2,29,'#fed6da',w*.85);
    c.globalAlpha=1;
  }
  if(pointer) {
    const {x,y}=pointer;
    for(const d of [-1,1]){line(c,x+d*4,y,x+d*12,y,white,2);line(c,x,y+d*4,x,y+d*12,white,2);}
    circle(c,x,y,1.7,cyan);
  }
}

function objective(c,x,y,r,t,hot,won) {
  const tone=hot||won?gold:violet;
  c.save();c.translate(x,y);c.scale(r/100,r/100);
  halo(c,0,0,226,hot?'#ffbb4f9c':'#ba64ff85');
  ellipse(c,0,116,157,28,'#51319a',14);ellipse(c,0,110,159,28,tone,2);
  ellipse(c,0,111,108,18,'#e5aaff',4);
  for(let i=0;i<6;i++) {
    const theta=i*tau/6+t*.00043;
    circle(c,0,0,126,tone,2,theta,theta+.37);
    const px=Math.cos(theta)*126,py=Math.sin(theta)*126;
    poly(c,[px-4,py,px,py-7,px+4,py,px,py+7],tone);
  }
  c.translate(0,Math.sin(t*.003)*5);
  const dx= Math.sin(t*.0016)*18;
  poly(c,[0,-100,73,-19,54,30,0,100,-60,29,-72,-26],hot?'#fbb759':'#9452fb','#e9beff',3);
  poly(c,[0,-100,dx,0,-72,-26],hot?'#fff1af':'#e9c8ff');
  poly(c,[0,-100,73,-19,dx,0],hot?'#fbe48a':'#ba87fe');
  poly(c,[dx,0,54,30,0,100],hot?'#c74f17':'#47209e');
  poly(c,[dx,0,-60,29,0,100],hot?'#ff8e31':'#7638e8');
  poly(c,[-72,-26,dx,0,-60,29],hot?'#ffda8a':'#ab6cf0');
  line(c,-72,-26,dx,0,white,1.7);line(c,dx,0,73,-19,white,1.7);
  poly(c,[8,-48,-23,5,-2,5,-12,43,28,-10,6,-10],white,'#5c2697',2);
  c.restore();
}
function smite(c,g,w,h) {
  const r=current(g),result=r.result, t=result?.at??g.time;
  const hp=healthAt(r,t),ready=!result&&smiteReady(hp,r.threshold);
  const center=w/2,sy=h*.58,sz=Math.min(h*.188,w*.196,128);
  const bw=Math.min(w*.87,820),bh=cut(h*.046,13,29),x=center-bw/2,y=h*.16;
  flecks(c,w,h,g.time,violet);
  objective(c,center,sy,sz,g.time,ready,result?.ok);
  const colors=['#5cf2ff','#9dfaba','#d1a9ff','#ff7385'];
  const names=['RANGER','DUELIST','MAGE','RIVAL'];
  for(let i=0;i<4;i++){
    const xx=center+(i-1.5)*Math.min(w*.232,203);
    let hit=null;
    for (let k=r.ticks.length-1;k>=0;k--) {
      const v=r.ticks[k];if(v.at<=t && v.actor===i){hit=v;break;}
    }
    const elapsed=hit?g.time-hit.at:1000;
    const size=cut(h*.031,10,16);
    const tint=colors[i],yy=h*.936;
    label(c,names[i],xx,yy,size,tint,w*.197);
    if (elapsed<420&&!result) {
      const k=elapsed/420, from=xx<center?-1:1,ex=center+from*sz*.36;
      c.globalAlpha=1-k;
      if(k<.34)line(c,xx,yy-size,ex,sy,tint,i===3?4:2);
      const xpos=cut(center+from*sz*(i===0||i===3?1.6:1.1),39,w-39);
      label(c,'-'+hit.damage,xpos,sy+sz*(((i===0||i===3) ? .12 : -.72)-k*.53),i===3?22:17,tint,76);
      c.globalAlpha=1;
    }
  }
  const shown=result?.ok?0:hp;
  label(c,shown.toLocaleString('en-US')+' HP',center,h*.078,cut(h*.085,16,48),ready?mint:white,w*.75,900);
  rect(c,x-2,y-2,bw+4,bh+4,'#b1b4e866');
  rect(c,x,y,bw,bh,'#1f1a39');
  rect(c,x,y,bw*r.threshold/r.max,bh,'#168468');
  rect(c,x,y,bw*shown/r.max,bh,ready?mint:'#f65179');
  const edge=x+bw*r.threshold/r.max;
  line(c,edge,y-5,edge,y+bh+5,white,2);
  poly(c,[edge-6,y-9,edge+6,y-9,edge,y-2],white);
  const msg=ready?'SMITE NOW':('SMITE AT  '+r.threshold+' HP');
  label(c,msg,center,y+bh+cut(h*.054,14,28),cut(h*.041,12,22),ready?mint:'#e9d8ff',w*.83);
  if (result) {
    const k=g.time-result.at;
    if (result.ok && k<550) {
      c.globalAlpha=1-k/550;
      poly(c,[center+68,0,center-8,sy*.66,center+13,sy*.64,center-25,sy*1.15,center+46,sy*.55,center+26,sy*.58,center+107,0],gold,white,3);
      circle(c,center,sy,sz+k*.3,gold,4);c.globalAlpha=1;
    }
    const prompt=({steal:'OBJECTIVE STOLEN',early:'TOO EARLY',late:'TOO LATE',timeout:'RIVAL SECURED'})[result.kind];
    const yy=h*.59,hh= Math.min(174,h*.48);
    rect(c,0,yy-hh/2,w,hh,'#060d20ed');
    label(c,prompt,center,yy-hh*.26,cut(hh*.23,16,39),result.ok?mint:red,w-28,950);
    const err=result.error===null?'No cast':signed(result.error)+' from threshold';
    label(c,err+(result.points?'   +'+result.points+' pts':''),center,yy+hh*.02,cut(hh*.14,11,23),white,w-25);
    const next=g.index===4?'RESULTS':'NEXT ROUND';
    label(c,next+' IN '+((r.start+ROUND-g.time)/1000).toFixed(1)+'s',center,yy+hh*.31,cut(hh*.105,10,16),violet,w-22);
  } else if(hp===0) label(c,'RIVAL SECURED',center,sy,23,red,w*.86);
}

export class Renderer {
  constructor(canvas) {
    this.canvas=canvas;
    this.ctx=canvas.getContext('2d',{alpha:false});
    this.back=document.createElement('canvas');
    this.pointer=null;
  }
  resize(mode) {
    const bounds=this.canvas.getBoundingClientRect();
    this.w=Math.max(1,bounds.width);this.h=Math.max(1,bounds.height);
    const ratio=Math.min(window.devicePixelRatio||1,2,Math.sqrt(4000000/(this.w*this.h)));
    for (const el of [this.canvas,this.back]) {
      el.width=Math.max(1,Math.round(this.w*ratio));
      el.height=Math.max(1,Math.round(this.h*ratio));
    }
    const bg=this.back.getContext('2d',{alpha:false});
    bg.setTransform(this.back.width/this.w,0,0,this.back.height/this.h,0,0);
    background(bg,this.w,this.h,mode);
    this.pointer=null;
  }
  draw(g) {
    const c=this.ctx,w=this.w,h=this.h;
    c.setTransform(1,0,0,1,0,0);c.drawImage(this.back,0,0);
    c.setTransform(this.canvas.width/w,0,0,this.canvas.height/h,0,0);
    if(g.mode==='spike')spike(c,g,w,h,this.pointer);
    else smite(c,g,w,h);
  }
}
